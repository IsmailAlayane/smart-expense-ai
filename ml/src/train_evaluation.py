"""Train the monthly forecast on synthetic MAD data only.

The public INR file is audited and reported separately. It is not used to fit
the model that serves user forecasts.
"""

import json
from collections import defaultdict
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest, RandomForestRegressor
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score, mean_absolute_error, mean_squared_error
from sklearn.pipeline import Pipeline

from src.synthetic_data import SEED, generate_transactions, write_csv


BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_PATH = BASE_DIR / "models" / "monthly_forecast.joblib"
CATEGORY_PATH = BASE_DIR / "models" / "category_text.joblib"
ANOMALY_PATH = BASE_DIR / "models" / "synthetic_anomaly.joblib"
REPORT_PATH = BASE_DIR / "reports" / "evaluation.json"
AUDIT_PATH = BASE_DIR / "reports" / "dataset_audit.json"
SYNTHETIC_CSV = BASE_DIR / "data" / "synthetic" / "transactions.csv"
PUBLIC_CSV = BASE_DIR / "data" / "processed" / "expenses_features.csv"


def lag_frame(monthly: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for _, group in monthly.groupby("user_id"):
        group = group.sort_values("period")
        values = group["total"].tolist()
        periods = group["period"].tolist()
        for index in range(3, len(values)):
            history = values[:index]
            rows.append({
                "user_id": group["user_id"].iloc[0],
                "period": periods[index],
                "lag_1": history[-1],
                "lag_2": history[-2],
                "lag_3": history[-3],
                "rolling_mean_3": float(np.mean(history[-3:])),
                "month_number": int(periods[index].split("-")[1]),
                "target": values[index],
            })
    return pd.DataFrame(rows)


def temporal_split(frame: pd.DataFrame):
    train_parts = []
    test_parts = []
    for _, group in frame.groupby("user_id"):
        group = group.sort_values("period")
        cut = max(int(len(group) * 0.8), 1)
        train_parts.append(group.iloc[:cut])
        test_parts.append(group.iloc[cut:])
    return pd.concat(train_parts), pd.concat(test_parts)


def audit_public_dataset() -> dict:
    if not PUBLIC_CSV.exists():
        return {"available": False}
    frame = pd.read_csv(PUBLIC_CSV)
    dates = pd.to_datetime(frame["date"], errors="coerce")
    return {
        "available": True,
        "path": str(PUBLIC_CSV.name),
        "rows": int(len(frame)),
        "distinct_months": int(dates.dt.to_period("M").nunique()),
        "start": str(dates.min().date()) if dates.notna().any() else None,
        "end": str(dates.max().date()) if dates.notna().any() else None,
        "currencies": sorted(frame["currency"].dropna().unique().tolist()),
        "missing_amount": int(frame["amount"].isna().sum()),
        "categories": sorted(frame["category"].dropna().unique().tolist()),
        "license": "unknown — not used to train the user-facing model",
        "used_for_user_forecast": False,
    }


def train() -> dict:
    rows = generate_transactions()
    write_csv(SYNTHETIC_CSV, rows)
    frame = pd.DataFrame(rows)
    expenses = frame[frame["transaction_type"] == "expense"]
    monthly = (
        expenses.groupby(["user_id", "period"], as_index=False)["amount"]
        .sum()
        .rename(columns={"amount": "total"})
    )
    modeled = lag_frame(monthly)
    train_df, test_df = temporal_split(modeled)
    features = ["lag_1", "lag_2", "lag_3", "rolling_mean_3", "month_number"]

    baseline = test_df["rolling_mean_3"]
    baseline_mae = float(mean_absolute_error(test_df["target"], baseline))
    baseline_rmse = float(np.sqrt(mean_squared_error(test_df["target"], baseline)))

    model = RandomForestRegressor(n_estimators=80, random_state=SEED, min_samples_leaf=2)
    model.fit(train_df[features], train_df["target"])
    predicted = model.predict(test_df[features])
    model_mae = float(mean_absolute_error(test_df["target"], predicted))
    model_rmse = float(np.sqrt(mean_squared_error(test_df["target"], predicted)))
    beats_baseline = model_mae < baseline_mae

    category_frames = []
    for (user_id, category), group in expenses.groupby(["user_id", "category"]):
        monthly_category = group.groupby("period", as_index=False)["amount"].sum()
        monthly_category["user_id"] = f"{user_id}:{category}"
        monthly_category = monthly_category.rename(columns={"amount": "total"})
        category_frames.append(monthly_category)
    category_model_frame = lag_frame(pd.concat(category_frames))
    category_train, category_test = temporal_split(category_model_frame)
    category_baseline = float(mean_absolute_error(category_test["target"], category_test["rolling_mean_3"]))
    category_model = RandomForestRegressor(n_estimators=60, random_state=SEED, min_samples_leaf=2)
    category_model.fit(category_train[features], category_train["target"])
    category_prediction = category_model.predict(category_test[features])
    category_mae = float(mean_absolute_error(category_test["target"], category_prediction))

    by_category = []
    category_test = category_test.copy()
    category_test["prediction"] = category_prediction
    category_test["category"] = category_test["user_id"].str.split(":").str[-1]
    for category, group in category_test.groupby("category"):
        by_category.append({
            "category": category,
            "baseline_mae": round(float(mean_absolute_error(group["target"], group["rolling_mean_3"])), 2),
            "model_mae": round(float(mean_absolute_error(group["target"], group["prediction"])), 2),
            "rows": int(len(group)),
        })

    text_rows = expenses[expenses["description"].astype(str).str.len() > 0]
    text_train, text_test = temporal_split(text_rows.assign(period=text_rows["period"], user_id=text_rows["user_id"], target=text_rows["category"]).rename(columns={"category": "label"}))
    text_model = Pipeline([
        ("tfidf", TfidfVectorizer()),
        ("clf", LogisticRegression(max_iter=400)),
    ])
    text_model.fit(text_train["description"], text_train["label"])
    text_prediction = text_model.predict(text_test["description"])
    macro_f1 = float(f1_score(text_test["label"], text_prediction, average="macro"))

    normal = expenses[expenses["injected_anomaly"] == 0][["amount"]].copy()
    normal["month"] = pd.to_datetime(expenses.loc[normal.index, "transaction_date"]).dt.month
    anomaly_model = IsolationForest(random_state=SEED, contamination=0.05)
    anomaly_model.fit(normal[["amount", "month"]])
    injected = expenses[expenses["injected_anomaly"] == 1]
    detected = 0
    if len(injected):
        probe = injected[["amount"]].copy()
        probe["month"] = pd.to_datetime(injected["transaction_date"]).dt.month
        detected = int((anomaly_model.predict(probe[["amount", "month"]]) == -1).sum())

    bundle = {
        "model": model if beats_baseline else None,
        "category_model": category_model if category_mae < category_baseline else None,
        "features": features,
        "beats_baseline": beats_baseline,
        "version": "monthly-rf-v1" if beats_baseline else "baseline-mean3-v1",
    }
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, MODEL_PATH)
    joblib.dump(text_model, CATEGORY_PATH)
    joblib.dump(anomaly_model, ANOMALY_PATH)

    report = {
        "dataset": "synthetic MAD profiles",
        "seed": SEED,
        "profiles": 8,
        "split": "temporal, last 20 percent of each profile",
        "target": "next closed month is never used as an input",
        "global": {
            "baseline_mae": round(baseline_mae, 2),
            "baseline_rmse": round(baseline_rmse, 2),
            "model_mae": round(model_mae, 2),
            "model_rmse": round(model_rmse, 2),
            "beats_baseline": beats_baseline,
            "model_version": bundle["version"],
        },
        "by_category": by_category,
        "category_text": {
            "macro_f1": round(macro_f1, 3),
            "model": "tfidf-logreg-v1",
            "caveat": "Score mesuré sur des phrases synthétiques générées depuis la catégorie. Ce n'est pas une performance sur des relevés réels.",
        },
        "anomalies": {
            "model": "isolation-forest-synthetic-v1",
            "injected": int(len(injected)),
            "detected": detected,
        },
        "public_dataset": audit_public_dataset(),
    }
    AUDIT_PATH.write_text(json.dumps(report["public_dataset"], indent=2), encoding="utf-8")
    REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report["global"], indent=2))
    return report


if __name__ == "__main__":
    train()

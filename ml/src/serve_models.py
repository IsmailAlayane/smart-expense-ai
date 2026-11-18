import json
from pathlib import Path

import joblib
import pandas as pd

from app.services.monthly_forecast import forecast_from_history


BASE_DIR = Path(__file__).resolve().parents[1]
REPORT_PATH = BASE_DIR / "reports" / "evaluation.json"
CATEGORY_PATH = BASE_DIR / "models" / "category_text.joblib"
ANOMALY_PATH = BASE_DIR / "models" / "synthetic_anomaly.joblib"


def load_report() -> dict:
    if not REPORT_PATH.exists():
        return {}
    return json.loads(REPORT_PATH.read_text(encoding="utf-8"))


def apply_retained_model(months: list[dict], declared_variable: float = 0) -> dict:
    """Serve the model that beat the baseline. Otherwise keep the baseline."""

    result = forecast_from_history(months, declared_variable)
    report = load_report()
    global_metrics = report.get("global") or {}
    if result["mode"] != "personalized" or not global_metrics:
        result["evaluation"] = global_metrics
        return result

    if not global_metrics.get("beats_baseline"):
        result["predicted_total"] = result["baseline_total"]
        result["model_version"] = global_metrics.get("model_version", "baseline-mean3-v1")
        result["beats_baseline"] = False

    result["baseline_mae"] = global_metrics.get("baseline_mae")
    result["model_mae"] = global_metrics.get("model_mae")
    result["baseline_rmse"] = global_metrics.get("baseline_rmse")
    result["model_rmse"] = global_metrics.get("model_rmse")
    result["evaluation_source"] = "synthetic temporal holdout"
    return result


def suggest_category(description: str) -> dict:
    if not CATEGORY_PATH.exists() or not description.strip():
        return {"category": None, "caution": "Modèle de texte indisponible."}
    model = joblib.load(CATEGORY_PATH)
    category = str(model.predict([description])[0])
    return {
        "category": category,
        "caution": "Suggestion à confirmer. Le score a été mesuré sur des phrases synthétiques, pas sur des relevés réels.",
    }


def score_anomalies(transactions: list[dict]) -> list[dict]:
    if not ANOMALY_PATH.exists():
        return []
    model = joblib.load(ANOMALY_PATH)
    frame = pd.DataFrame([
        {
            "amount": float(item["amount"]),
            "month": int(str(item.get("date", "2026-01-01"))[5:7] or 1),
            "id": item["id"],
            "category": item.get("category", ""),
        }
        for item in transactions
        if item.get("transaction_type") == "expense"
    ])
    if frame.empty:
        return []
    predictions = model.predict(frame[["amount", "month"]])
    flagged = []
    for row, prediction in zip(frame.to_dict("records"), predictions):
        if int(prediction) != -1:
            continue
        flagged.append({
            "transaction_id": row["id"],
            "category": row["category"],
            "amount": round(row["amount"], 2),
            "score": 1,
            "reason": "Écart détecté par Isolation Forest sur le montant et le mois. À confirmer.",
        })
    return flagged

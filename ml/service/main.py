
from pathlib import Path
from datetime import datetime

import joblib
import numpy as np
import pandas as pd

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

import sys

from src.recommendations import generate_recommendations


# ==========================================
# 1. CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

BACKEND_ROOT = BASE_DIR.parent / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.monthly_forecast import forecast_from_history
from src.serve_models import apply_retained_model, load_report, score_anomalies, suggest_category

MODELS_DIR = BASE_DIR / "models"

DATA_PATH = (
    BASE_DIR / "data" / "processed"
    / "expenses_features.csv"
)

app = FastAPI(
    title="Smart Expense AI - ML Service",
    description="API de prédiction et d'analyse des dépenses",
    version="1.0.0"
)


# ==========================================
# 2. CHARGEMENT DES MODELES
# ==========================================

def load_model(filename):

    path = MODELS_DIR / filename

    if not path.exists():
        raise FileNotFoundError(
            f"Modèle introuvable : {path}"
        )

    return joblib.load(path)


prediction_model = load_model(
    "expense_prediction_model.pkl"
)

classification_model = load_model(
    "expense_classification_model.pkl"
)

anomaly_model = load_model(
    "expense_anomaly_model.pkl"
)

print("Tous les modèles ML sont chargés.")


# ==========================================
# 3. SCHEMAS DES REQUETES
# ==========================================

class PredictionRequest(BaseModel):

    category: str
    account: str

    date: datetime


class ClassificationRequest(BaseModel):

    amount: float = Field(gt=0)
    note: str
    account: str

    date: datetime


class AnomalyRequest(BaseModel):

    amount: float = Field(gt=0)

    date: datetime


class RecommendationItem(BaseModel):

    amount: float = Field(gt=0)

    category: str

    transaction_type: str

    date: datetime


class RecommendationRequest(BaseModel):

    transactions: list[RecommendationItem]


class ForecastRequest(BaseModel):

    months: list[dict]

    declared_variable: float = 0


# ==========================================
# 4. FONCTIONS DE PREPARATION
# ==========================================

def extract_date_features(date):

    return {
        "year": date.year,
        "month": date.month,
        "day": date.day,
        "day_of_week": date.weekday(),
        "hour": date.hour,
        "is_weekend": int(date.weekday() >= 5),
        "month_sin": np.sin(
            2 * np.pi * date.month / 12
        ),
        "month_cos": np.cos(
            2 * np.pi * date.month / 12
        )
    }


# ==========================================
# 5. ROUTE PRINCIPALE
# ==========================================

@app.get("/")
def home():

    return {
        "message": "Smart Expense AI ML Service",
        "status": "running",
        "version": "1.0.0"
    }


# ==========================================
# 6. VERIFICATION DU SERVICE
# ==========================================

@app.get("/health")
def health():

    return {
        "status": "healthy",
        "models": {
            "prediction": True,
            "classification": True,
            "anomaly": True
        }
    }


# ==========================================
# 7. PREDICTION DES DEPENSES
# ==========================================

@app.post("/forecast")
def forecast(data: ForecastRequest):

    return apply_retained_model(
        data.months,
        data.declared_variable
    )


@app.get("/evaluation")
def evaluation():

    report = load_report()
    if not report:
        raise HTTPException(status_code=404, detail="Rapport d'évaluation absent. Lance l'entraînement.")
    return report


class TextRequest(BaseModel):

    description: str


@app.post("/classify-text")
def classify_text(data: TextRequest):

    return suggest_category(data.description)


class AnomalyBatch(BaseModel):

    transactions: list[dict]


@app.post("/score-anomalies")
def score_anomaly_batch(data: AnomalyBatch):

    return {"anomalies": score_anomalies(data.transactions)}


@app.post("/predict-expense")
def predict_expense(data: PredictionRequest):

    try:

        date_features = extract_date_features(
            data.date
        )

        input_data = pd.DataFrame([{
            "category": data.category,
            "account": data.account,
            **date_features
        }])

        prediction = prediction_model.predict(
            input_data
        )[0]

        prediction = max(float(prediction), 0)

        return {
            "success": True,
            "predicted_amount": round(prediction, 2),
            "currency": "MAD"
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# ==========================================
# 8. CLASSIFICATION DES DEPENSES
# ==========================================

@app.post("/classify-expense")
def classify_expense(data: ClassificationRequest):

    try:

        input_data = pd.DataFrame([{
            "amount": data.amount,
            "note": data.note,
            "account": data.account,
            "month": data.date.month,
            "day_of_week": data.date.weekday(),
            "hour": data.date.hour
        }])

        category = classification_model.predict(
            input_data
        )[0]

        return {
            "success": True,
            "predicted_category": str(category)
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# ==========================================
# 9. DETECTION DES ANOMALIES
# ==========================================

@app.post("/detect-anomaly")
def detect_anomaly(data: AnomalyRequest):

    try:

        input_data = pd.DataFrame([{
            "amount": data.amount,
            "month": data.date.month,
            "day_of_week": data.date.weekday(),
            "hour": data.date.hour,
            "is_weekend": int(
                data.date.weekday() >= 5
            )
        }])

        prediction = int(
            anomaly_model.predict(input_data)[0]
        )

        score = float(
            anomaly_model.decision_function(input_data)[0]
        )

        is_anomaly = prediction == -1

        return {
            "success": True,
            "is_anomaly": is_anomaly,
            "status": (
                "Unusual" if is_anomaly else "Normal"
            ),
            "anomaly_score": round(score, 4),
            "message": (
                "Transaction inhabituelle à vérifier."
                if is_anomaly
                else "Aucun comportement inhabituel détecté."
            )
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# ==========================================
# 10. RECOMMANDATIONS INTELLIGENTES
# ==========================================

@app.get("/options")
def model_options():

    if not DATA_PATH.exists():
        raise HTTPException(
            status_code=500,
            detail="Dataset introuvable."
        )

    df = pd.read_csv(DATA_PATH)

    return {
        "categories": sorted(df["category"].dropna().unique().tolist()),
        "accounts": sorted(df["account"].dropna().unique().tolist())
    }


@app.post("/recommendations")
def recommendations_from_transactions(data: RecommendationRequest):

    try:

        if not data.transactions:
            return {
                "success": True,
                "total_recommendations": 1,
                "recommendations": [
                    "Aucune dépense disponible pour l'analyse."
                ]
            }

        frame = pd.DataFrame([
            {
                "amount": item.amount,
                "category": item.category,
                "income/expense": item.transaction_type,
                "is_weekend": int(item.date.weekday() >= 5)
            }
            for item in data.transactions
        ])

        results = generate_recommendations(frame, currency="MAD")

        return {
            "success": True,
            "total_recommendations": len(results),
            "recommendations": results
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


@app.get("/recommendations")
def recommendations():

    try:

        if not DATA_PATH.exists():
            raise FileNotFoundError(
                "Dataset introuvable."
            )

        df = pd.read_csv(DATA_PATH)

        results = generate_recommendations(df, currency="MAD")

        return {
            "success": True,
            "total_recommendations": len(results),
            "recommendations": results,
            "currency": "MAD"
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

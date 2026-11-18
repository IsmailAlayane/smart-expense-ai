from datetime import datetime, time

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.db.session import get_db
from app.models.transaction import Transaction
from app.models.users import User


router = APIRouter()


class PredictionRequest(BaseModel):

    category: str

    account: str

    date: datetime


class AnomalyRequest(BaseModel):

    amount: float = Field(gt=0)

    date: datetime


def call_ml(method: str, path: str, payload: dict | None = None):

    url = f"{settings.ML_SERVICE_URL.rstrip('/')}{path}"

    try:
        with httpx.Client(timeout=20) as client:
            response = client.request(method, url, json=payload)
    except httpx.RequestError:
        raise HTTPException(
            status_code=503,
            detail="Le service ML est injoignable sur le port 8001."
        )

    try:
        body = response.json()
    except ValueError:
        body = {"detail": response.text}

    if response.status_code >= 400:
        detail = body.get("detail") if isinstance(body, dict) else "Erreur du service ML"
        raise HTTPException(status_code=response.status_code, detail=detail)

    return body


@router.get("/options")
def model_options(user: User = Depends(get_current_user)):

    return call_ml("GET", "/options")


@router.post("/predict-expense")
def predict_expense(
    data: PredictionRequest,
    user: User = Depends(get_current_user)
):

    return call_ml("POST", "/predict-expense", data.model_dump(mode="json"))


@router.post("/detect-anomaly")
def detect_anomaly(
    data: AnomalyRequest,
    user: User = Depends(get_current_user)
):

    return call_ml("POST", "/detect-anomaly", data.model_dump(mode="json"))


@router.get("/recommendations")
def recommendations(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    transactions = db.query(Transaction).filter(
        Transaction.user_id == user.id
    ).all()

    payload = {
        "transactions": [
            {
                "amount": float(item.amount),
                "category": item.category,
                "transaction_type": item.transaction_type,
                "date": datetime.combine(
                    item.transaction_date,
                    time(12, 0)
                ).isoformat()
            }
            for item in transactions
        ]
    }

    return call_ml("POST", "/recommendations", payload)


@router.get("/anomalies")
def anomalies(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    expenses = db.query(Transaction).filter(
        Transaction.user_id == user.id,
        Transaction.transaction_type == "expense"
    ).order_by(
        Transaction.transaction_date.desc()
    ).limit(50).all()

    if not expenses:
        return {"anomalies": []}

    payload = {
        "transactions": [
            {
                "id": item.id,
                "amount": float(item.amount),
                "category": item.category,
                "transaction_type": item.transaction_type,
                "date": item.transaction_date.isoformat(),
            }
            for item in expenses
        ]
    }

    try:
        result = call_ml("POST", "/score-anomalies", payload)
        return {"anomalies": result.get("anomalies", [])}
    except HTTPException:
        # Fallback local statistique si le microservice ML est indisponible
        from app.services.anomaly_rules import detect_anomalies
        local_flags = detect_anomalies([
            {
                "id": item.id,
                "amount": item.amount,
                "category": item.category,
                "transaction_type": item.transaction_type,
            }
            for item in expenses
        ])
        return {"anomalies": local_flags}


class TextRequest(BaseModel):

    description: str = Field(min_length=1, max_length=300)


@router.post("/suggest-category")
def suggest_category(
    data: TextRequest,
    user: User = Depends(get_current_user)
):

    return call_ml("POST", "/classify-text", data.model_dump())


@router.get("/evaluation")
def evaluation(user: User = Depends(get_current_user)):

    return call_ml("GET", "/evaluation")

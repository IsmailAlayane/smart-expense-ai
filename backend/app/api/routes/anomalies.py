import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.db.session import get_db
from app.models.anomaly_feedback import AnomalyFeedback
from app.models.transaction import Transaction
from app.models.users import User
from app.services.anomaly_rules import detect_anomalies


router = APIRouter()


class FeedbackBody(BaseModel):
    feedback: str = Field(pattern="^(confirmed|normal)$")


@router.get("/anomalies")
def list_anomalies(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    transactions = db.query(Transaction).filter(
        Transaction.user_id == user.id,
        Transaction.transaction_type == "expense"
    ).all()
    payload = [
        {
            "id": item.id,
            "amount": item.amount,
            "category": item.category,
            "transaction_type": item.transaction_type,
        }
        for item in transactions
    ]
    flags = detect_anomalies(payload)
    known = {flag["transaction_id"] for flag in flags}
    try:
        url = f"{settings.ML_SERVICE_URL.rstrip('/')}/score-anomalies"
        body = {
            "transactions": [
                {
                    "id": item.id,
                    "amount": float(item.amount),
                    "category": item.category,
                    "transaction_type": item.transaction_type,
                    "date": item.transaction_date.isoformat(),
                }
                for item in transactions
            ]
        }
        with httpx.Client(timeout=8) as client:
            response = client.post(url, json=body)
        if response.status_code < 400:
            for flag in response.json().get("anomalies", []):
                if flag["transaction_id"] not in known:
                    flags.append(flag)
                    known.add(flag["transaction_id"])
    except httpx.RequestError:
        pass

    feedback_rows = db.query(AnomalyFeedback).filter(
        AnomalyFeedback.user_id == user.id
    ).all()
    feedback = {row.transaction_id: row.feedback for row in feedback_rows}

    visible = []
    for flag in flags:
        decision = feedback.get(flag["transaction_id"], "pending")
        if decision == "normal":
            continue
        visible.append({**flag, "feedback": decision})
    return {"anomalies": visible}


@router.post("/anomalies/{transaction_id}/feedback")
def save_feedback(
    transaction_id: int,
    body: FeedbackBody,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    transaction = db.query(Transaction).filter(
        Transaction.id == transaction_id,
        Transaction.user_id == user.id
    ).first()
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction introuvable")

    flags = detect_anomalies([{
        "id": transaction.id,
        "amount": transaction.amount,
        "category": transaction.category,
        "transaction_type": transaction.transaction_type,
    }])
    reason = flags[0]["reason"] if flags else "Signalement revu par l'utilisateur."
    score = flags[0]["score"] if flags else 0

    row = db.query(AnomalyFeedback).filter(
        AnomalyFeedback.transaction_id == transaction_id,
        AnomalyFeedback.user_id == user.id
    ).first()
    if row is None:
        row = AnomalyFeedback(
            user_id=user.id,
            transaction_id=transaction_id,
            score=score,
            reason=reason,
            feedback=body.feedback,
        )
        db.add(row)
    else:
        row.feedback = body.feedback
        row.reason = reason
        row.score = score

    db.commit()
    return {"transaction_id": transaction_id, "feedback": body.feedback}

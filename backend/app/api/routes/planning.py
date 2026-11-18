from datetime import date

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.db.session import get_db
from app.models.recurring_expense import RecurringExpense
from app.models.savings_goal import SavingsGoal
from app.models.transaction import Transaction
from app.models.users import User
from app.services.monthly_forecast import aggregate_months, forecast_from_history
from app.services.planning import build_savings_plan


router = APIRouter()


def _months_until(deadline: date | None) -> int:
    if deadline is None:
        return 18
    today = date.today()
    months = (deadline.year - today.year) * 12 + (deadline.month - today.month)
    return max(months, 1)


def build_forecast(db: Session, user: User) -> dict:
    transactions = db.query(Transaction).filter(Transaction.user_id == user.id).all()
    months = aggregate_months(transactions)
    declared = float(user.declared_variable_spend or 0)
    payload = {"months": months, "declared_variable": declared}

    try:
        url = f"{settings.ML_SERVICE_URL.rstrip('/')}/forecast"
        with httpx.Client(timeout=8) as client:
            response = client.post(url, json=payload)
        if response.status_code < 400:
            return response.json()
    except httpx.RequestError:
        pass

    forecast = forecast_from_history(months, declared)
    forecast["served_by"] = "api-fallback"
    return forecast


@router.get("/forecast")
def forecast(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    return build_forecast(db, user)


@router.get("/plan")
def plan(
    goal_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    goal = db.query(SavingsGoal).filter(
        SavingsGoal.id == goal_id,
        SavingsGoal.user_id == user.id
    ).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Objectif introuvable")

    recurring = db.query(RecurringExpense).filter(
        RecurringExpense.user_id == user.id,
        RecurringExpense.status == "active"
    ).all()
    fixed = sum(float(item.amount) for item in recurring)
    forecast_result = build_forecast(db, user)
    variable = forecast_result["predicted_total"]
    if forecast_result["mode"] == "initial" and float(user.declared_variable_spend or 0) > 0:
        variable = float(user.declared_variable_spend)

    income = float(user.monthly_income or 0) + float(user.other_income or 0)
    result = build_savings_plan(
        income=income,
        fixed_charges=fixed,
        variable_spend=variable,
        current_savings=goal.current_amount,
        target_price=goal.target_amount,
        desired_months=_months_until(goal.deadline),
    )
    return {
        "goal_id": goal.id,
        "goal_name": goal.title,
        "income": income,
        "fixed_charges": fixed,
        "variable_spend": variable,
        "forecast": forecast_result,
        "plan": _jsonable(result),
    }


def _jsonable(result: dict) -> dict:
    converted = {}
    for key, value in result.items():
        if key == "scenarios":
            converted[key] = [
                {
                    **item,
                    "monthly_savings": float(item["monthly_savings"]),
                }
                for item in value
            ]
        elif hasattr(value, "quantize"):
            converted[key] = float(value)
        else:
            converted[key] = value
    return converted

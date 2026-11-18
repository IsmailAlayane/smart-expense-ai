from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.budget import Budget
from app.models.recurring_expense import RecurringExpense
from app.models.transaction import Transaction
from app.models.users import User


router = APIRouter()


@router.get("/notifications")
def notifications(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    today = date.today()
    horizon = today + timedelta(days=7)
    items = []

    due = db.query(RecurringExpense).filter(
        RecurringExpense.user_id == user.id,
        RecurringExpense.status == "active",
        RecurringExpense.next_due_date >= today,
        RecurringExpense.next_due_date <= horizon,
    ).all()
    for charge in due:
        items.append({
            "kind": "bill",
            "message": f"{charge.name} arrive à échéance le {charge.next_due_date.isoformat()} ({float(charge.amount):.2f} DH).",
        })

    budgets = db.query(Budget).filter(
        Budget.user_id == user.id,
        Budget.month == today.month,
        Budget.year == today.year,
    ).all()
    for budget in budgets:
        spent = db.query(Transaction).filter(
            Transaction.user_id == user.id,
            Transaction.transaction_type == "expense",
            Transaction.category == budget.category,
        ).all()
        total = sum(
            float(item.amount)
            for item in spent
            if item.transaction_date.month == today.month and item.transaction_date.year == today.year
        )
        if total > float(budget.limit_amount):
            items.append({
                "kind": "budget",
                "message": f"Budget {budget.category} dépassé : {total:.2f} DH pour une limite de {float(budget.limit_amount):.2f} DH.",
            })

    return {"notifications": items}

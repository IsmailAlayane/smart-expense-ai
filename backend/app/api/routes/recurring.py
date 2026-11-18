from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.recurring_expense import RecurringExpense
from app.models.transaction import Transaction
from app.models.users import User


router = APIRouter()


class RecurringCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    category: str
    amount: float = Field(gt=0)
    next_due_date: date


class RecurringUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    category: str | None = None
    amount: float | None = Field(default=None, gt=0)
    frequency: str | None = None
    next_due_date: date | None = None
    status: str | None = None


class RecurringResponse(RecurringCreate):
    id: int
    frequency: str
    status: str

    model_config = {"from_attributes": True}


def _next_month(value: date) -> date:
    month = value.month + 1
    year = value.year + (1 if month == 13 else 0)
    month = 1 if month == 13 else month
    return date(year, month, min(value.day, 28))


@router.get("/", response_model=list[RecurringResponse])
def list_recurring(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    return db.query(RecurringExpense).filter(
        RecurringExpense.user_id == user.id
    ).order_by(RecurringExpense.next_due_date).all()


@router.post("/", response_model=RecurringResponse, status_code=201)
def create_recurring(
    data: RecurringCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    item = RecurringExpense(**data.model_dump(), user_id=user.id)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/{item_id}", response_model=RecurringResponse)
def update_recurring(
    item_id: int,
    data: RecurringUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    item = db.query(RecurringExpense).filter(
        RecurringExpense.id == item_id,
        RecurringExpense.user_id == user.id
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Charge récurrente introuvable")

    update_dict = data.model_dump(exclude_unset=True)
    for field, value in update_dict.items():
        setattr(item, field, value)

    db.commit()
    db.refresh(item)
    return item


@router.post("/{item_id}/confirm", status_code=201)
def confirm_payment(
    item_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    item = db.query(RecurringExpense).filter(
        RecurringExpense.id == item_id,
        RecurringExpense.user_id == user.id
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Charge récurrente introuvable")

    period_start = date(item.next_due_date.year, item.next_due_date.month, 1)
    period_end = _next_month(period_start)
    existing = db.query(Transaction).filter(
        Transaction.user_id == user.id,
        Transaction.recurring_expense_id == item.id,
        Transaction.transaction_date >= period_start,
        Transaction.transaction_date < period_end,
    ).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="Cette échéance a déjà été confirmée. Elle n'est pas comptée une seconde fois."
        )

    transaction = Transaction(
        user_id=user.id,
        amount=item.amount,
        category=item.category,
        description=item.name,
        transaction_type="expense",
        currency="MAD",
        transaction_date=item.next_due_date,
        source="recurring",
        recurring_expense_id=item.id,
    )
    item.next_due_date = _next_month(item.next_due_date)
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return {"transaction_id": transaction.id, "next_due_date": item.next_due_date.isoformat()}


@router.delete("/{item_id}")
def delete_recurring(
    item_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    item = db.query(RecurringExpense).filter(
        RecurringExpense.id == item_id,
        RecurringExpense.user_id == user.id
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Charge récurrente introuvable")
    db.delete(item)
    db.commit()
    return {"message": "Charge supprimée"}

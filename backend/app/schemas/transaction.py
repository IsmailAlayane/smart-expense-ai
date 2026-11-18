from pydantic import BaseModel, ConfigDict, Field
from datetime import date
from decimal import Decimal


class TransactionCreate(BaseModel):

    amount: Decimal = Field(gt=0)

    category: str

    description: str | None = None

    transaction_type: str

    currency: str = "MAD"

    transaction_date: date

    source: str = "manual"


class TransactionUpdate(BaseModel):

    amount: Decimal | None = Field(default=None, gt=0)

    category: str | None = None

    description: str | None = None

    transaction_type: str | None = None

    transaction_date: date | None = None


class TransactionResponse(TransactionCreate):

    id: int

    user_id: int

    recurring_expense_id: int | None = None

    model_config = ConfigDict(from_attributes=True)
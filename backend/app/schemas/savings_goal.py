from pydantic import BaseModel, ConfigDict, Field
from datetime import date


class SavingsGoalCreate(BaseModel):

    title: str

    target_amount: float = Field(gt=0)

    current_amount: float = Field(default=0, ge=0)

    currency: str = "MAD"

    deadline: date | None = None

    priority: int = Field(default=1, ge=1, le=5)


class SavingsGoalUpdate(BaseModel):

    title: str | None = None

    target_amount: float | None = Field(default=None, gt=0)

    current_amount: float | None = Field(default=None, ge=0)

    currency: str | None = None

    deadline: date | None = None

    priority: int | None = Field(default=None, ge=1, le=5)


class SavingsGoalResponse(SavingsGoalCreate):

    id: int

    user_id: int

    model_config = ConfigDict(from_attributes=True)

from pydantic import BaseModel, ConfigDict, Field


class BudgetCreate(BaseModel):

    category: str

    limit_amount: float = Field(gt=0)

    currency: str = "MAD"

    month: int = Field(ge=1, le=12)

    year: int = Field(ge=2020, le=2100)


class BudgetUpdate(BaseModel):

    category: str | None = None

    limit_amount: float | None = Field(default=None, gt=0)

    currency: str | None = None

    month: int | None = Field(default=None, ge=1, le=12)

    year: int | None = Field(default=None, ge=2020, le=2100)


class BudgetResponse(BudgetCreate):

    id: int

    user_id: int

    model_config = ConfigDict(from_attributes=True)
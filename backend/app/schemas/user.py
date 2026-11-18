from decimal import Decimal

from pydantic import BaseModel, EmailStr, ConfigDict, Field


class UserCreate(BaseModel):

    name: str = Field(min_length=2, max_length=100)

    email: EmailStr

    password: str = Field(min_length=8, max_length=128)


class UserLogin(BaseModel):

    email: EmailStr

    password: str


class UserResponse(BaseModel):

    id: int

    name: str

    email: EmailStr

    currency: str = "MAD"

    monthly_income: Decimal = 0

    other_income: Decimal = 0

    initial_savings: Decimal = 0

    declared_variable_spend: Decimal = 0

    model_config = ConfigDict(from_attributes=True)


class ProfileUpdate(BaseModel):

    name: str | None = Field(default=None, min_length=2, max_length=100)

    currency: str | None = Field(default=None, min_length=3, max_length=3)

    monthly_income: Decimal | None = Field(default=None, ge=0)

    other_income: Decimal | None = Field(default=None, ge=0)

    initial_savings: Decimal | None = Field(default=None, ge=0)

    declared_variable_spend: Decimal | None = Field(default=None, ge=0)


class TokenResponse(BaseModel):

    access_token: str

    token_type: str = "bearer"
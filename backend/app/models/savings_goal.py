from sqlalchemy import (
    Integer, String, ForeignKey, Numeric, Date
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from datetime import date

from app.db.base import Base


class SavingsGoal(Base):

    __tablename__ = "savings_goals"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    title: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    target_amount: Mapped[float] = mapped_column(
        Numeric(12, 2),
        nullable=False
    )

    current_amount: Mapped[float] = mapped_column(
        Numeric(12, 2),
        default=0,
        nullable=False
    )

    currency: Mapped[str] = mapped_column(
        String(3),
        default="MAD",
        nullable=False
    )

    deadline: Mapped[date | None] = mapped_column(
        Date,
        nullable=True
    )

    priority: Mapped[int] = mapped_column(
        Integer,
        default=1,
        server_default="1",
        nullable=False
    )

    user = relationship(
        "User",
        back_populates="savings_goals"
    )
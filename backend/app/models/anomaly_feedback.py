from decimal import Decimal

from sqlalchemy import ForeignKey, Integer, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class AnomalyFeedback(Base):

    __tablename__ = "anomaly_feedback"
    __table_args__ = (
        UniqueConstraint("transaction_id", name="uq_anomaly_transaction"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    transaction_id: Mapped[int] = mapped_column(
        ForeignKey("transactions.id", ondelete="CASCADE"),
        nullable=False
    )

    score: Mapped[Decimal] = mapped_column(Numeric(12, 4), nullable=False)

    reason: Mapped[str] = mapped_column(String(400), nullable=False)

    feedback: Mapped[str] = mapped_column(
        String(20),
        default="pending",
        server_default="pending",
        nullable=False
    )

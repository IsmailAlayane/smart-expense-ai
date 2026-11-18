"""Load the three demo scenarios. These rows are not the model training set."""

from datetime import date
from decimal import Decimal

from app.core.security import hash_password
from app.db.base import Base
from app.db.ensure_schema import ensure_schema
from app.db.session import SessionLocal, engine
from app.models.recurring_expense import RecurringExpense
from app.models.savings_goal import SavingsGoal
from app.models.transaction import Transaction
from app.models.users import User
from app import models  # noqa: F401


def seed() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_schema(engine)
    db = SessionLocal()
    email = "demo.plan@example.com"
    user = db.query(User).filter(User.email == email).first()
    if user is None:
        user = User(
            name="Ismail Demo",
            email=email,
            password_hash=hash_password("secret123"),
        )
        db.add(user)
        db.flush()

    user.currency = "MAD"
    user.monthly_income = Decimal("8000")
    user.other_income = Decimal("0")
    user.initial_savings = Decimal("10000")
    user.declared_variable_spend = Decimal("2500")

    if not db.query(Transaction).filter(Transaction.user_id == user.id, Transaction.source == "synthetic").first():
        samples = [
            (date(2026, 6, 2), "450", "expense", "Alimentation", "Courses"),
            (date(2026, 7, 3), "520", "expense", "Alimentation", "Courses"),
            (date(2026, 8, 4), "480", "expense", "Alimentation", "Courses"),
            (date(2026, 9, 5), "610", "expense", "Alimentation", "Courses"),
            (date(2026, 10, 6), "500", "expense", "Alimentation", "Courses"),
            (date(2026, 10, 8), "1800", "expense", "Loisirs", "Week-end"),
            (date(2026, 6, 1), "8000", "income", "Salaire", "Salaire"),
            (date(2026, 7, 1), "8000", "income", "Salaire", "Salaire"),
            (date(2026, 8, 1), "8000", "income", "Salaire", "Salaire"),
            (date(2026, 9, 1), "8000", "income", "Salaire", "Salaire"),
            (date(2026, 10, 1), "8000", "income", "Salaire", "Salaire"),
        ]
        for when, amount, kind, category, description in samples:
            db.add(Transaction(
                user_id=user.id,
                amount=Decimal(amount),
                category=category,
                description=description,
                transaction_type=kind,
                currency="MAD",
                transaction_date=when,
                source="synthetic",
            ))

    if not db.query(RecurringExpense).filter(RecurringExpense.user_id == user.id).first():
        db.add(RecurringExpense(
            user_id=user.id,
            name="Loyer",
            category="Logement",
            amount=Decimal("3000"),
            next_due_date=date(2026, 11, 5),
        ))

    if not db.query(SavingsGoal).filter(SavingsGoal.user_id == user.id).first():
        db.add(SavingsGoal(
            user_id=user.id,
            title="Voiture",
            target_amount=Decimal("60000"),
            current_amount=Decimal("10000"),
            currency="MAD",
            deadline=date(2028, 5, 1),
            priority=1,
        ))

    nouveau_email = "demo.nouveau@example.com"
    nouveau = db.query(User).filter(User.email == nouveau_email).first()
    if nouveau is None:
        nouveau = User(
            name="Nouveau",
            email=nouveau_email,
            password_hash=hash_password("secret123"),
        )
        db.add(nouveau)
        db.flush()
    nouveau.currency = "MAD"
    nouveau.monthly_income = Decimal("7000")
    nouveau.other_income = Decimal("0")
    nouveau.initial_savings = Decimal("1500")
    nouveau.declared_variable_spend = Decimal("1800")

    choc_email = "demo.choc@example.com"
    choc = db.query(User).filter(User.email == choc_email).first()
    if choc is None:
        choc = User(
            name="Choc",
            email=choc_email,
            password_hash=hash_password("secret123"),
        )
        db.add(choc)
        db.flush()
    choc.currency = "MAD"
    choc.monthly_income = Decimal("7500")
    choc.other_income = Decimal("0")
    choc.initial_savings = Decimal("4000")
    choc.declared_variable_spend = Decimal("2000")
    if not db.query(Transaction).filter(Transaction.user_id == choc.id, Transaction.source == "synthetic").first():
        shock = [
            (date(2026, 6, 4), "420", "expense", "Alimentation", "Courses"),
            (date(2026, 7, 4), "460", "expense", "Alimentation", "Courses"),
            (date(2026, 8, 4), "440", "expense", "Alimentation", "Courses"),
            (date(2026, 9, 4), "500", "expense", "Alimentation", "Courses"),
            (date(2026, 10, 4), "480", "expense", "Alimentation", "Courses"),
            (date(2026, 10, 18), "4200", "expense", "Loisirs", "Depense soudaine"),
        ]
        for when, amount, kind, category, description in shock:
            db.add(Transaction(
                user_id=choc.id,
                amount=Decimal(amount),
                category=category,
                description=description,
                transaction_type=kind,
                currency="MAD",
                transaction_date=when,
                source="synthetic",
            ))

    due = date.today()
    if not db.query(RecurringExpense).filter(
        RecurringExpense.user_id == user.id,
        RecurringExpense.name == "Internet",
    ).first():
        db.add(RecurringExpense(
            user_id=user.id,
            name="Internet",
            category="Factures",
            amount=Decimal("250"),
            next_due_date=due,
        ))

    db.commit()
    print("Demos: demo.nouveau@example.com, demo.plan@example.com, demo.choc@example.com / secret123")


if __name__ == "__main__":
    seed()

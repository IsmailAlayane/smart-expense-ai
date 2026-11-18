from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


COLUMN_PATCHES = {
    "users": {
        "currency": "VARCHAR(3) NOT NULL DEFAULT 'MAD'",
        "monthly_income": "NUMERIC(12,2) NOT NULL DEFAULT 0",
        "other_income": "NUMERIC(12,2) NOT NULL DEFAULT 0",
        "initial_savings": "NUMERIC(12,2) NOT NULL DEFAULT 0",
        "declared_variable_spend": "NUMERIC(12,2) NOT NULL DEFAULT 0",
    },
    "transactions": {
        "source": "VARCHAR(20) NOT NULL DEFAULT 'manual'",
        "recurring_expense_id": "INTEGER",
    },
    "savings_goals": {
        "priority": "INTEGER NOT NULL DEFAULT 1",
    },
}


def ensure_schema(engine: Engine) -> None:
    """Add missing columns. Inspection happens before any lock is taken."""

    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    statements: list[str] = []

    for table, columns in COLUMN_PATCHES.items():
        if table not in tables:
            continue
        existing = {column["name"] for column in inspector.get_columns(table)}
        for name, definition in columns.items():
            if name not in existing:
                statements.append(f"ALTER TABLE {table} ADD COLUMN {name} {definition}")

    if "transactions" in tables:
        statements.append(
            "CREATE INDEX IF NOT EXISTS ix_transactions_user_date "
            "ON transactions (user_id, transaction_date)"
        )
        statements.append(
            "CREATE INDEX IF NOT EXISTS ix_transactions_user_category "
            "ON transactions (user_id, category)"
        )

    if not statements:
        return

    with engine.begin() as connection:
        for statement in statements:
            connection.execute(text(statement))

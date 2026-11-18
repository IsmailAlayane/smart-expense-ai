"""Non-destructive schema sync for the existing database."""

revision = "20261106_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    from app import models  # noqa: F401
    from app.db.base import Base
    from app.db.ensure_schema import ensure_schema
    from app.db.session import engine

    Base.metadata.create_all(bind=engine)
    ensure_schema(engine)


def downgrade():
    pass

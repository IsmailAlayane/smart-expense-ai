from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.base import Base
from app.db.ensure_schema import ensure_schema
from app.db.migrate import upgrade_database
from app.db.session import engine
# Importer les modèles pour enregistrer les tables
from app import models

from app.api.routes import (
    auth,
    transactions,
    budgets,
    savings,
    ml,
    recurring,
    planning,
    anomalies,
    notifications,
    assistant,
)


@asynccontextmanager
async def lifespan(app: FastAPI):

    # Création des tables pour le développement initial
    upgrade_database()
    Base.metadata.create_all(bind=engine)
    ensure_schema(engine)

    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Smart Expense AI - Personal Finance Management API",
    version="1.0.0",
    lifespan=lifespan
)


# Autoriser le Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Enregistrement des routes
app.include_router(
    auth.router,
    prefix="/api/v1/auth",
    tags=["Authentication"]
)

app.include_router(
    transactions.router,
    prefix="/api/v1/transactions",
    tags=["Transactions"]
)

app.include_router(
    budgets.router,
    prefix="/api/v1/budgets",
    tags=["Budgets"]
)

app.include_router(
    savings.router,
    prefix="/api/v1/savings",
    tags=["Savings Goals"]
)

app.include_router(
    ml.router,
    prefix="/api/v1/ml",
    tags=["Machine Learning"]
)

app.include_router(
    recurring.router,
    prefix="/api/v1/recurring",
    tags=["Recurring Expenses"]
)

app.include_router(
    planning.router,
    prefix="/api/v1",
    tags=["Planning"]
)

app.include_router(
    anomalies.router,
    prefix="/api/v1",
    tags=["Anomalies"]
)

app.include_router(
    notifications.router,
    prefix="/api/v1",
    tags=["Notifications"]
)

app.include_router(
    assistant.router,
    prefix="/api/v1/assistant",
    tags=["Assistant IA"]
)


@app.get("/")
def root():

    return {
        "message": "Welcome to Smart Expense AI API",
        "status": "running"
    }


@app.get("/health")
def health():

    return {
        "status": "healthy"
    }
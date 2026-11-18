from fastapi.testclient import TestClient

from app.db.session import SessionLocal
from app.main import app
from app.models.transaction import Transaction
from app.models.users import User


client = TestClient(app)


def _token(email: str) -> str:
    client.post("/api/v1/auth/register", json={
        "name": email.split("@")[0],
        "email": email,
        "password": "secret123",
    })
    response = client.post("/api/v1/auth/login", json={
        "email": email,
        "password": "secret123",
    })
    assert response.status_code == 200
    return response.json()["access_token"]


def test_user_cannot_read_another_users_transaction():
    token_a = _token("isolation.a@example.com")
    token_b = _token("isolation.b@example.com")
    created = client.post(
        "/api/v1/transactions/",
        headers={"Authorization": f"Bearer {token_a}"},
        json={
            "amount": 42,
            "category": "Test",
            "description": "prive",
            "transaction_type": "expense",
            "transaction_date": "2026-10-01",
            "currency": "MAD",
        },
    )
    assert created.status_code == 201
    transaction_id = created.json()["id"]

    listed = client.get("/api/v1/transactions/", headers={"Authorization": f"Bearer {token_b}"})
    assert listed.status_code == 200
    assert all(item["id"] != transaction_id for item in listed.json())

    denied_update = client.put(
        f"/api/v1/transactions/{transaction_id}",
        headers={"Authorization": f"Bearer {token_b}"},
        json={"amount": 1, "category": "Test", "description": "x", "transaction_type": "expense", "transaction_date": "2026-10-02"},
    )
    denied_delete = client.delete(
        f"/api/v1/transactions/{transaction_id}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert denied_update.status_code == 404
    assert denied_delete.status_code == 404

    db = SessionLocal()
    users = db.query(User).filter(User.email.in_(["isolation.a@example.com", "isolation.b@example.com"])).all()
    user_ids = [item.id for item in users]
    if user_ids:
        db.query(Transaction).filter(Transaction.user_id.in_(user_ids)).delete(synchronize_session=False)
        db.query(User).filter(User.id.in_(user_ids)).delete(synchronize_session=False)
    db.commit()
    db.close()

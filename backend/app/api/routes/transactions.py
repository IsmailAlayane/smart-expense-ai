from datetime import date

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.transaction import Transaction
from app.models.users import User
from app.schemas.transaction import (
    TransactionCreate,
    TransactionResponse,
    TransactionUpdate,
)
from app.services.import_csv import suggest_mapping, validate_import_rows
import csv
import io


router = APIRouter()
MAX_CSV_BYTES = 1_000_000


def _owned_transaction(db: Session, user: User, transaction_id: int) -> Transaction:
    transaction = db.query(Transaction).filter(
        Transaction.id == transaction_id,
        Transaction.user_id == user.id
    ).first()
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return transaction


@router.post("/", response_model=TransactionResponse, status_code=201)
def create_transaction(
    data: TransactionCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    if data.transaction_type not in ["income", "expense"]:
        raise HTTPException(status_code=400, detail="Type must be income or expense")
    if data.source not in ["manual", "csv", "synthetic", "recurring"]:
        raise HTTPException(status_code=400, detail="Invalid source")

    transaction = Transaction(**data.model_dump(), user_id=user.id)
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction


@router.get("/", response_model=list[TransactionResponse])
def get_transactions(
    transaction_type: str | None = None,
    category: str | None = None,
    search: str | None = None,
    month: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    query = db.query(Transaction).filter(Transaction.user_id == user.id)
    if transaction_type:
        query = query.filter(Transaction.transaction_type == transaction_type)
    if category:
        query = query.filter(Transaction.category == category)
    if search:
        query = query.filter(Transaction.description.ilike(f"%{search}%"))
    if month:
        year, month_number = [int(part) for part in month.split("-")]
        query = query.filter(
            Transaction.transaction_date >= date(year, month_number, 1)
        )
        if month_number == 12:
            end = date(year + 1, 1, 1)
        else:
            end = date(year, month_number + 1, 1)
        query = query.filter(Transaction.transaction_date < end)

    return query.order_by(Transaction.transaction_date.desc()).all()


@router.put("/{transaction_id}", response_model=TransactionResponse)
def update_transaction(
    transaction_id: int,
    data: TransactionUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    transaction = _owned_transaction(db, user, transaction_id)
    changes = data.model_dump(exclude_unset=True)
    if "transaction_type" in changes and changes["transaction_type"] not in ["income", "expense"]:
        raise HTTPException(status_code=400, detail="Type must be income or expense")

    for field, value in changes.items():
        setattr(transaction, field, value)

    db.commit()
    db.refresh(transaction)
    return transaction


@router.delete("/{transaction_id}")
def delete_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    transaction = _owned_transaction(db, user, transaction_id)
    db.delete(transaction)
    db.commit()
    return {"message": "Transaction deleted successfully"}


@router.post("/import/preview")
async def preview_import(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user)
):

    payload = await file.read()
    if len(payload) > MAX_CSV_BYTES:
        raise HTTPException(status_code=400, detail="Le fichier dépasse 1 Mo.")

    try:
        text = payload.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            text = payload.decode("latin-1")
        except UnicodeDecodeError:
            raise HTTPException(status_code=400, detail="Encodage non supporté. Utilise UTF-8 ou Latin-1.")

    # Détection automatique du séparateur (; ou ,)
    first_line = text.split("\n", 1)[0] if text else ""
    delimiter = ";" if ";" in first_line and first_line.count(";") >= first_line.count(",") else ","

    reader = csv.DictReader(io.StringIO(text), delimiter=delimiter)
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="Le fichier CSV n'a pas d'en-têtes valides.")

    rows = []
    for index, row in enumerate(reader):
        if index >= 500:
            break
        cleaned_row = {str(k).strip(): str(v).strip() for k, v in row.items() if k is not None}
        if any(cleaned_row.values()):
            rows.append(cleaned_row)

    suggested = suggest_mapping(list(reader.fieldnames))
    return {
        "headers": [h.strip() for h in reader.fieldnames if h],
        "suggested_mapping": suggested,
        "mapping": suggested,
        "sample": rows[:5],
        "rows": rows,
    }


@router.post("/import/commit")
def commit_import(
    payload: dict,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    mapping = payload.get("mapping") or {}
    rows = payload.get("rows") or []

    if not rows:
        raise HTTPException(status_code=400, detail="Aucune ligne de transaction à importer.")

    # Si le mapping est incomplet, le compléter avec suggest_mapping
    headers = list(rows[0].keys())
    auto_map = suggest_mapping(headers)
    for k, v in auto_map.items():
        if k not in mapping or not mapping[k]:
            mapping[k] = v

    accepted, errors = validate_import_rows(rows, mapping)
    if not accepted:
        err_msg = errors[0].get("message", "Données invalides") if errors else "Aucune transaction valide"
        raise HTTPException(status_code=400, detail=f"Échec de l'import : {err_msg}")

    created = []
    for item in accepted:
        transaction = Transaction(**item, user_id=user.id)
        db.add(transaction)
        created.append(transaction)

    db.commit()
    return {"imported": len(created), "errors_count": len(errors)}

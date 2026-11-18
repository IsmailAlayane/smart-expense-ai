from datetime import date, datetime
from decimal import Decimal


MAX_ROWS = 500


def _clean(value) -> str:
    return str(value or "").strip()


def parse_amount(value) -> Decimal | None:
    raw = (
        _clean(value)
        .replace("DH", "")
        .replace("MAD", "")
        .replace("dh", "")
        .replace("mad", "")
        .replace(" ", "")
    )
    if not raw:
        return None
    is_negative = raw.startswith("-")
    if is_negative:
        raw = raw[1:]
    if raw.count(",") == 1 and "." not in raw:
        raw = raw.replace(",", ".")
    else:
        raw = raw.replace(",", "")
    try:
        amount = Decimal(raw)
    except Exception:
        return None
    if amount <= 0:
        return None
    return -amount if is_negative else amount


def parse_type(value) -> str | None:
    raw = _clean(value).lower()
    if raw in {"income", "revenu", "revenus", "entrée", "entree", "credit", "crédit"}:
        return "income"
    if raw in {"expense", "depense", "dépense", "dépenses", "depenses", "debit", "débit"}:
        return "expense"
    return None


def parse_date(value) -> date | None:
    raw = _clean(value)
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%Y/%m/%d", "%d.%m.%Y", "%Y.%m.%d"):
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


def suggest_mapping(headers: list[str]) -> dict[str, str]:
    aliases = {
        "transaction_date": {
            "date", "transaction_date", "jour", "date_operation", "date operation",
            "date transaction", "date_valeur", "date valeur"
        },
        "amount": {
            "amount", "montant", "value", "valeur", "debit", "prix",
            "montant dh", "montant (mad)", "montant (dh)", "montant mad"
        },
        "transaction_type": {
            "type", "transaction_type", "nature", "sens", "mouvement", "operation"
        },
        "category": {
            "category", "categorie", "catégorie", "rubrique", "poste", "type_depense"
        },
        "description": {
            "description", "libelle", "libellé", "note", "designation", "détail", "detail", "titre"
        },
    }
    normalized = {header.strip().lower().replace("_", " "): header for header in headers}
    mapping = {}
    for field, names in aliases.items():
        for name in names:
            name_norm = name.replace("_", " ")
            if name_norm in normalized:
                mapping[field] = normalized[name_norm]
                break
            for h in headers:
                if h.strip().lower() == name:
                    mapping[field] = h
                    break
            if field in mapping:
                break
    return mapping


def validate_import_rows(rows: list[dict], mapping: dict[str, str]) -> tuple[list[dict], list[dict]]:
    if len(rows) > MAX_ROWS:
        return [], [{"row": 0, "message": f"Maximum {MAX_ROWS} lignes autorisées."}]

    if not mapping.get("transaction_date") or not mapping.get("amount"):
        missing = []
        if not mapping.get("transaction_date"):
            missing.append("date")
        if not mapping.get("amount"):
            missing.append("montant")
        return [], [{"row": 0, "message": f"Colonnes obligatoires manquantes : {', '.join(missing)}"}]

    accepted = []
    errors = []
    for index, row in enumerate(rows, start=1):
        if not any(str(v).strip() for v in row.values() if v is not None):
            continue

        date_col = mapping.get("transaction_date")
        parsed_date = parse_date(row.get(date_col)) if date_col else None

        amt_col = mapping.get("amount")
        amount = parse_amount(row.get(amt_col)) if amt_col else None

        type_col = mapping.get("transaction_type")
        kind = parse_type(row.get(type_col)) if type_col else None

        if kind is None and amount is not None:
            if amount < 0:
                kind = "expense"
                amount = abs(amount)
            else:
                kind = "expense"
        elif amount is not None and amount < 0:
            amount = abs(amount)

        cat_col = mapping.get("category")
        category = _clean(row.get(cat_col)) if cat_col else "Autre"
        if not category:
            category = "Autre"

        desc_col = mapping.get("description")
        description = _clean(row.get(desc_col)) if desc_col else ""

        row_errors = []
        if parsed_date is None:
            row_errors.append("date invalide")
        if amount is None or amount <= 0:
            row_errors.append("montant invalide")

        if row_errors:
            errors.append({"row": index, "message": ", ".join(row_errors)})
            continue

        accepted.append({
            "transaction_date": parsed_date,
            "amount": amount,
            "transaction_type": kind or "expense",
            "category": category,
            "description": description or None,
            "currency": "MAD",
            "source": "csv",
        })

    return accepted, errors

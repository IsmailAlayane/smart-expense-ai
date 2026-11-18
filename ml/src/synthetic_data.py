"""Reproducible synthetic MAD profiles. Never mixed into the public dataset evaluation."""

import csv
import random
from datetime import date
from pathlib import Path


SEED = 42

PROFILES = [
    {"name": "etudiant", "income": 2500, "rent": 700, "spend": {"Alimentation": 550, "Transport": 180, "Loisirs": 120}},
    {"name": "salarie", "income": 8000, "rent": 3000, "spend": {"Alimentation": 1200, "Transport": 400, "Loisirs": 500, "Factures": 350}},
    {"name": "revenus_variables", "income": 6000, "rent": 2200, "spend": {"Alimentation": 900, "Transport": 300, "Loisirs": 250}, "income_noise": 0.35},
    {"name": "gros_loisirs", "income": 9000, "rent": 2800, "spend": {"Alimentation": 1000, "Transport": 350, "Loisirs": 1400}},
    {"name": "econome", "income": 7000, "rent": 2000, "spend": {"Alimentation": 700, "Transport": 200, "Loisirs": 80, "Factures": 250}},
    {"name": "jeune_salarie", "income": 6500, "rent": 2400, "spend": {"Alimentation": 900, "Transport": 450, "Loisirs": 300, "Sante": 120}},
    {"name": "famille", "income": 12000, "rent": 4000, "spend": {"Alimentation": 2200, "Transport": 700, "Loisirs": 600, "Factures": 800, "Sante": 200}},
    {"name": "freelance", "income": 7500, "rent": 2500, "spend": {"Alimentation": 1000, "Transport": 200, "Loisirs": 400, "Materiel": 300}, "income_noise": 0.4},
]

NOTES = {
    "Alimentation": "Courses du mois",
    "Transport": "Transports du mois",
    "Loisirs": "Sorties du mois",
    "Factures": "Factures du mois",
    "Sante": "Depenses sante",
    "Materiel": "Petit materiel",
    "Logement": "Loyer",
}


def month_start(year: int, month: int) -> date:
    return date(year, month, 1)


def add_month(value: date, count: int) -> date:
    month = value.month - 1 + count
    year = value.year + month // 12
    month = month % 12 + 1
    return date(year, month, 1)


def generate_transactions(seed: int = SEED, months: int = 18) -> list[dict]:
    rng = random.Random(seed)
    rows = []
    transaction_id = 1
    start = date(2024, 1, 1)

    for profile in PROFILES:
        for index in range(months):
            current = add_month(start, index)
            period = current.strftime("%Y-%m")
            income_noise = profile.get("income_noise", 0.05)
            income = profile["income"] * (1 + rng.uniform(-income_noise, income_noise))
            rows.append(_row(transaction_id, profile["name"], current, round(income, 2), "income", "Salaire", "Salaire", period))
            transaction_id += 1
            rows.append(_row(transaction_id, profile["name"], current.replace(day=3) if False else date(current.year, current.month, 3), profile["rent"], "expense", "Logement", "Loyer", period, recurring=True))
            transaction_id += 1

            for category, base in profile["spend"].items():
                amount = base * (1 + rng.uniform(-0.15, 0.2))
                injected = False
                if profile["name"] == "gros_loisirs" and category == "Loisirs" and index == 12:
                    amount *= 3
                    injected = True
                if profile["name"] == "revenus_variables" and index == 9:
                    income_drop = True
                else:
                    income_drop = False
                rows.append(_row(
                    transaction_id,
                    profile["name"],
                    date(current.year, current.month, min(10 + (transaction_id % 10), 28)),
                    round(amount, 2),
                    "expense",
                    category,
                    NOTES[category],
                    period,
                    injected=injected,
                ))
                transaction_id += 1
            if profile["name"] == "revenus_variables" and index == 9:
                rows[-len(profile["spend"]) - 2]["amount"] = round(profile["income"] * 0.4, 2)

    return rows


def _row(transaction_id, profile, when, amount, kind, category, description, period, recurring=False, injected=False):
    return {
        "transaction_id": transaction_id,
        "user_id": profile,
        "transaction_date": when.isoformat(),
        "amount": amount,
        "transaction_type": kind,
        "category": category,
        "description": description,
        "currency": "MAD",
        "source": "synthetic",
        "period": period,
        "recurring": int(recurring),
        "injected_anomaly": int(injected),
    }


def write_csv(path: Path, rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

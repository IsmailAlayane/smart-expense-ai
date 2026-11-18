from collections import defaultdict
from statistics import median


def _mad(values: list[float], center: float) -> float:
    deviations = [abs(value - center) for value in values]
    return median(deviations) if deviations else 0.0


def detect_anomalies(transactions: list[dict]) -> list[dict]:
    """Robust category threshold. A flag means atypical, never 'useless'."""

    grouped: dict[str, list[dict]] = defaultdict(list)
    for item in transactions:
        if item["transaction_type"] != "expense":
            continue
        grouped[item["category"]].append(item)

    flags = []
    for category, items in grouped.items():
        if len(items) < 4:
            continue
        amounts = [float(item["amount"]) for item in items]
        center = median(amounts)
        spread = _mad(amounts, center) or 1.0
        for item in items:
            amount = float(item["amount"])
            score = abs(amount - center) / (1.4826 * spread)
            if score < 3.5:
                continue
            direction = "au-dessus" if amount > center else "en dessous"
            flags.append({
                "transaction_id": item["id"],
                "category": category,
                "amount": round(amount, 2),
                "score": round(score, 4),
                "reason": (
                    f"Montant atypique {direction} de la médiane {category} "
                    f"({center:.2f} DH)."
                ),
            })
    return flags

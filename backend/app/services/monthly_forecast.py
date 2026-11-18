from collections import defaultdict
from datetime import date
from decimal import Decimal


MIN_HISTORY_MONTHS = 3


def add_months(period: str, count: int) -> str:
    year, month = [int(part) for part in period.split("-")]
    month += count
    year += (month - 1) // 12
    month = (month - 1) % 12 + 1
    return f"{year:04d}-{month:02d}"


def _mean(values: list[float]) -> float:
    return sum(values) / len(values) if values else 0.0


def _walk_forward(values: list[float]) -> tuple[float | None, float | None]:
    if len(values) < 4:
        return None, None

    baseline_errors = []
    weighted_errors = []
    for index in range(3, len(values)):
        history = values[:index]
        actual = values[index]
        baseline = _mean(history[-3:])
        weighted = 0.5 * history[-1] + 0.3 * history[-2] + 0.2 * history[-3]
        baseline_errors.append(abs(baseline - actual))
        weighted_errors.append(abs(weighted - actual))

    return _mean(baseline_errors), _mean(weighted_errors)


def forecast_from_history(
    months: list[dict],
    declared_variable: float = 0,
) -> dict:
    """Forecast next month from closed months only. No target-month spend is used."""

    ordered = sorted(months, key=lambda item: item["period"])
    totals = [float(item["total"]) for item in ordered]
    count = len(totals)
    anchor = ordered[-1]["period"] if ordered else date.today().strftime("%Y-%m")
    next_period = add_months(anchor, 1) if ordered else anchor

    if count == 0:
        predicted = max(float(declared_variable), 0)
        return _result(
            mode="initial",
            period=next_period,
            predicted=predicted,
            baseline=predicted,
            version="declared-v1",
            confidence="low",
            beats_baseline=False,
            by_category=[],
            baseline_mae=None,
            model_mae=None,
        )

    if count < MIN_HISTORY_MONTHS:
        predicted = _mean(totals)
        return _result(
            mode="initial",
            period=next_period,
            predicted=predicted,
            baseline=predicted,
            version="short-history-mean-v1",
            confidence="low",
            beats_baseline=False,
            by_category=_category_baseline(ordered),
            baseline_mae=None,
            model_mae=None,
        )

    baseline = _mean(totals[-3:])
    weighted = 0.5 * totals[-1] + 0.3 * totals[-2] + 0.2 * totals[-3]
    baseline_mae, model_mae = _walk_forward(totals)
    use_weighted = (
        model_mae is not None
        and baseline_mae is not None
        and model_mae < baseline_mae
    )
    predicted = weighted if use_weighted else baseline

    return _result(
        mode="personalized",
        period=next_period,
        predicted=max(predicted, 0),
        baseline=max(baseline, 0),
        version="weighted-lag-v1" if use_weighted else "baseline-mean3-v1",
        confidence="high" if count >= 12 else "medium",
        beats_baseline=use_weighted,
        by_category=_category_baseline(ordered),
        baseline_mae=baseline_mae,
        model_mae=model_mae,
    )


def aggregate_months(transactions: list) -> list[dict]:
    buckets: dict[str, dict] = defaultdict(lambda: {"total": Decimal("0"), "categories": defaultdict(lambda: Decimal("0"))})

    for item in transactions:
        if item.transaction_type != "expense":
            continue
        period = item.transaction_date.strftime("%Y-%m")
        amount = Decimal(str(item.amount))
        buckets[period]["total"] += amount
        buckets[period]["categories"][item.category] += amount

    months = []
    for period in sorted(buckets):
        bucket = buckets[period]
        months.append({
            "period": period,
            "total": float(bucket["total"]),
            "categories": {name: float(value) for name, value in bucket["categories"].items()},
        })
    return months


def _category_baseline(months: list[dict]) -> list[dict]:
    names = set()
    for month in months:
        names.update(month.get("categories", {}))

    recent = months[-3:]
    forecasts = []
    for name in sorted(names):
        series = [month.get("categories", {}).get(name, 0) for month in recent]
        forecasts.append({
            "category": name,
            "predicted_amount": round(_mean(series), 2),
            "method": "baseline-mean3-v1",
        })
    return forecasts


def _result(**kwargs) -> dict:
    return {
        "mode": kwargs["mode"],
        "label": "Estimation initiale" if kwargs["mode"] == "initial" else "Prévision personnalisée",
        "period": kwargs["period"],
        "predicted_total": round(float(kwargs["predicted"]), 2),
        "baseline_total": round(float(kwargs["baseline"]), 2),
        "model_version": kwargs["version"],
        "confidence": kwargs["confidence"],
        "beats_baseline": kwargs["beats_baseline"],
        "by_category": kwargs["by_category"],
        "baseline_mae": None if kwargs["baseline_mae"] is None else round(kwargs["baseline_mae"], 2),
        "model_mae": None if kwargs["model_mae"] is None else round(kwargs["model_mae"], 2),
        "currency": "MAD",
    }

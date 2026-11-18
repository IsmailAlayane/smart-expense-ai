from app.services.import_csv import validate_import_rows
from app.services.monthly_forecast import forecast_from_history


def test_invalid_csv_is_rejected_without_partial_rows():
    rows = [
        {"date": "2026-01-01", "amount": "10", "type": "expense", "category": "Food"},
        {"date": "bad", "amount": "-5", "type": "unknown", "category": ""},
    ]
    mapping = {
        "transaction_date": "date",
        "amount": "amount",
        "transaction_type": "type",
        "category": "category",
    }
    accepted, errors = validate_import_rows(rows, mapping)
    assert errors
    assert len(accepted) == 1


def test_forecast_ignores_future_and_uses_initial_label_when_history_is_short():
    result = forecast_from_history(
        [{"period": "2026-01", "total": 100, "categories": {"Food": 100}}],
        declared_variable=0,
    )
    assert result["mode"] == "initial"
    assert result["label"] == "Estimation initiale"
    assert result["predicted_total"] == 100


def test_forecast_with_enough_history_is_personalized():
    months = [
        {"period": f"2026-{index:02d}", "total": 1000 + index * 10, "categories": {"Food": 400}}
        for index in range(1, 7)
    ]
    result = forecast_from_history(months)
    assert result["mode"] == "personalized"
    assert result["model_version"] in {"baseline-mean3-v1", "weighted-lag-v1"}
    assert result["period"] == "2026-07"
    assert "by_category" in result

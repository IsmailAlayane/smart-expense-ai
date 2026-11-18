from decimal import Decimal

import pytest

from app.services.planning import build_savings_plan, months_needed, required_monthly_savings


def test_reference_car_plan():
    plan = build_savings_plan(
        income=8000,
        fixed_charges=3000,
        variable_spend=2500,
        current_savings=10000,
        target_price=60000,
        desired_months=18,
    )

    assert plan["estimated_monthly_savings"] == Decimal("2500.00")
    assert plan["remaining_to_fund"] == Decimal("50000.00")
    assert plan["required_monthly_savings"] == Decimal("2777.78")
    assert plan["monthly_gap"] == Decimal("277.78")
    assert plan["status"] == "insufficient"
    assert plan["scenarios"][0]["months"] == 20
    assert plan["scenarios"][1]["months"] == 18
    assert plan["scenarios"][1]["monthly_savings"] == Decimal("2777.78")
    assert plan["scenarios"][2]["months"] == 24
    assert plan["scenarios"][2]["monthly_savings"] == Decimal("2083.33")


def test_goal_already_reached():
    plan = build_savings_plan(8000, 3000, 2500, 60000, 60000, 18)
    assert plan["status"] == "already_reached"
    assert plan["scenarios"][0]["months"] == 0


def test_unreachable_when_savings_are_not_positive():
    plan = build_savings_plan(4000, 3000, 2500, 0, 10000, 12)
    assert plan["status"] == "unreachable"
    assert plan["scenarios"][0]["months"] is None


def test_months_must_be_positive():
    with pytest.raises(ValueError):
        required_monthly_savings(1000, 0)


def test_months_needed_guards_division_by_zero():
    assert months_needed(1000, 0) is None

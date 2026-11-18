from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP
from math import ceil


MONEY = Decimal("0.01")


def money(value) -> Decimal:
    return Decimal(str(value)).quantize(MONEY, rounding=ROUND_HALF_UP)


def estimated_monthly_savings(income, fixed_charges, variable_spend) -> Decimal:
    return money(income) - money(fixed_charges) - money(variable_spend)


def remaining_to_fund(target_price, current_savings) -> Decimal:
    return money(target_price) - money(current_savings)


def required_monthly_savings(remaining, months: int) -> Decimal:
    if months <= 0:
        raise ValueError("Months must be positive")
    if remaining <= 0:
        return money(0)
    return money(Decimal(remaining) / Decimal(months))


def months_needed(remaining, monthly_savings) -> int | None:
    remaining = money(remaining)
    monthly_savings = money(monthly_savings)
    if remaining <= 0:
        return 0
    if monthly_savings <= 0:
        return None
    return int(ceil(remaining / monthly_savings))


def build_savings_plan(
    income,
    fixed_charges,
    variable_spend,
    current_savings,
    target_price,
    desired_months: int,
    longer_months: int = 24,
) -> dict:
    estimated = estimated_monthly_savings(income, fixed_charges, variable_spend)
    remaining = remaining_to_fund(target_price, current_savings)
    required = required_monthly_savings(remaining, desired_months)
    gap = money(required - estimated)

    if remaining <= 0:
        status = "already_reached"
        message = "Objectif déjà atteint."
    elif estimated <= 0:
        status = "unreachable"
        message = (
            "Objectif inatteignable : l'épargne mensuelle estimée est nulle ou négative."
        )
    elif gap > 0:
        status = "insufficient"
        message = (
            f"Le plan demande {required} DH/mois, soit {gap} DH de plus que l'épargne estimée."
        )
    else:
        status = "sufficient"
        message = "L'épargne estimée couvre le délai souhaité."

    stretch_months = longer_months if longer_months > desired_months else desired_months + 6
    stretch_monthly = required_monthly_savings(remaining, stretch_months)

    return {
        "estimated_monthly_savings": estimated,
        "remaining_to_fund": remaining,
        "required_monthly_savings": required,
        "monthly_gap": gap,
        "desired_months": desired_months,
        "status": status,
        "message": message,
        "scenarios": [
            {
                "id": "A",
                "name": "Habitudes inchangées",
                "monthly_savings": estimated,
                "months": months_needed(remaining, estimated),
            },
            {
                "id": "B",
                "name": "Dépenses réduites",
                "monthly_savings": required,
                "months": desired_months if remaining > 0 else 0,
            },
            {
                "id": "C",
                "name": "Délai plus long",
                "monthly_savings": stretch_monthly,
                "months": 0 if remaining <= 0 else stretch_months,
            },
        ],
    }

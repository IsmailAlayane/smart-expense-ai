
import pandas as pd


def generate_recommendations(df, currency="INR"):
    """
    Générer des recommandations à partir
    de l'historique des transactions.
    """

    df = df.copy()

    # Garder uniquement les dépenses
    expenses = df[
        df["income/expense"].str.lower() == "expense"
    ].copy()

    recommendations = []

    if expenses.empty:
        return ["Aucune dépense disponible pour l'analyse."]

    # 1. Dépenses totales
    total_expenses = expenses["amount"].sum()

    # 2. Dépenses par catégorie
    category_expenses = (
        expenses.groupby("category")["amount"]
        .sum()
        .sort_values(ascending=False)
    )

    highest_category = category_expenses.index[0]
    highest_amount = category_expenses.iloc[0]

    recommendations.append(
        f"Votre catégorie de dépenses principale est "
        f"{highest_category}, avec {highest_amount:.2f} {currency}."
    )

    # 3. Part de la catégorie principale
    percentage = (
        highest_amount / total_expenses
    ) * 100

    if percentage >= 40:
        recommendations.append(
            f"La catégorie {highest_category} représente "
            f"{percentage:.1f}% de vos dépenses. "
            "Vous pouvez examiner les possibilités d'économie."
        )

    # 4. Dépenses du week-end
    if "is_weekend" in expenses.columns:
        weekend_expenses = expenses[
            expenses["is_weekend"] == 1
        ]["amount"].sum()

        weekend_percentage = (
            weekend_expenses / total_expenses
        ) * 100

        if weekend_percentage >= 30:
            recommendations.append(
                "Une part importante de vos dépenses "
                "est réalisée le week-end. "
                "Pensez à planifier vos achats."
            )

    # 5. Dépenses moyennes
    average_expense = expenses["amount"].mean()

    recommendations.append(
        f"Votre dépense moyenne par transaction est "
        f"{average_expense:.2f} {currency}."
    )

    # 6. Transactions élevées
    threshold = expenses["amount"].quantile(0.90)

    high_expenses = expenses[
        expenses["amount"] > threshold
    ]

    if not high_expenses.empty:
        recommendations.append(
            f"{len(high_expenses)} transactions dépassent "
            "le 90e percentile des montants. "
            "Vous pouvez les examiner."
        )

    return recommendations


if __name__ == "__main__":

    df = pd.read_csv(
        "data/processed/expenses_features.csv"
    )

    results = generate_recommendations(df)

    print("===== RECOMMANDATIONS SMART EXPENSE AI =====")

    for i, recommendation in enumerate(results, 1):
        print(f"{i}. {recommendation}")

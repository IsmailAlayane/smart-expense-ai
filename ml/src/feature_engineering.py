
import pandas as pd
from pathlib import Path


def create_features(df):
    """
    Création de nouvelles variables à partir des transactions.
    """

    df = df.copy()

    print("===== FEATURE ENGINEERING =====")

    # 1. Supprimer les colonnes entièrement vides
    df = df.dropna(axis=1, how="all")

    # 2. Supprimer les colonnes techniques redondantes
    if "account.1" in df.columns:
        df = df.drop(columns=["account.1"])

    # 3. Convertir la date
    df["date"] = pd.to_datetime(
        df["date"],
        errors="coerce"
    )

    # Supprimer les dates invalides
    df = df.dropna(subset=["date"])

    # 4. Extraire les informations temporelles
    df["year"] = df["date"].dt.year
    df["month"] = df["date"].dt.month
    df["day"] = df["date"].dt.day
    df["day_of_week"] = df["date"].dt.dayofweek
    df["hour"] = df["date"].dt.hour

    # 5. Identifier les week-ends
    df["is_weekend"] = (
        df["day_of_week"] >= 5
    ).astype(int)

    # 6. Transformer le type de transaction
    df["income/expense"] = (
        df["income/expense"]
        .astype("string")
        .str.strip()
        .str.lower()
    )

    df["is_expense"] = (
        df["income/expense"] == "expense"
    ).astype(int)

    df["is_income"] = (
        df["income/expense"] == "income"
    ).astype(int)

    # 7. Préparer le montant
    df["amount"] = pd.to_numeric(
        df["amount"],
        errors="coerce"
    )

    df = df.dropna(subset=["amount"])
    df = df[df["amount"] >= 0]

    # 8. Ajouter des variables cycliques pour le mois
    import numpy as np

    df["month_sin"] = np.sin(
        2 * np.pi * df["month"] / 12
    )

    df["month_cos"] = np.cos(
        2 * np.pi * df["month"] / 12
    )

    # 9. Nettoyer les catégories
    df["category"] = (
        df["category"]
        .astype("string")
        .str.strip()
    )

    # 10. Réinitialiser les index
    df = df.reset_index(drop=True)

    print("Nombre de transactions :", len(df))
    print("Nombre de colonnes :", len(df.columns))
    print("Nouvelles variables créées avec succès.")

    return df


def save_features(df, output_path):
    """
    Enregistrer le dataset enrichi.
    """

    output_path = Path(output_path)
    output_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    df.to_csv(output_path, index=False)

    print("Dataset enregistré :", output_path)

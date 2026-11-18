
import pandas as pd
import numpy as np
from pathlib import Path


def clean_data(df):
    """
    Nettoyage et préparation du dataset des dépenses.
    """

    # 1. Copier le dataset
    df = df.copy()

    print("===== AVANT NETTOYAGE =====")
    print("Dimensions :", df.shape)
    print("Valeurs manquantes :")
    print(df.isnull().sum())

    # 2. Supprimer les doublons
    df = df.drop_duplicates()

    # 3. Nettoyer les noms des colonnes
    df.columns = (
        df.columns
        .str.strip()
        .str.lower()
        .str.replace(" ", "_")
    )

    # 4. Supprimer les lignes complètement vides
    df = df.dropna(how="all")

    # 5. Nettoyer les colonnes textuelles
    for col in df.select_dtypes(include="object").columns:
        df[col] = df[col].astype("string").str.strip()

    # 6. Convertir les colonnes de dates
    for col in df.columns:
        if "date" in col:
            df[col] = pd.to_datetime(
                df[col],
                errors="coerce"
            )

    # 7. Convertir les colonnes numériques
    for col in df.columns:
        if col in ["amount", "income", "expense", "inr"]:
            df[col] = pd.to_numeric(
                df[col],
                errors="coerce"
            )

    # 8. Supprimer les lignes sans date
    date_columns = [
        col for col in df.columns
        if "date" in col
    ]

    if date_columns:
        df = df.dropna(subset=date_columns)

    # 9. Supprimer les lignes sans montant
    amount_columns = [
        col for col in df.columns
        if col in ["amount", "income", "expense", "inr"]
    ]

    if amount_columns:
        df = df.dropna(subset=amount_columns)

    # 10. Supprimer les montants négatifs
    for col in amount_columns:
        df = df[df[col] >= 0]

    # 11. Réinitialiser les index
    df = df.reset_index(drop=True)

    print("\n===== APRÈS NETTOYAGE =====")
    print("Dimensions :", df.shape)
    print("Valeurs manquantes :")
    print(df.isnull().sum())

    return df


def save_clean_data(df, output_path):
    """
    Enregistrer le dataset nettoyé.
    """

    output_path = Path(output_path)
    output_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    df.to_csv(output_path, index=False)

    print("\nDataset nettoyé enregistré :", output_path)


import pandas as pd
from pathlib import Path


# Chemin du projet ML
BASE_DIR = Path(__file__).resolve().parent.parent

# Chemin du dataset
DATA_PATH = BASE_DIR / "data" / "raw" / "expenses.csv"


def load_data():

    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Dataset introuvable : {DATA_PATH}"
        )

    df = pd.read_csv(DATA_PATH)

    return df


if __name__ == "__main__":

    df = load_data()

    print("\n===== APERCU DU DATASET =====")
    print(df.head())

    print("\n===== DIMENSIONS =====")
    print(df.shape)

    print("\n===== NOMS DES COLONNES =====")
    print(df.columns.tolist())

    print("\n===== TYPES DES COLONNES =====")
    print(df.dtypes)

    print("\n===== VALEURS MANQUANTES =====")
    print(df.isnull().sum())

    print("\n===== DOUBLONS =====")
    print(df.duplicated().sum())

    print("\n===== STATISTIQUES =====")
    print(df.describe(include="all"))


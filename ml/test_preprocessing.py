
import pandas as pd

from src.preprocessing import clean_data, save_clean_data


# Charger le dataset original
df = pd.read_csv("data/raw/expenses.csv")

# Nettoyer les données
df_clean = clean_data(df)

# Enregistrer les données nettoyées
save_clean_data(
    df_clean,
    "data/processed/expenses_clean.csv"
)

# Afficher les résultats
print("\n===== DATASET FINAL =====")
print(df_clean.head())
print(df_clean.info())

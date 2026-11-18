
import pandas as pd

from src.feature_engineering import (
    create_features,
    save_features
)

# Charger les données nettoyées
df = pd.read_csv("data/processed/expenses_clean.csv")

# Appliquer le Feature Engineering
df_features = create_features(df)

# Enregistrer les nouvelles données
save_features(
    df_features,
    "data/processed/expenses_features.csv"
)

# Afficher les résultats
print("\n===== NOUVELLES COLONNES =====")
print(df_features.columns.tolist())

print("\n===== APERÇU DU DATASET =====")
print(df_features.head())

print("\n===== INFORMATIONS =====")
df_features.info()

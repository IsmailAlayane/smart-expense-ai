
import pandas as pd
import joblib

from pathlib import Path
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline


# 1. Chemins
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "processed" / "expenses_features.csv"
MODEL_PATH = BASE_DIR / "models" / "expense_anomaly_model.pkl"

# 2. Charger les données
df = pd.read_csv(DATA_PATH)

# 3. Garder uniquement les dépenses
df = df[df["income/expense"] == "expense"].copy()

# 4. Préparer les variables numériques
features = [
    "amount",
    "month",
    "day_of_week",
    "hour",
    "is_weekend"
]

X = df[features].copy()

X = X.apply(pd.to_numeric, errors="coerce")
X = X.fillna(X.median())

# 5. Créer le pipeline
model = Pipeline([
    ("scaler", StandardScaler()),
    (
        "detector",
        IsolationForest(
            n_estimators=100,
            contamination=0.05,
            random_state=42
        )
    )
])

# 6. Entraînement
model.fit(X)

# 7. Détection
predictions = model.predict(X)

# Isolation Forest :
# 1 = normal
# -1 = anomalie

df["anomaly"] = predictions
df["anomaly_status"] = df["anomaly"].map({
    1: "Normal",
    -1: "Unusual"
})

# 8. Résultats
print("===== DETECTION DES ANOMALIES =====")
print(df["anomaly_status"].value_counts())

print("\nTransactions inhabituelles :")
print(
    df.loc[
        df["anomaly"] == -1,
        ["date", "category", "amount", "note"]
    ]
)

# 9. Sauvegarde du modèle
MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
joblib.dump(model, MODEL_PATH)

# 10. Sauvegarde des résultats
OUTPUT_PATH = BASE_DIR / "data" / "processed" / "anomaly_results.csv"
df.to_csv(OUTPUT_PATH, index=False)

print("\nModèle sauvegardé :", MODEL_PATH)
print("Résultats sauvegardés :", OUTPUT_PATH)

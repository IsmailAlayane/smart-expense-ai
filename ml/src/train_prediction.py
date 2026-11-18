
import pandas as pd
import numpy as np
import joblib

from pathlib import Path

from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error
from sklearn.metrics import mean_squared_error, r2_score


# ==========================================
# 1. CHARGEMENT DES DONNEES
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

DATA_PATH = BASE_DIR / "data" / "processed" / "expenses_features.csv"

MODEL_PATH = BASE_DIR / "models" / "expense_prediction_model.pkl"

df = pd.read_csv(DATA_PATH)

print("Dataset chargé :", df.shape)


# ==========================================
# 2. PREPARATION DES DONNEES
# ==========================================

# Convertir la date
df["date"] = pd.to_datetime(df["date"], errors="coerce")

# Garder uniquement les dépenses
df = df[df["income/expense"] == "expense"].copy()

# Supprimer les valeurs invalides
df = df.dropna(subset=["date", "amount"])

# Trier chronologiquement
df = df.sort_values("date")

# Variables utilisées pour la prédiction
features = [
    "category",
    "account",
    "year",
    "month",
    "day",
    "day_of_week",
    "hour",
    "is_weekend",
    "month_sin",
    "month_cos"
]

target = "amount"

X = df[features]
y = df[target]

print("Nombre de dépenses :", len(df))


# ==========================================
# 3. SEPARATION TRAIN / TEST
# ==========================================

# 80% des anciennes transactions pour entraînement
# 20% des transactions les plus récentes pour test

split_index = int(len(df) * 0.8)

X_train = X.iloc[:split_index]
X_test = X.iloc[split_index:]

y_train = y.iloc[:split_index]
y_test = y.iloc[split_index:]

print("Données entraînement :", len(X_train))
print("Données test :", len(X_test))


# ==========================================
# 4. ENCODAGE DES VARIABLES CATEGORIELLES
# ==========================================

categorical_features = ["category", "account"]

numerical_features = [
    "year",
    "month",
    "day",
    "day_of_week",
    "hour",
    "is_weekend",
    "month_sin",
    "month_cos"
]

preprocessor = ColumnTransformer(
    transformers=[
        (
            "categorical",
            OneHotEncoder(handle_unknown="ignore"),
            categorical_features
        ),
        (
            "numerical",
            "passthrough",
            numerical_features
        )
    ]
)


# ==========================================
# 5. CREATION DU MODELE RANDOM FOREST
# ==========================================

model = Pipeline(
    steps=[
        ("preprocessor", preprocessor),

        (
            "regressor",
            RandomForestRegressor(
                n_estimators=100,
                max_depth=5,
                random_state=42
            )
        )
    ]
)


# ==========================================
# 6. ENTRAINEMENT
# ==========================================

print("\nEntraînement du modèle...")

model.fit(X_train, y_train)

print("Entraînement terminé !")


# ==========================================
# 7. PREDICTION
# ==========================================

y_pred = model.predict(X_test)

# Les montants prédits ne doivent pas être négatifs
y_pred = np.maximum(y_pred, 0)


# ==========================================
# 8. EVALUATION
# ==========================================

mae = mean_absolute_error(y_test, y_pred)

rmse = np.sqrt(mean_squared_error(y_test, y_pred))

r2 = r2_score(y_test, y_pred)

print("\n===== RESULTATS DU MODELE =====")

print("MAE :", round(mae, 2))
print("RMSE :", round(rmse, 2))
print("R2 :", round(r2, 4))


# ==========================================
# 9. COMPARAISON DES PREDICTIONS
# ==========================================

results = pd.DataFrame({
    "Montant réel": y_test.values,
    "Montant prédit": np.round(y_pred, 2)
})

print("\n===== COMPARAISON =====")
print(results.head(10))


# ==========================================
# 10. SAUVEGARDE DU MODELE
# ==========================================

MODEL_PATH.parent.mkdir(
    parents=True,
    exist_ok=True
)

joblib.dump(model, MODEL_PATH)

print("\nModèle sauvegardé :", MODEL_PATH)


import pandas as pd
import joblib

from pathlib import Path
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report
)
from sklearn.model_selection import train_test_split


# 1. Chemins
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "processed" / "expenses_features.csv"
MODEL_PATH = BASE_DIR / "models" / "expense_classification_model.pkl"

# 2. Charger les données
df = pd.read_csv(DATA_PATH)

# 3. Garder uniquement les dépenses
df = df[df["income/expense"] == "expense"].copy()

# 4. Nettoyer les données
df = df.dropna(subset=["category", "amount", "note"])
df["note"] = df["note"].astype(str).str.strip()

# 5. Définir les variables
features = [
    "amount",
    "note",
    "account",
    "month",
    "day_of_week",
    "hour"
]

target = "category"

X = df[features]
y = df[target]

# 6. Séparation entraînement / test
# Stratification si chaque catégorie a assez d'exemples
if y.value_counts().min() >= 2:
    X_train, X_test, y_train, y_test = train_test_split(
        X, y,
        test_size=0.2,
        random_state=42,
        stratify=y
    )
else:
    X_train, X_test, y_train, y_test = train_test_split(
        X, y,
        test_size=0.2,
        random_state=42
    )

# 7. Prétraitement
categorical_features = ["note", "account"]
numerical_features = [
    "amount",
    "month",
    "day_of_week",
    "hour"
]

preprocessor = ColumnTransformer([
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
])

# 8. Modèle
model = Pipeline([
    ("preprocessor", preprocessor),
    (
        "classifier",
        RandomForestClassifier(
            n_estimators=100,
            max_depth=5,
            random_state=42,
            class_weight="balanced"
        )
    )
])

# 9. Entraînement
model.fit(X_train, y_train)

# 10. Évaluation
y_pred = model.predict(X_test)

print("===== CLASSIFICATION =====")
print("Accuracy :", round(accuracy_score(y_test, y_pred), 4))
print(classification_report(y_test, y_pred, zero_division=0))

# 11. Sauvegarde
MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
joblib.dump(model, MODEL_PATH)

print("Modèle sauvegardé :", MODEL_PATH)

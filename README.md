# Smart Expense AI

Assistant intelligent de prévision des dépenses et de planification d'objectifs financiers.

Application web complète associant gestion financière personnelle déterministe (revenus, dépenses, charges récurrentes, budget restant, planification d'objectifs), Machine Learning (prévisions mensuelles par catégorie, détection d'anomalies MAD et Isolation Forest, catégorisation NLP par TF-IDF) et assistant interactif contextualisé sans hallucination.

---

## 🎯 Architecture & Respect du Rapport de Cadrage

1. **Calculs Déterministes & Planification** :
   - Épargne mensuelle disponible = Revenus − Charges fixes − Dépenses variables prévues.
   - Simulation de 3 scénarios transparents pour chaque objectif (Classique, Agressif, Flexible).
   - Pas de fausse promesse d'IA : les calculs de durée et de soldes sont strictement mathématiques.

2. **Machine Learning & Sécurité des Données** :
   - Modèle de prévision mensuelle entraîné avec séparation temporelle stricte (pas de fuite de données futures).
   - Règle de baseline obligatoire : si le modèle ML ne bat pas la moyenne mobile des 3 derniers mois (MAE), l'application bascule automatiquement sur la baseline avec mention explicite.
   - Détection d'anomalies robuste (z-score basé sur la médiane et MAD par catégorie + Isolation Forest) avec boucle de confirmation utilisateur.
   - Catégorisation instantanée par NLP (TF-IDF + Logistic Regression).
   - Données privées et isolées par utilisateur.

3. **Interface Utilisateur & Expérience Graphique** :
   - Design moderne fidèle à la maquette : cartes épurées, mode clair et mode sombre, Donut chart avec montant centré, Area chart hebdomadaire.
   - Assistant IA conversationnel interactif avec questions rapides suggérées et réponses étayées sur les chiffres réels du profil.

---

## 🚀 Démarrage Rapide

### 1. Backend (FastAPI - Port 8000)

```powershell
cd backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Service Machine Learning (Port 8001)

```powershell
cd ml
.\venv\Scripts\python.exe -m uvicorn service.main:app --host 127.0.0.1 --port 8001 --reload
```

### 3. Interface Web (React / Vite - Port 5173)

```powershell
cd frontend
npm run dev
```

---

## 🤖 Configuration de l'Assistant IA (Groq LLM)

L'assistant conversationnel de Smart Expense AI est propulsé par **Groq (LLaMA 3.3 70B)** couplé aux données réelles de l'utilisateur (zéro hallucination).

Pour activer Groq :
1. Créez une clé API gratuite sur [console.groq.com](https://console.groq.com).
2. Ajoutez votre clé dans le fichier `backend/.env` :
   ```env
   GROQ_API_KEY=gsk_votre_cle_groq_ici
   GROQ_MODEL=llama-3.3-70b-versatile
   ```
*(Note : Si aucune clé n'est renseignée, un moteur de synthèse financière déterministe certifié prend le relais pour garantir 100% de fiabilité lors des démonstrations).*

---

## 👤 Comptes de Démonstration (Soutenance / Jury)

Pour initialiser les profils de test prédéfinis du rapport (Section 11) :

```powershell
cd backend
.\venv\Scripts\python.exe -m scripts.seed_demo
```

Mot de passe pour tous les comptes : `secret123`

- **Scénario A (Profil avec objectif voiture)** : `demo.plan@example.com`
  - Salaire : 8 000 DH
  - Charges fixes : 3 000 DH
  - Dépenses variables prévues : 2 500 DH
  - Épargne actuelle : 10 000 DH
  - Objectif : Voiture de 60 000 DH sur 18 mois
- **Scénario B (Démarrage à froid sans historique)** : `demo.nouveau@example.com`
  - Affichage clair « Estimation initiale » sans fausse promesse ML.
- **Scénario C (Dépense soudaine / anomalie)** : `demo.choc@example.com`
  - Détection immédiate d'une anomalie et réajustement du plan d'épargne.

---

## 🧪 Tests Unitaires et Validation

```powershell
cd backend
$env:PYTHONPATH = "."
.\venv\Scripts\python.exe -m pytest tests/test_forecast_and_import.py tests/test_planning.py -v
```

Les tests valident le calcul des scénarios de la voiture, les gardes contre la division par zéro et l'intégrité de la prévision.

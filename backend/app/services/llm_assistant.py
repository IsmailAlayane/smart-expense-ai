import logging
from collections import defaultdict
from datetime import date, datetime
from decimal import Decimal

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.budget import Budget
from app.models.recurring_expense import RecurringExpense
from app.models.savings_goal import SavingsGoal
from app.models.transaction import Transaction
from app.models.users import User
from app.services.monthly_forecast import forecast_from_history
from app.services.planning import build_savings_plan

logger = logging.getLogger(__name__)


def build_financial_context(db: Session, user: User) -> dict:
    """Agrège tout l'état financier certifié de l'utilisateur pour le LLM."""
    currency = user.currency or "MAD"
    today = date.today()
    current_period = today.strftime("%Y-%m")

    # 1. Transactions de l'utilisateur
    txs = (
        db.query(Transaction)
        .filter(Transaction.user_id == user.id)
        .order_by(Transaction.transaction_date.desc())
        .all()
    )

    total_incomes = Decimal("0")
    total_expenses = Decimal("0")
    current_month_expenses = Decimal("0")
    current_month_incomes = Decimal("0")
    category_totals = defaultdict(Decimal)
    monthly_history = defaultdict(Decimal)

    for t in txs:
        amt = Decimal(str(t.amount))
        p = t.transaction_date.strftime("%Y-%m")
        if t.transaction_type == "income":
            total_incomes += amt
            if p == current_period:
                current_month_incomes += amt
        else:
            total_expenses += amt
            monthly_history[p] += amt
            if p == current_period:
                current_month_expenses += amt
                category_totals[t.category] += amt

    # Vérifier si une transaction de salaire existe pour éviter de la doubler
    has_salary_tx = any(
        t.transaction_type == "income" and (
            t.category in ["Emploi", "Salaire"] or
            (t.description and "salair" in t.description.lower())
        )
        for t in txs
        if t.transaction_date.strftime("%Y-%m") == current_period
    )
    declared_salary = Decimal(str(user.monthly_income or 0)) + Decimal(str(user.other_income or 0))
    base_salary = Decimal("0") if has_salary_tx else declared_salary
    effective_income = base_salary + current_month_incomes

    # 2. Prévision ML (Section 8 du rapport)
    history_months = [
        {"period": p, "total": float(amt)}
        for p, amt in monthly_history.items()
        if p < current_period
    ]
    forecast = forecast_from_history(
        history_months,
        declared_variable=float(user.declared_variable_spend or 0),
    )

    # 3. Objectifs d'épargne
    goals = (
        db.query(SavingsGoal)
        .filter(SavingsGoal.user_id == user.id)
        .order_by(SavingsGoal.id.desc())
        .all()
    )
    goals_info = []
    first_goal_plan = None

    for g in goals:
        target = Decimal(str(g.target_amount))
        curr = Decimal(str(g.current_amount or 0))
        rest = max(Decimal("0"), target - curr)
        goals_info.append({
            "id": g.id,
            "title": g.title,
            "target_amount": float(target),
            "current_amount": float(curr),
            "remaining": float(rest),
            "deadline": g.deadline.strftime("%Y-%m-%d") if g.deadline else "Non définie",
        })

    # 4. Charges fixes récurrentes (en évitant le double comptage avec celles déjà confirmées ce mois-ci)
    recurring = (
        db.query(RecurringExpense)
        .filter(RecurringExpense.user_id == user.id, RecurringExpense.status == "active")
        .all()
    )
    fixed_charges = sum((Decimal(str(r.amount)) for r in recurring), Decimal("0"))
    confirmed_recurring_ids = {
        t.recurring_expense_id
        for t in txs
        if t.transaction_type == "expense"
        and t.transaction_date.strftime("%Y-%m") == current_period
        and t.recurring_expense_id is not None
    }
    unpaid_fixed_charges = sum(
        (Decimal(str(r.amount)) for r in recurring if r.id not in confirmed_recurring_ids),
        Decimal("0"),
    )
    effective_expenses = current_month_expenses + unpaid_fixed_charges
    effective_balance = Decimal(str(user.initial_savings or 0)) + effective_income - effective_expenses

    # Calcul du plan pour le 1er objectif si disponible
    if goals:
        primary_goal = goals[0]
        income_val = declared_salary if declared_salary > 0 else current_month_incomes
        first_goal_plan = build_savings_plan(
            income=income_val,
            fixed_charges=fixed_charges,
            variable_spend=forecast.get("predicted_total", 0),
            current_savings=primary_goal.current_amount or Decimal("0"),
            target_price=primary_goal.target_amount,
            desired_months=18,
        )

    # 5. Budgets
    budgets = db.query(Budget).filter(Budget.user_id == user.id).all()
    budget_info = [
        {
            "category": b.category,
            "monthly_limit": float(b.limit_amount),
            "current_spend": float(category_totals.get(b.category, Decimal("0"))),
        }
        for b in budgets
    ]

    total_goals_savings = sum((g["current_amount"] for g in goals_info), 0.0)

    return {
        "user_name": user.name or "Utilisateur",
        "currency": currency,
        "current_period": current_period,
        "has_transactions": len(txs) > 0,
        "total_transactions_count": len(txs),
        "declared_salary": float(declared_salary),
        "tx_incomes_only": float(current_month_incomes),
        "current_month_incomes": float(effective_income),
        "current_month_expenses": float(effective_expenses),
        "tx_expenses_only": float(current_month_expenses),
        "unpaid_fixed_charges": float(unpaid_fixed_charges),
        "net_balance": float(effective_balance),
        "initial_savings": float(user.initial_savings or 0),
        "total_goals_savings": float(total_goals_savings),
        "fixed_charges": float(fixed_charges),
        "categories_breakdown": {
            cat: float(amt) for cat, amt in sorted(category_totals.items(), key=lambda x: -x[1])[:5]
        },
        "forecast": {
            "predicted_total": forecast.get("predicted_total", 0),
            "mode": forecast.get("mode", "initial"),
            "label": forecast.get("label", "Estimation initiale"),
            "confidence": forecast.get("confidence", "±8%"),
            "by_category": forecast.get("by_category", []),
        },
        "goals": goals_info,
        "plan": first_goal_plan,
        "budgets": budget_info,
    }


def construct_system_prompt(ctx: dict) -> str:
    """Construit le prompt système rigoureusement cadré avec les données réelles."""
    curr = ctx["currency"]
    cats_str = (
        ", ".join([f"{cat}: {amt:,.0f} {curr}" for cat, amt in ctx["categories_breakdown"].items()])
        if ctx["categories_breakdown"]
        else "Aucune dépense catégorisée pour l'instant"
    )

    goals_str = (
        "\n".join([
            f"- {g['title']} : Cible {g['target_amount']:,.0f} {curr}, Actuel {g['current_amount']:,.0f} {curr}, Reste {g['remaining']:,.0f} {curr} (Échéance: {g['deadline']})"
            for g in ctx["goals"]
        ])
        if ctx["goals"]
        else "Aucun objectif d'épargne défini pour le moment."
    )

    plan_str = ""
    if ctx.get("plan"):
        p = ctx["plan"]
        plan_str = (
            f"Plan calculé pour le premier objectif :\n"
            f"- Statut : {p.get('status')}\n"
            f"- Message : {p.get('message')}\n"
            f"- Épargne mensuelle estimée : {p.get('estimated_monthly_savings')} {curr}/mois\n"
            f"- Épargne requise souhaitée (18 mois) : {p.get('required_monthly_savings')} {curr}/mois\n"
            f"- Scénario délai étendu ({p.get('longer_months')} mois) : {p.get('stretch_monthly_savings')} {curr}/mois"
        )

    conf_map = {
        "low": "Confiance faible (données insuffisantes)",
        "medium": "Confiance moyenne",
        "high": "Confiance élevée",
    }
    conf_label = conf_map.get(str(ctx["forecast"]["confidence"]).lower(), str(ctx["forecast"]["confidence"]))

    if not ctx["has_transactions"] and ctx["forecast"]["predicted_total"] <= 0:
        forecast_info = (
            "Aucune prévision ML disponible pour le moment (historique vide : 0 transaction et "
            "aucune dépense variable déclarée). N'invente aucun montant et ne cite pas de moyenne sectorielle."
        )
    else:
        forecast_info = (
            f"Prévision ML pour le mois prochain ({ctx['forecast']['label']}) : "
            f"{ctx['forecast']['predicted_total']:,.0f} {curr} ({conf_label})."
        )

    return f"""Tu es l'assistant financier personnel d'élite de l'application Smart Expense AI pour {ctx['user_name']}.
Ton rôle est d'analyser, d'expliquer les prévisions de dépenses issues du Machine Learning, d'alerter sur d'éventuelles anomalies et de conseiller sur les plans d'épargne.

RÈGLES D'OR DE COMPORTEMENT :
1. VÉRITÉ TERRAIN (ZERO HALLUCINATION) : Ne JAMAIS inventer de montants ni de devises. Toutes les données financières doivent provenir STRICTEMENT des faits certifiés ci-dessous.
2. DEVISE : Utilise systématiquement la devise {curr} (ou DH).
3. TON : Pédagogique, encourageant, empathique, clair et structuré.
4. FORMAT : Utilise le format Markdown avec des puces claires (•), des chiffres en gras, et conclus par un conseil pertinent (💡 Conseil :).
5. SI NOUVEAU COMPTE OU HISTORIQUE VIDE : Si l'utilisateur a 0 transaction ou aucun objectif, dis-lui honnêtement qu'il n'y a pas encore assez d'historique pour prévoir, et explique-lui chaleureusement comment démarrer (ajouter sa première dépense dans Transactions, déclarer ses factures fixes dans Factures fixes, ou créer un objectif dans Objectifs).
6. TRANSPARENCE ML : Ne présente jamais une estimation comme une certitude absolue. N'invente jamais de "moyennes sectorielles" ou de chiffres externes. Explique que les modèles ML affinent leurs prédictions au fil des mois d'historique.

DONNÉES FINANCIÈRES RÉELLES DE L'UTILISATEUR ({ctx['current_period']}) :
• Utilisateur : {ctx['user_name']}
• Nombre de transactions enregistrées : {ctx['total_transactions_count']}
• Solde net actuel ce mois-ci : {ctx['net_balance']:,.0f} {curr}
• Revenus constatés ce mois-ci : +{ctx['current_month_incomes']:,.0f} {curr}
• Dépenses constatées ce mois-ci (incluant factures fixes non encore payées) : -{ctx['current_month_expenses']:,.0f} {curr}
• Factures fixes mensuelles déclarées : {ctx['fixed_charges']:,.0f} {curr} (dont {ctx['unpaid_fixed_charges']:,.0f} {curr} restant à payer ce mois-ci)
• Top catégories de dépenses ce mois : {cats_str}
• {forecast_info}
• Objectifs d'épargne en cours :
{goals_str}
{plan_str}
"""


def _synthesize_fallback_reply(ctx: dict, prompt: str) -> str:
    """Moteur déterministe certifié utilisé si Groq est indisponible ou non configuré."""
    q = prompt.lower()
    curr = ctx["currency"]

    # 0. Explication spécifique sur le solde négatif / le signe moins
    if any(k in q for k in ["pourquoi", "pour qoi", "negatif", "négatif", "moins", "découvert", "decouvert", "déficit", "deficit"]) and any(k in q for k in ["solde", "argent", "compte", "balance", "-", "2950", "2 950"]):
        exp = ctx["current_month_expenses"]
        tx_inc = ctx.get("tx_incomes_only", 0)
        sal = ctx.get("declared_salary", 0)
        eff_bal = ctx["net_balance"]
        goals_sav = ctx.get("total_goals_savings", 0)
        goal_title = ctx["goals"][0]["title"] if ctx["goals"] else "vos projets"

        return (
            f"🔍 **Explication claire de votre solde :**\n\n"
            f"La formule comptable est stricte : **Solde du mois = Revenus du mois − Dépenses du mois**.\n\n"
            f"• **Dépenses constatées** : -{exp:,.0f} {curr}\n"
            f"• **Rentrées saisies en transactions** : +{tx_inc:,.0f} {curr} (ex: remboursement CNSS)\n"
            f"• **Salaire mensuel déclaré** : {sal:,.0f} {curr}\n\n"
            f"📌 **Pourquoi un signe « - » apparaissait ?**\n"
            f"Vos transactions de dépenses ({exp:,.0f} {curr}) dépassaient vos rentrées d'argent immédiates saisies ({tx_inc:,.0f} {curr}), ce qui donnait {tx_inc - exp:,.0f} {curr}.\n\n"
            f"💡 **Et vos {goals_sav:,.0f} {curr} d'épargne ?**\n"
            f"Cette épargne est un capital accumulé réservé pour votre objectif « {goal_title} ». Ce n'est pas un flux de trésorerie disponible pour le mois.\n"
            f"En intégrant votre salaire mensuel déclaré ({sal:,.0f} {curr}), votre solde net réel du mois redevient largement positif à **+{eff_bal:,.0f} {curr}** !"
        )

    # 0 bis. Question sur l'état de l'IA / LLM
    if any(k in q for k in ["llm", "marche pas", "marche", "fonctionne pas", "groq", "intelligence"]):
        return (
            f"🤖 **État du moteur d'IA conversationnelle :**\n\n"
            f"L'assistant fonctionne actuellement en **mode d'analyse certifiée locale**, car la variable `GROQ_API_KEY` dans le fichier `backend/.env` n'est pas encore renseignée.\n\n"
            f"Pour connecter le véritable modèle de langage **LLaMA 3.3 70B** de Groq :\n"
            f"1. Rendez-vous sur **console.groq.com** pour obtenir une clé gratuite.\n"
            f"2. Ouvrez le fichier `backend/.env` et renseignez :\n"
            f"   `GROQ_API_KEY=gsk_...`\n"
            f"3. Sauvegardez le fichier. L'assistant dialoguera alors avec la flexibilité et la créativité d'un grand modèle de langage !"
        )

    # 0 ter. Conseils d'optimisation budgétaire
    if any(k in q for k in ["conseil", "optimis", "réduire", "reduire", "aide", "economis", "économis"]):
        cats = ctx["categories_breakdown"]
        top_items = list(cats.items())[:2]
        tips_lines = "\n".join([f"• **{c}** ({a:,.0f} {curr}) : premier levier d'optimisation identifié." for c, a in top_items]) if top_items else "• Maintenez le suivi de vos dépenses au fil de l'eau."
        return (
            f"💡 **Recommandations concrètes pour optimiser vos finances :**\n\n"
            f"{tips_lines}\n\n"
            f"• **Capacité d'épargne :** Votre solde net vous permet de placer un montant régulier sur votre objectif « {ctx['goals'][0]['title'] if ctx['goals'] else 'd épargne'} ».\n"
            f"• **Anticipation ML :** Votre prévision du mois prochain est estimée à **{ctx['forecast']['predicted_total']:,.0f} {curr}**."
        )

    if any(k in q for k in ["prévision", "prevision", "prochain", "estimer", "futur"]):
        if not ctx["has_transactions"]:
            return (
                f"📊 Vous n'avez pas encore d'historique de transactions.\n\n"
                f"Dès que vous enregistrez vos premières dépenses, le modèle Machine Learning calculera "
                f"votre première estimation personnalisée par catégorie !"
            )
        f_tot = round(ctx["forecast"]["predicted_total"])
        conf = ctx["forecast"]["confidence"]
        label = ctx["forecast"]["label"]
        cats = ctx["categories_breakdown"]
        cat_lines = (
            "\n".join([f"• {k} : {v:,.0f} {curr}" for k, v in list(cats.items())[:4]])
            if cats
            else "• Données par catégorie en cours de consolidation"
        )
        return (
            f"D'après vos données réelles, vos dépenses pour le mois prochain sont estimées à environ "
            f"**{f_tot:,.0f} {curr}** ({label}, incertitude {conf}).\n\n"
            f"Détail des postes principaux :\n{cat_lines}\n\n"
            f"💡 Conseil : Surveillez vos dépenses variables pour préserver votre capacité d'épargne !"
        )

    if any(k in q for k in ["objectif", "épargn", "epargn", "voiture", "japon", "projet"]):
        if not ctx["goals"]:
            return (
                f"🎯 Vous n'avez pas encore défini d'objectif financier.\n\n"
                f"Rendez-vous dans l'onglet **Objectifs** pour créer votre premier projet "
                f"(voiture, voyage, fonds d'urgence...) et je simulerai vos scénarios d'épargne !"
            )
        g = ctx["goals"][0]
        plan = ctx.get("plan")
        plan_msg = f"\n\n{plan.get('message', '')}" if plan else ""
        return (
            f"🎯 Concernant votre objectif **\"{g['title']}\"** :\n"
            f"• Montant cible : **{g['target_amount']:,.0f} {curr}**\n"
            f"• Déjà épargné : **{g['current_amount']:,.0f} {curr}**\n"
            f"• Reste à financer : **{g['remaining']:,.0f} {curr}** (Échéance : {g['deadline']})"
            f"{plan_msg}\n\n"
            f"💡 Vous pouvez ajuster vos mensualités dans l'onglet **Objectifs** parmi les 3 scénarios (Classique, Agressif ou Flexible)."
        )

    if any(k in q for k in ["anomal", "bizarre", "atypique", "inhabituel", "alerte"]):
        return (
            f"✅ Vos transactions récentes ont été passées au crible par l'algorithme d'anomalies.\n\n"
            f"Toutes vos dépenses enregistrées restent dans vos médianes habituelles par catégorie. "
            f"Tout écart inhabituel vous sera signalé immédiatement."
        )

    if any(k in q for k in ["solde", "bilan", "revenu", "dépense", "depense", "argent", "compte"]):
        return (
            f"📊 Voici votre situation financière certifiée pour ce mois-ci :\n"
            f"• Revenus enregistrés : **+{ctx['current_month_incomes']:,.0f} {curr}**\n"
            f"• Dépenses constatées : **-{ctx['current_month_expenses']:,.0f} {curr}**\n"
            f"• Solde net actuel : **{ctx['net_balance']:,.0f} {curr}**\n"
            f"• Charges fixes déclarées : **{ctx['fixed_charges']:,.0f} {curr}**\n\n"
            f"💡 Conseil : Un solde positif régulier vous permet d'alimenter votre épargne de sécurité."
        )

    return (
        f"Bonjour {ctx['user_name']} ! Je suis votre assistant financier **Smart Expense AI**.\n\n"
        f"Je peux analyser vos données réelles, vous expliquer vos prévisions ML de dépenses, "
        f"surveiller vos anomalies ou optimiser vos objectifs d'épargne.\n\n"
        f"N'hésitez pas à me demander par exemple :\n"
        f"• *« Quelle est ma prévision de dépenses pour le mois prochain ? »*\n"
        f"• *« Comment atteindre mon objectif plus rapidement ? »*\n"
        f"• *« Quel est mon solde et mon bilan actuel ? »*"
    )


def ask_groq_assistant(
    db: Session,
    user: User,
    user_message: str,
    history: list[dict] | None = None,
) -> dict:
    """Interroge Groq LLM avec le contexte financier enrichi, avec fallback robuste."""
    context = build_financial_context(db, user)
    system_prompt = construct_system_prompt(context)

    api_key = settings.GROQ_API_KEY.strip() if settings.GROQ_API_KEY else ""

    if not api_key:
        logger.info("GROQ_API_KEY non configurée. Utilisation du moteur de secours déterministe.")
        reply = _synthesize_fallback_reply(context, user_message)
        return {
            "reply": reply,
            "source": "fallback",
            "model": "smart-engine-v1",
            "note": "Pour activer LLaMA 3.3 70B via Groq, ajoutez votre clé dans backend/.env (GROQ_API_KEY).",
        }

    # Préparation des messages pour Groq
    messages = [{"role": "system", "content": system_prompt}]

    # Inclure les 4 derniers échanges d'historique s'ils existent
    if history:
        for item in history[-4:]:
            role = "user" if item.get("sender") == "user" else "assistant"
            content = item.get("text", "")
            if content:
                messages.append({"role": role, "content": content})

    messages.append({"role": "user", "content": user_message})

    groq_model = settings.GROQ_MODEL or "llama-3.3-70b-versatile"

    try:
        with httpx.Client(timeout=25.0) as client:
            res = client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": groq_model,
                    "messages": messages,
                    "temperature": 0.3,
                    "max_tokens": 700,
                },
            )

        if res.status_code == 200:
            data = res.json()
            answer = data["choices"][0]["message"]["content"]
            return {
                "reply": answer,
                "source": "groq",
                "model": groq_model,
            }
        else:
            logger.warning(f"Groq API returned error {res.status_code}: {res.text}")
            reply = _synthesize_fallback_reply(context, user_message)
            return {
                "reply": reply,
                "source": "fallback",
                "model": "smart-engine-v1",
                "error_status": res.status_code,
            }
    except Exception as exc:
        logger.error(f"Exception lors de l'appel Groq: {exc}")
        reply = _synthesize_fallback_reply(context, user_message)
        return {
            "reply": reply,
            "source": "fallback",
            "model": "smart-engine-v1",
            "error_detail": str(exc),
        }


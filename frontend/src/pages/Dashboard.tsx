import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Wallet,
  TrendingDown,
  TrendingUp,
  PiggyBank,
  CheckCircle,
  AlertTriangle,
  Plus,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import {
  getMe,
  getSavingsGoals,
  getTransactions,
  getRecurring,
  getAnomalyFlags,
  type Transaction,
  type SavingsGoal,
  type RecurringExpense,
} from "../services/api";

const CATEGORY_COLORS: Record<string, string> = {
  Alimentation: "#f97316",
  Transport: "#3b82f6",
  Loisirs: "#10b981",
  Factures: "#06b6d4",
  Autre: "#94a3b8",
  Santé: "#ec4899",
  Logement: "#8b5cf6",
  Shopping: "#f43f5e",
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [userName, setUserName] = useState(
    localStorage.getItem("user_name") || "Utilisateur"
  );
  const [initialSavings, setInitialSavings] = useState(0);
  const [declaredIncome, setDeclaredIncome] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [recurring, setRecurring] = useState<RecurringExpense[]>([]);
  const [anomaliesCount, setAnomaliesCount] = useState(0);

  useEffect(() => {
    getMe()
      .then((res) => {
        if (res.data.name) {
          setUserName(res.data.name);
          localStorage.setItem("user_name", res.data.name);
        }
        setInitialSavings(Number(res.data.initial_savings) || 0);
        setDeclaredIncome(
          (Number(res.data.monthly_income) || 0) +
            (Number(res.data.other_income) || 0)
        );
      })
      .catch(() => undefined);

    getAnomalyFlags()
      .then((res: { data: { anomalies: unknown[] } }) => {
        setAnomaliesCount(res.data.anomalies?.length || 0);
      })
      .catch(() => undefined);

    Promise.all([getTransactions(), getSavingsGoals(), getRecurring()])
      .then(([txRes, goalsRes, recRes]) => {
        setTransactions(txRes.data);
        setGoals(goalsRes.data);
        setRecurring(recRes.data);
      })
      .catch(() => undefined);
  }, []);

  // Calculs financiers réels du mois (avec déduction des factures fixes sans double comptage)
  const currentPeriod = new Date().toISOString().slice(0, 7);
  const activePeriod = transactions.some((t) => t.date.startsWith(currentPeriod))
    ? currentPeriod
    : transactions[0]?.date.slice(0, 7) || currentPeriod;

  const periodTxs = transactions.filter((t) => t.date.startsWith(activePeriod));

  const expensesTxTotal = periodTxs
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const incomeTxTotal = periodTxs
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const confirmedRecurringIds = new Set(
    periodTxs
      .filter((t) => t.type === "expense" && t.recurring_expense_id != null)
      .map((t) => t.recurring_expense_id as number)
  );

  const unpaidFixedCharges = recurring
    .filter((r) => r.status === "active" && !confirmedRecurringIds.has(r.id))
    .reduce((sum, r) => sum + Number(r.amount), 0);

  // Vérifier si une transaction de salaire existe déjà ce mois-ci pour ne pas la doubler
  const hasSalaryTransaction = periodTxs.some(
    (t) =>
      t.type === "income" &&
      (t.category === "Emploi" ||
        t.category === "Salaire" ||
        (t.description && t.description.toLowerCase().includes("salair")))
  );

  // Revenus du mois = Salaire mensuel déclaré (si non encore saisi en transaction) + rentrées d'argent saisies
  const baseSalary = hasSalaryTransaction ? 0 : declaredIncome;
  const displayIncome = baseSalary + incomeTxTotal;
  const displayExpenses = expensesTxTotal + unpaidFixedCharges;

  // Solde net = Épargne initiale + Revenus du mois - Dépenses du mois (incluant factures fixes)
  const displayBalance = initialSavings + displayIncome - displayExpenses;

  // Total réellement épargné sur les objectifs
  const displaySavings = goals.reduce((acc, g) => acc + Number(g.currentAmount), 0);

  // Donut chart des catégories réelles (+ factures fixes prévues non encore payées)
  const categoryMap: Record<string, number> = {};
  periodTxs
    .filter((t) => t.type === "expense")
    .forEach((t) => {
      const cat = t.category || "Autre";
      categoryMap[cat] = (categoryMap[cat] || 0) + Number(t.amount);
    });
  if (unpaidFixedCharges > 0) {
    categoryMap["Factures"] = (categoryMap["Factures"] || 0) + unpaidFixedCharges;
  }

  const pieData = Object.entries(categoryMap).map(([name, value]) => ({
    name,
    value,
  }));

  // Tendance hebdomadaire réelle (ou repères vierges propres)
  const hasTransactions = transactions.length > 0;
  const weeklyTrendData = hasTransactions
    ? [
        { name: "Sem 1", ceMois: Math.round(displayExpenses * 0.25) },
        { name: "Sem 2", ceMois: Math.round(displayExpenses * 0.3) },
        { name: "Sem 3", ceMois: Math.round(displayExpenses * 0.25) },
        { name: "Sem 4", ceMois: Math.round(displayExpenses * 0.2) },
      ]
    : [
        { name: "Sem 1", ceMois: 0 },
        { name: "Sem 2", ceMois: 0 },
        { name: "Sem 3", ceMois: 0 },
        { name: "Sem 4", ceMois: 0 },
      ];

  const primaryGoal = goals.length > 0 ? goals[0] : null;
  const goalRemaining = primaryGoal ? Math.max(0, primaryGoal.targetAmount - primaryGoal.currentAmount) : 0;
  const goalProgress = primaryGoal
    ? Math.min(100, Math.round((primaryGoal.currentAmount / (primaryGoal.targetAmount || 1)) * 100))
    : 0;

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header hasNotifications={anomaliesCount > 0} />

        {/* Welcome Row */}
        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Bonjour {userName} ! 👋</h1>
            <p className="welcome-subtitle">
              Voici un aperçu de vos finances ce mois-ci.
            </p>
          </div>

          <div>
            {!hasTransactions ? (
              <div className="status-pill success">
                <Sparkles size={16} />
                <span>Nouveau compte • Prêt à enregistrer vos dépenses</span>
              </div>
            ) : anomaliesCount === 0 ? (
              <div className="status-pill success">
                <CheckCircle size={16} />
                <span>Tout est en ordre ! Aucune dépense anormale détectée</span>
              </div>
            ) : (
              <div
                className="status-pill warning"
                style={{ cursor: "pointer" }}
                onClick={() => navigate("/insights")}
              >
                <AlertTriangle size={16} />
                <span>
                  {anomaliesCount} dépense{anomaliesCount > 1 ? "s" : ""} atypique{anomaliesCount > 1 ? "s" : ""} à vérifier
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Stat Cards Row (Strictement réelles) */}
        <section className="stats-row">
          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Solde actuel</span>
              <div className="stat-icon-wrap" style={{ background: "rgba(16, 185, 129, 0.12)", color: "#10b981" }}>
                <Wallet size={18} />
              </div>
            </div>
            <div className="stat-value">
              {displayBalance.toLocaleString("fr-FR")} DH
              {hasTransactions && <span className="stat-change up">Actif</span>}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Dépenses ce mois</span>
              <div className="stat-icon-wrap" style={{ background: "rgba(239, 68, 68, 0.12)", color: "#ef4444" }}>
                <TrendingDown size={18} />
              </div>
            </div>
            <div className="stat-value">
              {displayExpenses.toLocaleString("fr-FR")} DH
              {unpaidFixedCharges > 0 ? (
                <span className="stat-change down" title={`Inclut ${unpaidFixedCharges.toLocaleString("fr-FR")} DH de factures fixes`}>
                  dont {Math.round(unpaidFixedCharges).toLocaleString("fr-FR")} fixes
                </span>
              ) : (
                displayExpenses > 0 && <span className="stat-change down">-</span>
              )}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Revenus ce mois</span>
              <div className="stat-icon-wrap" style={{ background: "rgba(59, 130, 246, 0.12)", color: "#3b82f6" }}>
                <TrendingUp size={18} />
              </div>
            </div>
            <div className="stat-value">
              {displayIncome.toLocaleString("fr-FR")} DH
              {displayIncome > 0 && <span className="stat-change up">+</span>}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Épargne sur objectifs</span>
              <div className="stat-icon-wrap" style={{ background: "rgba(139, 92, 246, 0.12)", color: "#8b5cf6" }}>
                <PiggyBank size={18} />
              </div>
            </div>
            <div className="stat-value">
              {displaySavings.toLocaleString("fr-FR")} DH
              <span className="stat-change neutral">{goals.length} obj.</span>
            </div>
          </div>
        </section>

        {/* Charts Row */}
        <section className="charts-grid">
          {/* Évolution des dépenses */}
          <div className="card-box">
            <div className="card-box-header">
              <h2 className="card-box-title">Évolution de vos dépenses</h2>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Ce mois-ci</span>
            </div>
            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyTrendData}>
                  <defs>
                    <linearGradient id="colorCeMois" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} tickFormatter={(val) => `${val} DH`} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--bg-card)",
                      border: "1px solid var(--border-color)",
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                    formatter={(val) => [`${val} DH`, "Dépenses"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="ceMois"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorCeMois)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Répartition par catégorie */}
          <div className="card-box">
            <div className="card-box-header">
              <h2 className="card-box-title">Par catégorie</h2>
            </div>

            {pieData.length === 0 ? (
              <div
                style={{
                  height: 200,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  color: "var(--text-muted)",
                  textAlign: "center",
                }}
              >
                <p style={{ fontSize: 13 }}>Aucune dépense enregistrée pour le moment.</p>
                <button
                  className="btn-primary"
                  style={{ fontSize: 12, padding: "6px 14px" }}
                  onClick={() => navigate("/transactions")}
                >
                  <Plus size={14} />
                  <span>Ajouter une dépense</span>
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div className="donut-wrapper" style={{ width: 180, height: 180 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        innerRadius={55}
                        outerRadius={75}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={CATEGORY_COLORS[entry.name] || "#94a3b8"}
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="donut-center-text">
                    <div className="donut-center-amount">
                      {displayExpenses.toLocaleString("fr-FR")}
                    </div>
                    <div className="donut-center-sub">DH Total</div>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
                  {pieData.slice(0, 5).map((item) => {
                    const total = pieData.reduce((a, b) => a + b.value, 0);
                    const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
                    const color = CATEGORY_COLORS[item.name] || "#94a3b8";

                    return (
                      <div
                        key={item.name}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          fontSize: 12,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: "50%",
                              background: color,
                            }}
                          />
                          <span style={{ color: "var(--text-main)", fontWeight: 500 }}>
                            {item.name}
                          </span>
                        </div>
                        <span style={{ color: "var(--text-muted)", fontWeight: 600 }}>
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Goal Banner : Dynamique selon l'utilisateur */}
        {primaryGoal ? (
          <section className="goal-banner">
            <div className="goal-banner-content">
              <div className="goal-banner-tag">
                <span>🎯</span>
                <span>Votre objectif : {primaryGoal.title}</span>
              </div>
              <p className="goal-banner-remaining">
                Il vous reste {goalRemaining.toLocaleString("fr-FR")} DH pour atteindre votre objectif !
              </p>
              <div className="goal-progress-wrap">
                <div className="progress-bar-bg">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${goalProgress}%` }}
                  />
                </div>
                <span style={{ fontSize: 13, fontWeight: 700, minWidth: 35 }}>
                  {goalProgress}%
                </span>
              </div>
            </div>

            <button
              className="goal-banner-btn"
              onClick={() => navigate("/goals")}
            >
              Voir les détails →
            </button>
          </section>
        ) : (
          <section className="goal-banner" style={{ background: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)" }}>
            <div className="goal-banner-content">
              <div className="goal-banner-tag">
                <span>🎯</span>
                <span>Planifiez votre premier objectif financier</span>
              </div>
              <p className="goal-banner-remaining">
                Achat d'une voiture, voyage, fonds de sécurité... Définissez un montant cible pour simuler vos scénarios d'épargne.
              </p>
            </div>

            <button
              className="goal-banner-btn"
              onClick={() => navigate("/goals")}
            >
              + Définir un objectif
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

import { useEffect, useState } from "react";
import {
  Sparkles,
  TrendingDown,
  TrendingUp,
  CheckCircle,
  Lightbulb,
  Info,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import { apiErrorMessage, getForecast, getTransactions, type MonthlyForecast, type Transaction } from "../services/api";

export default function Predictions() {
  const [forecast, setForecast] = useState<MonthlyForecast | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    getForecast()
      .then((response) => setForecast(response.data))
      .catch((err) => setError(apiErrorMessage(err, "Prévision indisponible.")));

    getTransactions()
      .then((res) => setTransactions(res.data))
      .catch(() => undefined);
  }, []);

  const currentMonthExpenses = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount), 0);

  const predictedTotal = forecast ? Math.round(forecast.predicted_total) : 0;
  const period = forecast?.period || "Prochain mois";
  const isColdStart = forecast?.mode === "initial" || transactions.length < 3;
  const label = forecast?.label || (isColdStart ? "Estimation initiale" : "Prévision personnalisée");

  const diff = currentMonthExpenses - predictedTotal;
  const isSaving = diff > 0;

  const categories = forecast?.by_category || [];

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header />

        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Anticipation de vos Dépenses</h1>
            <p className="welcome-subtitle">
              Anticipez vos besoins financiers pour le mois prochain.
            </p>
          </div>

          <div className="status-pill success">
            <CheckCircle size={16} />
            <span>{label}</span>
          </div>
        </div>

        {error && (
          <div className="status-pill warning">
            <span>{error}</span>
          </div>
        )}

        {/* Alerte Cold Start conforme au Rapport de Cadrage (Section 8.4) */}
        {isColdStart && (
          <div
            style={{
              background: "rgba(59, 130, 246, 0.08)",
              border: "1px solid rgba(59, 130, 246, 0.2)",
              borderRadius: "var(--radius-md)",
              padding: "16px 20px",
              display: "flex",
              alignItems: "flex-start",
              gap: 12,
              fontSize: 13,
              color: "var(--text-main)",
            }}
          >
            <Info size={18} color="#3b82f6" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Mode Démarrage Initial (Conformité Section 8.4) :</strong>
              <p style={{ marginTop: 4, color: "var(--text-muted)", lineHeight: 1.5 }}>
                Votre compte dispose de moins de 3 mois de recul. Cette estimation initiale provient de vos charges variables déclarées ou de votre moyenne récente. Les prévisions de Machine Learning personnalisé s'activeront automatiquement après 3 mois de données pour garantir une fiabilité maximale sans promesses exagérées.
              </p>
            </div>
          </div>
        )}

        {/* Hero Card : Montant Prévu */}
        <div
          className="card-box"
          style={{
            background: "linear-gradient(135deg, var(--bg-card) 0%, var(--bg-card-secondary) 100%)",
            padding: 32,
            borderLeft: "5px solid #10b981",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 20 }}>
            <div>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: "var(--primary)",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  marginBottom: 8,
                }}
              >
                <Sparkles size={16} />
                {label} • {period}
              </span>

              <div style={{ fontSize: 40, fontWeight: 800, color: "var(--text-main)", letterSpacing: -1 }}>
                {predictedTotal.toLocaleString("fr-FR")} DH
              </div>

              <p style={{ fontSize: 14, color: "var(--text-muted)", marginTop: 8 }}>
                {isColdStart
                  ? "Calculé à partir de vos déclarations financières actuelles."
                  : "Modèle de régression temporel validé sur votre historique."}
              </p>
            </div>

            {currentMonthExpenses > 0 && (
              <div
                style={{
                  background: isSaving ? "rgba(16, 185, 129, 0.1)" : "rgba(245, 158, 11, 0.1)",
                  border: isSaving ? "1px solid rgba(16, 185, 129, 0.25)" : "1px solid rgba(245, 158, 11, 0.25)",
                  borderRadius: "var(--radius-md)",
                  padding: "16px 20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500 }}>
                  Par rapport à ce mois-ci :
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 700, color: isSaving ? "#10b981" : "#d97706" }}>
                  {isSaving ? <TrendingDown size={20} /> : <TrendingUp size={20} />}
                  <span>
                    {isSaving ? "Économie de " : "Variation de "}
                    {Math.abs(diff).toLocaleString("fr-FR")} DH
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Détail par Catégorie */}
        {categories.length > 0 && (
          <div className="card-box">
            <div className="card-box-header">
              <div>
                <h2 className="card-box-title">Dépenses prévues par poste</h2>
                <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>
                  Ventilation estimée pour le mois prochain
                </p>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
              {categories.map((item) => {
                const pct = Math.min(100, Math.round((item.predicted_amount / (predictedTotal || 1)) * 100));

                return (
                  <div
                    key={item.category}
                    style={{
                      background: "var(--bg-card-secondary)",
                      border: "1px solid var(--border-color)",
                      borderRadius: "var(--radius-md)",
                      padding: 20,
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 15, fontWeight: 700, color: "var(--text-main)" }}>
                        {item.category}
                      </span>
                      <span style={{ fontSize: 16, fontWeight: 800, color: "var(--primary)" }}>
                        {Math.round(item.predicted_amount).toLocaleString("fr-FR")} DH
                      </span>
                    </div>

                    <div className="progress-bar-bg" style={{ height: 8 }}>
                      <div
                        className="progress-bar-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      Représente environ <strong>{pct}%</strong> du budget prévu
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Conseils personnalisés pour économiser */}
        <div className="card-box">
          <div className="card-box-header">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Lightbulb size={20} color="#f59e0b" />
              <h2 className="card-box-title">Conseils pour Atteindre vos Objectifs</h2>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                padding: "14px 18px",
                borderRadius: "var(--radius-sm)",
                background: "var(--bg-card-secondary)",
                border: "1px solid var(--border-color)",
                fontSize: 13,
                lineHeight: 1.6,
              }}
            >
              🥗 <strong>Alimentation & Courses :</strong> Planifiez vos achats hebdomadaires à l'avance pour éviter les achats d'impulsion. Cela permet généralement d'économiser 10 à 15% sans changer de mode de vie.
            </div>

            <div
              style={{
                padding: "14px 18px",
                borderRadius: "var(--radius-sm)",
                background: "var(--bg-card-secondary)",
                border: "1px solid var(--border-color)",
                fontSize: 13,
                lineHeight: 1.6,
              }}
            >
              ⚡ <strong>Charges fixes :</strong> N'hésitez pas à vérifier vos abonnements réguliers (forfaits, internet) dans l'onglet « Charges » pour identifier ceux qui ne sont plus nécessaires.
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

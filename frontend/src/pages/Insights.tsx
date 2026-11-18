import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle,
  HelpCircle,
  Check,
  X,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import {
  apiErrorMessage,
  getAnomalyFlags,
  sendAnomalyFeedback,
  type AnomalyFlag,
} from "../services/api";

export default function Insights() {
  const [anomalies, setAnomalies] = useState<AnomalyFlag[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const response = await getAnomalyFlags();
      setAnomalies(response.data.anomalies);
    } catch (err) {
      setError(apiErrorMessage(err, "Impossible de charger les anomalies."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const decide = async (id: number, feedback: "confirmed" | "normal") => {
    try {
      await sendAnomalyFeedback(id, feedback);
      await load();
    } catch (err) {
      alert(apiErrorMessage(err, "Erreur lors de l'enregistrement de votre retour."));
    }
  };

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header />

        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Détection des Dépenses Atypiques</h1>
            <p className="welcome-subtitle">
              Repérage des transactions inhabituelles par rapport aux médianes de vos catégories (Isolation Forest & MAD).
            </p>
          </div>

          <div className="status-pill success">
            <CheckCircle size={16} />
            <span>Aucune dépense n'est jugée « inutile »</span>
          </div>
        </div>

        {error && (
          <div className="status-pill warning">
            <span>{error}</span>
          </div>
        )}

        {/* Note méthodologique éthique (Rapport Section 4.1) */}
        <div
          style={{
            background: "rgba(245, 158, 11, 0.08)",
            border: "1px solid rgba(245, 158, 11, 0.2)",
            borderRadius: "var(--radius-md)",
            padding: 16,
            fontSize: 13,
            color: "var(--text-main)",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <HelpCircle size={18} color="#f59e0b" style={{ flexShrink: 0 }} />
          <span>
            <strong>Principe de neutralité :</strong> Le système ne porte aucun jugement de valeur sur vos achats. Il identifie seulement un écart statistique significatif afin de vous aider à corriger une erreur de saisie ou réajuster vos prévisions.
          </span>
        </div>

        {/* Liste des anomalies */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {loading ? (
            <div className="card-box" style={{ textAlign: "center", padding: 40, color: "var(--text-muted)" }}>
              Analyse des dépenses récentes en cours...
            </div>
          ) : anomalies.length === 0 ? (
            <div
              className="card-box"
              style={{
                textAlign: "center",
                padding: 48,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: "50%",
                  background: "rgba(16, 185, 129, 0.12)",
                  color: "#10b981",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <CheckCircle size={28} />
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 700 }}>Tout est parfaitement en ordre !</h3>
              <p style={{ fontSize: 13, color: "var(--text-muted)", maxWidth: 440 }}>
                Aucune transaction récente ne présente d'écart statistique anormal par rapport à votre historique.
              </p>
            </div>
          ) : (
            anomalies.map((item) => (
              <div
                key={item.transaction_id}
                className="card-box"
                style={{
                  borderLeft: "4px solid #f59e0b",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 16,
                  padding: 22,
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 10,
                      background: "rgba(245, 158, 11, 0.12)",
                      color: "#d97706",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <AlertTriangle size={20} />
                  </div>

                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                      <span style={{ fontSize: 16, fontWeight: 700, color: "var(--text-main)" }}>
                        {item.category}
                      </span>
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 800,
                          color: "#ef4444",
                        }}
                      >
                        {Number(item.amount).toLocaleString("fr-FR")} DH
                      </span>
                      <span
                        className="category-tag factures"
                        style={{ fontSize: 11 }}
                      >
                        Score z : {item.score}
                      </span>
                    </div>

                    <p style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.5 }}>
                      {item.reason}
                    </p>

                    <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>
                      Statut :{" "}
                      <strong>
                        {item.feedback === "confirmed" ? "Confirmée comme atypique" : "En attente de votre confirmation"}
                      </strong>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ background: "#d97706", fontSize: 12, padding: "8px 14px" }}
                    onClick={() => decide(item.transaction_id, "confirmed")}
                  >
                    <Check size={14} />
                    <span>Confirmer atypique</span>
                  </button>

                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: 12, padding: "8px 14px" }}
                    onClick={() => decide(item.transaction_id, "normal")}
                  >
                    <X size={14} />
                    <span>C'est normal</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

import { useEffect, useState } from "react";
import {
  Wallet,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle,
  X,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import {
  getBudgets,
  createBudget,
  deleteBudget,
  getTransactions,
  apiErrorMessage,
  type Budget,
  type Transaction,
} from "../services/api";

const PRESET_CATEGORIES = [
  "Alimentation",
  "Transport",
  "Factures",
  "Loisirs",
  "Santé",
  "Logement",
  "Shopping",
  "Autre",
];

export default function Budgets() {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [formCategory, setFormCategory] = useState("Alimentation");
  const [formAmount, setFormAmount] = useState("");

  const loadData = async () => {
    try {
      const [budgetRes, txRes] = await Promise.all([
        getBudgets(),
        getTransactions(),
      ]);
      setBudgets(budgetRes.data);
      setTransactions(txRes.data);
    } catch (err) {
      setError(apiErrorMessage(err, "Impossible de charger les budgets."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formAmount || Number(formAmount) <= 0) return;

    try {
      await createBudget({
        category: formCategory,
        amount: Number(formAmount),
      });
      setFormAmount("");
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      alert(apiErrorMessage(err, "Erreur lors de la création du budget."));
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Supprimer ce budget de catégorie ?")) return;
    try {
      await deleteBudget(id);
      setBudgets((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      alert(apiErrorMessage(err, "Erreur lors de la suppression."));
    }
  };

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header />

        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Budgets par Catégorie</h1>
            <p className="welcome-subtitle">
              Définissez des limites de dépenses mensuelles et suivez leur consommation en temps réel.
            </p>
          </div>

          <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={18} />
            <span>Définir un budget</span>
          </button>
        </div>

        {error && (
          <div className="status-pill warning">
            <span>{error}</span>
          </div>
        )}

        {/* Grille des budgets */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 20 }}>
          {loading ? (
            <div className="card-box" style={{ gridColumn: "1/-1", textAlign: "center", padding: 40 }}>
              Chargement des budgets...
            </div>
          ) : budgets.length === 0 ? (
            <div
              className="card-box"
              style={{
                gridColumn: "1/-1",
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
                  width: 50,
                  height: 50,
                  borderRadius: "50%",
                  background: "rgba(16, 185, 129, 0.12)",
                  color: "#10b981",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Wallet size={24} />
              </div>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Aucun budget configuré</h3>
              <p style={{ fontSize: 13, color: "var(--text-muted)", maxWidth: 360 }}>
                Créez une enveloppe pour vos courses, vos sorties ou vos factures pour être alerté en cas de dépassement.
              </p>
              <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
                <Plus size={16} />
                <span>Créer un premier budget</span>
              </button>
            </div>
          ) : (
            budgets.map((b) => {
              const spent = transactions
                .filter((tx) => {
                  if (tx.type !== "expense") return false;
                  if (tx.category !== b.category) return false;
                  const [y, m] = tx.date.split("-").map(Number);
                  return m === (b.month || currentMonth) && y === (b.year || currentYear);
                })
                .reduce((sum, tx) => sum + Number(tx.amount), 0);

              const limit = Number(b.amount) || 1;
              const pct = Math.round((spent / limit) * 100);
              const isOver = spent > limit;

              let statusColor = "#10b981"; // Vert
              if (pct >= 80 && pct <= 100) statusColor = "#f59e0b"; // Orange
              if (isOver) statusColor = "#ef4444"; // Rouge

              return (
                <div key={b.id} className="card-box" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span className="category-tag factures" style={{ fontSize: 13 }}>
                        {b.category}
                      </span>
                    </div>

                    <button
                      type="button"
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                      }}
                      onClick={() => handleDelete(b.id)}
                      title="Supprimer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <span style={{ fontSize: 20, fontWeight: 800, color: isOver ? "#ef4444" : "var(--text-main)" }}>
                        {spent.toLocaleString("fr-FR")} DH
                      </span>
                      <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                        sur {limit.toLocaleString("fr-FR")} DH
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="progress-bar-bg" style={{ height: 8, margin: "10px 0" }}>
                      <div
                        className="progress-bar-fill"
                        style={{
                          width: `${Math.min(100, pct)}%`,
                          background: statusColor,
                        }}
                      />
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                      <span style={{ color: statusColor, fontWeight: 600 }}>
                        {pct}% consommé
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>
                        {isOver
                          ? `Dépassement de ${(spent - limit).toLocaleString("fr-FR")} DH`
                          : `Reste : ${(limit - spent).toLocaleString("fr-FR")} DH`}
                      </span>
                    </div>
                  </div>

                  {isOver ? (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 12,
                        color: "#ef4444",
                        fontWeight: 500,
                        paddingTop: 8,
                        borderTop: "1px solid var(--border-color)",
                      }}
                    >
                      <AlertCircle size={14} />
                      <span>Plafond budgétaire dépassé !</span>
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 12,
                        color: "#10b981",
                        fontWeight: 500,
                        paddingTop: 8,
                        borderTop: "1px solid var(--border-color)",
                      }}
                    >
                      <CheckCircle size={14} />
                      <span>Budget respecté</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Création Budget */}
        {isModalOpen && (
          <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="modal-title">Définir un budget de catégorie</h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleCreate}>
                <div className="form-group">
                  <label className="form-label">Catégorie</label>
                  <select
                    className="form-select"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                  >
                    {PRESET_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Plafond mensuel (DH)</label>
                  <input
                    type="number"
                    step="50"
                    className="form-input"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="Ex: 2500"
                    required
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 24 }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setIsModalOpen(false)}
                  >
                    Annuler
                  </button>
                  <button type="submit" className="btn-primary">
                    Enregistrer le budget
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

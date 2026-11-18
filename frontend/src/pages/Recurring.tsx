import { useEffect, useState } from "react";
import {
  RefreshCw,
  Plus,
  Trash2,
  CheckCircle,
  Clock,
  X,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import api, {
  apiErrorMessage,
  confirmRecurring,
  createRecurring,
  getRecurring,
  type RecurringExpense,
} from "../services/api";

const PRESET_CATEGORIES = [
  "Logement",
  "Factures",
  "Abonnements",
  "Transport",
  "Santé",
  "Autre",
];

export default function Recurring() {
  const [items, setItems] = useState<RecurringExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [form, setForm] = useState({
    name: "",
    category: "Logement",
    amount: "",
    due: new Date().toISOString().slice(0, 10),
  });

  const load = async () => {
    try {
      const response = await getRecurring();
      setItems(response.data);
    } catch (err) {
      setError(apiErrorMessage(err, "Impossible de charger les charges récurrentes."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    try {
      await createRecurring({
        name: form.name,
        category: form.category,
        amount: Number(form.amount),
        next_due_date: form.due,
      });
      setForm({
        name: "",
        category: "Logement",
        amount: "",
        due: new Date().toISOString().slice(0, 10),
      });
      setIsModalOpen(false);
      setSuccessMessage("Charge récurrente ajoutée avec succès !");
      setTimeout(() => setSuccessMessage(""), 3000);
      await load();
    } catch (err) {
      alert(apiErrorMessage(err, "Création impossible."));
    }
  };

  const handleConfirm = async (id: number) => {
    setError("");
    setSuccessMessage("");
    try {
      await confirmRecurring(id);
      setSuccessMessage("Paiement confirmé et enregistré dans vos transactions (échéance reportée au mois suivant sans doublon).");
      setTimeout(() => setSuccessMessage(""), 4000);
      await load();
    } catch (err) {
      alert(apiErrorMessage(err, "Confirmation impossible (déjà confirmée ce mois-ci)."));
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Supprimer cette charge récurrente ?")) return;
    try {
      await api.delete(`/recurring/${id}`);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      alert(apiErrorMessage(err, "Erreur lors de la suppression."));
    }
  };

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header />

        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Charges Récurrentes</h1>
            <p className="welcome-subtitle">
              Gérez votre loyer, factures et abonnements. Une charge confirmée génère une transaction sans double comptage.
            </p>
          </div>

          <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={18} />
            <span>Nouvelle charge</span>
          </button>
        </div>

        {successMessage && (
          <div className="status-pill success">
            <CheckCircle size={16} />
            <span>{successMessage}</span>
          </div>
        )}

        {error && (
          <div className="status-pill warning">
            <span>{error}</span>
          </div>
        )}

        {/* Liste des charges */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {loading ? (
            <div className="card-box" style={{ textAlign: "center", padding: 40, color: "var(--text-muted)" }}>
              Chargement des charges récurrentes...
            </div>
          ) : items.length === 0 ? (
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
                <RefreshCw size={24} />
              </div>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Aucune charge récurrente déclarée</h3>
              <p style={{ fontSize: 13, color: "var(--text-muted)", maxWidth: 360 }}>
                Enregistrez votre loyer ou vos factures internet pour recevoir des rappels automatiques avant chaque échéance.
              </p>
              <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
                <Plus size={16} />
                <span>Ajouter une charge</span>
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="card-box"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 16,
                  padding: "18px 24px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: "rgba(59, 130, 246, 0.12)",
                      color: "#3b82f6",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <RefreshCw size={20} />
                  </div>

                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontSize: 16, fontWeight: 700, color: "var(--text-main)" }}>
                        {item.name}
                      </span>
                      <span className="category-tag factures" style={{ fontSize: 11 }}>
                        {item.category}
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          padding: "2px 8px",
                          borderRadius: 999,
                          background: "rgba(16, 185, 129, 0.12)",
                          color: "#10b981",
                        }}
                      >
                        Actif
                      </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                      <Clock size={13} />
                      <span>Prochaine échéance : <strong>{item.next_due_date}</strong></span>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-main)" }}>
                      {Number(item.amount).toLocaleString("fr-FR")} DH
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>par mois</div>
                  </div>

                  <button
                    type="button"
                    className="btn-primary"
                    style={{ fontSize: 12, padding: "8px 14px" }}
                    onClick={() => handleConfirm(item.id)}
                  >
                    <CheckCircle size={14} />
                    <span>Confirmer paiement</span>
                  </button>

                  <button
                    type="button"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--text-muted)",
                      cursor: "pointer",
                    }}
                    onClick={() => handleDelete(item.id)}
                    title="Supprimer"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Modal Création */}
        {isModalOpen && (
          <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="modal-title">Ajouter une charge récurrente</h3>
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
                  <label className="form-label">Libellé (ex: Loyer, Abonnement Internet)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex: Loyer appartement"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Catégorie</label>
                  <select
                    className="form-select"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {PRESET_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Montant (DH)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="Ex: 3000"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Première échéance</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.due}
                    onChange={(e) => setForm({ ...form, due: e.target.value })}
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
                    Enregistrer la charge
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

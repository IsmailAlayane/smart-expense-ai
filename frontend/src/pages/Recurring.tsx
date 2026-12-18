import { useEffect, useState } from "react";
import {
  CalendarClock,
  Plus,
  Trash2,
  CheckCircle,
  Clock,
  X,
  Pencil,
  Wallet,
  AlertCircle,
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

function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dateStr + "T00:00:00");
  return Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function Recurring() {
  const [items, setItems] = useState<RecurringExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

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
      setError(apiErrorMessage(err, "Impossible de charger les factures fixes."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      name: "",
      category: "Logement",
      amount: "",
      due: new Date().toISOString().slice(0, 10),
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: RecurringExpense) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      amount: String(item.amount),
      due: item.next_due_date,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    try {
      if (editingId) {
        await api.put(`/recurring/${editingId}`, {
          name: form.name,
          category: form.category,
          amount: Number(form.amount),
          next_due_date: form.due,
        });
        setSuccessMessage("Facture fixe mise à jour avec succès !");
      } else {
        await createRecurring({
          name: form.name,
          category: form.category,
          amount: Number(form.amount),
          next_due_date: form.due,
        });
        setSuccessMessage("Facture fixe ajoutée avec succès !");
      }
      setIsModalOpen(false);
      setEditingId(null);
      setTimeout(() => setSuccessMessage(""), 3500);
      await load();
    } catch (err) {
      alert(apiErrorMessage(err, "Enregistrement impossible."));
    }
  };

  const handleConfirm = async (id: number) => {
    setError("");
    setSuccessMessage("");
    try {
      await confirmRecurring(id);
      setSuccessMessage(
        "Paiement confirmé et enregistré dans vos transactions (échéance reportée au mois suivant sans doublon)."
      );
      setTimeout(() => setSuccessMessage(""), 4500);
      await load();
    } catch (err) {
      alert(apiErrorMessage(err, "Confirmation impossible (déjà confirmée ce mois-ci)."));
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Supprimer cette facture fixe ?")) return;
    try {
      await api.delete(`/recurring/${id}`);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      alert(apiErrorMessage(err, "Erreur lors de la suppression."));
    }
  };

  const totalMonthly = items
    .filter((i) => i.status === "active")
    .reduce((sum, i) => sum + Number(i.amount), 0);

  const nextBill = [...items].sort((a, b) =>
    a.next_due_date.localeCompare(b.next_due_date)
  )[0];

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header />

        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Factures fixes</h1>
            <p className="welcome-subtitle">
              Centralisez votre loyer, Wi-Fi et abonnements mensuels. Confirmer un paiement l&apos;ajoute aux transactions sans double comptage.
            </p>
          </div>

          <button className="btn-primary" onClick={openCreateModal}>
            <Plus size={18} />
            <span>Nouvelle facture fixe</span>
          </button>
        </div>

        {/* Summary KPIs */}
        <div className="recurring-summary-grid">
          <div className="stat-card green">
            <div className="stat-card-top">
              <div className="stat-icon">
                <Wallet size={20} />
              </div>
              <span className="stat-badge">Mensuel</span>
            </div>
            <div className="stat-label">Total des factures fixes</div>
            <div className="stat-value">
              {Math.round(totalMonthly).toLocaleString("fr-FR")} DH
            </div>
          </div>

          <div className="stat-card blue">
            <div className="stat-card-top">
              <div className="stat-icon">
                <CalendarClock size={20} />
              </div>
              <span className="stat-badge">Actives</span>
            </div>
            <div className="stat-label">Nombre de factures suivies</div>
            <div className="stat-value">{items.length}</div>
          </div>

          <div className="stat-card purple">
            <div className="stat-card-top">
              <div className="stat-icon">
                <Clock size={20} />
              </div>
              <span className="stat-badge">Échéance</span>
            </div>
            <div className="stat-label">Prochaine facture à payer</div>
            <div className="stat-value" style={{ fontSize: 18 }}>
              {nextBill ? `${nextBill.name} · ${nextBill.next_due_date}` : "Aucune"}
            </div>
          </div>
        </div>

        {successMessage && (
          <div className="status-pill success">
            <CheckCircle size={16} />
            <span>{successMessage}</span>
          </div>
        )}

        {error && (
          <div className="status-pill warning">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Liste des factures fixes */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {loading ? (
            <div className="card-box" style={{ textAlign: "center", padding: 40, color: "var(--text-muted)" }}>
              Chargement des factures fixes...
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
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  background: "rgba(16, 185, 129, 0.12)",
                  color: "#10b981",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <CalendarClock size={24} />
              </div>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Aucune facture fixe déclarée</h3>
              <p style={{ fontSize: 13, color: "var(--text-muted)", maxWidth: 380 }}>
                Enregistrez votre loyer, facture Internet ou abonnements pour suivre vos échéances et calculer votre épargne réelle.
              </p>
              <button className="btn-primary" onClick={openCreateModal}>
                <Plus size={16} />
                <span>Ajouter une facture fixe</span>
              </button>
            </div>
          ) : (
            items.map((item) => {
              const remainingDays = daysUntil(item.next_due_date);
              const isSoon = remainingDays <= 5;
              return (
                <div
                  key={item.id}
                  className="card-box recurring-item-card"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <div
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 12,
                        background: "rgba(59, 130, 246, 0.12)",
                        color: "#3b82f6",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <CalendarClock size={21} />
                    </div>

                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 16, fontWeight: 700, color: "var(--text-main)" }}>
                          {item.name}
                        </span>
                        <span className="category-tag factures" style={{ fontSize: 11 }}>
                          {item.category}
                        </span>
                        <span
                          className="recurring-badge"
                          style={{
                            background: isSoon ? "rgba(245, 158, 11, 0.14)" : "rgba(16, 185, 129, 0.12)",
                            color: isSoon ? "#f59e0b" : "#10b981",
                          }}
                        >
                          {remainingDays < 0
                            ? "En retard"
                            : remainingDays === 0
                            ? "À payer aujourd'hui"
                            : isSoon
                            ? `Dans ${remainingDays} j`
                            : "Planifiée"}
                        </span>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          fontSize: 12,
                          color: "var(--text-muted)",
                          marginTop: 5,
                        }}
                      >
                        <Clock size={13} />
                        <span>
                          Prochaine échéance : <strong>{item.next_due_date}</strong> · Fréquence mensuelle
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                    <div style={{ textAlign: "right", marginRight: 6 }}>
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
                      className="icon-action-btn"
                      onClick={() => openEditModal(item)}
                      title="Modifier"
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      className="icon-action-btn danger"
                      onClick={() => handleDelete(item.id)}
                      title="Supprimer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Création / Édition */}
        {isModalOpen && (
          <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="modal-title">
                  {editingId ? "Modifier la facture fixe" : "Ajouter une facture fixe"}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label className="form-label">Libellé (ex: Loyer, Fibre Wi-Fi)</label>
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
                  <label className="form-label">Date d&apos;échéance</label>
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
                    {editingId ? "Mettre à jour" : "Enregistrer la facture"}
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

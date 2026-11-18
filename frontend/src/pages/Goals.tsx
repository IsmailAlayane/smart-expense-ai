import { useEffect, useState } from "react";
import {
  Plus,
  PiggyBank,
  Zap,
  Leaf,
  Calendar,
  Edit,
  Trash2,
  X,
  Target,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import api, {
  getSavingsGoals,
  createGoal,
  getPlan,
  apiErrorMessage,
  type SavingsGoal,
  type SavingsPlan,
} from "../services/api";

export default function Goals() {
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [selectedGoal, setSelectedGoal] = useState<SavingsGoal | null>(null);
  const [plan, setPlan] = useState<SavingsPlan | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [form, setForm] = useState({
    title: "",
    targetAmount: "",
    currentAmount: "0",
    deadline: "2026-12-31",
    priority: 1,
  });

  const loadGoals = async () => {
    try {
      const res = await getSavingsGoals();
      setGoals(res.data);
      if (res.data.length > 0) {
        setSelectedGoal(res.data[0]);
        loadPlanForGoal(res.data[0].id);
      } else {
        setSelectedGoal(null);
        setPlan(null);
      }
    } catch {
      // Ignorer
    }
  };

  const loadPlanForGoal = async (id: number) => {
    try {
      const res = await getPlan(id);
      setPlan(res.data);
    } catch {
      // Ignorer si pas de forecast suffisant
    }
  };

  useEffect(() => {
    loadGoals();
  }, []);

  const handleOpenAdd = () => {
    setEditingId(null);
    setForm({
      title: "",
      targetAmount: "",
      currentAmount: "0",
      deadline: "2026-12-31",
      priority: 1,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (goal: SavingsGoal) => {
    setEditingId(goal.id);
    setForm({
      title: goal.title,
      targetAmount: String(goal.targetAmount),
      currentAmount: String(goal.currentAmount),
      deadline: goal.deadline || "2026-12-31",
      priority: goal.priority || 1,
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Supprimer cet objectif d'épargne ?")) return;
    try {
      await api.delete(`/savings/${id}`);
      loadGoals();
    } catch (err) {
      alert(apiErrorMessage(err, "Erreur lors de la suppression."));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        title: form.title,
        target_amount: Number(form.targetAmount),
        current_amount: Number(form.currentAmount),
        deadline: form.deadline,
        priority: Number(form.priority),
        currency: "MAD",
      };

      if (editingId) {
        await api.put(`/savings/${editingId}`, payload);
      } else {
        await createGoal({
          title: form.title,
          target_amount: Number(form.targetAmount),
          current_amount: Number(form.currentAmount),
          deadline: form.deadline,
        });
      }
      setIsModalOpen(false);
      loadGoals();
    } catch (err) {
      alert(apiErrorMessage(err, "Erreur lors de l'enregistrement."));
    }
  };

  const currentGoal = selectedGoal || (goals.length > 0 ? goals[0] : null);
  const remaining = currentGoal ? Math.max(0, currentGoal.targetAmount - currentGoal.currentAmount) : 0;
  const progressPct = currentGoal
    ? Math.min(100, Math.round((currentGoal.currentAmount / (currentGoal.targetAmount || 1)) * 100))
    : 0;

  // Scénarios réels calculés par le backend
  const planScenarios = plan?.plan?.scenarios;

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header />

        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Objectifs d'Épargne</h1>
            <p className="welcome-subtitle">
              Définissez vos projets financiers et comparez des stratégies d'épargne claires.
            </p>
          </div>

          <button className="btn-primary" onClick={handleOpenAdd}>
            <Plus size={18} />
            <span>Nouvel objectif</span>
          </button>
        </div>

        {/* Si l'utilisateur n'a AUCUN objectif */}
        {!currentGoal ? (
          <div
            className="card-box"
            style={{
              textAlign: "center",
              padding: 50,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: "rgba(16, 185, 129, 0.12)",
                color: "#10b981",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Target size={30} />
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 700 }}>Aucun objectif financier pour l'instant</h3>
            <p style={{ fontSize: 13, color: "var(--text-muted)", maxWidth: 420 }}>
              Vous n'avez pas encore enregistré d'objectif d'épargne. Définissez par exemple un projet d'achat de voiture, d'épargne de sécurité ou de voyage pour simuler vos scénarios.
            </p>
            <button className="btn-primary" onClick={handleOpenAdd}>
              <Plus size={16} />
              <span>Créer mon premier objectif</span>
            </button>
          </div>
        ) : (
          <>
            {/* Carte de l'objectif sélectionné */}
            <div className="card-box" style={{ padding: 28 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 24,
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: 16,
                    background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#ffffff",
                    flexShrink: 0,
                    boxShadow: "0 8px 20px -2px rgba(16, 185, 129, 0.35)",
                  }}
                >
                  <Target size={38} strokeWidth={2} />
                </div>

                <div style={{ flex: 1, minWidth: 260 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 8,
                    }}
                  >
                    <h2 style={{ fontSize: 20, fontWeight: 700 }}>
                      {currentGoal.title}
                    </h2>
                    <div style={{ display: "flex", gap: 10 }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: "6px 12px", fontSize: 12 }}
                        onClick={() => handleOpenEdit(currentGoal)}
                      >
                        <Edit size={14} />
                        <span>Modifier</span>
                      </button>
                      <button
                        type="button"
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#ef4444",
                          cursor: "pointer",
                        }}
                        onClick={() => handleDelete(currentGoal.id)}
                        title="Supprimer"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      margin: "12px 0",
                    }}
                  >
                    <div className="progress-bar-bg" style={{ height: 10 }}>
                      <div
                        className="progress-bar-fill"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 700, minWidth: 40 }}>
                      {progressPct}%
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 13,
                      color: "var(--text-muted)",
                    }}
                  >
                    <span>
                      Déjà épargné :{" "}
                      <strong style={{ color: "var(--text-main)" }}>
                        {Number(currentGoal.currentAmount).toLocaleString("fr-FR")} DH
                      </strong>
                    </span>
                    <span>
                      Reste à financer :{" "}
                      <strong style={{ color: "#10b981" }}>
                        {remaining.toLocaleString("fr-FR")} DH
                      </strong>
                    </span>
                    <span>
                      Date cible :{" "}
                      <strong style={{ color: "var(--text-main)" }}>
                        {currentGoal.deadline || "Non définie"}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Scénarios d'épargne réels */}
            <div style={{ marginTop: 10 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 10,
                }}
              >
                <div>
                  <h2 style={{ fontSize: 18, fontWeight: 700 }}>
                    Vos scénarios d'épargne calculés
                  </h2>
                  <p style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Calculs mathématiques déterministes basés sur vos revenus et vos dépenses prévues
                  </p>
                </div>
              </div>

              {planScenarios && planScenarios.length > 0 ? (
                <div className="scenarios-grid">
                  {planScenarios.map((s, idx) => {
                    const icons = [<PiggyBank size={15} key={1} />, <Zap size={15} key={2} />, <Leaf size={15} key={3} />];
                    const classes = ["classique", "agressive", "flexible"];
                    return (
                      <div className="scenario-card" key={s.id || idx}>
                        <span className={`scenario-badge ${classes[idx % 3]}`}>
                          {icons[idx % 3]}
                          {s.name}
                        </span>
                        <div className="scenario-amount">
                          Épargner {Math.round(s.monthly_savings).toLocaleString("fr-FR")} DH / mois
                        </div>
                        <div className="scenario-time">
                          <Calendar size={15} />
                          <span>
                            {s.months !== null
                              ? `Atteinte dans : ${s.months} mois`
                              : "Épargne insuffisante avec ce rythme"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="card-box" style={{ padding: 20, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
                  Renseignez vos revenus et charges fixes dans vos Paramètres pour que le moteur calcule vos scénarios personnalisés.
                </div>
              )}
            </div>
          </>
        )}

        {/* Modal Ajout / Modification */}
        {isModalOpen && (
          <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="modal-title">
                  {editingId ? "Modifier l'objectif" : "Nouvel objectif d'épargne"}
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
                  <label className="form-label">Titre du projet (ex: Achat Voiture, Voyage)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Ex: Voiture de rêve"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Montant cible (DH)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={form.targetAmount}
                    onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
                    placeholder="Ex: 60000"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Épargne déjà disponible pour ce projet (DH)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={form.currentAmount}
                    onChange={(e) => setForm({ ...form, currentAmount: e.target.value })}
                    placeholder="Ex: 10000"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Date limite souhaitée</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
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
                    {editingId ? "Mettre à jour" : "Créer l'objectif"}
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

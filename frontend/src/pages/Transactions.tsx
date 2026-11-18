import { useEffect, useState, useMemo } from "react";
import {
  Plus,
  Search,
  Calendar,
  Edit2,
  Trash2,
  Upload,
  X,
  Sparkles,
  ArrowDownRight,
  ArrowUpRight,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  previewCsv,
  commitCsv,
  suggestCategory,
  apiErrorMessage,
  type Transaction,
} from "../services/api";

const PRESET_CATEGORIES = [
  "Alimentation",
  "Transport",
  "Factures",
  "Loisirs",
  "Santé",
  "Logement",
  "Emploi",
  "Autre",
];

export default function Transactions() {
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all" | "income" | "expense">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("all");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Modal d'ajout / édition
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [suggesting, setSuggesting] = useState(false);

  const [form, setForm] = useState({
    amount: "",
    category: "Alimentation",
    description: "",
    date: new Date().toISOString().slice(0, 10),
    type: "expense" as "income" | "expense",
  });

  // État CSV
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [csvMapping, setCsvMapping] = useState<Record<string, string>>({});
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvMessage, setCsvMessage] = useState("");

  const loadData = async () => {
    try {
      const res = await getTransactions();
      setAllTransactions(res.data);
    } catch {
      // Erreur
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtrage combiné
  const filteredTransactions = useMemo(() => {
    return allTransactions.filter((tx) => {
      if (activeTab === "income" && tx.type !== "income") return false;
      if (activeTab === "expense" && tx.type !== "expense") return false;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matches =
          tx.description.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          String(tx.amount).includes(q);
        if (!matches) return false;
      }

      if (selectedMonth !== "all") {
        if (!tx.date.startsWith(selectedMonth)) return false;
      }

      return true;
    });
  }, [allTransactions, activeTab, searchQuery, selectedMonth]);

  // Pagination calculée
  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / itemsPerPage));
  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredTransactions.slice(start, start + itemsPerPage);
  }, [filteredTransactions, currentPage]);

  const handleOpenAddModal = () => {
    setEditingId(null);
    setForm({
      amount: "",
      category: "Alimentation",
      description: "",
      date: new Date().toISOString().slice(0, 10),
      type: "expense",
    });
    setIsModalOpen(true);
  };

  const handleEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setForm({
      amount: String(tx.amount),
      category: tx.category,
      description: tx.description,
      date: tx.date,
      type: tx.type,
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Voulez-vous vraiment supprimer cette transaction ?")) return;
    try {
      await deleteTransaction(id);
      setAllTransactions((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      alert(apiErrorMessage(err, "Erreur lors de la suppression."));
    }
  };

  const handleSuggestCategory = async () => {
    if (!form.description) return;
    setSuggesting(true);
    try {
      const res = await suggestCategory(form.description);
      if (res.data.category) {
        setForm((f) => ({ ...f, category: res.data.category || f.category }));
      }
    } catch {
      // Pas bloquant si ML hors ligne
    } finally {
      setSuggesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) {
      alert("Veuillez saisir un montant valide.");
      return;
    }

    try {
      const payload = {
        amount: Number(form.amount),
        category: form.category,
        description: form.description,
        date: form.date,
        type: form.type,
      };

      if (editingId) {
        const res = await updateTransaction(editingId, payload);
        setAllTransactions((prev) =>
          prev.map((t) => (t.id === editingId ? res.data : t))
        );
      } else {
        const res = await createTransaction(payload);
        setAllTransactions((prev) => [res.data, ...prev]);
      }

      setIsModalOpen(false);
    } catch (err) {
      alert(apiErrorMessage(err, "Erreur lors de l'enregistrement."));
    }
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const res = await previewCsv(file);
      const mapping = res.data.suggested_mapping || res.data.mapping || {};
      const rows = res.data.rows || [];
      const headers = res.data.headers || [];

      setCsvRows(rows);
      setCsvMapping(mapping);
      setCsvHeaders(headers);
      setCsvMessage(`✓ Fichier analysé : ${rows.length} transactions prêtes à être importées.`);
    } catch (err) {
      setCsvMessage(apiErrorMessage(err, "Erreur de lecture CSV."));
    }
  };

  const handleCommitCsv = async () => {
    try {
      const res = await commitCsv({ rows: csvRows, mapping: csvMapping });
      const count = res.data?.imported ?? csvRows.length;
      setCsvMessage(`✓ Importation réussie : ${count} transactions ajoutées !`);
      loadData();
      setTimeout(() => {
        setIsCsvModalOpen(false);
        setCsvRows([]);
        setCsvHeaders([]);
        setCsvMessage("");
      }, 1200);
    } catch (err) {
      setCsvMessage(apiErrorMessage(err, "Erreur lors de l'import."));
    }
  };

  const getCategoryClass = (category: string) => {
    const cat = category.toLowerCase();
    if (cat.includes("alim")) return "category-tag alimentation";
    if (cat.includes("trans")) return "category-tag transport";
    if (cat.includes("fact") || cat.includes("loyer")) return "category-tag factures";
    if (cat.includes("loisir")) return "category-tag loisirs";
    if (cat.includes("sant")) return "category-tag sante";
    return "category-tag autre";
  };

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header />

        {/* Header Title + Action Button */}
        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Transactions</h1>
            <p className="welcome-subtitle">
              Gérez toutes vos transactions en un seul endroit.
            </p>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <button
              className="btn-secondary"
              onClick={() => setIsCsvModalOpen(true)}
              title="Importer un fichier CSV"
            >
              <Upload size={16} />
              <span>Importer CSV</span>
            </button>

            <button
              className="btn-primary"
              onClick={handleOpenAddModal}
            >
              <Plus size={18} />
              <span>Ajouter une transaction</span>
            </button>
          </div>
        </div>

        {/* Filter Pills + Search + Month Selector */}
        <div className="filter-tabs-row">
          <div className="tabs-pills">
            <button
              type="button"
              className={`tab-pill ${activeTab === "all" ? "active" : ""}`}
              onClick={() => { setActiveTab("all"); setCurrentPage(1); }}
            >
              Tous
            </button>
            <button
              type="button"
              className={`tab-pill ${activeTab === "income" ? "active" : ""}`}
              onClick={() => { setActiveTab("income"); setCurrentPage(1); }}
            >
              Revenus
            </button>
            <button
              type="button"
              className={`tab-pill ${activeTab === "expense" ? "active" : ""}`}
              onClick={() => { setActiveTab("expense"); setCurrentPage(1); }}
            >
              Dépenses
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Calendar size={16} style={{ color: "var(--text-muted)" }} />
              <select
                className="select-filter"
                value={selectedMonth}
                onChange={(e) => { setSelectedMonth(e.target.value); setCurrentPage(1); }}
              >
                <option value="all">Toutes les dates</option>
                <option value="2026-11">Novembre 2026</option>
                <option value="2026-10">Octobre 2026</option>
                <option value="2026-09">Septembre 2026</option>
              </select>
            </div>

            <div className="header-search" style={{ width: 220 }}>
              <Search className="header-search-icon" size={15} />
              <input
                type="text"
                placeholder="Rechercher..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="table-container">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Catégorie</th>
                <th>Montant</th>
                <th>Type</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 30 }}>
                    Chargement des transactions...
                  </td>
                </tr>
              ) : paginatedTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 30, color: "var(--text-muted)" }}>
                    Aucune transaction trouvée.
                  </td>
                </tr>
              ) : (
                paginatedTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td>{tx.date}</td>
                    <td style={{ fontWeight: 600 }}>{tx.description || "Sans description"}</td>
                    <td>
                      <span className={getCategoryClass(tx.category)}>
                        {tx.category}
                      </span>
                    </td>
                    <td>
                      <span className={`amount-text ${tx.type}`}>
                        {tx.type === "income" ? "+" : "-"} {Number(tx.amount).toLocaleString("fr-FR")} DH
                      </span>
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: 12,
                          color: tx.type === "income" ? "#10b981" : "#ef4444",
                          fontWeight: 500,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        {tx.type === "income" ? (
                          <>
                            <ArrowUpRight size={14} /> Revenu
                          </>
                        ) : (
                          <>
                            <ArrowDownRight size={14} /> Dépense
                          </>
                        )}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        onClick={() => handleEdit(tx)}
                        style={{
                          background: "transparent",
                          border: "none",
                          cursor: "pointer",
                          color: "var(--text-muted)",
                          marginRight: 8,
                        }}
                        title="Modifier"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tx.id)}
                        style={{
                          background: "transparent",
                          border: "none",
                          cursor: "pointer",
                          color: "#ef4444",
                        }}
                        title="Supprimer"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* Pagination */}
          <div className="pagination-row">
            <span>
              Affichage de {filteredTransactions.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} à{" "}
              {Math.min(currentPage * itemsPerPage, filteredTransactions.length)} sur{" "}
              {filteredTransactions.length} résultats
            </span>

            <div className="page-buttons">
              <button
                className="page-num-btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                ‹
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).slice(0, 5).map((page) => (
                <button
                  key={page}
                  className={`page-num-btn ${page === currentPage ? "active" : ""}`}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              ))}
              <button
                className="page-num-btn"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                ›
              </button>
            </div>
          </div>
        </div>

        {/* Modal Ajout / Modification */}
        {isModalOpen && (
          <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="modal-title">
                  {editingId ? "Modifier la transaction" : "Ajouter une transaction"}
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
                  <label className="form-label">Type</label>
                  <div className="tabs-pills" style={{ width: "fit-content" }}>
                    <button
                      type="button"
                      className={`tab-pill ${form.type === "expense" ? "active" : ""}`}
                      onClick={() => setForm({ ...form, type: "expense" })}
                    >
                      Dépense
                    </button>
                    <button
                      type="button"
                      className={`tab-pill ${form.type === "income" ? "active" : ""}`}
                      onClick={() => setForm({ ...form, type: "income" })}
                    >
                      Revenu
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Montant (DH)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="Ex: 250"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Description / Libellé</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      type="text"
                      className="form-input"
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder="Ex: Courses Marjane"
                      required
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={handleSuggestCategory}
                      disabled={suggesting || !form.description}
                      title="Suggérer la catégorie automatiquement grâce à l'IA"
                    >
                      <Sparkles size={16} color="#10b981" />
                    </button>
                  </div>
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
                  <label className="form-label">Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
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
                    {editingId ? "Mettre à jour" : "Ajouter"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Import CSV */}
        {isCsvModalOpen && (
          <div className="modal-overlay" onClick={() => setIsCsvModalOpen(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 600 }}>
              <div className="modal-header">
                <h3 className="modal-title">Importer des transactions (CSV)</h3>
                <button
                  type="button"
                  onClick={() => setIsCsvModalOpen(false)}
                  style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="form-group">
                <label className="form-label">Sélectionner un fichier CSV</label>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleCsvFile}
                  className="form-input"
                />
              </div>

              {csvMessage && (
                <p style={{ fontSize: 13, color: "var(--primary)", margin: "8px 0" }}>
                  {csvMessage}
                </p>
              )}

              {csvHeaders.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
                    Correspondance des colonnes ({csvRows.length} lignes trouvées) :
                  </p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 12 }}>
                    {[
                      { key: "transaction_date", label: "Date *" },
                      { key: "amount", label: "Montant *" },
                      { key: "transaction_type", label: "Type (Dépense/Revenu)" },
                      { key: "category", label: "Catégorie" },
                      { key: "description", label: "Description" },
                    ].map(({ key, label }) => (
                      <div key={key}>
                        <label style={{ display: "block", marginBottom: 3, fontWeight: 500, color: "var(--text-muted)" }}>
                          {label}
                        </label>
                        <select
                          className="form-input"
                          style={{ padding: "6px 10px", fontSize: 12 }}
                          value={csvMapping[key] || ""}
                          onChange={(e) =>
                            setCsvMapping({ ...csvMapping, [key]: e.target.value })
                          }
                        >
                          <option value="">-- Non spécifié --</option>
                          {csvHeaders.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 24 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setIsCsvModalOpen(false)}
                >
                  Fermer
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={csvRows.length === 0}
                  onClick={handleCommitCsv}
                >
                  Confirmer l'import
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

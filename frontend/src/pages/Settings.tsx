import { useEffect, useState } from "react";
import { Database, Check, Sun, Moon, Upload } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import { getMe, updateProfile, apiErrorMessage } from "../services/api";
import { useTheme } from "../context/ThemeContext";

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<"profile" | "preferences" | "notifications" | "data">("profile");
  const [savedMessage, setSavedMessage] = useState("");
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: localStorage.getItem("user_name") || "Ismail Alahyane",
    email: "ismail@gmail.com",
    currency: "MAD",
    monthlyIncome: "8000",
    initialSavings: "10000",
    theme,
  });

  useEffect(() => {
    setForm((prev) => ({ ...prev, theme }));
  }, [theme]);

  useEffect(() => {
    getMe()
      .then((res) => {
        setForm((prev) => ({
          ...prev,
          name: res.data.name || prev.name,
          email: res.data.email || prev.email,
          currency: res.data.currency || "MAD",
          monthlyIncome: String(res.data.monthly_income ?? 8000),
          initialSavings: String(res.data.initial_savings ?? 10000),
        }));
      })
      .catch(() => undefined);
  }, []);

  const handleThemeChange = (newTheme: "light" | "dark") => {
    setTheme(newTheme);
    setForm((f) => ({ ...f, theme: newTheme }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSavedMessage("");

    try {
      await updateProfile({
        name: form.name,
        currency: form.currency,
        monthly_income: Number(form.monthlyIncome),
        initial_savings: Number(form.initialSavings),
      });
      localStorage.setItem("user_name", form.name);
      setSavedMessage("Modifications enregistrées avec succès !");
      setTimeout(() => setSavedMessage(""), 3000);
    } catch (err) {
      setError(apiErrorMessage(err, "Erreur lors de la sauvegarde."));
    }
  };

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header />

        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Paramètres</h1>
            <p className="welcome-subtitle">
              Personnalisez votre expérience.
            </p>
          </div>
        </div>

        {/* Tabs Bar */}
        <div
          style={{
            display: "flex",
            gap: 24,
            borderBottom: "1px solid var(--border-color)",
            paddingBottom: 4,
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            style={{
              background: "transparent",
              border: "none",
              padding: "10px 4px",
              fontSize: 14,
              fontWeight: 600,
              color: activeTab === "profile" ? "var(--primary)" : "var(--text-muted)",
              borderBottom: activeTab === "profile" ? "2px solid var(--primary)" : "none",
              cursor: "pointer",
            }}
          >
            Profil
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("preferences")}
            style={{
              background: "transparent",
              border: "none",
              padding: "10px 4px",
              fontSize: 14,
              fontWeight: 600,
              color: activeTab === "preferences" ? "var(--primary)" : "var(--text-muted)",
              borderBottom: activeTab === "preferences" ? "2px solid var(--primary)" : "none",
              cursor: "pointer",
            }}
          >
            Préférences
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("notifications")}
            style={{
              background: "transparent",
              border: "none",
              padding: "10px 4px",
              fontSize: 14,
              fontWeight: 600,
              color: activeTab === "notifications" ? "var(--primary)" : "var(--text-muted)",
              borderBottom: activeTab === "notifications" ? "2px solid var(--primary)" : "none",
              cursor: "pointer",
            }}
          >
            Notifications
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("data")}
            style={{
              background: "transparent",
              border: "none",
              padding: "10px 4px",
              fontSize: 14,
              fontWeight: 600,
              color: activeTab === "data" ? "var(--primary)" : "var(--text-muted)",
              borderBottom: activeTab === "data" ? "2px solid var(--primary)" : "none",
              cursor: "pointer",
            }}
          >
            Données
          </button>
        </div>

        {/* Form Container */}
        <form onSubmit={handleSave} className="settings-box">
          {savedMessage && (
            <div className="status-pill success" style={{ marginBottom: 20 }}>
              <Check size={16} />
              <span>{savedMessage}</span>
            </div>
          )}

          {error && (
            <div className="status-pill warning" style={{ marginBottom: 20 }}>
              <span>{error}</span>
            </div>
          )}

          {activeTab === "profile" && (
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 18 }}>
                Informations personnelles
              </h3>

              {/* Photo section */}
              <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 24 }}>
                <div
                  className="avatar-circle"
                  style={{ width: 64, height: 64, fontSize: 24 }}
                >
                  {form.name.charAt(0).toUpperCase()}
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => alert("Fonctionnalité photo prête")}
                >
                  <Upload size={14} />
                  <span>Changer la photo</span>
                </button>
              </div>

              <div className="form-group">
                <label className="form-label">Nom complet</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-input"
                  value={form.email}
                  disabled
                  style={{ opacity: 0.7, cursor: "not-allowed" }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Salaire mensuel net (DH)</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.monthlyIncome}
                  onChange={(e) => setForm({ ...form, monthlyIncome: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Épargne de départ (DH)</label>
                <input
                  type="number"
                  className="form-input"
                  value={form.initialSavings}
                  onChange={(e) => setForm({ ...form, initialSavings: e.target.value })}
                />
              </div>
            </div>
          )}

          {activeTab === "preferences" && (
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 18 }}>
                Préférences
              </h3>

              <div className="form-group">
                <label className="form-label">Devise principale</label>
                <select
                  className="form-select"
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                >
                  <option value="MAD">🇲🇦 MAD (Dirham Marocain)</option>
                  <option value="EUR">🇪🇺 EUR (Euro)</option>
                  <option value="USD">🇺🇸 USD (Dollar)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Mode d'affichage</label>
                <div style={{ display: "flex", gap: 12, marginTop: 4 }}>
                  <button
                    type="button"
                    className={`btn-secondary ${form.theme === "light" ? "active" : ""}`}
                    style={{
                      borderColor: form.theme === "light" ? "var(--primary)" : "var(--border-color)",
                      fontWeight: form.theme === "light" ? 600 : 400,
                    }}
                    onClick={() => handleThemeChange("light")}
                  >
                    <Sun size={16} />
                    <span>Clair</span>
                  </button>

                  <button
                    type="button"
                    className={`btn-secondary ${form.theme === "dark" ? "active" : ""}`}
                    style={{
                      borderColor: form.theme === "dark" ? "var(--primary)" : "var(--border-color)",
                      fontWeight: form.theme === "dark" ? 600 : 400,
                    }}
                    onClick={() => handleThemeChange("dark")}
                  >
                    <Moon size={16} />
                    <span>Sombre</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "notifications" && (
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 14 }}>
                Alertes & Notifications
              </h3>
              <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 16 }}>
                Configurez les rappels de factures récurrentes et les alertes d'anomalies de dépenses.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
                  <input type="checkbox" defaultChecked />
                  Alerter lorsqu'une dépense dépasse de 80% la médiane de la catégorie
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
                  <input type="checkbox" defaultChecked />
                  Rappel 3 jours avant l'échéance d'une charge récurrente (loyer, internet)
                </label>
              </div>
            </div>
          )}

          {activeTab === "data" && (
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 14 }}>
                Données & Confidentialité
              </h3>
              <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 16 }}>
                Conformément à la politique du projet, vos données financières restent privées et ne sont jamais partagées à un service externe sans consentement.
              </p>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => alert("Export JSON / CSV généré")}
              >
                <Database size={15} />
                <span>Exporter toutes mes données</span>
              </button>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 32 }}>
            <button type="submit" className="btn-primary">
              Sauvegarder les modifications
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

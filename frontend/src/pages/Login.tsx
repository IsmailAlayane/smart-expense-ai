import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Lock, ArrowRight, TrendingUp, Sun, Moon, ArrowLeft } from "lucide-react";
import { apiErrorMessage, getMe, loginUser, saveSession } from "../services/api";
import { useTheme } from "../context/ThemeContext";

export default function Login() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await loginUser({ email, password });
      localStorage.setItem("access_token", response.data.access_token);

      const account = await getMe();
      saveSession(response.data.access_token, account.data);
      navigate("/dashboard");
    } catch (err) {
      localStorage.removeItem("access_token");
      setError(apiErrorMessage(err, "Email ou mot de passe incorrect."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <Link to="/" className="auth-back-link">
          <ArrowLeft size={16} />
          <span>Accueil</span>
        </Link>
        <button
          type="button"
          className="theme-icon-btn"
          onClick={toggleTheme}
          title={theme === "dark" ? "Passer au mode clair" : "Passer au mode sombre"}
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-header">
          <div className="auth-logo-badge">
            <TrendingUp size={28} strokeWidth={2.6} />
          </div>
          <h1 className="auth-title">Bienvenue !</h1>
          <p className="auth-subtitle">
            Connectez-vous à votre espace <strong>Smart Expense AI</strong>
          </p>
        </div>

        {/* Champ Email */}
        <div className="form-group" style={{ marginBottom: 4 }}>
          <label className="form-label" htmlFor="email">Adresse email</label>
          <div className="auth-input-wrapper">
            <Mail className="auth-input-icon" size={17} />
            <input
              id="email"
              type="email"
              className="auth-input"
              autoComplete="email"
              placeholder="ex: ismail@gmail.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        {/* Champ Mot de passe */}
        <div className="form-group" style={{ marginBottom: 4 }}>
          <label className="form-label" htmlFor="password">Mot de passe</label>
          <div className="auth-input-wrapper">
            <Lock className="auth-input-icon" size={17} />
            <input
              id="password"
              type="password"
              className="auth-input"
              autoComplete="current-password"
              placeholder="••••••••"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="status-pill warning" style={{ width: "100%", justifyContent: "center" }}>
            <span>{error}</span>
          </div>
        )}

        <button className="auth-btn-submit" type="submit" disabled={loading}>
          <span>{loading ? "Connexion en cours..." : "Se connecter"}</span>
          <ArrowRight size={17} />
        </button>

        <p className="auth-footer-text">
          Pas encore de compte ?{" "}
          <Link to="/register" className="auth-link">
            Créer un compte
          </Link>
        </p>
      </form>
    </div>
  );
}

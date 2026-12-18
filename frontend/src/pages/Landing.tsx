import { Link } from "react-router-dom";
import {
  TrendingUp,
  BrainCircuit,
  CalendarClock,
  Target,
  MessageSquareText,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Sun,
  Moon,
  CheckCircle2,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import heroBanner from "../assets/hero-banner.jpg";

const FEATURES = [
  {
    icon: BrainCircuit,
    color: "#10b981",
    bg: "rgba(16, 185, 129, 0.12)",
    title: "Prévisions Machine Learning",
    desc: "Estimez vos dépenses du mois prochain par catégorie grâce à nos modèles entraînés sans fuite temporelle.",
  },
  {
    icon: CalendarClock,
    color: "#3b82f6",
    bg: "rgba(59, 130, 246, 0.12)",
    title: "Factures & Charges Fixes",
    desc: "Centralisez loyer, internet et abonnements. Confirmez chaque paiement en 1 clic sans jamais le compter deux fois.",
  },
  {
    icon: Target,
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.12)",
    title: "Objectifs & Scénarios",
    desc: "Simulez 3 plans d'épargne réalistes (Classique, Agressif, Flexible) pour financer votre voiture ou vos projets.",
  },
  {
    icon: MessageSquareText,
    color: "#8b5cf6",
    bg: "rgba(139, 92, 246, 0.12)",
    title: "Assistant IA Groq",
    desc: "Posez vos questions en langage naturel. L'IA analyse vos vraies données en MAD sans jamais inventer de chiffres.",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Créez votre profil financier",
    desc: "Indiquez votre salaire mensuel, votre épargne initiale et vos factures fixes en Dirhams (MAD).",
  },
  {
    num: "02",
    title: "Suivez ou importez vos dépenses",
    desc: "Ajoutez vos transactions au quotidien ou importez un fichier CSV bancaire avec catégorisation automatique.",
  },
  {
    num: "03",
    title: "Anticipez et atteignez vos objectifs",
    desc: "Visualisez vos prévisions, repérez les écarts inhabituels et ajustez votre plan d'épargne avec l'Assistant IA.",
  },
];

export default function Landing() {
  const { theme, toggleTheme } = useTheme();
  const isLoggedIn = Boolean(localStorage.getItem("access_token"));

  return (
    <div className="landing-page">
      {/* Top Navbar */}
      <header className="landing-nav">
        <div className="landing-container landing-nav-inner">
          <Link to="/" className="landing-brand">
            <div className="auth-logo-badge" style={{ width: 40, height: 40, borderRadius: 11, marginBottom: 0 }}>
              <TrendingUp size={21} strokeWidth={2.6} />
            </div>
            <div className="landing-brand-text">
              Smart <span>Expense AI</span>
            </div>
          </Link>

          <nav className="landing-links">
            <a href="#features">Fonctionnalités</a>
            <a href="#workflow">Comment ça marche</a>
            <a href="#trust">Transparence</a>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="theme-icon-btn"
              onClick={toggleTheme}
              title={theme === "dark" ? "Passer au mode clair" : "Passer au mode sombre"}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {isLoggedIn ? (
              <Link to="/dashboard" className="btn-primary">
                <span>Mon Dashboard</span>
                <ArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Se connecter
                </Link>
                <Link to="/register" className="btn-primary">
                  <span>Commencer</span>
                  <ArrowRight size={16} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="landing-hero">
        <div className="landing-container landing-hero-grid">
          <div className="landing-hero-copy">
            <div className="landing-badge">
              <Sparkles size={14} />
              <span>Gestion financière · Machine Learning · Groq IA</span>
            </div>

            <h1 className="landing-title">
              Maîtrisez vos dépenses. <span>Anticipez votre avenir.</span>
            </h1>

            <p className="landing-subtitle">
              <strong>Smart Expense AI</strong> est votre assistant personnel de gestion budgétaire en Dirhams (MAD).
              L&apos;application centralise vos revenus, déduit automatiquement vos factures fixes chaque mois, prédit vos dépenses variables par Machine Learning, détecte les anomalies et vous aide à atteindre vos objectifs d&apos;épargne avec un assistant IA transparent.
            </p>

            <div className="landing-cta-row">
              <Link
                to={isLoggedIn ? "/dashboard" : "/register"}
                className="btn-primary landing-cta-main"
              >
                <span>{isLoggedIn ? "Accéder au Dashboard" : "Créer un compte gratuit"}</span>
                <ArrowRight size={18} />
              </Link>
              <a href="#features" className="btn-secondary landing-cta-alt">
                <span>Découvrir les fonctionnalités</span>
              </a>
            </div>

            <div className="landing-trust-pills">
              <span><CheckCircle2 size={15} color="#10b981" /> Données privées isolées</span>
              <span><CheckCircle2 size={15} color="#10b981" /> Zéro chiffre inventé par l&apos;IA</span>
              <span><CheckCircle2 size={15} color="#10b981" /> Import CSV intelligent</span>
            </div>
          </div>

          {/* Visual Banner & Live Preview Card */}
          <div className="landing-visual-col">
            <div className="landing-banner-wrap">
              <img
                src={heroBanner}
                alt="Smart Expense AI - Gestion financière intelligente et prévisions ML"
                className="landing-banner-img"
              />
            </div>

            <div className="landing-preview-card">
              <div className="landing-preview-header">
                <div>
                  <div className="landing-preview-kicker">Aperçu en temps réel</div>
                  <div className="landing-preview-heading">Tableau de bord · MAD</div>
                </div>
                <span className="status-pill success" style={{ fontSize: 11 }}>
                  <CheckCircle2 size={13} />
                  <span>Tout est en ordre</span>
                </span>
              </div>

              <div className="landing-preview-stats">
                <div className="landing-mini-stat">
                  <span>Solde disponible</span>
                  <strong style={{ color: "#10b981" }}>+5 000 DH</strong>
                </div>
                <div className="landing-mini-stat">
                  <span>Factures fixes</span>
                  <strong>3 000 DH</strong>
                </div>
                <div className="landing-mini-stat">
                  <span>Prévision ML</span>
                  <strong>2 500 DH</strong>
                </div>
                <div className="landing-mini-stat">
                  <span>Objectif Voiture</span>
                  <strong>60 000 DH</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <h2>Tout ce qu&apos;il faut pour piloter votre budget</h2>
            <p>
              Une séparation claire entre calculs financiers exacts, Machine Learning prédictif et explications IA.
            </p>
          </div>

          <div className="landing-features-grid">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="landing-feature-card">
                  <div
                    className="landing-feature-icon"
                    style={{ background: feat.bg, color: feat.color }}
                  >
                    <Icon size={22} />
                  </div>
                  <h3>{feat.title}</h3>
                  <p>{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section id="workflow" className="landing-section landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-head">
            <h2>Opérationnel en moins de 2 minutes</h2>
            <p>Démarrez immédiatement, même sans historique bancaire préalable.</p>
          </div>

          <div className="landing-steps-grid">
            {STEPS.map((step) => (
              <div key={step.num} className="landing-step-card">
                <div className="landing-step-num">{step.num}</div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust / Footer CTA */}
      <section id="trust" className="landing-section">
        <div className="landing-container">
          <div className="landing-cta-banner">
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div className="landing-trust-icon">
                <ShieldCheck size={26} />
              </div>
              <div>
                <h3>Prêt à prendre le contrôle de vos finances ?</h3>
                <p>
                  Connectez-vous ou créez votre compte personnel pour accéder à votre tableau de bord et à l&apos;Assistant IA.
                </p>
              </div>
            </div>
            <Link to={isLoggedIn ? "/dashboard" : "/register"} className="btn-primary">
              <span>{isLoggedIn ? "Ouvrir le Dashboard" : "Démarrer maintenant"}</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <span>© 2026 Smart Expense AI · Devise MAD</span>
          <span>Calculs déterministes · Machine Learning · Assistant Groq</span>
        </div>
      </footer>
    </div>
  );
}

import { useState } from "react";
import { Bell, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface HeaderProps {
  title?: string;
  subtitle?: string;
  onSearch?: (query: string) => void;
  hasNotifications?: boolean;
}

export default function Header({
  title,
  subtitle,
  onSearch,
  hasNotifications = false,
}: HeaderProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const userName = localStorage.getItem("user_name") || "Ismail Alahyane";

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    if (onSearch) {
      onSearch(val);
    }
  };

  return (
    <header className="top-header">
      {title ? (
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>{title}</h1>
          {subtitle && (
            <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>
              {subtitle}
            </p>
          )}
        </div>
      ) : (
        <div className="header-search">
          <Search className="header-search-icon" size={17} />
          <input
            type="text"
            value={query}
            onChange={handleSearchChange}
            placeholder="Rechercher une transaction, un objectif..."
          />
        </div>
      )}

      <div className="header-right" style={{ marginLeft: "auto" }}>
        <button
          className="icon-badge-btn"
          aria-label="Notifications"
          onClick={() => navigate("/insights")}
          title="Alertes et notifications"
        >
          <Bell size={19} />
          {hasNotifications && <span className="badge-dot" />}
        </button>

        <div
          className="avatar-circle"
          style={{ width: 38, height: 38, cursor: "pointer" }}
          onClick={() => navigate("/settings")}
          title={userName}
        >
          {userName.charAt(0).toUpperCase()}
        </div>
      </div>
    </header>
  );
}

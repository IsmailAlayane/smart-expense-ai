import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Receipt,
  CalendarClock,
  BrainCircuit,
  Target,
  MessageSquareText,
  Settings,
  Sun,
  Moon,
  TrendingUp,
  LogOut,
} from "lucide-react";
import { logout } from "../services/api";
import { useTheme } from "../context/ThemeContext";

const menuItems = [
  { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { name: "Transactions", path: "/transactions", icon: Receipt },
  { name: "Factures fixes", path: "/recurring", icon: CalendarClock },
  { name: "Prévisions", path: "/predictions", icon: BrainCircuit },
  { name: "Objectifs", path: "/goals", icon: Target },
  { name: "Assistant IA", path: "/assistant", icon: MessageSquareText },
  { name: "Paramètres", path: "/settings", icon: Settings },
];

export default function Sidebar() {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  const userName = localStorage.getItem("user_name") || "Ismail Alahyane";

  const toggleTheme = (newTheme: "light" | "dark") => {
    setTheme(newTheme);
  };

  const handleLogout = (e: React.MouseEvent) => {
    e.stopPropagation();
    logout();
    navigate("/login");
  };

  return (
    <aside className="sidebar">
      <div className="logo-container">
        <div className="logo-icon">
          <TrendingUp size={22} strokeWidth={2.6} />
        </div>
        <div className="logo-text">
          Smart
          <span>Expense AI</span>
        </div>
      </div>

      <nav>
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/dashboard"}
              className={({ isActive }) =>
                isActive ? "nav-item active" : "nav-item"
              }
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="theme-toggle-container">
          <button
            type="button"
            className={`theme-btn ${theme === "light" ? "active" : ""}`}
            onClick={() => toggleTheme("light")}
            title="Mode clair"
          >
            <Sun size={14} />
          </button>
          <button
            type="button"
            className={`theme-btn ${theme === "dark" ? "active" : ""}`}
            onClick={() => toggleTheme("dark")}
            title="Mode sombre"
          >
            <Moon size={14} />
          </button>
        </div>

        <div
          className="user-profile-card"
          onClick={() => navigate("/settings")}
          title="Gérer le profil"
        >
          <div className="avatar-circle">
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className="user-info">
            <div className="user-name">{userName}</div>
            <div className="user-role">Utilisateur</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            style={{
              marginLeft: "auto",
              background: "transparent",
              border: "none",
              color: "#94a3b8",
              cursor: "pointer",
            }}
            title="Se déconnecter"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}

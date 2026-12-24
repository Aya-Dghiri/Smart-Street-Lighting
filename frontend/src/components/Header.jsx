import { Bell, MessageCircle, ChevronDown, LogOut } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import logo from "../assets/logo.png";

function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navigationItems = [
    { label: "Vue d'ensemble", path: "/" },
    { label: "Surveillance", path: "/monitoring" },
    { label: "Analyse", path: "/analytics" },
    { label: "Énergie", path: "/energy" },
    { label: "Alertes", path: "/alerts" },
    ...(user?.role === "ADMIN"
      ? [
          { label: "Utilisateurs", path: "/users" },
          { label: "Historique", path: "/audit-logs" },
        ]
      : []),
    { label: "Paramètres", path: "/settings" },
  ];

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const initials = user?.name
    ? user.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()
    : "U";

  return (
    <header className="topbar">
      <div className="logo">
        <img src={logo} alt="Logo Smart Lighting" className="logo-image" />
      </div>

      <nav className="navigation">
        {navigationItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/"}
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="topbar-actions">
        <button className="icon-button" title="Notifications" type="button">
          <Bell size={19} />
        </button>

        <button className="icon-button" title="Messages" type="button">
          <MessageCircle size={19} />
        </button>

        <div className="avatar" title={user?.name || "Utilisateur"}>
          {initials}
        </div>

        <span style={{ fontSize: "13px" }}>{user?.name}</span>
        <ChevronDown size={16} color="#77736D" />

        <button
          className="icon-button"
          title="Déconnexion"
          type="button"
          onClick={handleLogout}
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}

export default Header;

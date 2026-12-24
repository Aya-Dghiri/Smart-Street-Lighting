import { useCallback, useEffect, useState } from "react";
import {
  ClipboardList,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  Mail,
  UserCheck,
  UserX,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import api from "../services/api";

const ACTIONS = [
  { value: "LOGIN_SUCCESS", label: "Connexion réussie" },
  { value: "LOGIN_FAILURE", label: "Échec de connexion" },
  { value: "USER_CREATED", label: "Création de compte" },
  { value: "USER_EMAIL_UPDATED", label: "Modification d'e-mail" },
  { value: "USER_ACTIVATED", label: "Activation de compte" },
  { value: "USER_DEACTIVATED", label: "Désactivation de compte" },
  { value: "DEVICE_CREATED", label: "Création d'appareil" },
  { value: "DEVICE_UPDATED", label: "Modification d'appareil" },
  { value: "DEVICE_USERS_ASSIGNED", label: "Affectation des utilisateurs" },
  { value: "LED_COMMAND_PUBLISHED", label: "Commande LED publiée" },
  { value: "DEVICE_DELETED", label: "Suppression d'appareil" },
  { value: "AUTOMATION_SETTINGS_UPDATED", label: "Paramètres d'automatisation" },
  { value: "SIMULATED_FAULT_CREATED", label: "Défaut simulé créé" },
  { value: "ALERT_SETTINGS_UPDATED", label: "Paramètres des alertes" },
  { value: "ALERT_ACKNOWLEDGED", label: "Alerte prise en charge" },
  { value: "ALERT_RESOLVED", label: "Alerte résolue" },
];

const ACTION_INFO = {
  USER_CREATED: { label: "Compte créé", icon: UserPlus, color: "#168653", background: "#e8f7ef" },
  USER_EMAIL_UPDATED: { label: "E-mail modifié", icon: Mail, color: "#3977bd", background: "#eaf2ff" },
  USER_ACTIVATED: { label: "Compte activé", icon: UserCheck, color: "#168653", background: "#e8f7ef" },
  USER_DEACTIVATED: { label: "Compte désactivé", icon: UserX, color: "#d94f1d", background: "#fff0e9" },
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDetails(details) {
  if (!details) return "Aucun détail";
  if (typeof details === "string") return details;
  try {
    return Object.entries(details)
      .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : value}`)
      .join(" · ");
  } catch {
    return "Détails indisponibles";
  }
}

function AuditLogs() {
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAuditLogs = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = {
        page: pagination.page,
        limit: pagination.limit,
      };

      if (action) params.action = action;
      if (from) params.from = from;
      if (to) params.to = `${to}T23:59:59.999`;

      const response = await api.get("/audit", { params });
      const result = response.data;

      setRecords(Array.isArray(result.data) ? result.data : []);
      setPagination((current) => ({
        ...current,
        ...(result.pagination || {}),
      }));
    } catch (err) {
      setRecords([]);
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        "Impossible de charger l'historique. Vérifiez votre connexion et vos droits ADMIN."
      );
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, action, from, to]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAuditLogs();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadAuditLogs]);

  const resetFilters = () => {
    setAction("");
    setFrom("");
    setTo("");
    setPagination((current) => ({ ...current, page: 1 }));
  };

  const changePage = (nextPage) => {
    setPagination((current) => ({
      ...current,
      page: nextPage,
    }));
  };

  return (
    <main className="audit-page" style={{ display: "flex", flexDirection: "column", gap: 25 }}>
      <section className="page-heading">
        <div>
          <h1>Historique des <span>actions</span></h1>
          <p>Suivi des opérations administratives et traçabilité des comptes utilisateurs.</p>
        </div>
        <button
          type="button"
          onClick={loadAuditLogs}
          disabled={loading}
          className="add-user-button"
        >
          <RefreshCw size={16} />
          Actualiser
        </button>
      </section>

      <section className="dashboard-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
        <div className="stat-card">
          <div className="stat-top">
            <span>Actions trouvées</span>
            <div className="stat-icon"><ClipboardList size={19} /></div>
          </div>
          <div className="stat-value">{pagination.total ?? 0}</div>
          <p className="stat-description">Selon les filtres sélectionnés</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Page actuelle</span>
            <div className="stat-icon green-icon"><ShieldCheck size={19} /></div>
          </div>
          <div className="stat-value">{pagination.page} / {Math.max(pagination.totalPages || 1, 1)}</div>
          <p className="stat-description">Historique paginé</p>
        </div>
      </section>

      <section className="content-card users-list-card">
        <div style={{ marginBottom: 22 }}>
          <h2>Filtres de recherche</h2>
          <p className="muted">Filtrer les actions par type et par période.</p>
        </div>

        <div className="devices-toolbar" style={{ flexWrap: "wrap" }}>
          <div className="devices-filters" style={{ flexWrap: "wrap" }}>
            <label className="filter-box">
              <Search size={16} />
              <select
                value={action}
                onChange={(event) => {
                  setAction(event.target.value);
                  setPagination((current) => ({ ...current, page: 1 }));
                }}
              >
                <option value="">Toutes les actions</option>
                {ACTIONS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>

            <label className="filter-box">
              Du
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setPagination((current) => ({ ...current, page: 1 }));
                }}
              />
            </label>

            <label className="filter-box">
              Au
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(event) => {
                  setTo(event.target.value);
                  setPagination((current) => ({ ...current, page: 1 }));
                }}
              />
            </label>
          </div>

          <button type="button" className="cancel-button" onClick={resetFilters}>
            Réinitialiser
          </button>
        </div>

        {error && (
          <div className="alert-notice" role="alert">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        <div className="devices-table-wrapper">
          <table className="devices-table">
            <thead>
              <tr>
                <th>Date et heure</th>
                <th>Administrateur</th>
                <th>Action</th>
                <th>Ressource</th>
                <th>Résultat</th>
                <th>Détails</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: 35 }}>
                    Chargement de l'historique...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: 35 }}>
                    Aucune action trouvée pour ces filtres.
                  </td>
                </tr>
              ) : (
                records.map((record) => {
                  const info = ACTION_INFO[record.action] || {
                    label: record.action || "Action inconnue",
                    icon: ClipboardList,
                    color: "#77736d",
                    background: "#f2f0eb",
                  };
                  const Icon = info.icon;

                  return (
                    <tr key={record._id || record.id}>
                      <td>{formatDate(record.createdAt)}</td>
                      <td>
                        <div className="device-name">
                          <div className="user-avatar">
                            {(record.actorEmail || "A").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <strong>{record.actorEmail || "Utilisateur inconnu"}</strong>
                            <span>{record.actorRole || "—"}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "7px 10px",
                            borderRadius: 20,
                            color: info.color,
                            background: info.background,
                            fontSize: 11,
                          }}
                        >
                          <Icon size={14} />
                          {info.label}
                        </span>
                      </td>
                      <td>
                        <strong>{record.resourceType || "—"}</strong>
                        <div className="muted">{record.resourceId || ""}</div>
                      </td>
                      <td>
                        <span className={`connection-badge ${record.outcome === "SUCCESS" ? "online" : "offline"}`}>
                          {record.outcome || "—"}
                        </span>
                      </td>
                      <td style={{ whiteSpace: "normal", minWidth: 180, maxWidth: 300 }}>
                        {formatDetails(record.details)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="table-footer" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span>
            {records.length} résultat(s) affiché(s) · {pagination.total || 0} au total
          </span>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              type="button"
              className="action-icon"
              title="Page précédente"
              disabled={loading || pagination.page <= 1}
              onClick={() => changePage(pagination.page - 1)}
            >
              <ChevronLeft size={18} />
            </button>

            <span>Page {pagination.page} / {Math.max(pagination.totalPages || 1, 1)}</span>

            <button
              type="button"
              className="action-icon"
              title="Page suivante"
              disabled={loading || pagination.page >= (pagination.totalPages || 1)}
              onClick={() => changePage(pagination.page + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      <p className="dashboard-footer">
        Smart Street Lighting · Journal d'audit réservé aux administrateurs
      </p>
    </main>
  );
}

export default AuditLogs;

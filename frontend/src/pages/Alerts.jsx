import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, AlertCircle, CheckCircle2, Clock,
  WifiOff, Sun, Search, Check, Bell, Zap
} from "lucide-react";
import api from "../services/api";

const typeLabels = {
  LOW_LUMINOSITY: "Faible luminosité",
  DEVICE_OFFLINE: "Lampadaire hors ligne",
  ANOMALY: "Anomalie détectée",
  SIMULATED_FAULT: "Défaillance simulée"
};

const severityLabels = {
  INFO: "Information",
  WARNING: "Avertissement",
  CRITICAL: "Critique"
};

const statusLabels = {
  ACTIVE: "Active",
  ACKNOWLEDGED: "Confirmée",
  RESOLVED: "Résolue"
};

function alertIcon(type) {
  if (type === "DEVICE_OFFLINE") return <WifiOff size={20} />;
  if (type === "LOW_LUMINOSITY") return <Sun size={20} />;
  if (type === "SIMULATED_FAULT") return <Zap size={20} />;
  return <AlertTriangle size={20} />;
}

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAlerts = async () => {
    try {
      const response = await api.get("/alerts?limit=200&page=1");
      setAlerts(Array.isArray(response.data?.data) ? response.data.data : []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.error || "Impossible de charger les alertes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(loadAlerts);
    const timer = setInterval(loadAlerts, 15000);
    return () => clearInterval(timer);
  }, []);

  const updateAlert = async (alert, action) => {
    try {
      setBusyId(alert._id);
      setError("");
      setNotice("");
      await api.patch(`/alerts/${alert._id}/${action}`);
      setNotice(action === "resolve" ? "Alerte résolue avec succès." : "Alerte confirmée.");
      await loadAlerts();
    } catch (err) {
      setError(err.response?.data?.error || "L'opération sur l'alerte a échoué.");
    } finally {
      setBusyId(null);
    }
  };

  const activeAlerts = alerts.filter((a) => a.status === "ACTIVE" || a.status === "ACKNOWLEDGED");
  const criticalCount = activeAlerts.filter((a) => a.severity === "CRITICAL").length;
  const warningCount = activeAlerts.filter((a) => a.severity === "WARNING").length;
  const resolvedCount = alerts.filter((a) => a.status === "RESOLVED").length;

  const filteredAlerts = useMemo(() => alerts.filter((alert) => {
    const matchesSearch = [
      alert.deviceId, alert.message, alert.type, alert.faultType
    ].filter(Boolean).join(" ").toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "all" ||
      filter === "active" && alert.status === "ACTIVE" ||
      filter === "critical" && alert.severity === "CRITICAL" && alert.status !== "RESOLVED" ||
      filter === "warning" && alert.severity === "WARNING" && alert.status !== "RESOLVED" ||
      filter === "resolved" && alert.status === "RESOLVED";

    return matchesSearch && matchesFilter;
  }), [alerts, filter, search]);

  return (
    <main className="alerts-page">
      <section className="page-heading">
        <div>
          <h1>Alertes et incidents</h1>
          <div className="date-label">Surveillance des événements du système</div>
        </div>
      </section>

      {error && <p className="error-message">{error}</p>}
      {notice && <p className="success-message">{notice}</p>}

      <section className="alert-summary">
        <div className="stat-card">
          <div className="stat-top"><div className="stat-icon"><Bell size={20} /></div></div>
          <div className="stat-value">{activeAlerts.length}</div>
          <p className="stat-description">Incidents non résolus</p>
        </div>
        <div className="stat-card">
          <div className="stat-top"><div className="stat-icon red-icon"><AlertCircle size={20} /></div></div>
          <div className="stat-value">{criticalCount}</div>
          <p className="stat-description">Attention immédiate</p>
        </div>
        <div className="stat-card">
          <div className="stat-top"><div className="stat-icon"><AlertTriangle size={20} /></div></div>
          <div className="stat-value">{warningCount}</div>
          <p className="stat-description">À surveiller</p>
        </div>
        <div className="stat-card">
          <div className="stat-top"><div className="stat-icon green-icon"><CheckCircle2 size={20} /></div></div>
          <div className="stat-value">{resolvedCount}</div>
          <p className="stat-description">Alertes résolues</p>
        </div>
      </section>

      <section className="content-card alerts-list-card">
        <div className="devices-toolbar">
          <p className="muted">{filteredAlerts.length} alerte(s) affichée(s)</p>
          <div className="search-box">
            <Search size={17} />
            <input
              type="search"
              placeholder="Rechercher un appareil ou une alerte..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>

        <div className="alert-filter-tabs">
          {[
            ["all", "Toutes"],
            ["active", "Actives"],
            ["critical", "Critiques"],
            ["warning", "Avertissements"],
            ["resolved", "Résolues"]
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`alert-filter ${filter === value ? "selected" : ""}`}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="alerts-list">
          {loading ? <p className="muted">Chargement des alertes...</p> :
            filteredAlerts.length === 0 ? (
              <p className="empty-devices">Aucune alerte ne correspond à votre recherche.</p>
            ) : filteredAlerts.map((alert) => (
              <article
                key={alert._id}
                className={`alert-item ${alert.status === "RESOLVED" ? "resolved-alert" : ""}`}
              >
                <div className={`alert-item-icon ${(alert.severity || "WARNING").toLowerCase()}`}>
                  {alertIcon(alert.type)}
                </div>
                <div className="alert-item-content">
                  <div className="alert-item-title">
                    <strong>{typeLabels[alert.type] || alert.type}</strong>
                    <span className={`severity-badge ${(alert.severity || "WARNING").toLowerCase()}`}>
                      {severityLabels[alert.severity] || alert.severity}
                    </span>
                    {alert.status === "RESOLVED" && (
                      <span className="resolved-badge">Résolue</span>
                    )}
                  </div>
                  <p>{alert.message}</p>
                  <div className="alert-metadata">
                    <span>Appareil : {alert.deviceId}</span>
                    {alert.faultType && <span>Type : {alert.faultType}</span>}
                    <span><Clock size={13} /> {alert.createdAt ? new Date(alert.createdAt).toLocaleString("fr-FR") : "Date inconnue"}</span>
                    <span>État : {statusLabels[alert.status] || alert.status}</span>
                  </div>
                  {alert.status !== "RESOLVED" && (
                    <div className="alert-actions">
                      {alert.status === "ACTIVE" && (
                        <button
                          type="button"
                          className="resolve-button"
                          disabled={busyId === alert._id}
                          onClick={() => updateAlert(alert, "acknowledge")}
                        >
                          <Check size={15} /> {busyId === alert._id ? "..." : "Confirmer"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="resolve-button"
                        disabled={busyId === alert._id}
                        onClick={() => updateAlert(alert, "resolve")}
                      >
                        <CheckCircle2 size={15} /> Résoudre
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
        </div>
      </section>
      <p className="dashboard-footer">Subject 15 · Smart Street Lighting</p>
    </main>
  );
}

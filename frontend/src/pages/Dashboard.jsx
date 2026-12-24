import { useCallback, useEffect, useState } from "react";
import {
  Lightbulb, Activity, Sun, Leaf, ArrowUpRight,
  Wifi, AlertTriangle, Zap
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from "recharts";
import StatCard from "../components/StatCard";
import api from "../services/api";
import photo from "../assets/photo.jpg";

function Dashboard() {
  const [devices, setDevices] = useState([]);
  const [telemetry, setTelemetry] = useState([]);
  const [stats, setStats] = useState(null);
  const [energy, setEnergy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        api.get("/devices"),
        api.get("/telemetry", { params: { limit: 200 } }),
        api.get("/telemetry/stats"),
        api.get("/energy/stats"),
      ]);

      if (results[0].status === "fulfilled") {
        setDevices(results[0].value.data);
      }

      if (results[1].status === "fulfilled") {
        setTelemetry(results[1].value.data.data || []);
      }

      if (results[2].status === "fulfilled") {
        setStats(results[2].value.data.statistics);
      }

      if (results[3].status === "fulfilled") {
        setEnergy(results[3].value.data.summary);
      }

      const failed = results.every((item) => item.status === "rejected");
      setError(
        failed
          ? "Impossible de charger les données. Vérifiez votre connexion."
          : ""
      );
    } catch {
      setError("Une erreur est survenue lors du chargement des données.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadData);
    const interval = setInterval(loadData, 15000);
    return () => clearInterval(interval);
  }, [loadData]);

  const onlineCount = devices.filter((d) => d.status === "online").length;
  const offlineCount = devices.length - onlineCount;
  const automaticCount = devices.filter((d) => d.mode === "automatic").length;

  const chartData = [...telemetry]
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    .map((item) => ({
      time: new Date(item.timestamp).toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      value: item.luminosity,
    }));

  const averageLuminosity =
    stats?.averageLuminosity == null
      ? "—"
      : `${Number(stats.averageLuminosity).toFixed(1)} %`;

  const savingPercentage =
    energy?.coveredHours > 0
      ? `${Number(energy.savingPercentage).toFixed(1)} %`
      : "—";

  return (
    <main className="dashboard">
      <section className="page-heading">
        <div>
          <h1>Bienvenue dans votre <span>Smart</span><br />Lighting System</h1>
          <p>Vue d'ensemble de vos lampadaires connectés et de leurs performances.</p>
        </div>
        <div className="date-label">
          <span>●</span> Actualisation automatique toutes les 15 secondes
        </div>
      </section>

      <section className="hero-panel">
        <div className="hero-content">
          <span className="hero-tag">RÉSEAU D'ÉCLAIRAGE INTELLIGENT</span>
          <h2>Un éclairage intelligent<br />pour une ville plus durable.</h2>
          <p>
            Consultez l'état des lampadaires, suivez les mesures
            enregistrées et analysez la consommation énergétique.
          </p>
          <div className="hero-status">
            <span className="status-dot"></span>
            {loading ? "Chargement des données..." : "Données du système disponibles"}
          </div>
        </div>

        <div className="hero-visual">
          <img
            src={photo}
            alt="Route urbaine équipée d'un éclairage intelligent"
            className="hero-image"
          />
          <div className="hero-floating-card">
            <div className="floating-icon"><Lightbulb size={20} /></div>
            <div>
              <strong>État du réseau</strong>
              <span>{onlineCount} appareil(s) connecté(s)</span>
            </div>
            <Wifi size={19} color="#16A36A" />
          </div>
        </div>
      </section>

      {error && <p className="empty-devices">{error}</p>}

      <section className="dashboard-grid">
        <StatCard
          title="Total des lampadaires"
          value={loading ? "..." : devices.length}
          description="Appareils enregistrés"
          icon={Lightbulb}
          color="#F05A24"
        />
        <StatCard
          title="Appareils connectés"
          value={loading ? "..." : onlineCount}
          description={`${offlineCount} appareil(s) hors ligne`}
          icon={Activity}
          color="#16A36A"
        />
        <StatCard
          title="Luminosité moyenne"
          value={loading ? "..." : averageLuminosity}
          description="Moyenne des mesures enregistrées (0–100 %)"
          icon={Sun}
          color="#E5A900"
        />
        <StatCard
          title="Énergie économisée"
          value={loading ? "..." : savingPercentage}
          description={
            energy?.coveredHours > 0
              ? `${energy.estimatedSavedKWh} kWh estimés`
              : "Données insuffisantes pour une estimation"
          }
          icon={Leaf}
          color="#16A36A"
        />
      </section>

      <section className="dashboard-bottom">
        <div className="content-card chart-card">
          <div className="section-heading">
            <div>
              <h2>Évolution de la luminosité</h2>
              <p className="muted">Historique des mesures enregistrées</p>
            </div>
            <div className="chart-icon"><ArrowUpRight size={19} /></div>
          </div>

          <div className="chart-area">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="luminosityGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F05A24" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#F05A24" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEECE7" />
                  <XAxis dataKey="time" axisLine={false} tickLine={false}
                    tick={{ fill: "#85827C", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} axisLine={false} tickLine={false}
                    tick={{ fill: "#85827C", fontSize: 11 }} />
                  <Tooltip formatter={(value) => [`${value} %`, "Luminosité"]} />
                  <Area type="monotone" dataKey="value" name="Luminosité (%)"
                    stroke="#F05A24" strokeWidth={3}
                    fill="url(#luminosityGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="empty-devices">
                {loading
                  ? "Chargement des mesures..."
                  : "Aucune mesure de luminosité disponible pour le moment."}
              </p>
            )}
          </div>
        </div>

        <div className="content-card alerts-card">
          <div className="section-heading">
            <div>
              <h2>État du système</h2>
              <p className="muted">État de connexion des appareils</p>
            </div>
            <Activity color="#F05A24" />
          </div>

          <div className="overview-item">
            <div className="overview-icon online"><Wifi size={19} /></div>
            <div className="overview-text">
              <strong>En ligne</strong>
              <span>Appareils connectés</span>
            </div>
            <strong>{onlineCount}</strong>
          </div>

          <div className="overview-item">
            <div className="overview-icon offline"><AlertTriangle size={19} /></div>
            <div className="overview-text">
              <strong>Hors ligne</strong>
              <span>Appareils déconnectés</span>
            </div>
            <strong>{offlineCount}</strong>
          </div>

          <div className="overview-item">
            <div className="overview-icon energy"><Zap size={19} /></div>
            <div className="overview-text">
              <strong>Mode automatique</strong>
              <span>Appareils en mode automatique</span>
            </div>
            <strong>{automaticCount}</strong>
          </div>

          <div className="alert-notice">
            <AlertTriangle size={18} />
            <span>
              {offlineCount > 0
                ? `${offlineCount} appareil(s) sont actuellement hors ligne.`
                : "Aucun appareil hors ligne détecté."}
            </span>
          </div>
        </div>
      </section>

      <p className="dashboard-footer">
        Smart Street Lighting System · Sujet 15
      </p>
    </main>
  );
}

export default Dashboard;

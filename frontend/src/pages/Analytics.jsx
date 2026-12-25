import { useEffect, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend
} from "recharts";
import api from "../services/api";

const format = (value, digits = 1) =>
  Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : "—";

export default function Analytics() {
  const [devices, setDevices] = useState([]);
  const [records, setRecords] = useState([]);
  const [stats, setStats] = useState(null);
  const [energy, setEnergy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = async () => {
    try {
      const results = await Promise.all([
        api.get("/devices"),
        api.get("/telemetry?limit=200"),
        api.get("/telemetry/stats"),
        api.get("/energy/stats")
      ]);

      setDevices(Array.isArray(results[0].data) ? results[0].data : []);
      setRecords(Array.isArray(results[1].data?.data) ? results[1].data.data : []);
      setStats(results[2].data?.statistics || null);
      setEnergy(results[3].data?.summary || null);
      setError("");
    } catch (err) {
      setError(err.response?.data?.error || "Impossible de charger les analyses.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(loadData);
    const timer = setInterval(loadData, 15000);
    return () => clearInterval(timer);
  }, []);

  const online = devices.filter((d) => d.status === "online").length;
  const offline = devices.length - online;
  const average = stats?.averageLuminosity;
  const chartMap = new Map();

  [...records]
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    .forEach((record) => {
    const date = new Date(record.timestamp);
    if (Number.isNaN(date.getTime())) return;
    const key = date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
    const item = chartMap.get(key) || { day: key, total: 0, count: 0 };
    item.total += Number(record.luminosity) || 0;
    item.count += 1;
    chartMap.set(key, item);
  });

  const chartData = Array.from(chartMap.values())
    .map((item) => ({ day: item.day, luminosity: item.total / item.count }))
    .slice(-7);

  const availabilityData = [
    { name: "En ligne", value: online },
    { name: "Hors ligne", value: offline }
  ].filter((item) => item.value > 0);

  return (
    <main className="analytics-page">
      <section className="page-heading">
        <div>
          <h1>Analytics</h1>
          <p className="date-label">Analyse basée sur les données enregistrées du système</p>
        </div>
      </section>

      {error && <p className="error-message">{error}</p>}
      {loading ? <p className="muted">Chargement des données...</p> : (
        <>
          <section className="dashboard-grid">
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon">☀</span></div>
              <div className="stat-value">{average == null ? "—" : `${format(average)}%`}</div>
              <p className="stat-description">Luminosité moyenne mesurée</p>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon">⚡</span></div>
              <div className="stat-value">{format(energy?.totalConsumptionKWh, 3)} kWh</div>
              <p className="stat-description">Consommation estimée</p>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon">●</span></div>
              <div className="stat-value">{online} / {devices.length}</div>
              <p className="stat-description">Lampadaires en ligne</p>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon">↗</span></div>
              <div className="stat-value">{energy?.coveredHours > 0 ? `${format(energy.savingPercentage)}%` : "—"}</div>
              <p className="stat-description">Économie énergétique estimée</p>
            </div>
          </section>

          <section className="content-card analytics-chart-card">
            <div className="section-heading">
              <div>
                <h2>Évolution de la luminosité</h2>
                <p className="muted">Moyenne des mesures disponibles par jour</p>
              </div>
            </div>
            <div className="analytics-chart" style={{ minHeight: 280 }}>
              {chartData.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="day" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip formatter={(value) => [`${format(value)}%`, "Luminosité"]} />
                    <Bar dataKey="luminosity" name="Luminosité (%)" fill="#e99b35" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="muted">Aucune mesure de télémétrie disponible.</p>}
            </div>
          </section>

          <section className="content-card network-chart-card">
            <div className="section-heading">
              <div>
                <h2>Disponibilité du réseau</h2>
                <p className="muted">État actuel des lampadaires enregistrés</p>
              </div>
            </div>
            <div className="network-chart" style={{ minHeight: 260 }}>
              {availabilityData.length ? (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={availabilityData} dataKey="value" nameKey="name" outerRadius={85} label>
                      {availabilityData.map((entry) => (
                        <Cell key={entry.name} fill={entry.name === "En ligne" ? "#22a06b" : "#dc6464"} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="muted">Aucun lampadaire enregistré.</p>}
            </div>
          </section>
        </>
      )}
      <p className="dashboard-footer">Subject 15 · Smart Street Lighting</p>
    </main>
  );
}

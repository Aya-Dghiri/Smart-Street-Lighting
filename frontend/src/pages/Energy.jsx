import { useEffect, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend
} from "recharts";
import api from "../services/api";

const number = (value, digits = 3) =>
  Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : "—";

export default function Energy() {
  const [summary, setSummary] = useState(null);
  const [devices, setDevices] = useState([]);
  const [methodology, setMethodology] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadEnergy = async () => {
    try {
      const response = await api.get("/energy/stats");
      setSummary(response.data?.summary || null);
      setDevices(Array.isArray(response.data?.devices) ? response.data.devices : []);
      setMethodology(response.data?.methodology || null);
      setError("");
    } catch (err) {
      setError(err.response?.data?.error || "Impossible de charger les données énergétiques.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(loadEnergy);
    const timer = setInterval(loadEnergy, 20000);
    return () => clearInterval(timer);
  }, []);

  const chartData = devices.map((device) => ({
    name: device.name || device.deviceId,
    consommation: Number(device.consumptionKWh) || 0,
    economie: Number(device.estimatedSavedKWh) || 0
  }));

  return (
    <main className="energy-page">
      <section className="page-heading">
        <div>
          <h1>Energy Management</h1>
          <span className="date-label">Suivi estimé de la consommation énergétique</span>
        </div>
      </section>

      {error && <p className="error-message">{error}</p>}
      {loading ? <p className="muted">Chargement des données énergétiques...</p> : (
        <>
          <section className="energy-hero">
            <div className="energy-hero-content">
              <span className="hero-tag">SUSTAINABLE SMART LIGHTING</span>
              <h2>Économie énergétique estimée</h2>
              <div className="energy-saving-value">
                {summary?.coveredHours > 0 ? `${number(summary.savingPercentage, 1)}%` : "—"}
              </div>
              <p>Comparaison avec un fonctionnement continu des LED sur les intervalles valides.</p>
            </div>
            <div className="energy-hero-decoration">
              <div className="energy-circle">⚡</div>
              <div className="energy-decoration-label">Smart Energy</div>
            </div>
          </section>

          <section className="dashboard-grid">
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon">⚡</span></div>
              <div className="stat-value">{number(summary?.totalConsumptionKWh)} kWh</div>
              <p className="stat-description">Consommation estimée</p>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon green-icon">↘</span></div>
              <div className="stat-value">{number(summary?.estimatedSavedKWh)} kWh</div>
              <p className="stat-description">Énergie économisée estimée</p>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon green-icon">◷</span></div>
              <div className="stat-value">{number(summary?.totalOffHours, 1)} h</div>
              <p className="stat-description">Durée LED éteinte</p>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon">●</span></div>
              <div className="stat-value">{summary?.configuredDevices ?? 0}</div>
              <p className="stat-description">Lampadaires configurés en puissance</p>
            </div>
          </section>

          <section className="content-card energy-chart-card">
            <div className="section-heading">
              <div>
                <h2>Consommation par lampadaire</h2>
                <p className="muted">Consommation et économie estimée par appareil</p>
              </div>
            </div>
            <div className="energy-chart" style={{ minHeight: 300 }}>
              {chartData.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip formatter={(value) => [`${number(value)} kWh`]} />
                    <Legend />
                    <Bar dataKey="consommation" name="Consommation (kWh)" fill="#e99b35" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="economie" name="Économie estimée (kWh)" fill="#22a06b" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="muted">Aucune donnée énergétique disponible pour les appareils.</p>}
            </div>
          </section>

          <section className="content-card energy-chart-card">
            <div className="section-heading">
              <div>
                <h2>Méthodologie de calcul</h2>
                <p className="muted">{methodology?.description || "Estimation calculée à partir des mesures de télémétrie."}</p>
              </div>
            </div>
            <p className="muted">
              Intervalles maximum pris en compte : {methodology?.maximumIntervalSeconds ?? 30} secondes.
              Les intervalles plus longs sont exclus et aucune extrapolation n'est faite avant la première
              mesure ou après la dernière mesure.
            </p>
            <p className="muted">
              Intervalles valides : {summary?.validIntervals ?? 0} · Intervalles exclus : {summary?.excludedIntervals ?? 0}
            </p>
          </section>
        </>
      )}
      <p className="dashboard-footer">Subject 15 · Smart Street Lighting</p>
    </main>
  );
}

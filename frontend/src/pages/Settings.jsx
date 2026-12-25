import { useEffect, useState } from "react";
import { SlidersHorizontal, Clock, Wifi, Settings as SettingsIcon, Save, RefreshCw } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/useAuth";

const defaultConfig = {
  mode: "automatic",
  threshold: 30,
  hysteresis: 5,
  scheduleEnabled: false,
  onTime: "18:00",
  offTime: "06:00",
  timezone: "Africa/Casablanca"
};

export default function Settings() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState("");
  const [config, setConfig] = useState(defaultConfig);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDevices = async () => {
    try {
      const response = await api.get("/devices");
      const list = Array.isArray(response.data) ? response.data : [];
      setDevices(list);
      setDeviceId((current) => current && list.some((device) => device.deviceId === current) ? current : (list[0]?.deviceId || ""));
      setError("");
    } catch (err) {
      setError(err.response?.data?.error || "Impossible de charger les lampadaires.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(loadDevices);
  }, []);

  const selectedDevice = devices.find((device) => device.deviceId === deviceId);

  useEffect(() => {
    if (!selectedDevice) return;

    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;

      setConfig({
        mode: selectedDevice.mode || "automatic",
        threshold: selectedDevice.automation?.threshold ?? 30,
        hysteresis: selectedDevice.automation?.hysteresis ?? 5,
        scheduleEnabled: selectedDevice.schedule?.enabled ?? false,
        onTime: selectedDevice.schedule?.onTime || "18:00",
        offTime: selectedDevice.schedule?.offTime || "06:00",
        timezone: selectedDevice.schedule?.timezone || "Africa/Casablanca"
      });
    });

    return () => {
      active = false;
    };
  }, [selectedDevice]);

  const change = (field, value) => {
    setConfig((current) => ({ ...current, [field]: value }));
  };

  const handleSave = async () => {
    if (!selectedDevice || !isAdmin) return;
    setSaving(true);
    setError("");
    setMessage("");

    try {
      if (config.mode !== selectedDevice.mode) {
        await api.put(`/devices/${encodeURIComponent(deviceId)}`, {
          mode: config.mode
        });
      }

      await api.put(`/devices/${encodeURIComponent(deviceId)}/automation`, {
        automation: {
          threshold: Number(config.threshold),
          hysteresis: Number(config.hysteresis)
        },
        schedule: {
          enabled: Boolean(config.scheduleEnabled),
          onTime: config.onTime,
          offTime: config.offTime,
          timezone: config.timezone
        }
      });

      setMessage("Configuration enregistrée avec succès.");
      await loadDevices();
    } catch (err) {
      setError(err.response?.data?.error || "Échec de l'enregistrement de la configuration.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!selectedDevice) return;
    setConfig({
      mode: selectedDevice.mode || "automatic",
      threshold: selectedDevice.automation?.threshold ?? 30,
      hysteresis: selectedDevice.automation?.hysteresis ?? 5,
      scheduleEnabled: selectedDevice.schedule?.enabled ?? false,
      onTime: selectedDevice.schedule?.onTime || "18:00",
      offTime: selectedDevice.schedule?.offTime || "06:00",
      timezone: selectedDevice.schedule?.timezone || "Africa/Casablanca"
    });
    setMessage("");
    setError("");
  };

  return (
    <main className="settings-page">
      <div className="page-heading">
        <div>
          <h1>Paramètres</h1>
          <span className="date-label">Configuration des lampadaires et du contrôle automatique</span>
        </div>
      </div>

      {error && <p className="error-message">{error}</p>}
      {message && <p className="success-message">{message}</p>}

      <section className="settings-grid">
        <section className="settings-card">
          <div className="settings-card-heading">
            <div className="settings-icon orange-icon"><SlidersHorizontal size={20} /></div>
            <div><h2>Configuration du lampadaire</h2><p className="muted">Choisissez un appareil</p></div>
          </div>
          <div className="settings-field">
            <label htmlFor="device-select">Lampadaire</label>
            <select id="device-select" value={deviceId} onChange={(event) => { setDeviceId(event.target.value); setMessage(""); setError(""); }}>
              {devices.length === 0 && <option value="">Aucun appareil disponible</option>}
              {devices.map((device) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.name || device.deviceId} ({device.deviceId})
                </option>
              ))}
            </select>
          </div>
          <div className="settings-field">
            <label htmlFor="mode-select">Mode de fonctionnement</label>
            <select id="mode-select" value={config.mode} disabled={!isAdmin || !selectedDevice} onChange={(event) => change("mode", event.target.value)}>
              <option value="automatic">Automatique</option>
              <option value="manual">Manuel</option>
            </select>
          </div>
          <div className="settings-field">
            <label htmlFor="threshold">Seuil de luminosité : {config.threshold}%</label>
            <input id="threshold" type="range" min="0" max="100" value={config.threshold} disabled={!isAdmin || !selectedDevice} onChange={(event) => change("threshold", Number(event.target.value))} />
          </div>
          <div className="settings-field">
            <label htmlFor="hysteresis">Hystérésis : {config.hysteresis}%</label>
            <input id="hysteresis" type="range" min="0" max="50" value={config.hysteresis} disabled={!isAdmin || !selectedDevice} onChange={(event) => change("hysteresis", Number(event.target.value))} />
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-heading">
            <div className="settings-icon purple-icon"><Clock size={20} /></div>
            <div><h2>Programmation horaire</h2><p className="muted">Plage de fonctionnement automatique</p></div>
          </div>
          <div className="settings-field">
            <label>
              <input type="checkbox" checked={config.scheduleEnabled} disabled={!isAdmin || !selectedDevice} onChange={(event) => change("scheduleEnabled", event.target.checked)} />
              Activer la programmation
            </label>
          </div>
          <div className="settings-field">
            <label htmlFor="on-time">Heure d'allumage</label>
            <input id="on-time" type="time" value={config.onTime} disabled={!isAdmin || !selectedDevice} onChange={(event) => change("onTime", event.target.value)} />
          </div>
          <div className="settings-field">
            <label htmlFor="off-time">Heure d'extinction</label>
            <input id="off-time" type="time" value={config.offTime} disabled={!isAdmin || !selectedDevice} onChange={(event) => change("offTime", event.target.value)} />
          </div>
          <div className="settings-field">
            <label htmlFor="timezone">Fuseau horaire</label>
            <input id="timezone" type="text" value={config.timezone} disabled={!isAdmin || !selectedDevice} onChange={(event) => change("timezone", event.target.value)} />
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-heading">
            <div className="settings-icon green-icon"><Wifi size={20} /></div>
            <div><h2>Connexion du système</h2><p className="muted">Informations disponibles</p></div>
          </div>
          <div className="connection-row"><span>API Backend</span><strong>http://localhost:3000/api</strong></div>
          <div className="connection-row"><span>Base de données</span><strong>MongoDB</strong></div>
          <div className="connection-row"><span>Communication</span><strong>MQTT</strong></div>
          <p className="settings-note">
            L'état de connexion MQTT en temps réel n'est pas exposé par l'API actuelle.
            Cette page n'affiche donc pas de statut de connexion non vérifié.
          </p>
        </section>

        <section className="settings-card">
          <div className="settings-card-heading">
            <div className="settings-icon blue-icon"><SettingsIcon size={20} /></div>
            <div><h2>Informations générales</h2><p className="muted">Application Smart Street Lighting</p></div>
          </div>
          <div className="connection-row"><span>Projet</span><strong>Subject 15</strong></div>
          <div className="connection-row"><span>Utilisateur</span><strong>{user?.name || user?.email || "Connecté"}</strong></div>
          <div className="connection-row"><span>Rôle</span><strong>{user?.role || "USER"}</strong></div>
          <p className="settings-note">
            Les préférences globales de notifications et de luminosité de l'interface ne sont pas persistées par le Backend actuel.
          </p>
        </section>
      </section>

      {!isAdmin && <p className="settings-note">Mode consultation : seul un administrateur peut modifier et enregistrer la configuration des appareils.</p>}

      <div className="settings-actions">
        <button type="button" className="reset-button" onClick={handleReset} disabled={!selectedDevice || saving}>
          <RefreshCw size={16} /> Réinitialiser
        </button>
        <button type="button" className="save-button" onClick={handleSave} disabled={!isAdmin || !selectedDevice || saving}>
          <Save size={16} /> {saving ? "Enregistrement..." : "Enregistrer"}
        </button>
      </div>
      {loading && <p className="muted">Chargement des appareils...</p>}
    </main>
  );
}

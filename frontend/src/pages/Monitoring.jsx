import { useCallback, useEffect, useState } from "react";
import {
  Search, Lightbulb, Wifi, WifiOff,
  Power, SlidersHorizontal
} from "lucide-react";
import api from "../services/api";

function Monitoring() {
  const [devices, setDevices] = useState([]);
  const [latestTelemetry, setLatestTelemetry] = useState({});
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState({});

  const loadDevices = useCallback(async () => {
    try {
      const [deviceResponse, telemetryResponse] = await Promise.all([
        api.get("/devices"),
        api.get("/telemetry", { params: { limit: 200 } }),
      ]);

      const deviceList = deviceResponse.data || [];
      const records = telemetryResponse.data.data || [];
      const latest = {};

      records.forEach((record) => {
        if (!latest[record.deviceId]) {
          latest[record.deviceId] = record;
        }
      });

      setDevices(deviceList);
      setLatestTelemetry(latest);

      setPending((previous) => {
        const next = { ...previous };
        Object.entries(next).forEach(([id, target]) => {
          if (latest[id] && latest[id].led === target) {
            delete next[id];
          }
        });
        return next;
      });

      setError("");
    } catch (err) {
      setError(
        err.response?.data?.error ||
        "Unable to retrieve devices. Check your connection."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadDevices);
    const interval = setInterval(loadDevices, 5000);
    return () => clearInterval(interval);
  }, [loadDevices]);

  const sendLedCommand = async (device) => {
    const target = !device.led;

    setNotice("");
    setError("");
    setPending((previous) => ({ ...previous, [device.deviceId]: target }));

    try {
      await api.post(`/devices/${encodeURIComponent(device.deviceId)}/command`, {
        led: target,
      });

      setNotice(
        `Command sent to ${device.name}. Waiting for device telemetry confirmation.`
      );
    } catch (err) {
      setPending((previous) => {
        const next = { ...previous };
        delete next[device.deviceId];
        return next;
      });

      setError(
        err.response?.data?.error ||
        "The LED command could not be sent."
      );
    }
  };

  const filteredDevices = devices.filter((device) => {
    const location = device.location || "";
    const matchesSearch =
      device.name?.toLowerCase().includes(search.toLowerCase()) ||
      device.deviceId?.toLowerCase().includes(search.toLowerCase()) ||
      location.toLowerCase().includes(search.toLowerCase());

    const matchesFilter = filter === "all" || device.status === filter;
    return matchesSearch && matchesFilter;
  });

  const onlineCount = devices.filter((d) => d.status === "online").length;
  const offlineCount = devices.length - onlineCount;

  return (
    <main className="monitoring-page">
      <section className="page-heading">
        <div>
          <h1>Smart <span>Monitoring</span></h1>
          <p>Manage and monitor your connected street lights.</p>
        </div>
        <div className="date-label">
          <span>●</span> Device management
        </div>
      </section>

      <section className="monitor-summary">
        <div className="content-card monitor-summary-card">
          <div className="stat-icon"><Lightbulb size={21} /></div>
          <div><span>Total devices</span><strong>{loading ? "..." : devices.length}</strong></div>
        </div>
        <div className="content-card monitor-summary-card">
          <div className="stat-icon green-icon"><Wifi size={21} /></div>
          <div><span>Online devices</span><strong>{loading ? "..." : onlineCount}</strong></div>
        </div>
        <div className="content-card monitor-summary-card">
          <div className="stat-icon red-icon"><WifiOff size={21} /></div>
          <div><span>Offline devices</span><strong>{loading ? "..." : offlineCount}</strong></div>
        </div>
      </section>

      {(error || notice) && (
        <p className={error ? "empty-devices" : "table-footer"}>
          {error || notice}
        </p>
      )}

      <section className="content-card devices-section">
        <div className="devices-toolbar">
          <div>
            <h2>Street Lights</h2>
            <p className="muted">Live data from the backend</p>
          </div>

          <div className="devices-filters">
            <div className="search-box">
              <Search size={18} />
              <input
                type="text"
                placeholder="Search a lamp..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="filter-box">
              <SlidersHorizontal size={17} />
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">All devices</option>
                <option value="online">Online</option>
                <option value="offline">Offline</option>
              </select>
            </div>
          </div>
        </div>

        <div className="devices-table-wrapper">
          <table className="devices-table">
            <thead>
              <tr>
                <th>Device</th>
                <th>Location</th>
                <th>Luminosity (%)</th>
                <th>Connection</th>
                <th>Mode</th>
                <th>LED Control</th>
              </tr>
            </thead>
            <tbody>
              {filteredDevices.map((device) => {
                const measurement = latestTelemetry[device.deviceId];
                const isPending = Object.prototype.hasOwnProperty.call(
                  pending,
                  device.deviceId
                );

                return (
                  <tr key={device.deviceId}>
                    <td>
                      <div className="device-name">
                        <div className="device-icon"><Lightbulb size={19} /></div>
                        <div>
                          <strong>{device.name}</strong>
                          <span>{device.deviceId}</span>
                        </div>
                      </div>
                    </td>
                    <td>{device.location || "Not specified"}</td>
                    <td>
                      <strong>
                        {measurement ? `${measurement.luminosity} %` : "—"}
                      </strong>
                    </td>
                    <td>
                      <span className={`connection-badge ${device.status}`}>
                        {device.status === "online"
                          ? <Wifi size={13} />
                          : <WifiOff size={13} />}
                        {device.status || "unknown"}
                      </span>
                    </td>
                    <td>
                      <span className="mode-badge">{device.mode || "—"}</span>
                    </td>
                    <td>
                      <button
                        className={`led-button ${device.led ? "led-on" : "led-off"}`}
                        disabled={
                          device.status !== "online" ||
                          device.mode !== "manual" ||
                          isPending
                        }
                        onClick={() => sendLedCommand(device)}
                        title={
                          device.mode !== "manual"
                            ? "Switch the device to manual mode first"
                            : isPending
                              ? "Waiting for telemetry confirmation"
                              : "Send LED command"
                        }
                      >
                        <Power size={15} />
                        {isPending
                          ? "WAIT..."
                          : device.led
                            ? "ON"
                            : "OFF"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {!loading && filteredDevices.length === 0 && (
            <p className="empty-devices">
              {devices.length === 0
                ? "No devices are registered in the backend yet."
                : "No devices found."}
            </p>
          )}
        </div>

        <p className="table-footer">
          Showing {filteredDevices.length} of {devices.length} devices
          {" · "}Refresh every 5 seconds
        </p>
      </section>
    </main>
  );
}

export default Monitoring;

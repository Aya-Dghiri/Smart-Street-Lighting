import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/useAuth";

import Header from "./components/Header";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Monitoring from "./pages/Monitoring";
import Analytics from "./pages/Analytics";
import Energy from "./pages/Energy";
import Alerts from "./pages/Alerts";
import Users from "./pages/Users";
import Settings from "./pages/Settings";
import AuditLogs from "./pages/AuditLogs";

function ProtectedLayout() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div style={{ padding: "40px" }}>Chargement...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app">
      <Header />
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/monitoring" element={<Monitoring />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/energy" element={<Energy />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route
          path="/users"
          element={user.role === "ADMIN" ? <Users /> : <Navigate to="/" replace />}
        />
        <Route
          path="/audit-logs"
          element={user.role === "ADMIN" ? <AuditLogs /> : <Navigate to="/" replace />}
        />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/*" element={<ProtectedLayout />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;

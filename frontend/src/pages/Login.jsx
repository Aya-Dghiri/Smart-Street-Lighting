import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        "Connexion impossible. VÃ©rifiez vos identifiants et le serveur."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      padding: "24px",
      background: "#f3f6fb"
    }}>
      <form onSubmit={handleSubmit} style={{
        width: "100%",
        maxWidth: "420px",
        padding: "36px",
        borderRadius: "16px",
        background: "#fff",
        boxShadow: "0 8px 32px rgba(0,0,0,0.08)"
      }}>
        <h1 style={{ marginBottom: "8px" }}>Smart Street Lighting</h1>
        <p style={{ color: "#64748b", marginBottom: "28px" }}>
          Connectez-vous Ã  votre espace
        </p>

        <label htmlFor="email">Adresse e-mail</label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          style={{
            display: "block",
            width: "100%",
            boxSizing: "border-box",
            padding: "12px",
            margin: "8px 0 18px",
            border: "1px solid #cbd5e1",
            borderRadius: "8px"
          }}
        />

        <label htmlFor="password">Mot de passe</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          style={{
            display: "block",
            width: "100%",
            boxSizing: "border-box",
            padding: "12px",
            margin: "8px 0 18px",
            border: "1px solid #cbd5e1",
            borderRadius: "8px"
          }}
        />

        {error && (
          <p role="alert" style={{ color: "#dc2626", marginBottom: "16px" }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          style={{
            width: "100%",
            padding: "13px",
            border: 0,
            borderRadius: "8px",
            background: "#2563eb",
            color: "#fff",
            fontWeight: 600,
            cursor: submitting ? "wait" : "pointer"
          }}
        >
          {submitting ? "Connexion..." : "Se connecter"}
        </button>
      </form>
    </main>
  );
}
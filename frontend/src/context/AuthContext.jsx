import { useEffect, useState } from "react";
import api from "../services/api";
import AuthContext from "./AuthContextValue";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem("ssl_token"))
  );

  useEffect(() => {
    const token = localStorage.getItem("ssl_token");

    if (!token) return;

    api.get("/auth/me")
      .then((response) => setUser(response.data.user))
      .catch(() => {
        localStorage.removeItem("ssl_token");
        localStorage.removeItem("ssl_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const response = await api.post("/auth/login", { email, password });
    const { token, user: loggedUser } = response.data;

    localStorage.setItem("ssl_token", token);
    localStorage.setItem("ssl_user", JSON.stringify(loggedUser));
    setUser(loggedUser);

    return loggedUser;
  };

  const logout = () => {
    localStorage.removeItem("ssl_token");
    localStorage.removeItem("ssl_user");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
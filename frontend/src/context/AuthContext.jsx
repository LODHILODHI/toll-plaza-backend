import React, { createContext, useContext, useMemo, useState, useEffect } from "react";
import { api } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      setReady(true);
      return;
    }
    api("/api/user/me")
      .then((data) => setUser(data))
      .catch(() => {
        localStorage.removeItem("accessToken");
        setUser(null);
      })
      .finally(() => setReady(true));
  }, []);

  const login = async (cnic, password) => {
    const data = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ cnic, password }),
    });
    localStorage.setItem("accessToken", data.accessToken);
    setUser(data.user);
    return data.user;
  };

  const register = async (body) => {
    const data = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    });
    localStorage.setItem("accessToken", data.accessToken);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    localStorage.removeItem("accessToken");
    setUser(null);
  };

  const value = useMemo(
    () => ({
      user,
      ready,
      login,
      register,
      logout,
      setUser,
    }),
    [user, ready]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}

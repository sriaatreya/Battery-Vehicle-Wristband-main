import React, { createContext, useContext, useEffect, useState } from "react";
import api from "@/lib/api";

const AuthCtx = createContext(null);

/**
 * Auth state.
 * - JWT is stored in an httpOnly cookie by the backend on login/verify-otp.
 * - CSRF token is stored in a JS-readable cookie and echoed via X-CSRF-Token header (see api.js).
 * - Only the `user` object is persisted in localStorage for fast UI hydration; a background
 *   /auth/me call reconciles the session on load.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cached = localStorage.getItem("bv_user");
    if (cached) {
      try { setUser(JSON.parse(cached)); } catch (e) { /* ignore */ }
    }
    // Reconcile with server; if unauthenticated, clear
    api.get("/auth/me")
      .then((r) => {
        setUser(r.data);
        localStorage.setItem("bv_user", JSON.stringify(r.data));
      })
      .catch(() => {
        localStorage.removeItem("bv_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("bv_user", JSON.stringify(data.user));
    if (data.user?.counter_id) localStorage.setItem("bv_counter_id", data.user.counter_id);
    setUser(data.user);
    return data.user;
  };

  const devoteeLogin = async (mobile, otp, name) => {
    const { data } = await api.post("/auth/devotee/verify-otp", { mobile, otp, name });
    localStorage.setItem("bv_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try { await api.post("/auth/logout"); } catch (e) { /* still clear locally */ }
    localStorage.removeItem("bv_user");
    localStorage.removeItem("bv_counter_id");
    setUser(null);
  };

  return (
    <AuthCtx.Provider value={{ user, setUser, login, devoteeLogin, logout, loading }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);

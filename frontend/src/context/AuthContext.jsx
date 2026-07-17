import React, { createContext, useContext, useEffect, useState } from "react";
import api from "@/lib/api";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("bv_token");
    const stored = localStorage.getItem("bv_user");
    if (token && stored) {
      setUser(JSON.parse(stored));
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("bv_token", data.token);
    localStorage.setItem("bv_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const devoteeLogin = async (mobile, otp, name) => {
    const { data } = await api.post("/auth/devotee/verify-otp", { mobile, otp, name });
    localStorage.setItem("bv_token", data.token);
    localStorage.setItem("bv_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem("bv_token");
    localStorage.removeItem("bv_user");
    setUser(null);
  };

  return (
    <AuthCtx.Provider value={{ user, setUser, login, devoteeLogin, logout, loading }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);

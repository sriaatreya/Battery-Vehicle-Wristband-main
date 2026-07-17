import React, { useState } from "react";
import { Outlet, Navigate } from "react-router-dom";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/context/AuthContext";
import { Toaster } from "sonner";

export default function AppLayout({ allowedRoles }) {
  const { user, loading } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  if (loading) return <div className="p-8 text-sm">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === "devotee" ? "/devotee" : "/app/dashboard"} replace />;
  }

  return (
    <div className="flex min-h-screen bg-[var(--bv-bg)]">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <main className="flex-1 min-w-0 bv-page p-6 lg:p-8 bv-fade-up">
        <Outlet />
      </main>
      <Toaster position="top-right" richColors />
    </div>
  );
}

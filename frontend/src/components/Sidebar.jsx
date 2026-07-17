import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import { LogOut, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getVisibleMenu } from "@/lib/menus";

export default function Sidebar({ collapsed, setCollapsed }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const location = useLocation();

  const menu = getVisibleMenu(user);

  return (
    <aside
      data-testid="app-sidebar"
      className={`bv-sidebar h-screen sticky top-0 flex flex-col transition-[width] duration-200 no-print ${collapsed ? "w-16" : "w-64"}`}
    >
      <div className="px-4 py-4 border-b border-white/5 flex items-center justify-between">
        {!collapsed ? (
          <div className="flex items-center gap-2 leading-tight">
            <BrandLogo size={36} />
            <div>
              <div className="font-serif-heritage text-lg text-[#FFE8C9] leading-tight" data-testid="sidebar-temple-name">
                Temple ERP
              </div>
              <div className="text-[10px] tracking-widest uppercase text-white/50 mt-0.5">Battery Vehicle · Wristband</div>
            </div>
          </div>
        ) : (
          <BrandLogo size={32} />
        )}
        <button
          data-testid="sidebar-collapse-btn"
          onClick={() => setCollapsed(!collapsed)}
          className="p-1 rounded hover:bg-white/10 text-white/70"
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {menu.map((m) => {
          const Icon = m.icon;
          const active = location.pathname === m.to;
          return (
            <Link
              key={m.to}
              to={m.to}
              data-testid={`nav-${m.label.toLowerCase().replace(/[^a-z]+/g, "-")}`}
              className={`bv-sidebar-link ${active ? "active" : ""}`}
              title={m.label}
            >
              <Icon size={16} className="shrink-0" />
              {!collapsed && <span className="truncate">{m.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/5 p-3">
        {!collapsed && (
          <div className="mb-2 px-2">
            <div className="text-xs text-white/50 uppercase tracking-widest">Signed in as</div>
            <div className="text-sm font-medium text-[#FFE8C9]" data-testid="sidebar-user-name">{user?.name}</div>
            <div className="text-[11px] text-white/50">{user?.role?.replace(/_/g, " ")}</div>
          </div>
        )}
        <button
          data-testid="sidebar-logout"
          onClick={() => { logout(); nav("/login"); }}
          className="bv-sidebar-link w-full text-[#F4C7A0]"
        >
          <LogOut size={16} />
          {!collapsed && "Logout"}
        </button>
      </div>
    </aside>
  );
}

import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import {
  LayoutDashboard, Ticket, Store, Users, ShieldCheck, Clock, Boxes, Bus,
  QrCode, Printer, RotateCcw, Package, IndianRupee, BarChart3, Bell,
  MessageCircle, FileText, Settings, ScrollText, Server, HardDriveDownload,
  UserCog, LogOut, ChevronLeft, ChevronRight, Route as RouteIcon, Palette, Database,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const MENUS = {
  super_admin: [
    { to: "/app/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { to: "/app/bookings", icon: Ticket, label: "Online Bookings" },
    { to: "/app/spot-booking", icon: Store, label: "Spot Bookings" },
    { to: "/app/protocol", icon: ShieldCheck, label: "Booking Approval" },
    { to: "/app/counters", icon: Store, label: "Counter Management" },
    { to: "/app/users", icon: Users, label: "User Management" },
    { to: "/app/shifts", icon: Clock, label: "Shift Management" },
    { to: "/app/quotas", icon: Boxes, label: "Quota Management" },
    { to: "/app/slots", icon: Clock, label: "Journey Slots" },
    { to: "/app/vehicles", icon: Bus, label: "Battery Vehicles" },
    { to: "/app/routes", icon: RouteIcon, label: "Routes" },
    { to: "/app/colors", icon: Palette, label: "Wristband Colors" },
    { to: "/app/fares", icon: IndianRupee, label: "Fares" },
    { to: "/app/qr-verify", icon: QrCode, label: "QR Verification" },
    { to: "/app/print-queue", icon: Printer, label: "Wristband Printing" },
    { to: "/app/reprints", icon: RotateCcw, label: "Reprint Approval" },
    { to: "/app/stock", icon: Package, label: "Stock Management" },
    { to: "/app/dcr", icon: IndianRupee, label: "Cash Collection (DCR)" },
    { to: "/app/reports", icon: BarChart3, label: "Reports & Analytics" },
    { to: "/app/abstract", icon: BarChart3, label: "Abstract Report" },
    { to: "/app/driver-report", icon: Bus, label: "Driver Trip Report" },
    { to: "/app/notifications", icon: Bell, label: "Notifications" },
    { to: "/app/whatsapp", icon: MessageCircle, label: "WhatsApp Center" },
    { to: "/app/cms", icon: FileText, label: "CMS" },
    { to: "/app/audit", icon: ScrollText, label: "Audit Logs" },
    { to: "/app/system", icon: Server, label: "System Configuration" },
    { to: "/app/backup", icon: Database, label: "Backup & Restore" },
    { to: "/app/branding", icon: Palette, label: "Branding & Identity" },
  ],
  admin: [
    { to: "/app/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { to: "/app/bookings", icon: Ticket, label: "Bookings" },
    { to: "/app/protocol", icon: ShieldCheck, label: "Approvals" },
    { to: "/app/reprints", icon: RotateCcw, label: "Reprint Approval" },
    { to: "/app/reports", icon: BarChart3, label: "Reports" },
    { to: "/app/abstract", icon: BarChart3, label: "Abstract" },
    { to: "/app/whatsapp", icon: MessageCircle, label: "WhatsApp Center" },
    { to: "/app/cms", icon: FileText, label: "CMS" },
  ],
  counter_operator: [
    { to: "/app/counter", icon: Store, label: "Counter Dashboard" },
    { to: "/app/spot-booking", icon: Ticket, label: "Spot Booking" },
    { to: "/app/print-queue", icon: Printer, label: "Print Queue" },
    { to: "/app/stock", icon: Package, label: "Stock Entry" },
    { to: "/app/dcr", icon: IndianRupee, label: "Shift / DCR" },
  ],
  manager: [
    { to: "/app/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { to: "/app/protocol", icon: ShieldCheck, label: "Protocol Approval" },
    { to: "/app/reprints", icon: RotateCcw, label: "Reprint Approval" },
    { to: "/app/bookings", icon: Ticket, label: "Bookings" },
  ],
};

export default function Sidebar({ collapsed, setCollapsed }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const location = useLocation();

  const menu = MENUS[user?.role] || [];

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
              <div className="font-serif-heritage text-lg text-[#FFE8C9]" data-testid="sidebar-temple-name">
                Temple ERP
              </div>
              <div className="text-[10px] tracking-widest uppercase text-white/50">Battery Vehicle · Wristband</div>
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

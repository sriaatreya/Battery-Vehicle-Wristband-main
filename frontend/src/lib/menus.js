// Central sidebar menu registry.
// Each menu item has a stable `key` (route path) used for per-user permissions.
import {
  LayoutDashboard, Ticket, Store, Users, ShieldCheck, Clock, Boxes, Bus,
  QrCode, Printer, RotateCcw, Package, IndianRupee, BarChart3, Bell,
  MessageCircle, FileText, ScrollText, Server, Route as RouteIcon,
  Palette, Database,
} from "lucide-react";

export const MENUS = {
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
    { to: "/app/printer-setup", icon: Printer, label: "Wristband Printer Setup" },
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

// All menu keys grouped by role — used by the User Management permissions matrix.
export function getMenuOptionsForRole(role) {
  return (MENUS[role] || []).map((m) => ({ value: m.to, label: m.label }));
}

// Given a user, return the visible sidebar items.
// Rules:
//   • Super Admin always sees the full super_admin menu (cannot be restricted).
//   • Roles without a defined menu (driver, protocol_officer) use PWA screens, no sidebar.
//   • If `permissions` array is defined on the user, filter role's menu to those keys.
//   • If `permissions` is null/undefined, show the full role default menu.
export function getVisibleMenu(user) {
  if (!user) return [];
  const roleMenu = MENUS[user.role] || [];
  if (user.role === "super_admin") return roleMenu;
  const perms = user.permissions;
  if (!Array.isArray(perms)) return roleMenu;
  return roleMenu.filter((m) => perms.includes(m.to));
}

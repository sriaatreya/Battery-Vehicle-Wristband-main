import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { MessageCircle, Bell, ScrollText, Server } from "lucide-react";

export function WhatsAppPage() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get("/whatsapp/logs?limit=200").then((r) => setRows(r.data)); }, []);
  return (
    <div>
      <PageHeader eyebrow="Messaging" title="WhatsApp Center" subtitle="Outgoing WhatsApp notification log. Real API integration pending — messages are simulated." />
      <div className="bv-card overflow-hidden">
        <table className="bv-table">
          <thead><tr><th>Time</th><th>To</th><th>Message</th><th>Status</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4} className="text-center py-6 text-sm text-[var(--bv-ink-muted)]">No messages</td></tr>}
            {rows.map((w) => (
              <tr key={w.id}>
                <td className="text-xs">{new Date(w.created_at).toLocaleString("en-IN")}</td>
                <td className="font-mono-erp text-xs">{w.to}</td>
                <td className="text-xs max-w-md truncate">{w.message}</td>
                <td><span className="bv-pill bv-pill-green"><MessageCircle size={10}/> {w.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get("/notifications").then((r) => setRows(r.data)); }, []);
  return (
    <div>
      <PageHeader eyebrow="System" title="Notifications" />
      <div className="space-y-2">
        {rows.length === 0 && <div className="text-sm text-[var(--bv-ink-muted)]">No notifications</div>}
        {rows.map((n) => (
          <div key={n.id} className="bv-card p-4 flex gap-3">
            <Bell size={18} className="text-[var(--bv-primary)] shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="text-xs text-[var(--bv-ink-muted)]">{new Date(n.created_at).toLocaleString("en-IN")}</div>
              <div className="text-sm mt-1">{n.message}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AuditLogsPage() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get("/audit-logs?limit=500").then((r) => setRows(r.data)); }, []);
  return (
    <div>
      <PageHeader eyebrow="Compliance" title="Audit Logs" subtitle="Immutable log of every action across the ERP for compliance and forensics."/>
      <div className="bv-card overflow-hidden">
        <table className="bv-table">
          <thead><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Entity</th><th>ID</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="text-center py-6 text-sm text-[var(--bv-ink-muted)]">No logs</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="text-xs">{new Date(r.created_at).toLocaleString("en-IN")}</td>
                <td>{r.user_name}</td>
                <td className="text-xs">{r.user_role}</td>
                <td><span className="bv-pill bv-pill-blue"><ScrollText size={10}/>{r.action}</span></td>
                <td className="text-xs">{r.entity}</td>
                <td className="font-mono-erp text-[10px]">{r.entity_id?.slice(0, 8)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SystemConfigPage() {
  return (
    <div>
      <PageHeader eyebrow="Platform" title="System Configuration" subtitle="Environment and system-level configuration overview."/>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bv-card p-5">
          <div className="bv-label-mini mb-2"><Server size={12} className="inline mr-1"/> Environment</div>
          <table className="w-full text-sm">
            <tbody>
              <tr><td className="text-[var(--bv-ink-muted)] py-1">Database</td><td className="font-mono-erp text-xs">MongoDB</td></tr>
              <tr><td className="text-[var(--bv-ink-muted)] py-1">Backend</td><td className="font-mono-erp text-xs">FastAPI</td></tr>
              <tr><td className="text-[var(--bv-ink-muted)] py-1">Auth</td><td className="font-mono-erp text-xs">JWT + bcrypt · RBAC</td></tr>
              <tr><td className="text-[var(--bv-ink-muted)] py-1">Printer</td><td className="font-mono-erp text-xs">Zebra HC100 (Browser Preview)</td></tr>
              <tr><td className="text-[var(--bv-ink-muted)] py-1">WhatsApp</td><td className="font-mono-erp text-xs">Mock Log</td></tr>
              <tr><td className="text-[var(--bv-ink-muted)] py-1">OTP</td><td className="font-mono-erp text-xs">Mock (123456)</td></tr>
              <tr><td className="text-[var(--bv-ink-muted)] py-1">Aadhaar OCR</td><td className="font-mono-erp text-xs">Mock (Demo)</td></tr>
              <tr><td className="text-[var(--bv-ink-muted)] py-1">Payment Gateway</td><td className="font-mono-erp text-xs">Mock (Demo)</td></tr>
            </tbody>
          </table>
        </div>
        <div className="bv-card p-5">
          <div className="bv-label-mini mb-2">Deployment</div>
          <p className="text-sm text-[var(--bv-ink-muted)]">
            To go live: 1) configure Razorpay/Stripe keys 2) integrate Twilio for WhatsApp/OTP 3) plug real Aadhaar OCR provider 4) connect Zebra HC100 via USB/network printer driver. All integration points are already abstracted at the API layer.
          </p>
        </div>
      </div>
    </div>
  );
}

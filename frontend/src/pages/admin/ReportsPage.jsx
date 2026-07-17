import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { StatusPill } from "@/components/ui-bits";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, Legend } from "recharts";
import { Printer } from "lucide-react";
import { printA4 } from "@/lib/print";

export default function ReportsPage() {
  const [sum, setSum] = useState(null);
  const [series, setSeries] = useState([]);
  const [wa, setWa] = useState([]);
  const [dcr, setDcr] = useState([]);

  useEffect(() => {
    api.get("/reports/summary").then((r) => setSum(r.data));
    api.get("/reports/bookings-by-date?days=30").then((r) => setSeries(r.data));
    api.get("/whatsapp/logs?limit=20").then((r) => setWa(r.data));
    api.get("/dcr").then((r) => setDcr(r.data));
  }, []);

  const types = sum ? Object.entries(sum.by_journey_type || {}).map(([k, v]) => ({ name: k, ...v })) : [];

  return (
    <div className="a4-report">
      <div className="no-print flex justify-end mb-2">
        <button onClick={printA4} className="bv-btn-primary flex items-center gap-2" data-testid="report-print-btn">
          <Printer size={14}/> Print A4
        </button>
      </div>
      <div className="a4-page">
        <PageHeader eyebrow="Enterprise Report · A4" title="Battery Vehicle Operations Report" subtitle={`Generated on ${new Date().toLocaleString("en-IN")}`}/>
        <div className="grid grid-cols-4 gap-3 mb-6">
          <Cell label="Total Bookings" v={sum?.total_bookings ?? 0} />
          <Cell label="Paid" v={sum?.paid_bookings ?? 0} />
          <Cell label="Printed" v={sum?.printed_bookings ?? 0} />
          <Cell label="Collections (₹)" v={(sum?.total_collections || 0).toLocaleString("en-IN")} />
        </div>

        <div className="mb-6">
          <div className="bv-label-mini mb-2">Daily Bookings & Revenue (Last 30 Days)</div>
          <div style={{ width: "100%", height: 220 }}>
            <ResponsiveContainer>
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE7DE" />
                <XAxis dataKey="date" tick={{fontSize: 9}} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="bookings" stroke="#D03D29" />
                <Line type="monotone" dataKey="amount" stroke="#1B4332" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div>
            <div className="bv-label-mini mb-2">By Journey Type</div>
            <div style={{ width: "100%", height: 220 }}>
              <ResponsiveContainer>
                <BarChart data={types}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDE7DE"/>
                  <XAxis dataKey="name" tick={{fontSize: 10}} />
                  <YAxis tick={{fontSize: 10}} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#D03D29" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <div className="bv-label-mini mb-2">Recent Cash Collections (DCR)</div>
            <table className="bv-table">
              <thead><tr><th>Date</th><th>Total</th><th>Diff</th></tr></thead>
              <tbody>
                {dcr.slice(0, 8).map((d) => <tr key={d.id}><td>{d.date}</td><td>₹{d.total}</td><td>₹{d.difference}</td></tr>)}
                {dcr.length === 0 && <tr><td colSpan={3} className="text-center py-4 text-xs">No DCR yet</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mb-6">
          <div className="bv-label-mini mb-2">Recent WhatsApp Notifications (Log)</div>
          <table className="bv-table">
            <thead><tr><th>Time</th><th>To</th><th>Message</th><th>Status</th></tr></thead>
            <tbody>
              {wa.slice(0, 10).map((w) => (
                <tr key={w.id}>
                  <td className="text-xs">{new Date(w.created_at).toLocaleTimeString("en-IN")}</td>
                  <td className="font-mono-erp text-xs">{w.to}</td>
                  <td className="text-xs">{w.message?.slice(0, 100)}…</td>
                  <td><StatusPill status="valid" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="text-[10px] text-center text-[var(--bv-ink-muted)] border-t pt-2">
          Confidential · Temple Administration · Battery Vehicle Wristband ERP
        </div>
      </div>
    </div>
  );
}

const Cell = ({ label, v }) => (
  <div className="border border-[var(--bv-border)] p-3 rounded">
    <div className="bv-label-mini">{label}</div>
    <div className="text-2xl font-mono-erp font-semibold">{v}</div>
  </div>
);

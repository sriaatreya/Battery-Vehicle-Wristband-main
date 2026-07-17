import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { StatCard } from "@/components/ui-bits";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, CartesianGrid, Cell } from "recharts";
import { CalendarRange } from "lucide-react";

export default function DashboardPage() {
  const [sum, setSum] = useState(null);
  const [series, setSeries] = useState([]);
  useEffect(() => {
    api.get("/reports/summary").then((r) => setSum(r.data));
    api.get("/reports/bookings-by-date?days=14").then((r) => setSeries(r.data));
  }, []);

  const typeChart = sum ? Object.entries(sum.by_journey_type || {}).map(([k, v]) => ({ name: k, value: v.count, amount: v.amount })) : [];
  const palette = ["#D03D29", "#1B4332", "#F4A261", "#0077B6", "#7209B7", "#FFD166"];

  return (
    <div>
      <PageHeader
        eyebrow="Operations Overview"
        title="Command Center"
        subtitle="Real-time snapshot of bookings, collections, protocol requests and wristband issuance across all counters."
        right={<div className="flex items-center gap-2 text-xs text-[var(--bv-ink-muted)]"><CalendarRange size={14}/> Live · Refreshed just now</div>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard testId="stat-total-bookings" label="Total Bookings" value={sum?.total_bookings ?? "—"} hint="All time" />
        <StatCard testId="stat-paid" label="Paid" value={sum?.paid_bookings ?? "—"} tone="success" />
        <StatCard testId="stat-printed" label="Wristbands Printed" value={sum?.printed_bookings ?? "—"} tone="primary" />
        <StatCard testId="stat-collections" label="Collections (₹)" value={`₹${(sum?.total_collections || 0).toLocaleString("en-IN")}`} tone="success" />
        <StatCard testId="stat-protocol-pending" label="Protocol Pending" value={sum?.protocol_pending ?? "—"} tone="warning" />
        <StatCard testId="stat-reprint-pending" label="Reprint Pending" value={sum?.reprint_pending ?? "—"} tone="warning" />
        <StatCard testId="stat-cancelled" label="Cancelled" value={sum?.cancelled ?? "—"} tone="danger" />
        <StatCard testId="stat-journey-types" label="Journey Types" value={typeChart.length} hint="active configured" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bv-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="bv-label-mini">Bookings (Last 14 Days)</div>
              <div className="font-serif-heritage text-2xl mt-1">Daily Trend</div>
            </div>
          </div>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer>
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE7DE" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="bookings" stroke="#D03D29" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bv-card p-5">
          <div className="bv-label-mini">Journey Type Mix</div>
          <div className="font-serif-heritage text-2xl mt-1">Wristband Breakdown</div>
          <div style={{ width: "100%", height: 260 }} className="mt-4">
            <ResponsiveContainer>
              <BarChart data={typeChart}>
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {typeChart.map((_, i) => <Cell key={i} fill={palette[i % palette.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { StatusPill } from "@/components/ui-bits";
import { Search, RefreshCcw } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function BookingsPage() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/bookings${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      setRows(data);
    } finally { setLoading(false); }
  }, [q]);
  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <PageHeader eyebrow="Bookings" title="All Bookings" subtitle="Search by transaction ID, mobile number, name or QR code." />
      <div className="bv-card p-3 mb-4 flex gap-2 flex-wrap items-center">
        <div className="flex-1 min-w-[240px] relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            data-testid="bookings-search"
            className="bv-input pl-9"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search transaction ID, mobile, name..."
            onKeyDown={(e) => e.key === "Enter" && load()}
          />
        </div>
        <button data-testid="bookings-search-btn" className="bv-btn-primary" onClick={load}>Search</button>
        <button data-testid="bookings-refresh-btn" className="bv-btn-outline flex items-center gap-1" onClick={load}>
          <RefreshCcw size={14} /> Refresh
        </button>
      </div>
      <div className="bv-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="bv-table">
            <thead>
              <tr>
                <th>TXN</th><th>Devotee</th><th>Mobile</th><th>Journey</th><th>Date · Slot</th><th>Pax</th><th>Amount</th><th>Payment</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={10} className="text-center py-10 text-sm text-[var(--bv-ink-muted)]">Loading…</td></tr>}
              {!loading && rows.length === 0 && <tr><td colSpan={10} className="text-center py-10 text-sm text-[var(--bv-ink-muted)]">No bookings found</td></tr>}
              {rows.map((b) => (
                <tr key={b.id} data-testid={`booking-row-${b.transaction_id}`}>
                  <td className="font-mono-erp text-xs">{b.transaction_id}</td>
                  <td>{b.devotee_name || "-"}</td>
                  <td className="font-mono-erp text-xs">{b.devotee_mobile}</td>
                  <td>
                    <span className="text-xs px-2 py-0.5 rounded text-white" style={{ background: b.wristband_color }}>
                      {b.journey_type}
                    </span>
                  </td>
                  <td className="text-xs">{b.journey_date}</td>
                  <td>{b.num_persons}</td>
                  <td className="font-mono-erp">₹{b.amount}</td>
                  <td className="text-xs">{b.payment_mode}</td>
                  <td><StatusPill status={b.cancelled ? "cancelled" : b.status} /></td>
                  <td>
                    <button
                      data-testid={`booking-open-${b.transaction_id}`}
                      className="text-xs text-[var(--bv-primary)] underline"
                      onClick={() => nav(`/app/print/${b.id}`)}
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { StatusPill } from "@/components/ui-bits";
import { toast } from "sonner";
import { Search, ScanLine, Printer, Ticket, IndianRupee, Users, TrendingUp, Wallet, Banknote } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export default function CounterDashboardPage() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [counters, setCounters] = useState([]);
  const initialCounter = user?.counter_id || localStorage.getItem("bv_counter_id") || "";
  const [counterId, setCounterId] = useState(initialCounter);
  const [dcr, setDcr] = useState(null);
  const isCounterOp = user?.role === "counter_operator";
  const locked = isCounterOp && !!user?.counter_id;
  const nav = useNavigate();

  useEffect(() => { api.get("/counters").then((r) => setCounters(r.data)); }, []);
  useEffect(() => { if (counterId) localStorage.setItem("bv_counter_id", counterId); }, [counterId]);

  const loadDcr = useCallback(async () => {
    if (!counterId) { setDcr(null); return; }
    try {
      const { data } = await api.get(`/dcr/auto?counter_id=${counterId}`);
      setDcr(data);
    } catch { /* silent */ }
  }, [counterId]);
  useEffect(() => { loadDcr(); const t = setInterval(loadDcr, 30000); return () => clearInterval(t); }, [loadDcr]);

  const search = async () => {
    const { data } = await api.get(`/bookings?q=${encodeURIComponent(q)}&limit=25`);
    setResults(data);
    if (data.length === 0) toast.error("No booking found");
  };

  const activeCounter = useMemo(() => counters.find((c) => c.id === counterId), [counters, counterId]);

  const kpis = [
    { label: "Today Bookings", value: dcr?.bookings ?? 0, icon: Ticket, tint: "from-[#D03D29] to-[#F26D3D]" },
    { label: "Persons Served", value: dcr?.persons ?? 0, icon: Users, tint: "from-[#2D6A4F] to-[#52B788]" },
    { label: "Cash Collected", value: money(dcr?.cash), icon: Banknote, tint: "from-[#3A5A40] to-[#588157]" },
    { label: "UPI + Card", value: money((dcr?.upi || 0) + (dcr?.card || 0)), icon: Wallet, tint: "from-[#1B4332] to-[#40916C]" },
    { label: "Expected Total", value: money(dcr?.expected_total), icon: TrendingUp, tint: "from-[#7F1D1D] to-[#B45309]" },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={`Counter Portal · ${user?.name}`}
        title="Counter Operations"
        subtitle="Search bookings, collect payment, and print Zebra HC100 wristbands. Real-time counter KPIs update every 30 seconds."
        right={
          <div className="flex flex-wrap gap-2">
            <select data-testid="counter-selector" className="bv-input" value={counterId} onChange={(e)=>setCounterId(e.target.value)} style={{width:220}} disabled={locked}>
              <option value="">Select Counter…</option>
              {counters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
            </select>
            <button data-testid="counter-spot-booking" className="bv-btn-primary flex items-center gap-1" onClick={() => nav("/app/spot-booking")}>
              <Ticket size={14}/> Spot Booking
            </button>
          </div>
        }
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-4" data-testid="counter-kpis">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="relative overflow-hidden rounded-xl border border-[var(--bv-border)] bg-white p-4 flex items-start gap-3 bv-fade-up">
              <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${k.tint} text-white flex items-center justify-center shrink-0`}>
                <Icon size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-widest text-[var(--bv-ink-muted)]">{k.label}</div>
                <div className="font-serif-heritage text-2xl leading-tight mt-0.5 truncate">{k.value}</div>
              </div>
            </div>
          );
        })}
      </div>

      {activeCounter && (
        <div className="bv-card p-3 mb-4 flex flex-wrap items-center gap-3 text-xs">
          <span className="bv-label-mini">Active Counter</span>
          <span className="font-mono-erp px-2 py-1 rounded bg-[var(--bv-surface)] border border-[var(--bv-border)]">{activeCounter.code}</span>
          <span className="font-medium">{activeCounter.name}</span>
          <span className="text-[var(--bv-ink-muted)]">· {activeCounter.type?.replace(/_/g," ")}</span>
          {dcr?.computed_at && <span className="ml-auto text-[var(--bv-ink-muted)]">Updated {new Date(dcr.computed_at).toLocaleTimeString("en-IN")}</span>}
        </div>
      )}

      <div className="bv-card p-4 mb-4">
        <div className="bv-label-mini mb-2">Search Booking</div>
        <div className="flex flex-col md:flex-row gap-2">
          <div className="flex-1 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              data-testid="counter-search-input"
              className="bv-input pl-9"
              placeholder="Enter transaction ID, mobile number or scan QR..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && search()}
              autoFocus
            />
          </div>
          <button data-testid="counter-search-btn" className="bv-btn-primary flex items-center gap-1 justify-center" onClick={search}>
            <ScanLine size={14}/> Search
          </button>
        </div>
      </div>

      {results.length > 0 && (
        <div className="bv-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="bv-table">
              <thead>
                <tr>
                  <th>TXN</th><th>Devotee</th><th>Mobile</th><th>Journey</th><th>Date · Slot</th><th>Amount</th><th>Status</th><th>Action</th>
                </tr>
              </thead>
              <tbody>
                {results.map((b) => (
                  <tr key={b.id} data-testid={`counter-result-${b.transaction_id}`}>
                    <td className="font-mono-erp text-xs">{b.transaction_id}</td>
                    <td>{b.devotee_name}</td>
                    <td className="font-mono-erp">{b.devotee_mobile}</td>
                    <td><span className="text-xs px-2 py-0.5 rounded text-white" style={{background: b.wristband_color}}>{b.journey_type}</span></td>
                    <td className="text-xs">{b.journey_date}</td>
                    <td>₹{b.amount}</td>
                    <td><StatusPill status={b.cancelled ? "cancelled" : b.status} /></td>
                    <td>
                      <button
                        data-testid={`counter-open-${b.transaction_id}`}
                        className="bv-btn-primary text-xs py-1 px-2 flex items-center gap-1"
                        onClick={() => nav(`/app/print/${b.id}`)}
                      >
                        {b.payment_status === "paid" ? <Printer size={12}/> : <IndianRupee size={12}/>}
                        {b.payment_status === "paid" ? "Print" : "Collect + Print"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

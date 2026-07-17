import React, { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { Printer, RefreshCcw, Filter, TrendingUp } from "lucide-react";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Cell, PieChart, Pie } from "recharts";
import { printA4 } from "@/lib/print";

const PALETTE = ["#D03D29", "#1B4332", "#F4A261", "#0077B6", "#7209B7", "#FFD166", "#2D6A4F"];

export default function AbstractReportPage() {
  const [types, setTypes] = useState([]);
  const [counters, setCounters] = useState([]);
  const today = new Date().toISOString().slice(0, 10);
  const [filters, setFilters] = useState({
    date_from: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    date_to: today,
    journey_type: "",
    counter_id: "",
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get("/wristband-colors").then((r) => setTypes(r.data.map((c) => ({ value: c.journey_type, label: `${c.name} · ${c.journey_type}`, color: c.hex }))));
    api.get("/counters").then((r) => setCounters(r.data));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([, v]) => v)));
      const { data } = await api.get(`/reports/abstract?${q}`);
      setData(data);
    } finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const byTypeArr = data ? Object.entries(data.by_journey_type).map(([k, v]) => ({ name: k, ...v })) : [];
  const byCounterArr = data ? Object.entries(data.by_counter).map(([k, v]) => ({ name: k, ...v })) : [];
  const byPaymentArr = data ? Object.entries(data.by_payment_mode).map(([k, v]) => ({ name: k.toUpperCase(), count: v.count, amount: v.amount })) : [];
  const dateArr = data ? Object.entries(data.by_date).map(([d, v]) => ({ date: d, ...v })) : [];

  return (
    <div>
      <div className="no-print">
        <PageHeader
          eyebrow="Analytics"
          title="Abstract Report"
          subtitle="Aggregated view by journey type, counter, payment mode and date range."
          right={
            <div className="flex gap-2">
              <button onClick={load} disabled={loading} className="bv-btn-outline flex items-center gap-1"><RefreshCcw size={14}/> Refresh</button>
              <button onClick={printA4} className="bv-btn-primary flex items-center gap-2" data-testid="abstract-print-btn"><Printer size={14}/> Print A4</button>
            </div>
          }
        />

        {/* FILTERS */}
        <div className="bv-card p-4 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="bv-label-mini block mb-1">From</label>
            <input data-testid="abstract-date-from" type="date" className="bv-input" value={filters.date_from} onChange={(e) => setFilters({...filters, date_from: e.target.value})}/>
          </div>
          <div>
            <label className="bv-label-mini block mb-1">To</label>
            <input data-testid="abstract-date-to" type="date" className="bv-input" value={filters.date_to} onChange={(e) => setFilters({...filters, date_to: e.target.value})}/>
          </div>
          <div>
            <label className="bv-label-mini block mb-1"><Filter size={11} className="inline mr-1"/> Journey Type</label>
            <select data-testid="abstract-journey-type" className="bv-input" value={filters.journey_type} onChange={(e) => setFilters({...filters, journey_type: e.target.value})}>
              <option value="">All types</option>
              {types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="bv-label-mini block mb-1">Counter</label>
            <select data-testid="abstract-counter" className="bv-input" value={filters.counter_id} onChange={(e) => setFilters({...filters, counter_id: e.target.value})}>
              <option value="">All counters</option>
              {counters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* PRINTABLE AREA */}
      <div className="a4-page">
        <div className="flex items-center justify-between border-b-4 border-[var(--bv-primary)] pb-3 mb-4">
          <div className="flex items-center gap-3">
            <img src="/logo512.png" alt="" style={{width: 48, height: 48}}/>
            <div>
              <div className="text-[9px] tracking-[0.3em] uppercase text-[var(--bv-ink-muted)]">{data?.temple_name || "Temple Administration"}</div>
              <div className="font-serif-heritage text-3xl leading-none">Abstract Report</div>
              <div className="text-[10px] text-[var(--bv-ink-muted)] mt-1">Battery Vehicle Wristband ERP</div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="bv-label-mini">Filters</div>
            <div className="font-mono-erp text-[11px]">{filters.date_from} → {filters.date_to}</div>
            {filters.journey_type && <div className="text-[10px]">Journey: {filters.journey_type}</div>}
            {filters.counter_id && <div className="text-[10px]">Counter: {(counters.find((c) => c.id === filters.counter_id) || {}).code}</div>}
            <div className="text-[10px] text-[var(--bv-ink-muted)] mt-1">Generated: {data ? new Date(data.generated_at).toLocaleString("en-IN") : "—"}</div>
          </div>
        </div>

        {/* HEADLINE STATS */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <StatBox label="Total Bookings" v={data?.totals.bookings} testId="abstract-total-bookings"/>
          <StatBox label="Total Persons" v={data?.totals.persons} testId="abstract-total-persons"/>
          <StatBox label="Total Revenue" v={`₹ ${(data?.totals.amount || 0).toLocaleString("en-IN")}`} testId="abstract-total-amount" strong/>
        </div>

        {/* BY JOURNEY TYPE */}
        <div className="mb-6">
          <div className="bv-label-mini mb-2"><TrendingUp size={12} className="inline mr-1"/> By Journey Type</div>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2 mb-3">
            {byTypeArr.map((t, i) => (
              <div key={t.name} className="bv-card p-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-3 h-3 rounded" style={{ background: t.color || PALETTE[i % PALETTE.length] }}/>
                  <span className="text-xs font-semibold uppercase">{t.name}</span>
                </div>
                <div className="font-mono-erp text-lg">{t.count}</div>
                <div className="text-[10px] text-[var(--bv-ink-muted)]">{t.persons} pax · ₹{t.amount.toLocaleString("en-IN")}</div>
              </div>
            ))}
          </div>
          <div style={{width: "100%", height: 200}}>
            <ResponsiveContainer>
              <BarChart data={byTypeArr}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE7DE"/>
                <XAxis dataKey="name" tick={{fontSize: 10}}/>
                <YAxis tick={{fontSize: 10}}/>
                <Tooltip/>
                <Bar dataKey="count" radius={[4,4,0,0]}>
                  {byTypeArr.map((t, i) => <Cell key={i} fill={t.color || PALETTE[i % PALETTE.length]}/>)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* GRID: BY COUNTER + BY PAYMENT */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div>
            <div className="bv-label-mini mb-2">By Counter</div>
            <table className="bv-table">
              <thead><tr><th>Counter</th><th>Bookings</th><th>Persons</th><th className="text-right">₹</th></tr></thead>
              <tbody>
                {byCounterArr.length === 0 && <tr><td colSpan={4} className="text-center py-3 text-xs">No data</td></tr>}
                {byCounterArr.map((c) => (
                  <tr key={c.counter_id}>
                    <td className="text-xs">{c.name} · {c.counter_name}</td>
                    <td>{c.count}</td>
                    <td>{c.persons}</td>
                    <td className="text-right font-mono-erp">₹{c.amount.toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <div className="bv-label-mini mb-2">By Payment Mode</div>
            <table className="bv-table">
              <thead><tr><th>Mode</th><th>Count</th><th className="text-right">₹</th></tr></thead>
              <tbody>
                {byPaymentArr.map((p) => (
                  <tr key={p.name}>
                    <td>{p.name}</td>
                    <td>{p.count}</td>
                    <td className="text-right font-mono-erp">₹{p.amount.toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* BY DATE */}
        {dateArr.length > 0 && (
          <div className="mb-6">
            <div className="bv-label-mini mb-2">Daily Breakdown</div>
            <table className="bv-table">
              <thead><tr><th>Date</th><th>Bookings</th><th>Persons</th><th className="text-right">Revenue</th></tr></thead>
              <tbody>
                {dateArr.map((d) => (
                  <tr key={d.date}>
                    <td>{d.date}</td>
                    <td>{d.count}</td>
                    <td>{d.persons}</td>
                    <td className="text-right font-mono-erp">₹{d.amount.toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* FOOTER */}
        <div className="mt-10 pt-4 border-t border-[var(--bv-border)] flex justify-between text-[10px] text-[var(--bv-ink-muted)]">
          <div>Generated by {data?.generated_by?.name} ({data?.generated_by?.role})</div>
          <div>Auto-generated by Temple ERP · Do not alter</div>
          <div>{data?.temple_name}</div>
        </div>
      </div>
    </div>
  );
}

const StatBox = ({ label, v, testId, strong }) => (
  <div className={`bv-card p-4 ${strong ? "bg-[#FFF6E9] border-[#F4A261]/40" : ""}`}>
    <div className="bv-label-mini">{label}</div>
    <div data-testid={testId} className={`font-mono-erp mt-1 ${strong ? "text-3xl font-semibold" : "text-2xl"}`}>{v ?? "—"}</div>
  </div>
);

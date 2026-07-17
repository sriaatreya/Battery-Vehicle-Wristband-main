import React, { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { RefreshCcw, CheckCircle2, Zap, Printer } from "lucide-react";

export function StockPage() {
  const [entries, setEntries] = useState([]);
  const [counters, setCounters] = useState([]);
  const [form, setForm] = useState({
    counter_id: localStorage.getItem("bv_counter_id") || "",
    entry_date: new Date().toISOString().slice(0, 10),
    opening: 0, damaged: 0, returned: 0,
  });
  const load = async () => {
    const { data } = await api.get("/stock");
    setEntries(data);
  };
  useEffect(() => { load(); api.get("/counters").then((r) => setCounters(r.data)); }, []);
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/stock", {
        ...form, opening: Number(form.opening), damaged: Number(form.damaged), returned: Number(form.returned),
      });
      toast.success("Stock entry saved");
      load();
    } catch (err) { toast.error(err.response?.data?.detail || "Failed"); }
  };
  return (
    <div>
      <PageHeader eyebrow="Inventory" title="Stock Management" subtitle="Track opening, issued, damaged and returned Zebra HC100 wristband inventory per counter." />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <form onSubmit={submit} className="bv-card p-5 space-y-3">
          <div className="bv-label-mini mb-2">New Stock Entry</div>
          <div>
            <label className="bv-label-mini block mb-1">Counter</label>
            <select data-testid="stock-counter" className="bv-input" required value={form.counter_id} onChange={(e) => setForm({...form, counter_id: e.target.value})}>
              <option value="">Select counter…</option>
              {counters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="bv-label-mini block mb-1">Date</label>
            <input data-testid="stock-date" type="date" className="bv-input" value={form.entry_date} onChange={(e) => setForm({...form, entry_date: e.target.value})}/>
          </div>
          <div>
            <label className="bv-label-mini block mb-1">Opening Stock</label>
            <input data-testid="stock-opening" type="number" className="bv-input" value={form.opening} onChange={(e) => setForm({...form, opening: e.target.value})}/>
          </div>
          <div>
            <label className="bv-label-mini block mb-1">Damaged</label>
            <input data-testid="stock-damaged" type="number" className="bv-input" value={form.damaged} onChange={(e) => setForm({...form, damaged: e.target.value})}/>
          </div>
          <div>
            <label className="bv-label-mini block mb-1">Returned</label>
            <input data-testid="stock-returned" type="number" className="bv-input" value={form.returned} onChange={(e) => setForm({...form, returned: e.target.value})}/>
          </div>
          <button className="bv-btn-primary w-full" data-testid="stock-save">Save Entry</button>
        </form>
        <div className="bv-card p-5 lg:col-span-2 overflow-hidden">
          <div className="bv-label-mini mb-3">Recent Entries</div>
          <table className="bv-table">
            <thead><tr><th>Date</th><th>Counter</th><th>Opening</th><th>Issued</th><th>Damaged</th><th>Returned</th><th>Balance</th></tr></thead>
            <tbody>
              {entries.length === 0 && <tr><td colSpan={7} className="text-center py-6 text-sm text-[var(--bv-ink-muted)]">No entries</td></tr>}
              {entries.map((e) => (
                <tr key={e.id}>
                  <td>{e.entry_date}</td>
                  <td className="font-mono-erp text-xs">{(counters.find((c) => c.id === e.counter_id)||{}).code || "-"}</td>
                  <td>{e.opening}</td>
                  <td>{e.issued}</td>
                  <td>{e.damaged}</td>
                  <td>{e.returned}</td>
                  <td className="font-mono-erp font-semibold">{e.balance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/**
 * Auto DCR — cash/UPI/card/online are computed from paid bookings.
 * Operator picks counter+shift, hits Refresh to see live totals, then Close Shift to persist.
 */
export function DCRPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [entries, setEntries] = useState([]);
  const [counters, setCounters] = useState([]);
  const [shifts, setShifts] = useState([]);
  const isCounterOp = user?.role === "counter_operator";
  const initialCounter = user?.counter_id || localStorage.getItem("bv_counter_id") || "";
  const [counterId, setCounterId] = useState(initialCounter);
  const [shiftId, setShiftId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [computed, setComputed] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/counters").then((r) => setCounters(r.data));
    api.get("/shifts").then((r) => setShifts(r.data));
  }, []);
  useEffect(() => { if (counterId) localStorage.setItem("bv_counter_id", counterId); }, [counterId]);

  const load = useCallback(async () => {
    const { data } = await api.get("/dcr" + (counterId ? `?counter_id=${counterId}` : ""));
    setEntries(data);
  }, [counterId]);
  useEffect(() => { load(); }, [load]);

  const refresh = async () => {
    if (!counterId) { toast.error("Select counter first"); return; }
    setBusy(true);
    try {
      const params = new URLSearchParams({ counter_id: counterId, date });
      if (shiftId) params.set("shift_id", shiftId);
      const { data } = await api.get(`/dcr/auto?${params}`);
      setComputed(data);
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
    setBusy(false);
  };
  const closeShift = async () => {
    if (!counterId) { toast.error("Select counter first"); return; }
    setBusy(true);
    try {
      const params = new URLSearchParams({ counter_id: counterId, date, remarks });
      if (shiftId) params.set("shift_id", shiftId);
      await api.post(`/dcr/auto-close?${params}`);
      toast.success("Shift closed — DCR posted");
      await load();
      setRemarks("");
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
    setBusy(false);
  };

  useEffect(() => { if (counterId) refresh(); /* eslint-disable-next-line */ }, [counterId, shiftId, date]);

  return (
    <div>
      <PageHeader
        eyebrow="Cash Management"
        title="Auto Daily Collection Report (DCR)"
        subtitle="Cash / UPI / Card / Online totals are auto-computed from paid bookings for the selected counter, date and shift. Just click Close Shift to post."
        right={
          <div className="flex gap-2 no-print">
            <button
              data-testid="dcr-open-print"
              onClick={() => {
                if (!counterId) { toast.error("Select counter first"); return; }
                const q = new URLSearchParams({ counter_id: counterId, date });
                if (shiftId) q.set("shift_id", shiftId);
                nav(`/app/dcr/print?${q}`);
              }}
              className="bv-btn-primary flex items-center gap-1"
            >
              <Printer size={14}/> Open PDF Report
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="bv-card p-5 space-y-3">
          <div className="bv-label-mini">Shift Selection</div>
          <div>
            <label className="bv-label-mini block mb-1">Counter</label>
            <select
              data-testid="dcr-counter"
              className="bv-input"
              value={counterId}
              onChange={(e) => setCounterId(e.target.value)}
              disabled={isCounterOp && user?.counter_id}
            >
              <option value="">Select counter…</option>
              {counters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
            </select>
            {isCounterOp && user?.counter_id && (
              <div className="text-[10px] text-[var(--bv-ink-muted)] mt-1">You are assigned to this counter by admin.</div>
            )}
          </div>
          <div>
            <label className="bv-label-mini block mb-1">Shift (optional)</label>
            <select data-testid="dcr-shift" className="bv-input" value={shiftId} onChange={(e) => setShiftId(e.target.value)}>
              <option value="">All shifts</option>
              {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.start_time}–{s.end_time})</option>)}
            </select>
          </div>
          <div>
            <label className="bv-label-mini block mb-1">Date</label>
            <input data-testid="dcr-date" type="date" className="bv-input" value={date} onChange={(e) => setDate(e.target.value)}/>
          </div>
          <button data-testid="dcr-refresh" onClick={refresh} disabled={busy} className="bv-btn-outline w-full flex items-center justify-center gap-2">
            <RefreshCcw size={14}/> Refresh Auto-Computed
          </button>
        </div>

        <div className="bv-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div className="bv-label-mini flex items-center gap-2"><Zap size={12} className="text-[var(--bv-primary)]"/> Auto-Computed Totals</div>
            <div className="text-xs text-[var(--bv-ink-muted)]">{computed ? `${computed.bookings} bookings · ${computed.persons} pax` : "—"}</div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Tile label="Cash" v={computed?.cash} test="dcr-cash"/>
            <Tile label="UPI" v={computed?.upi} test="dcr-upi"/>
            <Tile label="Card" v={computed?.card} test="dcr-card"/>
            <Tile label="Online" v={computed?.online} test="dcr-online"/>
            <Tile label="Total" v={computed?.expected_total} test="dcr-total" strong/>
          </div>
          <div className="mt-4">
            <label className="bv-label-mini block mb-1">Remarks</label>
            <textarea data-testid="dcr-remarks" className="bv-input h-16 py-2" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Handover notes, discrepancies, etc."/>
          </div>
          <button data-testid="dcr-close-shift" onClick={closeShift} disabled={busy || !computed} className="bv-btn-primary w-full mt-3 flex items-center justify-center gap-2">
            <CheckCircle2 size={16}/> Close Shift & Post DCR
          </button>
        </div>
      </div>

      <div className="bv-card p-5 overflow-hidden">
        <div className="bv-label-mini mb-3">Recent DCR Submissions</div>
        <table className="bv-table">
          <thead><tr><th>Date</th><th>Counter</th><th>Shift</th><th>Cash</th><th>UPI</th><th>Card</th><th>Online</th><th>Total</th><th>Diff</th><th>Mode</th></tr></thead>
          <tbody>
            {entries.length === 0 && <tr><td colSpan={10} className="text-center py-6 text-sm text-[var(--bv-ink-muted)]">No DCR posted yet</td></tr>}
            {entries.map((e) => (
              <tr key={e.id} data-testid={`dcr-row-${e.id}`}>
                <td>{e.date}</td>
                <td className="font-mono-erp text-xs">{(counters.find((c) => c.id === e.counter_id)||{}).code || "-"}</td>
                <td className="text-xs">{(shifts.find((s) => s.id === e.shift_id)||{}).name || "-"}</td>
                <td>₹{e.cash || 0}</td><td>₹{e.upi || 0}</td><td>₹{e.card || 0}</td><td>₹{e.online || 0}</td>
                <td className="font-mono-erp font-semibold">₹{e.total || 0}</td>
                <td className={(e.difference || 0) === 0 ? "text-emerald-700" : "text-red-600"}>₹{e.difference || 0}</td>
                <td><span className={`bv-pill ${e.auto ? "bv-pill-green" : "bv-pill-grey"}`}>{e.auto ? "AUTO" : "MANUAL"}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const Tile = ({ label, v, test, strong }) => (
  <div className={`bv-card p-3 ${strong ? "bg-[#FFF6E9] border-[#F4A261]/40" : ""}`}>
    <div className="bv-label-mini">{label}</div>
    <div data-testid={test} className={`font-mono-erp mt-1 ${strong ? "text-2xl font-semibold" : "text-lg"}`}>
      ₹{v != null ? Number(v).toLocaleString("en-IN") : "—"}
    </div>
  </div>
);

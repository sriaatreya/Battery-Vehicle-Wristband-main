import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";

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
          <div className="bv-label-mini">New Stock Entry</div>
          <select data-testid="stock-counter" className="bv-input" required value={form.counter_id} onChange={(e) => setForm({...form, counter_id: e.target.value})}>
            <option value="">Select counter…</option>
            {counters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
          </select>
          <input data-testid="stock-date" type="date" className="bv-input" value={form.entry_date} onChange={(e) => setForm({...form, entry_date: e.target.value})}/>
          <input data-testid="stock-opening" placeholder="Opening" type="number" className="bv-input" value={form.opening} onChange={(e) => setForm({...form, opening: e.target.value})}/>
          <input data-testid="stock-damaged" placeholder="Damaged" type="number" className="bv-input" value={form.damaged} onChange={(e) => setForm({...form, damaged: e.target.value})}/>
          <input data-testid="stock-returned" placeholder="Returned" type="number" className="bv-input" value={form.returned} onChange={(e) => setForm({...form, returned: e.target.value})}/>
          <button className="bv-btn-primary w-full" data-testid="stock-save">Save</button>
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

export function DCRPage() {
  const [entries, setEntries] = useState([]);
  const [counters, setCounters] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [form, setForm] = useState({
    counter_id: localStorage.getItem("bv_counter_id") || "", shift_id: "",
    date: new Date().toISOString().slice(0, 10),
    cash: 0, upi: 0, card: 0, online: 0, expected_total: 0, remarks: "",
  });

  const load = async () => {
    const { data } = await api.get("/dcr");
    setEntries(data);
  };
  useEffect(() => {
    load();
    api.get("/counters").then((r) => setCounters(r.data));
    api.get("/shifts").then((r) => setShifts(r.data));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/dcr", {
        ...form,
        cash: Number(form.cash), upi: Number(form.upi), card: Number(form.card),
        online: Number(form.online), expected_total: Number(form.expected_total),
      });
      toast.success("DCR submitted");
      load();
    } catch (err) { toast.error(err.response?.data?.detail || "Failed"); }
  };
  const total = Number(form.cash) + Number(form.upi) + Number(form.card) + Number(form.online);
  return (
    <div>
      <PageHeader eyebrow="Cash Management" title="Daily Collection Report (DCR)" subtitle="Submit shift-end cash and digital collection reconciliation."/>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={submit} className="bv-card p-5 space-y-3">
          <div className="bv-label-mini">New DCR</div>
          <select data-testid="dcr-counter" className="bv-input" required value={form.counter_id} onChange={(e) => setForm({...form, counter_id: e.target.value})}>
            <option value="">Select counter…</option>
            {counters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
          </select>
          <select data-testid="dcr-shift" className="bv-input" value={form.shift_id} onChange={(e) => setForm({...form, shift_id: e.target.value})}>
            <option value="">Shift…</option>
            {shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input type="date" className="bv-input" value={form.date} onChange={(e) => setForm({...form, date: e.target.value})}/>
          <input data-testid="dcr-cash" placeholder="Cash" type="number" className="bv-input" value={form.cash} onChange={(e) => setForm({...form, cash: e.target.value})}/>
          <input data-testid="dcr-upi" placeholder="UPI" type="number" className="bv-input" value={form.upi} onChange={(e) => setForm({...form, upi: e.target.value})}/>
          <input data-testid="dcr-card" placeholder="Card" type="number" className="bv-input" value={form.card} onChange={(e) => setForm({...form, card: e.target.value})}/>
          <input data-testid="dcr-online" placeholder="Online" type="number" className="bv-input" value={form.online} onChange={(e) => setForm({...form, online: e.target.value})}/>
          <input data-testid="dcr-expected" placeholder="Expected Total" type="number" className="bv-input" value={form.expected_total} onChange={(e) => setForm({...form, expected_total: e.target.value})}/>
          <div className="text-sm py-2 font-mono-erp">Total: ₹{total} · Diff: ₹{total - Number(form.expected_total || 0)}</div>
          <button className="bv-btn-primary w-full" data-testid="dcr-submit">Submit</button>
        </form>
        <div className="bv-card p-5 lg:col-span-2 overflow-hidden">
          <div className="bv-label-mini mb-3">Recent DCRs</div>
          <table className="bv-table">
            <thead><tr><th>Date</th><th>Counter</th><th>Cash</th><th>UPI</th><th>Card</th><th>Online</th><th>Total</th><th>Diff</th></tr></thead>
            <tbody>
              {entries.length === 0 && <tr><td colSpan={8} className="text-center py-6 text-sm text-[var(--bv-ink-muted)]">No DCR yet</td></tr>}
              {entries.map((e) => (
                <tr key={e.id}>
                  <td>{e.date}</td>
                  <td className="font-mono-erp text-xs">{(counters.find((c) => c.id === e.counter_id)||{}).code || "-"}</td>
                  <td>₹{e.cash}</td><td>₹{e.upi}</td><td>₹{e.card}</td><td>₹{e.online}</td>
                  <td className="font-mono-erp font-semibold">₹{e.total}</td>
                  <td className={e.difference === 0 ? "text-emerald-700" : "text-red-600"}>₹{e.difference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

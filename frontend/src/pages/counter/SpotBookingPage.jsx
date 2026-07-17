import React, { useEffect, useMemo, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Users, User } from "lucide-react";

const GROUP_PRESETS = [1, 5, 10, 20, 50, 100];

export default function SpotBookingPage() {
  const { user } = useAuth();
  const [slots, setSlots] = useState([]);
  const [counters, setCounters] = useState([]);
  const [fares, setFares] = useState([]);
  const [groupMode, setGroupMode] = useState(false);
  const [memberNames, setMemberNames] = useState([]);
  const nav = useNavigate();
  const initialCounter = user?.counter_id || localStorage.getItem("bv_counter_id") || "";
  const [form, setForm] = useState({
    devotee_name: "", mobile: "", aadhaar_no: "",
    journey_date: new Date().toISOString().slice(0, 10),
    slot_id: "", journey_type: "up_down", num_persons: 1,
    payment_mode: "cash", amount_collected: 0,
    counter_id: initialCounter,
    group_leader_name: "",
  });
  const isCounterOp = user?.role === "counter_operator";
  const counterLocked = isCounterOp && !!user?.counter_id;

  useEffect(() => {
    api.get("/slots").then((r) => setSlots(r.data));
    api.get("/counters").then((r) => setCounters(r.data));
    api.get("/fares").then((r) => setFares(r.data));
  }, []);

  const computedAmount = useMemo(() => {
    const f = fares.find((x) => x.journey_type === form.journey_type);
    return f ? f.amount * Number(form.num_persons || 1) : 0;
  }, [fares, form.journey_type, form.num_persons]);

  useEffect(() => {
    setForm((prev) => ({ ...prev, amount_collected: computedAmount }));
  }, [computedAmount]);

  const setQty = (n) => {
    const size = Math.max(1, Number(n) || 1);
    setForm((f) => ({ ...f, num_persons: size }));
    setGroupMode(size > 1);
    setMemberNames((prev) => {
      if (size === 1) return [];
      const next = [...prev];
      while (next.length < size) next.push("");
      return next.slice(0, size);
    });
  };

  const setMember = (idx, val) => {
    setMemberNames((prev) => prev.map((v, i) => (i === idx ? val : v)));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.counter_id) { toast.error("Select a counter"); return; }
    try {
      const payload = {
        ...form,
        num_persons: Number(form.num_persons),
        amount_collected: Number(form.amount_collected),
        is_group: groupMode,
        group_leader_name: groupMode ? (form.group_leader_name || form.devotee_name) : undefined,
        member_names: groupMode ? memberNames.filter(Boolean) : undefined,
      };
      const { data } = await api.post("/bookings/spot", payload);
      toast.success(`Booking created: ${data.transaction_id} · ${form.num_persons} wristband${form.num_persons > 1 ? "s" : ""}`);
      nav(`/app/print/${data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Booking failed");
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Counter · Instant" title={groupMode ? "Group Spot Booking" : "Spot Booking"} subtitle="Register a devotee (or group), collect payment, and print wristband(s) immediately."/>

      {/* Group size selector */}
      <div className="bv-card p-4 mb-4 max-w-4xl">
        <div className="bv-label-mini mb-2 flex items-center gap-1">
          {groupMode ? <Users size={12}/> : <User size={12}/>} Party Size
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          {GROUP_PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setQty(n)}
              data-testid={`spot-preset-${n}`}
              className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-transform hover:-translate-y-0.5 ${form.num_persons === n ? "bg-[var(--bv-primary)] text-white border-[var(--bv-primary)]" : "bg-white border-[var(--bv-border)] text-[var(--bv-ink)]"}`}
            >
              {n === 1 ? "Single" : `${n} pax`}
            </button>
          ))}
          <input
            type="number"
            min="1"
            max="200"
            className="bv-input"
            style={{ width: 100 }}
            value={form.num_persons}
            onChange={(e) => setQty(e.target.value)}
            data-testid="spot-persons-custom"
          />
        </div>
      </div>

      <form onSubmit={submit} className="bv-card p-6 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
        <Field label={groupMode ? "Group Leader Name" : "Devotee Name"}>
          <input className="bv-input" required value={form.devotee_name} onChange={(e) => setForm({...form, devotee_name: e.target.value})} data-testid="spot-name" />
        </Field>
        <Field label="Mobile (10 digits)">
          <input
            className="bv-input"
            required
            type="tel"
            inputMode="numeric"
            pattern="[0-9]{10}"
            maxLength={10}
            minLength={10}
            value={form.mobile}
            onChange={(e) => setForm({...form, mobile: e.target.value.replace(/\D/g, "").slice(0, 10)})}
            data-testid="spot-mobile"
          />
        </Field>
        <Field label="Aadhaar (optional)">
          <input className="bv-input" value={form.aadhaar_no} onChange={(e) => setForm({...form, aadhaar_no: e.target.value})} data-testid="spot-aadhaar" />
        </Field>
        <Field label="Counter">
          <select className="bv-input" required value={form.counter_id} onChange={(e) => setForm({...form, counter_id: e.target.value})} data-testid="spot-counter" disabled={counterLocked}>
            <option value="">Select…</option>
            {counters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
          </select>
          {counterLocked && <div className="text-[10px] text-[var(--bv-ink-muted)] mt-1">Locked to your assigned counter.</div>}
        </Field>
        <Field label="Journey Date">
          <input type="date" className="bv-input" required value={form.journey_date} onChange={(e) => setForm({...form, journey_date: e.target.value})} data-testid="spot-date" />
        </Field>
        <Field label="Journey Slot">
          <select className="bv-input" required value={form.slot_id} onChange={(e) => setForm({...form, slot_id: e.target.value})} data-testid="spot-slot">
            <option value="">Select…</option>
            {slots.map((s) => <option key={s.id} value={s.id}>{s.time}</option>)}
          </select>
        </Field>
        <Field label="Journey Type">
          <select className="bv-input" value={form.journey_type} onChange={(e) => setForm({...form, journey_type: e.target.value})} data-testid="spot-type">
            <option value="up">Up Journey</option>
            <option value="down">Down Journey</option>
            <option value="up_down">Up & Down</option>
            <option value="vip">VIP</option>
          </select>
        </Field>
        <Field label="Payment Mode">
          <select className="bv-input" value={form.payment_mode} onChange={(e) => setForm({...form, payment_mode: e.target.value})} data-testid="spot-paymode">
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="card">Card</option>
          </select>
        </Field>
        <Field label="Amount Collected (₹)">
          <input type="number" className="bv-input font-mono-erp" value={form.amount_collected} onChange={(e) => setForm({...form, amount_collected: e.target.value})} data-testid="spot-amount" />
        </Field>
        <div>
          <label className="bv-label-mini block mb-1.5">Total Wristbands</label>
          <div className="bv-input flex items-center bg-[var(--bv-bg)] font-mono-erp text-lg font-semibold" data-testid="spot-total-wb">
            {form.num_persons} × wristband{form.num_persons > 1 ? "s" : ""}
          </div>
        </div>

        {groupMode && (
          <div className="md:col-span-2">
            <label className="bv-label-mini block mb-2">
              Member Names (optional — leader name is above; enter individual member names for each of the {form.num_persons} wristbands)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto p-1">
              {memberNames.map((n, i) => (
                <input
                  key={i}
                  className="bv-input"
                  placeholder={`Member ${i + 1}`}
                  value={n}
                  onChange={(e) => setMember(i, e.target.value)}
                  data-testid={`spot-member-${i}`}
                />
              ))}
            </div>
          </div>
        )}

        <div className="md:col-span-2 flex justify-end gap-2 mt-3">
          <button type="submit" className="bv-btn-primary flex items-center gap-2" data-testid="spot-submit">
            {groupMode ? <Users size={16}/> : null}
            Create &amp; Print {form.num_persons > 1 ? `(${form.num_persons})` : ""}
          </button>
        </div>
      </form>
    </div>
  );
}

const Field = ({ label, children }) => (
  <div>
    <label className="bv-label-mini block mb-1.5">{label}</label>
    {children}
  </div>
);

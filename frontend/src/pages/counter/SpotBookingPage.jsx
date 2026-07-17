import React, { useEffect, useMemo, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

export default function SpotBookingPage() {
  const [slots, setSlots] = useState([]);
  const [counters, setCounters] = useState([]);
  const [fares, setFares] = useState([]);
  const [form, setForm] = useState({
    devotee_name: "", mobile: "", aadhaar_no: "",
    journey_date: new Date().toISOString().slice(0, 10),
    slot_id: "", journey_type: "up_down", num_persons: 1,
    payment_mode: "cash", amount_collected: 0,
    counter_id: localStorage.getItem("bv_counter_id") || "",
  });
  const nav = useNavigate();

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

  const submit = async (e) => {
    e.preventDefault();
    if (!form.counter_id) { toast.error("Select a counter"); return; }
    try {
      const { data } = await api.post("/bookings/spot", { ...form, num_persons: Number(form.num_persons), amount_collected: Number(form.amount_collected) });
      toast.success(`Booking created: ${data.transaction_id}`);
      nav(`/app/print/${data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Booking failed");
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Counter · Instant" title="Spot Booking" subtitle="Register a devotee, collect payment, and print wristband immediately."/>
      <form onSubmit={submit} className="bv-card p-6 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
        <Field label="Devotee Name" testId="spot-name">
          <input className="bv-input" required value={form.devotee_name} onChange={(e) => setForm({...form, devotee_name: e.target.value})} data-testid="spot-name" />
        </Field>
        <Field label="Mobile" testId="spot-mobile">
          <input className="bv-input" required value={form.mobile} onChange={(e) => setForm({...form, mobile: e.target.value})} data-testid="spot-mobile" />
        </Field>
        <Field label="Aadhaar (optional)">
          <input className="bv-input" value={form.aadhaar_no} onChange={(e) => setForm({...form, aadhaar_no: e.target.value})} data-testid="spot-aadhaar" />
        </Field>
        <Field label="Counter">
          <select className="bv-input" required value={form.counter_id} onChange={(e) => setForm({...form, counter_id: e.target.value})} data-testid="spot-counter">
            <option value="">Select…</option>
            {counters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
          </select>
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
        <Field label="Persons">
          <input type="number" min="1" className="bv-input" value={form.num_persons} onChange={(e) => setForm({...form, num_persons: e.target.value})} data-testid="spot-persons" />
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
        <div className="md:col-span-2 flex justify-end gap-2 mt-3">
          <button type="submit" className="bv-btn-primary" data-testid="spot-submit">Create & Print</button>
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

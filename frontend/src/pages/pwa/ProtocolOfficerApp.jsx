import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import api from "@/lib/api";
import { toast, Toaster } from "sonner";
import BrandLogo from "@/components/BrandLogo";
import { LogOut, ShieldCheck, Plus, Clock, CheckCircle, XCircle } from "lucide-react";
import { StatusPill } from "@/components/ui-bits";

export default function ProtocolOfficerApp() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState("new");
  const [slots, setSlots] = useState([]);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({
    devotee_name: "", aadhaar_no: "", mobile: "",
    journey_date: new Date().toISOString().slice(0, 10),
    slot_id: "", reference: "", remarks: "", num_persons: 1,
  });

  const load = useCallback(async () => {
    const { data } = await api.get("/protocol-requests");
    setRows(data);
  }, []);

  useEffect(() => { if (!user) nav("/login"); }, [user, nav]);
  useEffect(() => {
    api.get("/slots").then((r) => setSlots(r.data));
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/protocol-requests", { ...form, num_persons: Number(form.num_persons) });
      toast.success("Request submitted for approval");
      setForm({ ...form, devotee_name: "", aadhaar_no: "", mobile: "", reference: "", remarks: "" });
      load();
      setTab("history");
    } catch (err) { toast.error(err.response?.data?.detail || "Failed"); }
  };

  return (
    <div className="min-h-screen bg-[var(--bv-bg)]">
      <div className="max-w-md mx-auto bg-white min-h-screen shadow-2xl pb-24">
        <header className="p-4 flex items-center justify-between border-b border-[var(--bv-border)] sticky top-0 bg-white/95 backdrop-blur-xl z-10">
          <div className="flex items-center gap-3">
            <BrandLogo size={40} />
            <div>
              <div className="bv-label-mini">Protocol Officer</div>
              <div className="font-serif-heritage text-xl leading-none">{user?.name}</div>
            </div>
          </div>
          <button data-testid="protocol-logout" onClick={() => { logout(); nav("/login"); }} className="text-[var(--bv-ink-muted)] p-2">
            <LogOut size={16} />
          </button>
        </header>

        <div className="flex border-b border-[var(--bv-border)] sticky top-[63px] bg-white z-10">
          <button data-testid="protocol-tab-new" onClick={() => setTab("new")} className={`flex-1 py-3 text-sm font-medium ${tab === "new" ? "text-[var(--bv-primary)] border-b-2 border-[var(--bv-primary)]" : "text-[var(--bv-ink-muted)]"}`}>
            <Plus size={14} className="inline mr-1"/> New Request
          </button>
          <button data-testid="protocol-tab-history" onClick={() => setTab("history")} className={`flex-1 py-3 text-sm font-medium ${tab === "history" ? "text-[var(--bv-primary)] border-b-2 border-[var(--bv-primary)]" : "text-[var(--bv-ink-muted)]"}`}>
            <Clock size={14} className="inline mr-1"/> History
          </button>
        </div>

        {tab === "new" && (
          <form onSubmit={submit} className="p-4 space-y-3">
            <div className="bv-card p-3 bg-[#FFF6E9] border-[#F4A261]/30">
              <div className="flex items-center gap-2 text-sm font-medium"><ShieldCheck size={16} className="text-[var(--bv-primary)]"/> Protocol Booking Request</div>
              <div className="text-xs text-[var(--bv-ink-muted)] mt-1">Submissions require Manager approval.</div>
            </div>
            <Input label="Devotee Name" testId="proto-name" value={form.devotee_name} onChange={(v) => setForm({...form, devotee_name: v})} required />
            <Input label="Mobile Number (10 digits)" testId="proto-mobile" value={form.mobile} onChange={(v) => setForm({...form, mobile: v.replace(/\D/g, "").slice(0, 10)})} required inputMode="numeric" pattern="[0-9]{10}" maxLength={10} />
            <Input label="Aadhaar Number" testId="proto-aadhaar" value={form.aadhaar_no} onChange={(v) => setForm({...form, aadhaar_no: v})} />
            <Input label="Journey Date" type="date" value={form.journey_date} onChange={(v) => setForm({...form, journey_date: v})} required />
            <div>
              <label className="bv-label-mini block mb-1">Slot</label>
              <select data-testid="proto-slot" className="bv-input" value={form.slot_id} onChange={(e) => setForm({...form, slot_id: e.target.value})}>
                <option value="">Select…</option>
                {slots.map((s) => <option key={s.id} value={s.id}>{s.time}</option>)}
              </select>
            </div>
            <Input label="Persons" type="number" value={form.num_persons} onChange={(v) => setForm({...form, num_persons: v})} />
            <div>
              <label className="bv-label-mini block mb-1">Type</label>
              <select data-testid="proto-journey-type" className="bv-input" value={form.journey_type || "protocol"} onChange={(e) => setForm({...form, journey_type: e.target.value})}>
                <option value="protocol">Protocol (complimentary)</option>
                <option value="vip">VIP (paid at counter)</option>
              </select>
            </div>
            <Input label="Reference" testId="proto-ref" value={form.reference} onChange={(v) => setForm({...form, reference: v})} />
            <div>
              <label className="bv-label-mini block mb-1">Remarks</label>
              <textarea data-testid="proto-remarks" className="bv-input h-20 py-2" value={form.remarks} onChange={(e) => setForm({...form, remarks: e.target.value})}/>
            </div>
            <button className="bv-btn-primary w-full" data-testid="proto-submit">Submit Request</button>
          </form>
        )}

        {tab === "history" && (
          <div className="p-4 space-y-2">
            {rows.length === 0 && <div className="text-sm text-[var(--bv-ink-muted)] text-center py-10">No requests yet</div>}
            {rows.map((r) => (
              <div key={r.id} className="bv-card p-3" data-testid={`proto-req-${r.id}`}>
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-semibold">{r.devotee_name}</div>
                    <div className="text-xs text-[var(--bv-ink-muted)]">{r.mobile} · {r.journey_date}</div>
                  </div>
                  <StatusPill status={r.status}/>
                </div>
                {r.reference && <div className="text-xs mt-1">Ref: {r.reference}</div>}
                {r.remarks && <div className="text-xs mt-1 italic">&ldquo;{r.remarks}&rdquo;</div>}
                {r.status !== "pending" && (
                  <div className="flex items-center gap-1 text-xs mt-2 text-[var(--bv-ink-muted)]">
                    {r.status === "approved" ? <CheckCircle size={12} className="text-emerald-700"/> : <XCircle size={12} className="text-red-600"/>}
                    Manager: {r.manager_name}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <Toaster position="top-center" richColors />
    </div>
  );
}

const Input = ({ label, value, onChange, type = "text", testId, required, inputMode, pattern, maxLength }) => (
  <div>
    <label className="bv-label-mini block mb-1">{label}{required && " *"}</label>
    <input data-testid={testId} type={type} className="bv-input" value={value} onChange={(e) => onChange(e.target.value)} required={required} inputMode={inputMode} pattern={pattern} maxLength={maxLength}/>
  </div>
);

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import api from "@/lib/api";
import { toast, Toaster } from "sonner";
import BrandLogo from "@/components/BrandLogo";
import { LogOut, User, Calendar, Ticket, CheckCircle2, Upload, IdCard, QrCode } from "lucide-react";
import { StatusPill } from "@/components/ui-bits";

export default function DevoteeHome() {
  const { user, logout, setUser } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState("book");
  const [profile, setProfile] = useState(user || {});
  const [slots, setSlots] = useState([]);
  const [fares, setFares] = useState([]);
  const [bookings, setBookings] = useState([]);

  useEffect(() => { if (!user) nav("/devotee/login"); }, [user, nav]);
  useEffect(() => {
    api.get("/slots").then((r) => setSlots(r.data.filter((s) => s.active)));
    api.get("/fares").then((r) => setFares(r.data));
    api.get("/bookings").then((r) => setBookings(r.data));
    api.get("/auth/me").then((r) => { setProfile(r.data); setUser({...r.data, role: "devotee"}); });
  }, []);

  const [book, setBook] = useState({
    journey_date: new Date().toISOString().slice(0, 10),
    slot_id: "", journey_type: "up_down", num_persons: 1, payment_mode: "online",
  });
  const journeyFare = fares.find((f) => f.journey_type === book.journey_type)?.amount || 0;
  const total = journeyFare * Number(book.num_persons || 1);

  const doOcr = async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    try {
      const { data } = await api.post("/devotees/mock-ocr", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setProfile((p) => ({ ...p, aadhaar_name: data.aadhaar_name, aadhaar_no: data.aadhaar_no }));
      toast.success("Aadhaar OCR complete (mock)");
    } catch { toast.error("OCR failed"); }
  };

  const saveProfile = async () => {
    try {
      const { data } = await api.put("/devotees/me", {
        name: profile.name, aadhaar_no: profile.aadhaar_no, aadhaar_name: profile.aadhaar_name,
        address: profile.address, gender: profile.gender, age: profile.age ? Number(profile.age) : null,
      });
      setProfile(data);
      setUser({ ...data, role: "devotee" });
      toast.success("Profile saved");
    } catch { toast.error("Save failed"); }
  };

  const submitBooking = async () => {
    if (!profile.profile_complete) { toast.error("Complete your Aadhaar profile first"); setTab("profile"); return; }
    try {
      const { data } = await api.post("/bookings", { ...book, num_persons: Number(book.num_persons), source: "online" });
      toast.success(`Booked ${data.transaction_id}`);
      const { data: bs } = await api.get("/bookings");
      setBookings(bs);
      setTab("history");
    } catch (e) { toast.error(e.response?.data?.detail || "Booking failed"); }
  };

  return (
    <div className="min-h-screen bg-[var(--bv-bg)]">
      <div className="max-w-md mx-auto bg-white min-h-screen shadow-xl">
        <header className="p-4 flex items-center justify-between border-b border-[var(--bv-border)] sticky top-0 bg-white/95 backdrop-blur-xl z-10">
          <div className="flex items-center gap-3">
            <BrandLogo size={40} />
            <div>
              <div className="bv-label-mini text-[var(--bv-primary)]">Devotee Portal</div>
              <div className="font-serif-heritage text-xl leading-none" data-testid="devotee-name-display">{profile?.name || "Namaste"}</div>
              <div className="text-[10px] text-[var(--bv-ink-muted)] font-mono-erp">{profile?.mobile}</div>
            </div>
          </div>
          <button data-testid="devotee-logout" onClick={() => { logout(); nav("/"); }} className="text-[var(--bv-ink-muted)] p-2"><LogOut size={16}/></button>
        </header>

        {!profile.profile_complete && (
          <div className="m-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Complete your Aadhaar profile to book. <button onClick={() => setTab("profile")} className="underline font-medium" data-testid="devotee-profile-nudge">Update now →</button>
          </div>
        )}

        <div className="flex border-b border-[var(--bv-border)] sticky top-[73px] bg-white z-10">
          <TabBtn tab="book" active={tab} onClick={setTab} label="Book" icon={Ticket}/>
          <TabBtn tab="profile" active={tab} onClick={setTab} label="Profile" icon={User}/>
          <TabBtn tab="history" active={tab} onClick={setTab} label="My Trips" icon={Calendar}/>
        </div>

        {tab === "book" && (
          <div className="p-4 space-y-3">
            <div className="bv-card p-3 bg-gradient-to-br from-[#FFF6E9] to-[#FEEDD0] border-[#F4A261]/30">
              <div className="font-serif-heritage text-xl">Book your Battery Vehicle</div>
              <div className="text-xs text-[var(--bv-ink-muted)] mt-1">A blessed journey awaits. Wristband issued at the counter.</div>
            </div>
            <div>
              <label className="bv-label-mini block mb-1">Journey Date</label>
              <input data-testid="book-date" type="date" className="bv-input" value={book.journey_date} onChange={(e) => setBook({...book, journey_date: e.target.value})}/>
            </div>
            <div>
              <label className="bv-label-mini block mb-1">Slot</label>
              <select data-testid="book-slot" className="bv-input" required value={book.slot_id} onChange={(e) => setBook({...book, slot_id: e.target.value})}>
                <option value="">Select slot…</option>
                {slots.map((s) => <option key={s.id} value={s.id}>{s.time}</option>)}
              </select>
            </div>
            <div>
              <label className="bv-label-mini block mb-1">Journey Type</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { v: "up", label: "Up", color: "#2D6A4F" },
                  { v: "down", label: "Down", color: "#0077B6" },
                  { v: "up_down", label: "Up & Down", color: "#F4A261" },
                ].map((t) => (
                  <button
                    key={t.v}
                    data-testid={`book-type-${t.v}`}
                    onClick={() => setBook({...book, journey_type: t.v})}
                    className={`py-3 rounded-lg text-white text-xs font-semibold transition-transform hover:-translate-y-0.5 ${book.journey_type === t.v ? "ring-2 ring-offset-1 ring-[var(--bv-primary)]" : ""}`}
                    style={{ background: t.color }}
                  >{t.label}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="bv-label-mini block mb-1">Persons / Wristbands</label>
              <div className="flex gap-2 flex-wrap">
                {[1, 2, 5, 10, 20].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setBook({...book, num_persons: n})}
                    data-testid={`book-preset-${n}`}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border ${Number(book.num_persons) === n ? "bg-[var(--bv-primary)] text-white border-[var(--bv-primary)]" : "bg-white border-[var(--bv-border)]"}`}
                  >
                    {n === 1 ? "Solo" : `${n} pax`}
                  </button>
                ))}
                <input data-testid="book-persons" type="number" min="1" max="100" className="bv-input" style={{width: 90}} value={book.num_persons} onChange={(e) => setBook({...book, num_persons: e.target.value})}/>
              </div>
              {Number(book.num_persons) > 1 && (
                <div className="text-[10px] text-[var(--bv-ink-muted)] mt-1">
                  Group of {book.num_persons} — a single QR is issued to you (the leader). Print {book.num_persons} wristbands at the counter.
                </div>
              )}
            </div>
            <div>
              <label className="bv-label-mini block mb-1">Payment</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { v: "online", label: "Pay Online (Mock)" },
                  { v: "counter", label: "Pay at Counter" },
                ].map((p) => (
                  <button
                    key={p.v}
                    data-testid={`book-pay-${p.v}`}
                    onClick={() => setBook({...book, payment_mode: p.v})}
                    className={`py-3 rounded-lg text-xs font-semibold border ${book.payment_mode === p.v ? "bg-[var(--bv-primary)] text-white border-[var(--bv-primary)]" : "bg-white border-[var(--bv-border)] text-[var(--bv-ink)]"}`}
                  >{p.label}</button>
                ))}
              </div>
            </div>
            <div className="bv-card p-3 flex justify-between items-center">
              <div>
                <div className="bv-label-mini">Total</div>
                <div className="font-mono-erp text-2xl font-semibold" data-testid="book-total">₹{total}</div>
              </div>
              <button data-testid="book-submit" onClick={submitBooking} className="bv-btn-primary">Confirm Booking</button>
            </div>
          </div>
        )}

        {tab === "profile" && (
          <div className="p-4 space-y-3">
            <div>
              <label className="bv-label-mini block mb-1"><User size={11} className="inline mr-1"/> Full Name</label>
              <input data-testid="devotee-profile-name" className="bv-input" value={profile.name || ""} onChange={(e) => setProfile({...profile, name: e.target.value})}/>
            </div>
            <div>
              <label className="bv-label-mini block mb-1"><IdCard size={11} className="inline mr-1"/> Aadhaar Number</label>
              <input data-testid="devotee-profile-aadhaar" className="bv-input font-mono-erp" value={profile.aadhaar_no || ""} onChange={(e) => setProfile({...profile, aadhaar_no: e.target.value})}/>
            </div>
            <div>
              <label className="bv-label-mini block mb-1">Upload Aadhaar (front)</label>
              <label className="bv-btn-outline w-full flex items-center justify-center gap-2 cursor-pointer">
                <Upload size={14}/> Choose file
                <input data-testid="devotee-aadhaar-upload" type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && doOcr(e.target.files[0])}/>
              </label>
              <p className="text-[10px] text-[var(--bv-ink-muted)] mt-1">OCR (mock) will auto-fill your Aadhaar name & number.</p>
            </div>
            {profile.aadhaar_name && (
              <div className={`text-xs p-2 rounded ${profile.ocr_verified ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                <CheckCircle2 size={12} className="inline mr-1"/>
                OCR Name: <strong>{profile.aadhaar_name}</strong>
                {!profile.ocr_verified && profile.name && " · Mismatch flagged - manual approval required"}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="bv-label-mini block mb-1">Gender</label>
                <select className="bv-input" value={profile.gender || ""} onChange={(e) => setProfile({...profile, gender: e.target.value})} data-testid="devotee-gender">
                  <option value="">—</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="bv-label-mini block mb-1">Age</label>
                <input type="number" className="bv-input" value={profile.age || ""} onChange={(e) => setProfile({...profile, age: e.target.value})} data-testid="devotee-age"/>
              </div>
            </div>
            <div>
              <label className="bv-label-mini block mb-1">Address</label>
              <textarea data-testid="devotee-address" className="bv-input h-20 py-2" value={profile.address || ""} onChange={(e) => setProfile({...profile, address: e.target.value})}/>
            </div>
            <button data-testid="devotee-save-profile" onClick={saveProfile} className="bv-btn-primary w-full">Save Profile</button>
          </div>
        )}

        {tab === "history" && (
          <div className="p-4 space-y-2">
            {bookings.length === 0 && <div className="text-sm text-[var(--bv-ink-muted)] text-center py-10">No bookings yet</div>}
            {bookings.map((b) => (
              <div key={b.id} className="bv-card p-3" data-testid={`devotee-booking-${b.transaction_id}`}>
                <div className="flex justify-between items-start">
                  <div>
                    <div className="text-xs font-mono-erp text-[var(--bv-ink-muted)]">{b.transaction_id}</div>
                    <div className="font-semibold">{b.journey_date}</div>
                    <span className="text-xs px-2 py-0.5 rounded text-white inline-block mt-1" style={{ background: b.wristband_color }}>{b.journey_type}</span>
                  </div>
                  <StatusPill status={b.cancelled ? "cancelled" : b.status}/>
                </div>
                <div className="mt-2 flex justify-between items-center text-xs">
                  <span>{b.num_persons} pax · ₹{b.amount} · {b.payment_mode}</span>
                  <Link to={`/devotee/ticket/${b.id}`} data-testid={`devotee-view-${b.transaction_id}`} className="text-[var(--bv-primary)] underline flex items-center gap-1">
                    <QrCode size={12}/> View Ticket
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <Toaster position="top-center" richColors />
    </div>
  );
}

const TabBtn = ({ tab, active, onClick, label, icon: Icon }) => (
  <button
    data-testid={`devotee-tab-${tab}`}
    onClick={() => onClick(tab)}
    className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-1 ${active === tab ? "text-[var(--bv-primary)] border-b-2 border-[var(--bv-primary)]" : "text-[var(--bv-ink-muted)]"}`}
  >
    <Icon size={14}/> {label}
  </button>
);

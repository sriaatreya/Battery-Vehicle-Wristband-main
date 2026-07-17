import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import { toast, Toaster } from "sonner";
import BrandLogo from "@/components/BrandLogo";
import { Phone, KeyRound, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

export default function DevoteeLoginPage() {
  const { devoteeLogin } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [mobile, setMobile] = useState("9876543210");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const sendOtp = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/auth/devotee/send-otp", { mobile });
      toast.success("OTP sent. Use 123456 (mock demo)");
      setStep(2);
    } catch (err) { toast.error(err.response?.data?.detail || "Failed"); }
    setBusy(false);
  };

  const verify = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await devoteeLogin(mobile, otp, name);
      toast.success("Welcome!");
      nav("/devotee");
    } catch (err) { toast.error(err.response?.data?.detail || "Invalid OTP"); }
    setBusy(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative">
      <img src="https://images.unsplash.com/photo-1630764883473-e8c2056f0589" alt="" className="absolute inset-0 w-full h-full object-cover"/>
      <div className="absolute inset-0 bg-gradient-to-br from-[#1B4332ee] via-[#3d1a1aee] to-[#D03D29cc]"/>
      <div className="relative z-10 w-full max-w-md p-6">
        <div className="bg-white rounded-2xl shadow-2xl p-8 bv-fade-up">
          <Link to="/" className="flex items-center gap-1 text-xs text-[var(--bv-ink-muted)] mb-4" data-testid="devotee-back-home">
            <ArrowLeft size={12}/> Home
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <BrandLogo size={44} />
            <div>
              <div className="bv-label-mini text-[var(--bv-primary)]">Devotee Portal</div>
              <div className="font-serif-heritage text-xl leading-none">Temple ERP</div>
            </div>
          </div>
          <h1 className="font-serif-heritage text-3xl mb-1 mt-4">Book your darshan</h1>
          <p className="text-sm text-[var(--bv-ink-muted)] mb-6">Sign in with your mobile number and OTP to book the Battery Vehicle.</p>

          {step === 1 && (
            <form onSubmit={sendOtp} className="space-y-4">
              <div>
                <label className="bv-label-mini block mb-1"><Phone size={11} className="inline mr-1"/>Mobile Number</label>
                <input
                  data-testid="devotee-mobile"
                  required
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  minLength={10}
                  className="bv-input"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="10-digit mobile"
                />
                <div className="text-[10px] text-[var(--bv-ink-muted)] mt-1">Enter exactly 10 digits (no +91 prefix)</div>
              </div>
              <button data-testid="devotee-send-otp" disabled={busy} className="bv-btn-primary w-full">{busy ? "Sending…" : "Send OTP"}</button>
              <div className="text-xs text-center text-[var(--bv-ink-muted)]">Mock demo: OTP is always <span className="font-mono-erp font-semibold">123456</span></div>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={verify} className="space-y-4">
              <div className="text-sm">OTP sent to <strong className="font-mono-erp">{mobile}</strong></div>
              <div>
                <label className="bv-label-mini block mb-1"><KeyRound size={11} className="inline mr-1"/> Enter OTP</label>
                <input data-testid="devotee-otp" required maxLength={6} className="bv-input tracking-widest text-center font-mono-erp" value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456"/>
              </div>
              <div>
                <label className="bv-label-mini block mb-1">Name (new users)</label>
                <input data-testid="devotee-name" className="bv-input" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <button data-testid="devotee-verify" disabled={busy} className="bv-btn-primary w-full">Verify & Continue</button>
              <button type="button" onClick={() => setStep(1)} className="text-xs text-[var(--bv-ink-muted)] w-full">Change mobile</button>
            </form>
          )}
        </div>
      </div>
      <Toaster position="top-center" richColors />
    </div>
  );
}

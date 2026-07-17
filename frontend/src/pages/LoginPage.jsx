import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { formatApiError } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";
import { LogIn, Shield } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("admin@temple.gov.in");
  const [password, setPassword] = useState("admin123");
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.name}`);
      if (user.role === "driver") nav("/driver");
      else if (user.role === "protocol_officer") nav("/protocol-officer");
      else if (user.role === "counter_operator") nav("/app/counter");
      else nav("/app/dashboard");
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "Login failed");
    } finally {
      setBusy(false);
    }
  };

  const quick = (e, p) => { setEmail(e); setPassword(p); };

  return (
    <div className="min-h-screen flex" data-testid="login-page">
      <div className="hidden lg:flex flex-1 relative">
        <img
          src="https://images.pexels.com/photos/22890480/pexels-photo-22890480.jpeg"
          alt="Temple"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#1B4332cc] via-[#3d1a1acc] to-[#D03D29aa]" />
        <div className="relative z-10 p-16 flex flex-col justify-between text-white w-full">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <BrandLogo size={56} />
              <div>
                <div className="text-xs tracking-[0.3em] uppercase text-white/70">Temple Administration</div>
                <div className="font-serif-heritage text-3xl leading-none">Battery Vehicle</div>
              </div>
            </div>
            <div className="font-serif-heritage text-6xl mt-3 leading-none">Wristband ERP</div>
          </div>
          <div>
            <p className="text-white/80 text-sm max-w-md leading-relaxed">
              Enterprise-grade ERP & CMS for devotee booking, wristband issuance, QR verification, protocol workflows and multi-counter operations.
            </p>
            <div className="mt-6 flex gap-6 text-xs text-white/60">
              <div><Shield size={12} className="inline mr-1" /> JWT · RBAC · Audit</div>
              <div>Zebra HC100 Ready</div>
              <div>WhatsApp / OTP</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8 bg-[var(--bv-bg)]">
        <div className="w-full max-w-md bv-fade-up">
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-3 lg:hidden">
              <BrandLogo size={44} />
              <span className="font-serif-heritage text-2xl">Temple ERP</span>
            </div>
            <div className="bv-label-mini text-[var(--bv-primary)]">Staff Portal</div>
            <h1 className="font-serif-heritage text-4xl mt-1">Sign in to continue</h1>
            <p className="text-sm text-[var(--bv-ink-muted)] mt-2">
              Devotee? <Link to="/devotee/login" className="text-[var(--bv-primary)] underline" data-testid="devotee-login-link">Login with mobile OTP →</Link>
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="bv-label-mini block mb-1.5">Email</label>
              <input
                data-testid="login-email"
                className="bv-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="bv-label-mini block mb-1.5">Password</label>
              <input
                data-testid="login-password"
                className="bv-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button data-testid="login-submit" disabled={busy} className="bv-btn-primary w-full flex items-center justify-center gap-2">
              <LogIn size={16} /> {busy ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="mt-8">
            <div className="bv-label-mini mb-2">Quick access · demo accounts</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ["Super Admin", "admin@temple.gov.in", "admin123"],
                ["Admin", "admin.ops@temple.gov.in", "admin123"],
                ["Counter Operator", "counter1@temple.gov.in", "counter123"],
                ["Manager", "manager@temple.gov.in", "manager123"],
                ["Driver", "driver1@temple.gov.in", "driver123"],
                ["Protocol Officer", "protocol1@temple.gov.in", "protocol123"],
              ].map(([label, e, p]) => (
                <button
                  key={e}
                  type="button"
                  data-testid={`quick-${label.toLowerCase().replace(/\s+/g,"-")}`}
                  onClick={() => quick(e, p)}
                  className="bv-btn-outline text-left text-[11px] py-1.5 px-2"
                >
                  <div className="font-semibold">{label}</div>
                  <div className="text-[10px] text-[var(--bv-ink-muted)] truncate">{e}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

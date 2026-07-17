import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useBranding } from "@/context/BrandingContext";
import { formatApiError } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";
import { LogIn, Shield, Eye, EyeOff } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const brand = useBranding();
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

  return (
    <div className="min-h-screen flex" data-testid="login-page">
      <div className="hidden lg:flex flex-1 relative bg-[#1B4332]">
        <img
          src={brand.hero_image_url}
          alt="Temple"
          className="absolute inset-0 w-full h-full object-cover object-center"
          onError={(e) => { e.currentTarget.style.display = "none"; }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0b1f19]/85 via-[#1a0f0f]/60 to-[#D03D29]/45" />
        <div className="relative z-10 p-10 xl:p-16 flex flex-col justify-between text-white w-full">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <BrandLogo size={56} />
              <div>
                <div className="text-xs tracking-[0.3em] uppercase text-white/70">{brand.tagline}</div>
                <div className="font-serif-heritage text-3xl leading-none">{brand.temple_name}</div>
              </div>
            </div>
            <div className="font-serif-heritage text-5xl mt-3 leading-tight max-w-xl">{brand.hero_title}</div>
          </div>
          <div>
            <p className="text-white/80 text-sm max-w-md leading-relaxed">
              {brand.hero_subtitle}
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
              <span className="font-serif-heritage text-2xl">{brand.temple_name}</span>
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
              <div className="relative">
                <input
                  data-testid="login-password"
                  className="bv-input pr-10"
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  data-testid="login-password-toggle"
                  onClick={() => setShowPwd((s) => !s)}
                  aria-label={showPwd ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--bv-ink-muted)] hover:text-[var(--bv-ink)]"
                >
                  {showPwd ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              </div>
            </div>
            <button data-testid="login-submit" disabled={busy} className="bv-btn-primary w-full flex items-center justify-center gap-2">
              <LogIn size={16} /> {busy ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

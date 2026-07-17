import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useBranding } from "@/context/BrandingContext";
import { formatApiError } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";
import { LogIn, Shield, Eye, EyeOff, Lock, Mail, Sparkles } from "lucide-react";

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
    <div className="min-h-screen flex bg-[#0F1310] text-white" data-testid="login-page">
      {/* Left · Hero panel */}
      <div className="hidden lg:flex flex-1 relative bg-[#1B4332] overflow-hidden">
        <img
          src={brand.hero_image_url}
          alt="Temple"
          className="absolute inset-0 w-full h-full object-cover object-center"
          onError={(e) => { e.currentTarget.style.display = "none"; }}
        />
        {/* Warmer, lighter overlay so the temple photo remains clearly visible */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#0b1f19]/85 via-[#1a0f0f]/45 to-[#D03D29]/25" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,transparent_0%,#000_95%)] opacity-70" />

        <div className="relative z-10 p-10 xl:p-16 flex flex-col justify-between text-white w-full">
          {/* Top — Temple Name UP, Tagline DOWN */}
          <div>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-2xl">
                <BrandLogo size={44} />
              </div>
              <div>
                <div className="font-serif-heritage text-3xl xl:text-4xl leading-none text-[#FFE8C9]">{brand.temple_name}</div>
                <div className="text-[11px] tracking-[0.35em] uppercase text-white/70 mt-2">{brand.tagline}</div>
              </div>
            </div>

            <div className="mt-12 flex items-center gap-2 text-[#F4C7A0]">
              <Sparkles size={14}/>
              <span className="text-[10px] tracking-widest uppercase">Enterprise ERP · CMS · Kiosk</span>
            </div>
            <h2 className="font-serif-heritage text-5xl xl:text-6xl mt-3 leading-tight max-w-xl">
              {brand.hero_title}
            </h2>
          </div>

          {/* Bottom */}
          <div>
            <p className="text-white/85 text-sm max-w-md leading-relaxed">
              {brand.hero_subtitle}
            </p>
            <div className="mt-8 grid grid-cols-3 gap-3 max-w-lg">
              {[
                { label: "JWT · RBAC · Audit", icon: Shield },
                { label: "Zebra HC100 Ready", icon: Sparkles },
                { label: "WhatsApp / OTP", icon: Mail },
              ].map(({ label, icon: Icon }) => (
                <div key={label} className="rounded-lg bg-white/5 backdrop-blur border border-white/10 p-2.5 text-[10px] text-white/80 flex items-center gap-2">
                  <Icon size={12} className="text-[#F4C7A0] shrink-0" />
                  <span className="truncate">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Right · Sign-in card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 relative bg-[#0F1310] lg:bg-transparent">
        {/* Mobile-only hero backdrop (image dimmed) */}
        <div className="lg:hidden absolute inset-0">
          <img
            src={brand.hero_image_url}
            alt=""
            className="absolute inset-0 w-full h-full object-cover object-center"
            onError={(e) => { e.currentTarget.style.display = "none"; }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0b1f19]/90 via-[#0F1310]/85 to-[#0F1310]/95"/>
        </div>

        <div className="relative w-full max-w-md bv-fade-up">
          {/* Mobile compact header — Temple Name UP, tagline DOWN */}
          <div className="lg:hidden text-center mb-6">
            <div className="inline-flex w-16 h-16 rounded-full bg-white/10 backdrop-blur-md border border-white/20 items-center justify-center mb-3 shadow-xl">
              <BrandLogo size={44} />
            </div>
            <div className="font-serif-heritage text-2xl text-[#FFE8C9]">{brand.temple_name}</div>
            <div className="text-[10px] tracking-[0.35em] uppercase text-white/60 mt-1">{brand.tagline}</div>
          </div>

          {/* Glass card */}
          <div className="rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/10 shadow-2xl p-7 sm:p-9">
            <div className="mb-6">
              <div className="inline-flex items-center gap-2 text-[10px] tracking-[0.3em] uppercase text-[#F4C7A0]">
                <Lock size={11}/> Staff Portal
              </div>
              <h1 className="font-serif-heritage text-3xl sm:text-4xl mt-2 text-[#FFE8C9]">Sign in to continue</h1>
              <p className="text-sm text-white/60 mt-2">
                Devotee?{" "}
                <Link to="/devotee/login" className="text-[#F4C7A0] underline underline-offset-2 hover:text-[#FFE8C9]" data-testid="devotee-login-link">
                  Login with mobile OTP →
                </Link>
              </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] tracking-widest uppercase text-white/60 block mb-1.5">Email</label>
                <div className="relative">
                  <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40"/>
                  <input
                    data-testid="login-email"
                    className="w-full h-11 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/30 pl-9 pr-3 outline-none focus:border-[#F4C7A0]/60 focus:ring-1 focus:ring-[#F4C7A0]/30 transition"
                    type="email"
                    placeholder="you@temple.gov.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] tracking-widest uppercase text-white/60 block mb-1.5">Password</label>
                <div className="relative">
                  <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40"/>
                  <input
                    data-testid="login-password"
                    className="w-full h-11 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/30 pl-9 pr-10 outline-none focus:border-[#F4C7A0]/60 focus:ring-1 focus:ring-[#F4C7A0]/30 transition"
                    type={showPwd ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    data-testid="login-password-toggle"
                    onClick={() => setShowPwd((s) => !s)}
                    aria-label={showPwd ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-white/50 hover:text-white transition"
                  >
                    {showPwd ? <EyeOff size={16}/> : <Eye size={16}/>}
                  </button>
                </div>
              </div>

              <button
                data-testid="login-submit"
                disabled={busy}
                className="group w-full h-11 rounded-lg bg-gradient-to-r from-[#D03D29] to-[#F26D3D] hover:from-[#B93222] hover:to-[#E56031] text-white font-medium flex items-center justify-center gap-2 shadow-lg shadow-[#D03D29]/25 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
              >
                <LogIn size={16} className="group-hover:translate-x-0.5 transition-transform" />
                {busy ? "Signing in…" : "Sign In"}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between text-[10px] text-white/40">
              <span>© {new Date().getFullYear()} {brand.temple_name}</span>
              <span className="tracking-widest uppercase">v2 · Secure</span>
            </div>
          </div>

          <div className="mt-4 text-center">
            <Link to="/" className="text-xs text-white/50 hover:text-white/80 underline underline-offset-2" data-testid="back-to-home">← Back to homepage</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

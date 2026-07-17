import React from "react";

export function StatCard({ label, value, hint, tone = "default", testId }) {
  const tones = {
    default: "border-[var(--bv-border)]",
    success: "border-emerald-200 bg-emerald-50/50",
    warning: "border-amber-200 bg-amber-50/50",
    danger: "border-rose-200 bg-rose-50/50",
    primary: "border-[#F4A261]/40 bg-[#FFF2E4]/60",
  };
  return (
    <div className={`bv-card p-5 ${tones[tone]}`} data-testid={testId}>
      <div className="bv-label-mini mb-2">{label}</div>
      <div className="text-3xl font-mono-erp font-semibold tracking-tight">{value}</div>
      {hint && <div className="text-xs text-[var(--bv-ink-muted)] mt-1">{hint}</div>}
    </div>
  );
}

export function StatusPill({ status, testId }) {
  const map = {
    pending: "bv-pill bv-pill-amber",
    paid: "bv-pill bv-pill-blue",
    printed: "bv-pill bv-pill-green",
    used: "bv-pill bv-pill-grey",
    cancelled: "bv-pill bv-pill-red",
    approved: "bv-pill bv-pill-green",
    rejected: "bv-pill bv-pill-red",
    valid: "bv-pill bv-pill-green",
    invalid: "bv-pill bv-pill-red",
    protocol: "bv-pill bv-pill-red",
    vip: "bv-pill bv-pill-purple",
  };
  return <span data-testid={testId} className={map[status?.toLowerCase()] || "bv-pill bv-pill-grey"}>{status || "N/A"}</span>;
}

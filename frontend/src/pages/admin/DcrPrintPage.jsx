import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Printer, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { printA4 } from "@/lib/print";

/**
 * Dedicated A4 DCR print view.
 * URL: /app/dcr/print?counter_id=…&date=…&shift_id=…
 * Renders a proper header, meta, breakdown, per-booking table, signatures.
 * The sidebar is hidden via `no-print`.
 */
export default function DcrPrintPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const counter_id = params.get("counter_id");
  const date = params.get("date");
  const shift_id = params.get("shift_id");
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!counter_id) { toast.error("Missing counter"); return; }
    const q = new URLSearchParams({ counter_id, ...(date ? { date } : {}), ...(shift_id ? { shift_id } : {}) });
    api.get(`/dcr/detail?${q}`).then((r) => setData(r.data)).catch(() => toast.error("Failed to load DCR"));
  }, [counter_id, date, shift_id]);

  if (!data) return <div className="p-6 text-sm">Loading…</div>;
  const c = data.computed;
  const shift = data.shift;
  const counter = data.counter;
  const cashier = data.cashier || {};

  return (
    <div className="bg-[#F5F1EA] min-h-screen">
      <div className="max-w-[210mm] mx-auto p-4 no-print flex justify-between items-center">
        <button onClick={() => nav(-1)} className="bv-btn-outline flex items-center gap-1 bg-white"><ArrowLeft size={14}/> Back</button>
        <button onClick={printA4} className="bv-btn-primary flex items-center gap-2" data-testid="dcr-pdf-print-btn"><Printer size={14}/> Print A4</button>
      </div>

      <div className="a4-page bv-fade-up" data-testid="dcr-a4-page">
        {/* HEADER */}
        <div className="flex items-center justify-between border-b-4 border-[var(--bv-primary)] pb-3 mb-4">
          <div className="flex items-center gap-3">
            <img src="/logo512.png" alt="" style={{width: 56, height: 56, objectFit: "contain"}}/>
            <div>
              <div className="text-[9px] tracking-[0.3em] uppercase text-[var(--bv-ink-muted)]">{data.temple_name}</div>
              <div className="font-serif-heritage text-3xl leading-none">Daily Collection Report</div>
              <div className="text-[10px] text-[var(--bv-ink-muted)] mt-1">Battery Vehicle Wristband ERP · Confidential</div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="bv-label-mini">DCR №</div>
            <div className="font-mono-erp text-lg">{data.date?.replaceAll("-", "")}/{(counter.code || "").toUpperCase()}</div>
            <div className="text-[10px] text-[var(--bv-ink-muted)] mt-1">Generated: {new Date(data.generated_at).toLocaleString("en-IN")}</div>
          </div>
        </div>

        {/* META */}
        <div className="grid grid-cols-4 gap-3 mb-5 text-sm">
          <MetaCell label="Date" value={data.date}/>
          <MetaCell label="Counter" value={`${counter.code || "-"} · ${counter.name || ""}`}/>
          <MetaCell label="Shift" value={shift ? `${shift.name} (${shift.start_time}–${shift.end_time})` : "All shifts"}/>
          <MetaCell label="Cashier / Operator" value={cashier.name}/>
        </div>
        <div className="grid grid-cols-4 gap-3 mb-6 text-sm">
          <MetaCell label="Duty Time" value={shift ? `${shift.start_time} — ${shift.end_time}` : "—"}/>
          <MetaCell label="Cashier Phone" value={cashier.phone || "—"}/>
          <MetaCell label="Cashier Email" value={cashier.email || "—"}/>
          <MetaCell label="Bookings · Persons" value={`${c.bookings} · ${c.persons}`}/>
        </div>

        {/* BREAKDOWN */}
        <div className="bv-label-mini mb-2">Collection Breakdown</div>
        <table className="bv-table mb-6" data-testid="dcr-breakdown-table">
          <thead>
            <tr>
              <th>Mode</th><th className="text-right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Cash</td><td className="text-right font-mono-erp">₹ {c.cash.toLocaleString("en-IN")}</td></tr>
            <tr><td>UPI</td><td className="text-right font-mono-erp">₹ {c.upi.toLocaleString("en-IN")}</td></tr>
            <tr><td>Card</td><td className="text-right font-mono-erp">₹ {c.card.toLocaleString("en-IN")}</td></tr>
            <tr><td>Online</td><td className="text-right font-mono-erp">₹ {c.online.toLocaleString("en-IN")}</td></tr>
            <tr className="bg-[#FFF6E9]">
              <td className="font-semibold">TOTAL</td>
              <td className="text-right font-mono-erp font-bold text-lg">₹ {c.expected_total.toLocaleString("en-IN")}</td>
            </tr>
          </tbody>
        </table>

        {/* LINE ITEMS */}
        <div className="bv-label-mini mb-2">Booking Line Items</div>
        <table className="bv-table mb-6" style={{ fontSize: "10px" }}>
          <thead>
            <tr>
              <th>#</th><th>TXN</th><th>Devotee</th><th>Mobile</th><th>Journey</th><th>Pax</th><th>Mode</th><th className="text-right">₹</th>
            </tr>
          </thead>
          <tbody>
            {data.bookings.length === 0 && (
              <tr><td colSpan={8} className="text-center py-4 text-[var(--bv-ink-muted)]">No paid bookings for this period</td></tr>
            )}
            {data.bookings.map((b, i) => (
              <tr key={b.id}>
                <td>{i + 1}</td>
                <td className="font-mono-erp">{b.transaction_id}</td>
                <td>{b.devotee_name}</td>
                <td className="font-mono-erp">{b.devotee_mobile}</td>
                <td>
                  <span className="text-white px-1 py-0.5 rounded text-[9px]" style={{ background: b.wristband_color }}>
                    {b.journey_type}
                  </span>
                </td>
                <td>{b.num_persons}</td>
                <td>{b.payment_mode}</td>
                <td className="text-right font-mono-erp">₹ {(b.amount || 0).toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* SIGNATURES */}
        <div className="grid grid-cols-3 gap-8 mt-16" data-testid="dcr-signature-block">
          <SignatureLine label="Cashier / Operator" name={cashier.name}/>
          <SignatureLine label="Supervisor / Shift Manager"/>
          <SignatureLine label="Accountant / Auditor"/>
        </div>

        {/* FOOTER */}
        <div className="mt-10 pt-4 border-t border-[var(--bv-border)] flex justify-between text-[10px] text-[var(--bv-ink-muted)]">
          <div>Auto-generated by Temple ERP · Do not alter</div>
          <div>Page 1 · Confidential</div>
          <div>{data.temple_name}</div>
        </div>
      </div>
    </div>
  );
}

const MetaCell = ({ label, value }) => (
  <div>
    <div className="bv-label-mini">{label}</div>
    <div className="text-sm font-medium">{value || "—"}</div>
  </div>
);

const SignatureLine = ({ label, name }) => (
  <div>
    <div className="border-t border-[var(--bv-ink)] pt-2 mt-14">
      <div className="text-xs font-semibold">{name || " "}</div>
      <div className="text-[10px] text-[var(--bv-ink-muted)] uppercase tracking-widest">{label}</div>
    </div>
  </div>
);

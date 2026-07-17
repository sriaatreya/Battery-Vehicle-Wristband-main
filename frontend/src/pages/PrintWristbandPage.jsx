import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import WristbandPreview from "@/components/WristbandPreview";
import { StatusPill } from "@/components/ui-bits";
import { toast } from "sonner";
import { Printer, ArrowLeft, IndianRupee, RotateCcw } from "lucide-react";
import { printWristband } from "@/lib/print";

export default function PrintWristbandPage() {
  const { bid } = useParams();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [size, setSize] = useState("medium");
  const [busy, setBusy] = useState(false);
  const [payMode, setPayMode] = useState("cash");

  const load = async () => {
    const { data } = await api.get(`/bookings/${bid}/wristband`);
    setData(data);
  };
  useEffect(() => { load(); }, [bid]);

  if (!data) return <div className="p-6 text-sm">Loading…</div>;
  const b = data.booking;

  const collect = async () => {
    setBusy(true);
    try {
      await api.post(`/bookings/${b.id}/collect-payment`, { payment_mode: payMode, amount: b.amount });
      toast.success("Payment collected");
      await load();
    } catch { toast.error("Payment failed"); }
    setBusy(false);
  };

  const doPrint = async () => {
    if (busy) return; // guard against accidental double-click
    if (b.payment_status !== "paid") { toast.error("Collect payment first"); return; }
    setBusy(true);
    try {
      await api.post(`/bookings/${b.id}/print`);
      await load();
      // Dismiss any transient toasts so they don't overlay the browser's print dialog
      toast.dismiss();
      // Give the DOM a tick to paint the print-only stack, then trigger print
      setTimeout(() => {
        printWristband(size);
        // Show a brief confirmation AFTER the print dialog closes
        setTimeout(() => toast.success(
          b.num_persons > 1
            ? `${b.num_persons} wristbands sent to printer`
            : "Wristband sent to printer"
        ), 300);
      }, 250);
    } catch (e) { toast.error(e.response?.data?.detail || "Print failed"); }
    setBusy(false);
  };

  const reprint = async () => {
    const reason = prompt("Reason for reprint?");
    if (!reason) return;
    try {
      await api.post("/reprints", { booking_id: b.id, reason });
      toast.success("Reprint request submitted to Manager");
    } catch (e) { toast.error(e.response?.data?.detail || "Request failed"); }
  };

  return (
    <div>
      <div className="no-print">
        <PageHeader
          eyebrow="Wristband Issuance"
          title={`Transaction ${b.transaction_id}`}
          subtitle={`${data.temple_name} · ${b.devotee_name || "Devotee"}`}
          right={
            <button onClick={() => nav(-1)} className="bv-btn-outline flex items-center gap-1"><ArrowLeft size={14}/> Back</button>
          }
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="bv-card p-5 space-y-3">
            <div className="bv-label-mini">Booking Details</div>
            <Row k="Devotee" v={b.devotee_name || "-"} />
            <Row k="Mobile" v={b.devotee_mobile} />
            <Row k="Journey Date" v={b.journey_date} />
            <Row k="Slot" v={data.slot_time} />
            <Row k="Journey Type" v={<span className="text-xs px-2 py-0.5 rounded text-white" style={{ background: b.wristband_color }}>{b.journey_type}</span>} />
            <Row k="Persons" v={b.num_persons} />
            <Row k="Amount" v={`₹${b.amount}`} />
            <Row k="Status" v={<StatusPill status={b.cancelled ? "cancelled" : b.status} />} />
          </div>
          <div className="bv-card p-5 space-y-3">
            <div className="bv-label-mini">Payment</div>
            {b.payment_status !== "paid" ? (
              <>
                <select data-testid="print-pay-mode" className="bv-input" value={payMode} onChange={(e)=>setPayMode(e.target.value)}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="online">Online</option>
                </select>
                <button data-testid="collect-payment-btn" onClick={collect} disabled={busy} className="bv-btn-primary w-full flex items-center justify-center gap-2">
                  <IndianRupee size={16}/> Collect ₹{b.amount}
                </button>
              </>
            ) : (
              <div className="text-sm text-emerald-700 font-medium">✓ Paid via {b.payment_mode}</div>
            )}
            <div className="bv-label-mini mt-4">Wristband</div>
            <select className="bv-input" value={size} onChange={(e)=>setSize(e.target.value)} data-testid="wristband-size">
              <option value="small">Small (17.1cm)</option>
              <option value="medium">Medium (18.7cm)</option>
              <option value="large">Large (21.3cm)</option>
              <option value="xlarge">X-Large (24.1cm)</option>
            </select>
            <button data-testid="print-wristband-btn" onClick={doPrint} disabled={busy || b.payment_status !== "paid"} className="bv-btn-primary w-full flex items-center justify-center gap-2">
              <Printer size={16}/> Print Wristband
            </button>
            {b.status === "printed" && (
              <button data-testid="reprint-request-btn" onClick={reprint} className="bv-btn-outline w-full flex items-center justify-center gap-2">
                <RotateCcw size={14}/> Request Reprint
              </button>
            )}
          </div>
          <div className="bv-card p-5 space-y-3">
            <div className="bv-label-mini">Verification History</div>
            <Row k="UP Verified" v={b.up_verified_at || "—"} />
            <Row k="DOWN Verified" v={b.down_verified_at || "—"} />
            <Row k="Reprints" v={b.reprint_count || 0} />
            <Row k="Source" v={b.source} />
            <Row k="Wristband Color" v={<span className="flex items-center gap-2"><span className="w-4 h-4 rounded" style={{background: b.wristband_color}}/>{b.wristband_color_name}</span>} />
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <div className="p-6 bg-[#F5F1EA] rounded-lg no-print">
          <div className="bv-label-mini mb-2 text-center">
            Zebra HC100 Preview — {size}
            {b.num_persons > 1 && <span className="ml-2">· {b.num_persons} wristbands will print</span>}
          </div>
          <div className="flex flex-col items-center gap-3">
            {(b.num_persons > 1
              ? Array.from({ length: b.num_persons }).map((_, idx) => {
                  const memberName = (b.member_names || [])[idx]
                    || (idx === 0 ? (b.group_leader_name || b.devotee_name) : `${b.devotee_name || "Devotee"} · Member ${idx + 1}`);
                  return { ...data, booking: { ...b, devotee_name: memberName, transaction_id: `${b.transaction_id}-${String(idx + 1).padStart(2, "0")}` }, serial: `${b.transaction_id}-${idx + 1}` };
                })
              : [data]
            ).map((d, i) => (
              <WristbandPreview key={i} data={d} size={size} />
            ))}
          </div>
        </div>
      </div>

      {/* Print-only visible bands — one wristband per devotee (num_persons), one per page for Zebra HC100 */}
      <div className="hidden print:block">
        <div className="flex flex-col items-center wb-print-stack">
          {(b.num_persons > 1
            ? Array.from({ length: b.num_persons }).map((_, idx) => {
                const memberName = (b.member_names || [])[idx]
                  || (idx === 0 ? (b.group_leader_name || b.devotee_name) : `${b.devotee_name || "Devotee"} · Member ${idx + 1}`);
                return { ...data, booking: { ...b, devotee_name: memberName, transaction_id: `${b.transaction_id}-${String(idx + 1).padStart(2, "0")}` }, serial: `${b.transaction_id}-${idx + 1}` };
              })
            : [data]
          ).map((d, i) => (
            <WristbandPreview key={i} data={d} size={size} />
          ))}
        </div>
      </div>
    </div>
  );
}

const Row = ({ k, v }) => (
  <div className="flex justify-between text-sm py-1 border-b border-dashed border-[var(--bv-border)] last:border-0">
    <span className="text-[var(--bv-ink-muted)]">{k}</span>
    <span className="font-medium text-right">{v}</span>
  </div>
);

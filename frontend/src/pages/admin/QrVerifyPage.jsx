import React, { useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { ScanLine, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

export default function QrVerifyPage() {
  const [code, setCode] = useState("");
  const [direction, setDirection] = useState("up");
  const [result, setResult] = useState(null);

  const verify = async () => {
    try {
      const { data } = await api.post("/qr/verify", { qr_data: code.trim(), action: "boarding", direction });
      setResult(data);
      if (data.valid) toast.success(`Valid · ${data.direction?.toUpperCase()}`);
      else toast.error(data.reason);
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
  };

  return (
    <div>
      <PageHeader eyebrow="Verification" title="QR Verification" subtitle="Enter or paste transaction ID / QR code to verify wristband validity."/>
      <div className="bv-card p-5 max-w-2xl">
        <label className="bv-label-mini block mb-1">Transaction ID / QR</label>
        <input data-testid="qr-verify-input" className="bv-input mb-3" value={code} onChange={(e) => setCode(e.target.value)} placeholder="BV20260000001"/>
        <div className="flex gap-2 mb-3">
          <select data-testid="qr-direction" className="bv-input" value={direction} onChange={(e) => setDirection(e.target.value)}>
            <option value="up">UP Journey</option>
            <option value="down">DOWN Journey</option>
          </select>
          <button data-testid="qr-verify-btn" className="bv-btn-primary flex items-center gap-1" onClick={verify}>
            <ScanLine size={14}/> Verify
          </button>
        </div>
        {result && (
          <div className={`bv-card p-4 ${result.valid ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200"}`}>
            <div className="flex items-center gap-2 font-semibold">
              {result.valid ? <CheckCircle2 className="text-emerald-700"/> : <XCircle className="text-red-600"/>}
              {result.valid ? `Valid · ${result.direction?.toUpperCase()} approved` : `Invalid: ${result.reason}`}
            </div>
            {result.booking && (
              <div className="mt-3 text-sm space-y-1">
                <div>Devotee: <strong>{result.booking.devotee_name}</strong></div>
                <div>Date: {result.booking.journey_date}</div>
                <div>Type: {result.booking.journey_type}</div>
                <div>UP: {result.booking.up_verified_at || "—"}</div>
                <div>DOWN: {result.booking.down_verified_at || "—"}</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

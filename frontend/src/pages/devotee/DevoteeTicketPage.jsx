import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import api from "@/lib/api";
import { ArrowLeft, Share2 } from "lucide-react";
import WristbandPreview from "@/components/WristbandPreview";
import { StatusPill } from "@/components/ui-bits";

export default function DevoteeTicketPage() {
  const { bid } = useParams();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  useEffect(() => { api.get(`/bookings/${bid}/wristband`).then((r) => setData(r.data)); }, [bid]);
  if (!data) return <div className="p-6 text-sm">Loading…</div>;
  const b = data.booking;
  return (
    <div className="min-h-screen bg-[var(--bv-bg)] p-4">
      <div className="max-w-md mx-auto">
        <button onClick={() => nav(-1)} className="flex items-center gap-1 text-sm text-[var(--bv-ink-muted)] mb-3" data-testid="ticket-back">
          <ArrowLeft size={14}/> Back
        </button>
        <div className="bv-card p-5">
          <div className="bv-label-mini text-[var(--bv-primary)]">E-Ticket</div>
          <div className="font-serif-heritage text-2xl mt-1">{data.temple_name}</div>
          <div className="text-xs text-[var(--bv-ink-muted)] font-mono-erp mt-1">{b.transaction_id}</div>
          <hr className="my-3 border-dashed"/>
          <div className="flex items-center gap-4">
            <img src={`data:image/png;base64,${data.qr_png_base64}`} className="w-32 h-32" alt="QR"/>
            <div className="space-y-1 text-sm">
              <div><strong>{b.devotee_name}</strong></div>
              <div>{b.journey_date} · {data.slot_time}</div>
              <div><span className="text-xs px-2 py-0.5 rounded text-white" style={{background: b.wristband_color}}>{b.journey_type}</span></div>
              <div>{b.num_persons} pax · ₹{b.amount}</div>
              <StatusPill status={b.cancelled ? "cancelled" : b.status}/>
            </div>
          </div>
          <hr className="my-4 border-dashed"/>
          <div className="text-xs text-[var(--bv-ink-muted)]">
            Present this QR at the counter to collect your wristband. Wristband is required to board the Battery Vehicle.
          </div>
        </div>

        <div className="mt-4 bv-card p-3">
          <div className="bv-label-mini mb-2">Zebra HC100 Wristband Preview</div>
          <div style={{transform: "scale(0.55)", transformOrigin: "left top", height: "60px"}}>
            <WristbandPreview data={data} size="medium"/>
          </div>
        </div>
      </div>
    </div>
  );
}

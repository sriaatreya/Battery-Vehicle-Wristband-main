import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { StatusPill } from "@/components/ui-bits";
import { toast } from "sonner";
import { Search, ScanLine, Printer, Ticket, IndianRupee } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

export default function CounterDashboardPage() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [counters, setCounters] = useState([]);
  const initialCounter = user?.counter_id || localStorage.getItem("bv_counter_id") || "";
  const [counterId, setCounterId] = useState(initialCounter);
  const isCounterOp = user?.role === "counter_operator";
  const locked = isCounterOp && !!user?.counter_id;
  const nav = useNavigate();

  useEffect(() => { api.get("/counters").then((r) => setCounters(r.data)); }, []);
  useEffect(() => { if (counterId) localStorage.setItem("bv_counter_id", counterId); }, [counterId]);

  const search = async () => {
    const { data } = await api.get(`/bookings?q=${encodeURIComponent(q)}&limit=25`);
    setResults(data);
    if (data.length === 0) toast.error("No booking found");
  };

  return (
    <div>
      <PageHeader
        eyebrow={`Counter Portal · ${user?.name}`}
        title="Counter Operations"
        subtitle="Search bookings, collect payment, and print Zebra HC100 wristbands. Use the QR search to accept online bookings."
        right={
          <div className="flex gap-2">
            <select data-testid="counter-selector" className="bv-input" value={counterId} onChange={(e)=>setCounterId(e.target.value)} style={{width:220}} disabled={locked}>
              <option value="">Select Counter…</option>
              {counters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
            </select>
            <button data-testid="counter-spot-booking" className="bv-btn-primary flex items-center gap-1" onClick={() => nav("/app/spot-booking")}>
              <Ticket size={14}/> Spot Booking
            </button>
          </div>
        }
      />

      <div className="bv-card p-4 mb-4">
        <div className="bv-label-mini mb-2">Search Booking</div>
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              data-testid="counter-search-input"
              className="bv-input pl-9"
              placeholder="Enter transaction ID, mobile number or scan QR..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && search()}
              autoFocus
            />
          </div>
          <button data-testid="counter-search-btn" className="bv-btn-primary flex items-center gap-1" onClick={search}>
            <ScanLine size={14}/> Search
          </button>
        </div>
      </div>

      {results.length > 0 && (
        <div className="bv-card overflow-hidden">
          <table className="bv-table">
            <thead>
              <tr>
                <th>TXN</th><th>Devotee</th><th>Mobile</th><th>Journey</th><th>Date · Slot</th><th>Amount</th><th>Status</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {results.map((b) => (
                <tr key={b.id} data-testid={`counter-result-${b.transaction_id}`}>
                  <td className="font-mono-erp text-xs">{b.transaction_id}</td>
                  <td>{b.devotee_name}</td>
                  <td className="font-mono-erp">{b.devotee_mobile}</td>
                  <td><span className="text-xs px-2 py-0.5 rounded text-white" style={{background: b.wristband_color}}>{b.journey_type}</span></td>
                  <td className="text-xs">{b.journey_date}</td>
                  <td>₹{b.amount}</td>
                  <td><StatusPill status={b.cancelled ? "cancelled" : b.status} /></td>
                  <td>
                    <button
                      data-testid={`counter-open-${b.transaction_id}`}
                      className="bv-btn-primary text-xs py-1 px-2 flex items-center gap-1"
                      onClick={() => nav(`/app/print/${b.id}`)}
                    >
                      {b.payment_status === "paid" ? <Printer size={12}/> : <IndianRupee size={12}/>}
                      {b.payment_status === "paid" ? "Print" : "Collect + Print"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

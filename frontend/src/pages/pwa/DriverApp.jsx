import React, { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import api from "@/lib/api";
import { toast } from "sonner";
import BrandLogo from "@/components/BrandLogo";
import { QrCode, LogOut, RefreshCcw, Camera, CameraOff, ArrowUp, ArrowDown, Clock } from "lucide-react";
import { Toaster } from "sonner";

export default function DriverApp() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [direction, setDirection] = useState("up");
  const [manual, setManual] = useState("");
  const [last, setLast] = useState(null);
  const [trips, setTrips] = useState([]);
  const scannerRef = useRef(null);
  const scannerInstance = useRef(null);

  const loadTrips = useCallback(async () => {
    try {
      const { data } = await api.get("/qr/trips/me");
      setTrips(data);
    } catch (err) {
      console.warn("Failed to load trip history", err);
    }
  }, []);
  useEffect(() => { loadTrips(); }, [loadTrips]);

  useEffect(() => {
    if (!user) nav("/login");
  }, [user, nav]);

  const submit = async (code) => {
    try {
      const { data } = await api.post("/qr/verify", { qr_data: code, action: "boarding", direction });
      setLast(data);
      if (data.valid) toast.success(`✓ ${data.direction?.toUpperCase()} verified`);
      else toast.error(data.reason);
      loadTrips();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
  };

  const startScanner = async () => {
    if (scanning) return;
    setScanning(true);
    try {
      scannerInstance.current = new Html5Qrcode("driver-scanner");
      await scannerInstance.current.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 260, height: 260 } },
        async (decodedText) => {
          try { await scannerInstance.current.stop(); } catch (err) { console.warn("stop failed", err); }
          setScanning(false);
          submit(decodedText);
        },
        () => {}
      );
    } catch (e) {
      console.warn("Camera unavailable", e);
      toast.error("Camera unavailable. Use manual entry.");
      setScanning(false);
    }
  };

  const stopScanner = async () => {
    try {
      if (scannerInstance.current) await scannerInstance.current.stop();
    } catch (err) {
      console.warn("stop failed", err);
    }
    setScanning(false);
  };

  return (
    <div className="min-h-screen bg-[#0F1310] text-white">
      <div className="max-w-md mx-auto bg-[#141814] min-h-screen relative pb-24">
        <header className="p-4 flex items-center justify-between border-b border-white/5 sticky top-0 bg-[#141814]/95 backdrop-blur-xl z-10">
          <div className="flex items-center gap-3">
            <BrandLogo size={36} />
            <div>
              <div className="text-[10px] tracking-widest uppercase text-white/50">Driver Terminal</div>
              <div className="font-serif-heritage text-xl leading-none" data-testid="driver-name">{user?.name}</div>
            </div>
          </div>
          <button data-testid="driver-logout" onClick={() => { logout(); nav("/login"); }} className="text-white/60 hover:text-white p-2">
            <LogOut size={16} />
          </button>
        </header>

        {/* Today stats strip */}
        <div className="px-4 pt-4 grid grid-cols-3 gap-2" data-testid="driver-stats">
          {(() => {
            const today = new Date().toISOString().slice(0, 10);
            const todays = trips.filter((t) => (t.scanned_at || "").slice(0, 10) === today);
            const ups = todays.filter((t) => t.direction === "up").length;
            const downs = todays.filter((t) => t.direction === "down").length;
            const stats = [
              { label: "Today UP", value: ups, tint: "from-emerald-500 to-emerald-700", icon: ArrowUp },
              { label: "Today DOWN", value: downs, tint: "from-blue-500 to-blue-700", icon: ArrowDown },
              { label: "All Trips", value: trips.length, tint: "from-amber-500 to-orange-600", icon: Clock },
            ];
            return stats.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className={`rounded-xl bg-gradient-to-br ${s.tint} p-3 shadow-lg`}>
                  <Icon size={14} className="text-white/80 mb-1" />
                  <div className="text-[9px] uppercase tracking-widest text-white/80">{s.label}</div>
                  <div className="text-xl font-serif-heritage leading-none mt-0.5">{s.value}</div>
                </div>
              );
            });
          })()}
        </div>

        <div className="p-4">
          <div className="grid grid-cols-2 gap-2 mb-3">
            <button
              data-testid="driver-dir-up"
              onClick={() => setDirection("up")}
              className={`py-3 rounded-lg font-semibold flex items-center justify-center gap-2 ${direction === "up" ? "bg-emerald-600" : "bg-white/5 border border-white/10"}`}
            >
              <ArrowUp size={16}/> UP
            </button>
            <button
              data-testid="driver-dir-down"
              onClick={() => setDirection("down")}
              className={`py-3 rounded-lg font-semibold flex items-center justify-center gap-2 ${direction === "down" ? "bg-blue-600" : "bg-white/5 border border-white/10"}`}
            >
              <ArrowDown size={16}/> DOWN
            </button>
          </div>

          <div className="bg-black rounded-2xl overflow-hidden mb-4 relative" style={{ aspectRatio: "1/1" }}>
            <div id="driver-scanner" ref={scannerRef} className="w-full h-full"></div>
            {!scanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bv-scanner-overlay">
                <QrCode size={64} className="text-white/40"/>
                <div className="text-sm text-white/70">Tap &ldquo;Start Camera&rdquo; or enter code manually</div>
              </div>
            )}
          </div>

          <div className="flex gap-2 mb-3">
            {!scanning ? (
              <button data-testid="driver-start-scan" onClick={startScanner} className="bv-btn-primary flex-1 flex items-center justify-center gap-2">
                <Camera size={16}/> Start Camera
              </button>
            ) : (
              <button data-testid="driver-stop-scan" onClick={stopScanner} className="bv-btn-outline flex-1 flex items-center justify-center gap-2 bg-white/5 text-white border-white/10">
                <CameraOff size={16}/> Stop
              </button>
            )}
          </div>

          <div className="mb-4">
            <div className="text-[10px] uppercase tracking-widest text-white/50 mb-1">Manual Entry</div>
            <div className="flex gap-2">
              <input
                data-testid="driver-manual-input"
                className="bv-input flex-1 bg-white/5 text-white border-white/10"
                placeholder="Transaction ID"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
              />
              <button data-testid="driver-verify-btn" className="bv-btn-primary" onClick={() => manual && submit(manual)}>Verify</button>
            </div>
          </div>

          {last && (
            <div className={`rounded-xl p-4 mb-4 ${last.valid ? "bg-emerald-950 border border-emerald-500/30" : "bg-rose-950 border border-red-500/30"}`} data-testid="driver-last-result">
              <div className="text-lg font-semibold">
                {last.valid ? "✓ Valid" : "✗ " + last.reason}
              </div>
              {last.booking && (
                <div className="text-sm mt-2 text-white/80 space-y-1">
                  <div>{last.booking.devotee_name}</div>
                  <div className="text-xs">{last.booking.transaction_id} · {last.booking.journey_type} · {last.booking.num_persons} pax</div>
                </div>
              )}
            </div>
          )}

          <div className="mt-6">
            <div className="flex items-center justify-between mb-2">
              <div className="text-[10px] uppercase tracking-widest text-white/50 flex items-center gap-1"><Clock size={10}/> Trip History</div>
              <button data-testid="driver-refresh-trips" onClick={loadTrips} className="text-white/60"><RefreshCcw size={12}/></button>
            </div>
            <div className="space-y-2">
              {trips.length === 0 && <div className="text-xs text-white/50 py-4 text-center">No trips yet</div>}
              {trips.slice(0, 20).map((t) => (
                <div key={t.id} className="bg-white/5 rounded-lg p-3 text-sm">
                  <div className="flex justify-between">
                    <span className="font-mono-erp text-xs">{t.transaction_id}</span>
                    <span className={`text-xs ${t.direction === "up" ? "text-emerald-400" : "text-blue-400"}`}>{t.direction.toUpperCase()}</span>
                  </div>
                  <div className="text-[10px] text-white/50">{new Date(t.scanned_at).toLocaleString("en-IN")}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <Toaster position="top-center" richColors />
    </div>
  );
}

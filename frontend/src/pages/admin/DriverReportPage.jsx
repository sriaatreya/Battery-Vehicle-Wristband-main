import React, { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { Printer, Bus, User, ArrowUp, ArrowDown } from "lucide-react";
import { printA4 } from "@/lib/print";

export default function DriverReportPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [drivers, setDrivers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [filters, setFilters] = useState({
    date_from: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    date_to: today,
    driver_id: "", vehicle_id: "",
  });
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/users").then((r) => setDrivers(r.data.filter((u) => u.role === "driver")));
    api.get("/vehicles").then((r) => setVehicles(r.data));
  }, []);

  const load = useCallback(async () => {
    const q = new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([, v]) => v)));
    const { data } = await api.get(`/reports/driver-trips?${q}`);
    setData(data);
  }, [filters]);
  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div className="no-print">
        <PageHeader
          eyebrow="Fleet Analytics"
          title="Driver & Vehicle Trip Report"
          subtitle="How many devotees each driver picked up, split by UP and DOWN journey."
          right={<button className="bv-btn-primary flex items-center gap-2" onClick={printA4} data-testid="driver-report-print"><Printer size={14}/> Print A4</button>}
        />
        <div className="bv-card p-4 mb-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div><label className="bv-label-mini block mb-1">From</label>
            <input type="date" className="bv-input" value={filters.date_from} onChange={(e) => setFilters({...filters, date_from: e.target.value})} data-testid="driver-from"/></div>
          <div><label className="bv-label-mini block mb-1">To</label>
            <input type="date" className="bv-input" value={filters.date_to} onChange={(e) => setFilters({...filters, date_to: e.target.value})} data-testid="driver-to"/></div>
          <div><label className="bv-label-mini block mb-1">Driver</label>
            <select className="bv-input" value={filters.driver_id} onChange={(e) => setFilters({...filters, driver_id: e.target.value})} data-testid="driver-filter">
              <option value="">All drivers</option>
              {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select></div>
          <div><label className="bv-label-mini block mb-1">Vehicle</label>
            <select className="bv-input" value={filters.vehicle_id} onChange={(e) => setFilters({...filters, vehicle_id: e.target.value})} data-testid="vehicle-filter">
              <option value="">All vehicles</option>
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.code}</option>)}
            </select></div>
        </div>
      </div>

      <div className="a4-page">
        <div className="flex items-center justify-between border-b-4 border-[var(--bv-primary)] pb-3 mb-4">
          <div className="flex items-center gap-3">
            <img src="/logo512.png" alt="" style={{width:48,height:48}}/>
            <div>
              <div className="text-[9px] tracking-[0.3em] uppercase text-[var(--bv-ink-muted)]">Fleet Report</div>
              <div className="font-serif-heritage text-3xl leading-none">Driver &amp; Vehicle Trip Summary</div>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="font-mono-erp">{filters.date_from} → {filters.date_to}</div>
            <div className="text-[10px] text-[var(--bv-ink-muted)]">Generated: {data ? new Date(data.generated_at).toLocaleString("en-IN") : "—"}</div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <Stat label="UP Pax" v={data?.totals?.up_pax} icon={ArrowUp} tone="emerald" testId="driver-total-up"/>
          <Stat label="DOWN Pax" v={data?.totals?.down_pax} icon={ArrowDown} tone="sky" testId="driver-total-down"/>
          <Stat label="Total Pax" v={data?.totals?.total_pax} icon={User} strong testId="driver-total-pax"/>
        </div>

        <div className="bv-label-mini mb-2"><User size={12} className="inline mr-1"/> Per Driver</div>
        <table className="bv-table mb-6">
          <thead><tr>
            <th>Driver</th><th>UP Trips</th><th>UP Pax</th><th>DOWN Trips</th><th>DOWN Pax</th><th>Total Trips</th><th>Total Pax</th>
          </tr></thead>
          <tbody>
            {(data?.per_driver || []).length === 0 && <tr><td colSpan={7} className="text-center py-4 text-xs">No trips</td></tr>}
            {(data?.per_driver || []).map((d) => (
              <tr key={d.driver_id} data-testid={`driver-row-${d.driver_id}`}>
                <td>{d.driver_name}</td>
                <td>{d.up_trips}</td><td className="text-emerald-700 font-semibold">{d.up_pax}</td>
                <td>{d.down_trips}</td><td className="text-sky-700 font-semibold">{d.down_pax}</td>
                <td>{d.total_trips}</td>
                <td className="font-mono-erp font-bold">{d.total_pax}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="bv-label-mini mb-2"><Bus size={12} className="inline mr-1"/> Per Vehicle</div>
        <table className="bv-table">
          <thead><tr>
            <th>Vehicle</th><th>UP Trips</th><th>UP Pax</th><th>DOWN Trips</th><th>DOWN Pax</th>
          </tr></thead>
          <tbody>
            {(data?.per_vehicle || []).length === 0 && <tr><td colSpan={5} className="text-center py-4 text-xs">No trips</td></tr>}
            {(data?.per_vehicle || []).map((v) => (
              <tr key={v.vehicle_id}>
                <td className="font-mono-erp">{v.vehicle_code}</td>
                <td>{v.up_trips}</td><td className="text-emerald-700 font-semibold">{v.up_pax}</td>
                <td>{v.down_trips}</td><td className="text-sky-700 font-semibold">{v.down_pax}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const Stat = ({ label, v, icon: Icon, tone, strong, testId }) => {
  const toneCls = { emerald: "bg-emerald-50 border-emerald-200 text-emerald-800", sky: "bg-sky-50 border-sky-200 text-sky-800" };
  return (
    <div className={`bv-card p-4 ${toneCls[tone] || ""} ${strong ? "bg-[#FFF6E9] border-[#F4A261]/40" : ""}`}>
      <div className="bv-label-mini flex items-center gap-1"><Icon size={12}/> {label}</div>
      <div data-testid={testId} className={`font-mono-erp mt-1 ${strong ? "text-3xl font-semibold" : "text-2xl"}`}>{v ?? "—"}</div>
    </div>
  );
};

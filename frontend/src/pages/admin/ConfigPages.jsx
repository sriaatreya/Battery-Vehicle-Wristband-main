import React from "react";
import CrudPage from "@/components/CrudPage";

export const CountersPage = () => (
  <CrudPage
    eyebrow="Configuration"
    title="Counter Management"
    endpoint="/counters"
    testIdPrefix="counters"
    fields={[
      { name: "name", label: "Name", required: true },
      { name: "code", label: "Code", required: true },
      { name: "type", label: "Type", type: "select", options: [
        { value: "battery_vehicle", label: "Battery Vehicle" },
        { value: "ropeway", label: "Ropeway" },
        { value: "vip", label: "VIP" },
        { value: "protocol", label: "Protocol" },
      ]},
      { name: "active", label: "Active", type: "checkbox" },
    ]}
    columns={[
      { key: "code", label: "Code" },
      { key: "name", label: "Name" },
      { key: "type", label: "Type" },
      { key: "active", label: "Active" },
    ]}
  />
);

export const SlotsPage = () => (
  <CrudPage
    eyebrow="Configuration"
    title="Journey Slots"
    endpoint="/slots"
    testIdPrefix="slots"
    fields={[
      { name: "time", label: "Time (e.g. 08:00 AM)", required: true },
      { name: "capacity", label: "Capacity", type: "number", required: true },
      { name: "active", label: "Active", type: "checkbox" },
    ]}
    columns={[
      { key: "time", label: "Time" },
      { key: "capacity", label: "Capacity" },
      { key: "active", label: "Active" },
    ]}
  />
);

export const ShiftsPage = () => (
  <CrudPage
    eyebrow="Configuration"
    title="Shift Management"
    endpoint="/shifts"
    testIdPrefix="shifts"
    fields={[
      { name: "name", label: "Name", required: true },
      { name: "start_time", label: "Start Time", required: true },
      { name: "end_time", label: "End Time", required: true },
      { name: "active", label: "Active", type: "checkbox" },
    ]}
    columns={[
      { key: "name", label: "Name" },
      { key: "start_time", label: "Start" },
      { key: "end_time", label: "End" },
      { key: "active", label: "Active" },
    ]}
  />
);

export const VehiclesPage = () => (
  <CrudPage
    eyebrow="Fleet"
    title="Battery Vehicles"
    endpoint="/vehicles"
    testIdPrefix="vehicles"
    fields={[
      { name: "code", label: "Vehicle Code", required: true },
      { name: "capacity", label: "Capacity", type: "number", required: true },
      { name: "active", label: "Active", type: "checkbox" },
    ]}
    columns={[
      { key: "code", label: "Code" },
      { key: "capacity", label: "Capacity" },
      { key: "active", label: "Active" },
    ]}
  />
);

export const RoutesPage = () => (
  <CrudPage
    eyebrow="Fleet"
    title="Routes"
    endpoint="/routes"
    testIdPrefix="routes"
    fields={[
      { name: "name", label: "Route Name", required: true },
      { name: "from_place", label: "From" },
      { name: "to_place", label: "To" },
      { name: "distance_km", label: "Distance (km)", type: "number" },
    ]}
    columns={[
      { key: "name", label: "Name" },
      { key: "from_place", label: "From" },
      { key: "to_place", label: "To" },
      { key: "distance_km", label: "Distance" },
    ]}
  />
);

export const ColorsPage = () => (
  <CrudPage
    eyebrow="Configuration"
    title="Wristband Colors"
    endpoint="/wristband-colors"
    testIdPrefix="colors"
    fields={[
      { name: "name", label: "Color Name", required: true },
      { name: "hex", label: "Hex Code", type: "color", required: true },
      { name: "journey_type", label: "Journey Type", type: "select", required: true, options: [
        { value: "up", label: "Up" }, { value: "down", label: "Down" },
        { value: "up_down", label: "Up & Down" }, { value: "protocol", label: "Protocol" },
        { value: "vip", label: "VIP" }, { value: "staff", label: "Staff" },
        { value: "emergency", label: "Emergency" }, { value: "custom", label: "Custom" },
      ]},
      { name: "description", label: "Description" },
    ]}
    columns={[
      { key: "name", label: "Name" },
      { key: "hex", label: "Preview", render: (v) => <div className="flex items-center gap-2"><div className="w-6 h-6 rounded" style={{ background: v }} /><span className="font-mono-erp text-xs">{v}</span></div> },
      { key: "journey_type", label: "Journey Type" },
      { key: "description", label: "Description" },
    ]}
  />
);

export const FaresPage = () => (
  <CrudPage
    eyebrow="Configuration"
    title="Fares"
    endpoint="/fares"
    testIdPrefix="fares"
    fields={[
      { name: "journey_type", label: "Journey Type", type: "select", required: true, options: [
        { value: "up", label: "Up (Bhawan → Ardhkuwari)" },
        { value: "down", label: "Down (Ardhkuwari → Bhawan)" },
        { value: "up_down", label: "Up & Down (Round Trip)" },
        { value: "protocol", label: "Protocol" },
        { value: "vip", label: "VIP" },
      ]},
      { name: "label", label: "Label" },
      { name: "from_place", label: "From" },
      { name: "to_place", label: "To" },
      { name: "amount", label: "Base Amount (₹, before GST)", type: "number", required: true },
      { name: "gst_percent", label: "GST %", type: "number" },
    ]}
    columns={[
      { key: "journey_type", label: "Type" },
      { key: "label", label: "Label" },
      { key: "amount", label: "Base ₹" },
      { key: "gst_percent", label: "GST %" },
      { key: "amount", label: "With GST", render: (v, r) => `₹${(Number(v || 0) * (1 + Number(r.gst_percent || 0) / 100)).toFixed(2)}` },
    ]}
  />
);

export const QuotasPage = () => (
  <div>
    <QuotaHelpCard />
    <CrudPage
      eyebrow="Capacity Planning"
      title="Quota Management"
      subtitle="Cap the number of persons per day, slot, counter or VIP/Protocol category. A booking is rejected the moment it would breach any active quota."
      endpoint="/quotas"
      testIdPrefix="quotas"
      fields={[
        { name: "type", label: "Type", type: "select", required: true, options: [
          { value: "daily", label: "Daily · Cap devotees per day (all journey types)" },
          { value: "slot", label: "Slot · Cap devotees for a specific time-slot" },
          { value: "counter", label: "Counter · Cap devotees a single counter can book" },
          { value: "vip", label: "VIP · Cap VIP journey bookings" },
          { value: "protocol", label: "Protocol · Cap Protocol journey bookings" },
          { value: "special", label: "Special · One-off cap (Navratri / Ekadashi etc.)" },
        ]},
        { name: "name", label: "Name (short label)", required: true, placeholder: "e.g. Navratri Peak Day" },
        { name: "count", label: "Cap (persons)", type: "number", required: true, placeholder: "e.g. 5000" },
        { name: "journey_date", label: "Journey Date (YYYY-MM-DD, blank = every day)" },
      ]}
      columns={[
        { key: "type", label: "Type" }, { key: "name", label: "Name" },
        { key: "count", label: "Cap" }, { key: "journey_date", label: "Date" },
      ]}
    />
  </div>
);

const EXAMPLES = [
  {
    type: "daily",
    name: "Weekday Daily Cap",
    count: 5000,
    when: "Blank date → every day",
    tip: "Global ceiling for total devotees per day across all counters & slots.",
  },
  {
    type: "daily",
    name: "Navratri 2026 Peak",
    count: 12000,
    when: "2026-10-05",
    tip: "One-off high-capacity day. Overrides regular daily cap for that date.",
  },
  {
    type: "slot",
    name: "Morning 06:00 Rush Slot",
    count: 800,
    when: "Attach the specific Slot record (slot_id)",
    tip: "Prevents overcrowding of the first Bhawan wave.",
  },
  {
    type: "counter",
    name: "Gate-2 Counter Cap",
    count: 1200,
    when: "Attach the specific Counter (counter_id)",
    tip: "Load-balance across gates when one queue moves faster.",
  },
  {
    type: "vip",
    name: "VIP Daily Quota",
    count: 150,
    when: "Blank date → every day",
    tip: "Ensures VIPs get priority without over-issuing wristbands.",
  },
  {
    type: "protocol",
    name: "Protocol Daily Quota",
    count: 300,
    when: "Blank date → every day",
    tip: "Reserved for Government/VVIP protocol requests.",
  },
];

function QuotaHelpCard() {
  return (
    <div className="bv-card p-4 mb-4 max-w-5xl" data-testid="quota-help-card">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <div className="bv-label-mini text-[var(--bv-primary)]">Capacity Planning · How Quotas Work</div>
          <p className="text-sm text-[var(--bv-ink-muted)] mt-1 max-w-3xl">
            Each quota row limits the number of <b>persons</b> that can be booked for a matching combination of date + journey-type + slot + counter.
            The booking API rejects a new booking with <span className="font-mono-erp text-xs bg-[var(--bv-surface)] px-1 rounded">400 quota exceeded</span> the instant any cap would be crossed.
            Leave <span className="font-mono-erp text-xs">journey_date</span> blank to apply to every day.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 mt-4">
        {EXAMPLES.map((ex) => (
          <div key={ex.name} className="border border-dashed border-[var(--bv-border)] rounded-lg p-3 text-xs">
            <div className="flex items-center gap-2 mb-1">
              <span className="uppercase tracking-widest text-[10px] px-1.5 py-0.5 rounded bg-[var(--bv-primary)]/10 text-[var(--bv-primary)] font-semibold">
                {ex.type}
              </span>
              <span className="font-semibold text-sm">{ex.name}</span>
            </div>
            <div className="font-mono-erp text-[11px] text-[var(--bv-ink)]">Cap: {ex.count.toLocaleString("en-IN")} persons</div>
            <div className="text-[11px] text-[var(--bv-ink-muted)] mt-0.5">When: {ex.when}</div>
            <div className="text-[11px] text-[var(--bv-ink-muted)] mt-1 italic">{ex.tip}</div>
          </div>
        ))}
      </div>

      <div className="text-[11px] text-[var(--bv-ink-muted)] mt-3">
        💡 <b>Tip:</b> Add a daily quota + a VIP quota + a Protocol quota to run a well-balanced day. Use the &ldquo;Special&rdquo; type for festival overrides.
      </div>
    </div>
  );
}

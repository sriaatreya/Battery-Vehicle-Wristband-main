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
  <CrudPage
    eyebrow="Capacity Planning"
    title="Quota Management"
    endpoint="/quotas"
    testIdPrefix="quotas"
    fields={[
      { name: "type", label: "Type", type: "select", required: true, options: [
        { value: "daily", label: "Daily" }, { value: "slot", label: "Slot" },
        { value: "counter", label: "Counter" }, { value: "vip", label: "VIP" },
        { value: "protocol", label: "Protocol" }, { value: "special", label: "Special" },
      ]},
      { name: "name", label: "Name", required: true },
      { name: "count", label: "Count", type: "number", required: true },
      { name: "journey_date", label: "Journey Date (YYYY-MM-DD)" },
    ]}
    columns={[
      { key: "type", label: "Type" }, { key: "name", label: "Name" },
      { key: "count", label: "Count" }, { key: "journey_date", label: "Date" },
    ]}
  />
);

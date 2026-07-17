import React from "react";
import CrudPage from "@/components/CrudPage";

const FIELDS = [
  { name: "email", label: "Email", type: "email", required: true },
  { name: "name", label: "Full Name", required: true },
  { name: "password", label: "Password (leave blank on edit)", type: "password" },
  { name: "role", label: "Role", type: "select", required: true, options: [
    { value: "super_admin", label: "Super Admin" },
    { value: "admin", label: "Admin" },
    { value: "counter_operator", label: "Counter Operator" },
    { value: "manager", label: "Manager" },
    { value: "driver", label: "Driver" },
    { value: "protocol_officer", label: "Protocol Officer" },
  ]},
  { name: "phone", label: "Phone" },
  { name: "active", label: "Active", type: "checkbox" },
  { name: "permissions", label: "Sidebar Permissions", type: "permissions", roleField: "role" },
];

const COLUMNS = [
  { key: "name", label: "Name" },
  { key: "email", label: "Email" },
  { key: "role", label: "Role" },
  { key: "phone", label: "Phone" },
  { key: "active", label: "Active" },
];

export default function UsersPage() {
  return (
    <CrudPage
      eyebrow="Access Control"
      title="User Management"
      endpoint="/users"
      testIdPrefix="users"
      fields={FIELDS}
      columns={COLUMNS}
    />
  );
}

import React, { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { StatusPill } from "@/components/ui-bits";
import { toast } from "sonner";
import { CheckCircle2, XCircle } from "lucide-react";

export function ReprintApprovalPage() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("pending");

  const load = useCallback(async () => {
    const { data } = await api.get(`/reprints${filter ? `?status=${filter}` : ""}`);
    setRows(data);
  }, [filter]);
  useEffect(() => { load(); }, [load]);

  const act = async (r, action) => {
    const remarks = action === "reject" ? prompt("Reason?") || "" : "";
    try {
      await api.post(`/reprints/${r.id}/action`, { action, remarks });
      toast.success(`Reprint ${action}d`);
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
  };

  return (
    <div>
      <PageHeader eyebrow="Manager Queue" title="Reprint Approvals" subtitle="Approve reprint requests raised by counter operators."/>
      <div className="flex gap-2 mb-3">
        {["pending", "approved", "rejected", ""].map((s) => (
          <button
            key={s || "all"}
            data-testid={`reprint-filter-${s || "all"}`}
            onClick={() => setFilter(s)}
            className={`bv-btn-outline text-xs ${filter === s ? "bg-[var(--bv-primary)] text-white" : ""}`}
          >
            {s ? s.toUpperCase() : "ALL"}
          </button>
        ))}
      </div>
      <div className="bv-card overflow-hidden">
        <table className="bv-table">
          <thead><tr><th>Transaction</th><th>Reason</th><th>Requested By</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={5} className="text-center py-10 text-sm text-[var(--bv-ink-muted)]">No records</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="font-mono-erp text-xs">{r.transaction_id}</td>
                <td>{r.reason}</td>
                <td>{r.requested_by_name}</td>
                <td><StatusPill status={r.status}/></td>
                <td>
                  {r.status === "pending" ? (
                    <div className="flex gap-2">
                      <button data-testid={`reprint-approve-${r.id}`} className="text-emerald-700" onClick={() => act(r, "approve")}><CheckCircle2 size={16}/></button>
                      <button data-testid={`reprint-reject-${r.id}`} className="text-red-600" onClick={() => act(r, "reject")}><XCircle size={16}/></button>
                    </div>
                  ) : <span className="text-xs text-[var(--bv-ink-muted)]">{r.approved_by_name}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ProtocolApprovalPage() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("pending");
  const load = useCallback(async () => {
    const { data } = await api.get(`/protocol-requests${filter ? `?status=${filter}` : ""}`);
    setRows(data);
  }, [filter]);
  useEffect(() => { load(); }, [load]);

  const act = async (r, action) => {
    const remarks = action === "reject" ? prompt("Reason?") || "" : "";
    try {
      await api.post(`/protocol-requests/${r.id}/action`, { action, remarks });
      toast.success(`Protocol ${action}d`);
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
  };

  return (
    <div>
      <PageHeader eyebrow="Manager Queue" title="Protocol Booking Approvals" subtitle="Approve or reject protocol booking requests from Protocol Officers. Approved requests auto-create a Red wristband booking."/>
      <div className="flex gap-2 mb-3">
        {["pending", "approved", "rejected", ""].map((s) => (
          <button
            key={s || "all"}
            data-testid={`proto-filter-${s || "all"}`}
            onClick={() => setFilter(s)}
            className={`bv-btn-outline text-xs ${filter === s ? "bg-[var(--bv-primary)] text-white" : ""}`}
          >
            {s ? s.toUpperCase() : "ALL"}
          </button>
        ))}
      </div>
      <div className="bv-card overflow-hidden">
        <table className="bv-table">
          <thead><tr><th>Devotee</th><th>Mobile</th><th>Aadhaar</th><th>Date</th><th>Reference</th><th>Officer</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={8} className="text-center py-10 text-sm text-[var(--bv-ink-muted)]">No records</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.devotee_name}</td>
                <td className="font-mono-erp text-xs">{r.mobile}</td>
                <td className="font-mono-erp text-xs">{r.aadhaar_no}</td>
                <td>{r.journey_date}</td>
                <td className="text-xs">{r.reference}</td>
                <td className="text-xs">{r.officer_name}</td>
                <td><StatusPill status={r.status}/></td>
                <td>
                  {r.status === "pending" ? (
                    <div className="flex gap-2">
                      <button data-testid={`proto-approve-${r.id}`} className="text-emerald-700" onClick={() => act(r, "approve")}><CheckCircle2 size={16}/></button>
                      <button data-testid={`proto-reject-${r.id}`} className="text-red-600" onClick={() => act(r, "reject")}><XCircle size={16}/></button>
                    </div>
                  ) : <span className="text-xs">{r.manager_name}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

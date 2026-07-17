import React, { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { Plus, Trash2, Edit3 } from "lucide-react";
import { toast } from "sonner";
import { formatApiError } from "@/lib/api";
import { getMenuOptionsForRole } from "@/lib/menus";

/**
 * Generic CRUD page.
 * fields: [{name, label, type, required, options: [{value,label}] }]
 */
export default function CrudPage({ title, subtitle, eyebrow, endpoint, fields, columns, testIdPrefix = "crud" }) {
  const [rows, setRows] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  const load = useCallback(async () => {
    const { data } = await api.get(endpoint);
    setRows(data);
  }, [endpoint]);
  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm({}); setModalOpen(true); };
  const openEdit = (r) => { setEditing(r); setForm({ ...r }); setModalOpen(true); };
  const del = async (id) => {
    if (!window.confirm("Delete this record?")) return;
    try { await api.delete(`${endpoint}/${id}`); toast.success("Deleted"); load(); }
    catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };
  const save = async () => {
    // Coerce numeric
    const payload = { ...form };
    fields.forEach((f) => {
      if (f.type === "number" && payload[f.name] !== undefined && payload[f.name] !== "") {
        payload[f.name] = Number(payload[f.name]);
      }
      if (f.type === "checkbox" && payload[f.name] === undefined) payload[f.name] = false;
    });
    try {
      if (editing) await api.put(`${endpoint}/${editing.id}`, payload);
      else await api.post(endpoint, payload);
      toast.success(editing ? "Updated" : "Created");
      setModalOpen(false);
      load();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        subtitle={subtitle}
        right={
          <button data-testid={`${testIdPrefix}-new-btn`} className="bv-btn-primary flex items-center gap-2" onClick={openNew}>
            <Plus size={16}/> New
          </button>
        }
      />
      <div className="bv-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="bv-table">
            <thead>
              <tr>
                {columns.map((c) => <th key={c.key}>{c.label}</th>)}
                <th style={{ width: 100 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={columns.length + 1} className="text-center py-8 text-sm text-[var(--bv-ink-muted)]">No records</td></tr>}
              {rows.map((r) => (
                <tr key={r.id} data-testid={`${testIdPrefix}-row-${r.id}`}>
                  {columns.map((c) => {
                    const v = c.render ? c.render(r[c.key], r) : (r[c.key] ?? "-");
                    return <td key={c.key}>{v === true ? "Yes" : v === false ? "No" : v}</td>;
                  })}
                  <td>
                    <div className="flex gap-2">
                      <button data-testid={`${testIdPrefix}-edit-${r.id}`} onClick={() => openEdit(r)} className="text-[var(--bv-primary)]"><Edit3 size={14}/></button>
                      <button data-testid={`${testIdPrefix}-delete-${r.id}`} onClick={() => del(r.id)} className="text-red-600"><Trash2 size={14}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setModalOpen(false)} data-testid={`${testIdPrefix}-modal`}>
          <div className="bv-card p-6 max-w-lg w-full bg-white" onClick={(e) => e.stopPropagation()}>
            <div className="font-serif-heritage text-2xl mb-4">{editing ? "Edit" : "New"} {title.replace(/s$/, "")}</div>
            <div className="space-y-3">
              {fields.map((f) => (
                <div key={f.name}>
                  <label className="bv-label-mini block mb-1">{f.label}{f.required && " *"}</label>
                  {f.type === "select" ? (
                    <select
                      data-testid={`${testIdPrefix}-field-${f.name}`}
                      className="bv-input"
                      value={form[f.name] ?? ""}
                      onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                    >
                      <option value="">Select…</option>
                      {(f.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : f.type === "checkbox" ? (
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        data-testid={`${testIdPrefix}-field-${f.name}`}
                        type="checkbox"
                        checked={!!form[f.name]}
                        onChange={(e) => setForm({ ...form, [f.name]: e.target.checked })}
                      />
                      {f.help || "Enabled"}
                    </label>
                  ) : f.type === "color" ? (
                    <div className="flex items-center gap-2">
                      <input type="color" value={form[f.name] || "#2D6A4F"} onChange={(e) => setForm({...form, [f.name]: e.target.value})} className="w-14 h-10" data-testid={`${testIdPrefix}-field-${f.name}`}/>
                      <input className="bv-input flex-1 font-mono-erp" value={form[f.name] || ""} onChange={(e) => setForm({...form, [f.name]: e.target.value})} />
                    </div>
                  ) : f.type === "permissions" ? (
                    (() => {
                      const roleKey = form[f.roleField || "role"];
                      const options = getMenuOptionsForRole(roleKey);
                      if (!roleKey) {
                        return <div className="text-xs text-[var(--bv-ink-muted)]">Select a role first to configure sidebar permissions.</div>;
                      }
                      if (roleKey === "super_admin") {
                        return <div className="text-xs text-[var(--bv-ink-muted)]">Super Admin has full sidebar access. No restrictions apply.</div>;
                      }
                      if (options.length === 0) {
                        return <div className="text-xs text-[var(--bv-ink-muted)]">This role uses PWA screens and has no sidebar to restrict.</div>;
                      }
                      const perms = Array.isArray(form[f.name]) ? form[f.name] : options.map((o) => o.value);
                      const allChecked = perms.length === options.length;
                      const toggle = (v) => {
                        const next = perms.includes(v) ? perms.filter((x) => x !== v) : [...perms, v];
                        setForm({ ...form, [f.name]: next });
                      };
                      const toggleAll = () => {
                        setForm({ ...form, [f.name]: allChecked ? [] : options.map((o) => o.value) });
                      };
                      return (
                        <div data-testid={`${testIdPrefix}-field-${f.name}`}>
                          <label className="flex items-center gap-2 text-xs mb-2 select-none">
                            <input
                              type="checkbox"
                              checked={allChecked}
                              onChange={toggleAll}
                              data-testid={`${testIdPrefix}-field-${f.name}-all`}
                            />
                            <span className="uppercase tracking-widest text-[var(--bv-ink-muted)]">Select All</span>
                          </label>
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 border rounded-md p-3 bg-[var(--bv-surface)]/40 max-h-56 overflow-y-auto">
                            {options.map((o) => (
                              <label key={o.value} className="flex items-center gap-2 text-sm">
                                <input
                                  type="checkbox"
                                  checked={perms.includes(o.value)}
                                  onChange={() => toggle(o.value)}
                                  data-testid={`${testIdPrefix}-perm-${o.value.replace(/[^a-z]+/gi, "-")}`}
                                />
                                <span className="truncate">{o.label}</span>
                              </label>
                            ))}
                          </div>
                          <div className="text-[11px] text-[var(--bv-ink-muted)] mt-1">Changes apply to the user&apos;s sidebar after next login.</div>
                        </div>
                      );
                    })()
                  ) : f.type === "textarea" ? (
                    <textarea
                      data-testid={`${testIdPrefix}-field-${f.name}`}
                      className="bv-input h-24 py-2"
                      value={form[f.name] || ""}
                      onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                    />
                  ) : (
                    <input
                      data-testid={`${testIdPrefix}-field-${f.name}`}
                      className="bv-input"
                      type={f.type || "text"}
                      value={form[f.name] ?? ""}
                      placeholder={f.placeholder || ""}
                      onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-2 mt-6 justify-end">
              <button data-testid={`${testIdPrefix}-cancel`} className="bv-btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button data-testid={`${testIdPrefix}-save`} className="bv-btn-primary" onClick={save}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

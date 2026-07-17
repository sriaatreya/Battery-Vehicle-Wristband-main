import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { Download, Upload, HardDriveDownload, RefreshCcw, Server, Database, FileCode } from "lucide-react";

export default function BackupRestorePage() {
  const [busy, setBusy] = useState(false);
  const [dumps, setDumps] = useState([]);
  const [lastRestore, setLastRestore] = useState(null);
  const [wipe, setWipe] = useState(false);

  const loadDumps = async () => {
    try {
      const { data } = await api.get("/system/backups");
      setDumps(data);
    } catch { /* ignore */ }
  };
  useEffect(() => { loadDumps(); }, []);

  const downloadJson = async () => {
    setBusy(true);
    try {
      const { data } = await api.get("/system/backup");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      a.href = url;
      a.download = `temple-erp-backup-${stamp}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Backup downloaded (${Object.keys(data.collections).length} collections)`);
    } catch (e) { toast.error(e.response?.data?.detail || "Backup failed"); }
    setBusy(false);
  };

  const doMongodump = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/system/mongodump");
      if (data.ok) toast.success(`mongodump created at ${data.path}`);
      else toast.error(data.error || "mongodump failed");
      loadDumps();
    } catch (e) { toast.error("Failed"); }
    setBusy(false);
  };

  const downloadBinary = async (endpoint, ext, mime) => {
    setBusy(true);
    try {
      const res = await api.get(endpoint, { responseType: "blob" });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const blob = new Blob([res.data], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `temple-erp-${stamp}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded temple-erp-${stamp}.${ext}`);
    } catch (e) { toast.error(e.response?.data?.detail || "Export failed"); }
    setBusy(false);
  };

  const doRestore = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm(`Restore from ${file.name}?${wipe ? " (WIPE existing data)" : ""}`)) {
      e.target.value = "";
      return;
    }
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const payload = { collections: parsed.collections || parsed, wipe };
      const { data } = await api.post("/system/restore", payload);
      setLastRestore(data.restored);
      toast.success(`Restored ${Object.keys(data.restored).length} collections`);
    } catch (err) { toast.error(err.message || err.response?.data?.detail || "Invalid backup file"); }
    e.target.value = "";
    setBusy(false);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Platform · Disaster Recovery"
        title="Backup & Restore"
        subtitle="Download a complete JSON snapshot, or trigger a native MongoDB dump. Restore from any previous JSON to recover the system."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="bv-card p-5 space-y-3">
          <div className="bv-label-mini flex items-center gap-1"><Download size={12}/> JSON Backup</div>
          <p className="text-sm text-[var(--bv-ink-muted)]">One file, all collections. Passwords remain bcrypt-hashed. Safe to store off-site.</p>
          <button data-testid="backup-json-btn" onClick={downloadJson} disabled={busy} className="bv-btn-primary w-full">Download JSON</button>
        </div>

        <div className="bv-card p-5 space-y-3">
          <div className="bv-label-mini flex items-center gap-1"><Database size={12}/> SQLite Database (.db)</div>
          <p className="text-sm text-[var(--bv-ink-muted)]">Portable SQLite file — open in DB Browser for SQLite. Ideal for offline analytics or embedded reporting.</p>
          <button data-testid="backup-sqlite-btn" onClick={() => downloadBinary("/system/export.db", "db", "application/octet-stream")} disabled={busy} className="bv-btn-primary w-full flex items-center justify-center gap-1"><Database size={14}/> Download .db</button>
        </div>

        <div className="bv-card p-5 space-y-3">
          <div className="bv-label-mini flex items-center gap-1"><FileCode size={12}/> Azure SQL Dump (.sql)</div>
          <p className="text-sm text-[var(--bv-ink-muted)]">T-SQL <code className="text-xs bg-[var(--bv-bg)] px-1 rounded">CREATE TABLE + INSERT</code> script. Import into <b>Azure SQL Server</b> via Azure Data Studio / SSMS.</p>
          <button data-testid="backup-sql-btn" onClick={() => downloadBinary("/system/export.sql", "sql", "application/sql")} disabled={busy} className="bv-btn-primary w-full flex items-center justify-center gap-1"><FileCode size={14}/> Download .sql</button>
        </div>

        <div className="bv-card p-5 space-y-3">
          <div className="bv-label-mini flex items-center gap-1"><HardDriveDownload size={12}/> MongoDB Dump</div>
          <p className="text-sm text-[var(--bv-ink-muted)]">Runs <code className="text-xs bg-[var(--bv-bg)] px-1 rounded">mongodump</code> on the server. Files are saved to <code className="text-xs bg-[var(--bv-bg)] px-1 rounded">/app/backend/backups/&lt;stamp&gt;/</code>.</p>
          <button data-testid="backup-mongodump-btn" onClick={doMongodump} disabled={busy} className="bv-btn-outline w-full flex items-center justify-center gap-1"><Server size={14}/> Run mongodump</button>
        </div>

        <div className="bv-card p-5 space-y-3 lg:col-span-2">
          <div className="bv-label-mini flex items-center gap-1"><Upload size={12}/> Restore from JSON</div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={wipe} onChange={(e) => setWipe(e.target.checked)} data-testid="restore-wipe"/>
            Wipe existing data first (danger)
          </label>
          <label className="bv-btn-primary w-full flex items-center justify-center gap-1 cursor-pointer">
            <Upload size={14}/> Choose JSON file
            <input type="file" accept="application/json" className="hidden" onChange={doRestore} data-testid="restore-file"/>
          </label>
          {lastRestore && (
            <div className="text-[10px] text-emerald-700 mt-2 font-mono-erp">
              Restored: {Object.entries(lastRestore).map(([k, v]) => `${k}=${v}`).join(", ")}
            </div>
          )}
        </div>
      </div>

      <div className="bv-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="bv-label-mini">Server-side mongodump backups</div>
          <button onClick={loadDumps} className="text-xs text-[var(--bv-ink-muted)] flex items-center gap-1"><RefreshCcw size={11}/> Refresh</button>
        </div>
        {dumps.length === 0 ? (
          <div className="text-sm text-[var(--bv-ink-muted)] py-4 text-center">No dumps yet. Click &ldquo;Run mongodump&rdquo; to create one.</div>
        ) : (
          <table className="bv-table">
            <thead><tr><th>Name</th><th>Path</th></tr></thead>
            <tbody>
              {dumps.map((d) => (
                <tr key={d.path}>
                  <td className="font-mono-erp text-xs">{d.name}</td>
                  <td className="font-mono-erp text-[11px] text-[var(--bv-ink-muted)]">{d.path}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

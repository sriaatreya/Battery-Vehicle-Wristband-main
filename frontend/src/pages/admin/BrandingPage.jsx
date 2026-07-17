import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { Save, Image as ImageIcon } from "lucide-react";

export default function BrandingPage() {
  const [b, setB] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get("/branding").then((r) => setB(r.data)); }, []);
  if (!b) return <div className="p-6 text-sm">Loading…</div>;

  const save = async () => {
    setBusy(true);
    try {
      const { data } = await api.put("/branding", b);
      setB(data);
      toast.success("Branding updated. Public pages will pick up the new values.");
    } catch (e) { toast.error(e.response?.data?.detail || "Save failed"); }
    setBusy(false);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Super Admin · Platform"
        title="Branding & Identity"
        subtitle="Temple name, logo and contact info shown across the public site, staff sidebar, mobile PWAs and printed wristbands."
        right={<button onClick={save} disabled={busy} className="bv-btn-primary flex items-center gap-2" data-testid="branding-save"><Save size={14}/> Save</button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-5xl">
        <div className="bv-card p-5 space-y-3 lg:col-span-2">
          <Field label="Temple Name">
            <input className="bv-input" value={b.temple_name || ""} onChange={(e) => setB({...b, temple_name: e.target.value})} data-testid="branding-name"/>
          </Field>
          <Field label="Tagline">
            <input className="bv-input" value={b.tagline || ""} onChange={(e) => setB({...b, tagline: e.target.value})} data-testid="branding-tagline"/>
          </Field>
          <Field label="Logo URL">
            <input className="bv-input font-mono-erp text-xs" value={b.logo_url || ""} onChange={(e) => setB({...b, logo_url: e.target.value})} data-testid="branding-logo" placeholder="/logo512.png or https://cdn.example/logo.png"/>
            <div className="text-[10px] text-[var(--bv-ink-muted)] mt-1">Paste an https URL or the /public asset path. Recommended: square PNG ≥ 256×256.</div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Primary Color">
              <div className="flex gap-2">
                <input type="color" value={b.primary_color || "#D03D29"} onChange={(e) => setB({...b, primary_color: e.target.value})} className="w-14 h-10"/>
                <input className="bv-input flex-1 font-mono-erp" value={b.primary_color || ""} onChange={(e) => setB({...b, primary_color: e.target.value})}/>
              </div>
            </Field>
            <Field label="Contact Phone">
              <input className="bv-input" value={b.contact_phone || ""} onChange={(e) => setB({...b, contact_phone: e.target.value})}/>
            </Field>
          </div>
          <Field label="Contact Email">
            <input className="bv-input" value={b.contact_email || ""} onChange={(e) => setB({...b, contact_email: e.target.value})}/>
          </Field>
          <Field label="Address">
            <textarea className="bv-input h-20 py-2" value={b.address || ""} onChange={(e) => setB({...b, address: e.target.value})}/>
          </Field>
        </div>

        <div className="bv-card p-5 space-y-3">
          <div className="bv-label-mini flex items-center gap-1"><ImageIcon size={12}/> Live Preview</div>
          <div className="p-4 rounded-lg text-white" style={{ background: `linear-gradient(135deg, ${b.primary_color || "#D03D29"}, #1B4332)` }}>
            <div className="flex items-center gap-3">
              <img src={b.logo_url || "/logo512.png"} alt="" style={{ width: 48, height: 48, objectFit: "contain" }}/>
              <div>
                <div className="text-[9px] tracking-widest uppercase opacity-80">{b.tagline}</div>
                <div className="font-serif-heritage text-xl leading-none">{b.temple_name}</div>
              </div>
            </div>
          </div>
          <div className="text-xs text-[var(--bv-ink-muted)] space-y-1 pt-2">
            <div>📞 {b.contact_phone}</div>
            <div>✉️ {b.contact_email}</div>
            <div>📍 {b.address}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const Field = ({ label, children }) => (
  <div>
    <label className="bv-label-mini block mb-1.5">{label}</label>
    {children}
  </div>
);

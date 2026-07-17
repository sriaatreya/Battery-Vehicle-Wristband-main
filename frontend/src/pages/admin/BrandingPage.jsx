import React, { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { toast } from "sonner";
import { Save, Image as ImageIcon, Upload } from "lucide-react";

const MAX_MB = 2;

/** Read a file into a base64 data URL. Throws on files larger than MAX_MB. */
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error("No file"));
    if (file.size > MAX_MB * 1024 * 1024) return reject(new Error(`Max ${MAX_MB} MB`));
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Read failed"));
    r.readAsDataURL(file);
  });
}

export default function BrandingPage() {
  const [b, setB] = useState(null);
  const [busy, setBusy] = useState(false);
  const logoInputRef = useRef(null);
  const heroInputRef = useRef(null);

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

  const uploadImage = async (file, field, ref) => {
    try {
      const url = await fileToDataUrl(file);
      setB({ ...b, [field]: url });
      toast.success("Image loaded. Click Save to publish.");
    } catch (e) {
      toast.error(e.message || "Upload failed");
    } finally {
      if (ref?.current) ref.current.value = "";
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Super Admin · Platform"
        title="Branding & Identity"
        subtitle="Temple name, logo, homepage hero and contact info shown across the public site, staff sidebar, mobile PWAs and printed wristbands."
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

          <Field label="Logo">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-lg bg-[var(--bv-surface)] border border-[var(--bv-border)] flex items-center justify-center overflow-hidden shrink-0">
                {b.logo_url ? <img src={b.logo_url} alt="logo" className="w-full h-full object-contain"/> : <ImageIcon size={20} className="text-[var(--bv-ink-muted)]"/>}
              </div>
              <div className="flex-1">
                <input className="bv-input font-mono-erp text-xs" value={b.logo_url || ""} onChange={(e) => setB({...b, logo_url: e.target.value})} data-testid="branding-logo" placeholder="/logo512.png or https://cdn.example/logo.png"/>
                <div className="flex items-center gap-2 mt-1.5">
                  <button type="button" onClick={() => logoInputRef.current?.click()} className="bv-btn-outline text-xs flex items-center gap-1 py-1 px-2" data-testid="branding-logo-upload-btn">
                    <Upload size={12}/> Upload PNG
                  </button>
                  <span className="text-[10px] text-[var(--bv-ink-muted)]">Square PNG ≥ 256×256. Max {MAX_MB} MB.</span>
                </div>
                <input ref={logoInputRef} data-testid="branding-logo-file" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="hidden" onChange={(e) => uploadImage(e.target.files?.[0], "logo_url", logoInputRef)}/>
              </div>
            </div>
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

          {/* Homepage Hero */}
          <div className="pt-4 mt-4 border-t border-[var(--bv-border)]">
            <div className="bv-label-mini text-[var(--bv-primary)] mb-3">Public Homepage · Hero</div>

            <Field label="Hero Image">
              <div className="flex items-start gap-3">
                <div className="w-24 h-16 rounded-lg bg-[var(--bv-surface)] border border-[var(--bv-border)] flex items-center justify-center overflow-hidden shrink-0">
                  {b.hero_image_url ? <img src={b.hero_image_url} alt="hero" className="w-full h-full object-cover"/> : <ImageIcon size={16} className="text-[var(--bv-ink-muted)]"/>}
                </div>
                <div className="flex-1">
                  <input className="bv-input font-mono-erp text-xs" value={b.hero_image_url || ""} onChange={(e) => setB({...b, hero_image_url: e.target.value})} data-testid="branding-hero-image" placeholder="https://cdn.example/hero.jpg"/>
                  <div className="flex items-center gap-2 mt-1.5">
                    <button type="button" onClick={() => heroInputRef.current?.click()} className="bv-btn-outline text-xs flex items-center gap-1 py-1 px-2" data-testid="branding-hero-upload-btn">
                      <Upload size={12}/> Upload Image
                    </button>
                    <span className="text-[10px] text-[var(--bv-ink-muted)]">Wide 16:9 or 3:2. Max {MAX_MB} MB.</span>
                  </div>
                  <input ref={heroInputRef} data-testid="branding-hero-file" type="file" accept="image/*" className="hidden" onChange={(e) => uploadImage(e.target.files?.[0], "hero_image_url", heroInputRef)}/>
                </div>
              </div>
            </Field>

            <Field label="Hero Title">
              <input className="bv-input" value={b.hero_title || ""} onChange={(e) => setB({...b, hero_title: e.target.value})} data-testid="branding-hero-title" placeholder="Book your Battery Vehicle Wristband"/>
            </Field>
            <Field label="Hero Subtitle">
              <textarea className="bv-input h-24 py-2" value={b.hero_subtitle || ""} onChange={(e) => setB({...b, hero_subtitle: e.target.value})} data-testid="branding-hero-subtitle" placeholder="Short paragraph shown on the public homepage under the hero title."/>
            </Field>
          </div>

          {/* Footer */}
          <div className="pt-4 mt-4 border-t border-[var(--bv-border)]">
            <div className="bv-label-mini text-[var(--bv-primary)] mb-3">Public Homepage · Footer</div>
            <Field label="Footer Description">
              <textarea className="bv-input h-20 py-2" value={b.footer_description || ""} onChange={(e) => setB({...b, footer_description: e.target.value})} data-testid="branding-footer-description" placeholder="Short blurb shown under the logo in the footer."/>
            </Field>
            <Field label="Footer Copyright Line">
              <input className="bv-input" value={b.footer_copyright || ""} onChange={(e) => setB({...b, footer_copyright: e.target.value})} data-testid="branding-footer-copyright" placeholder="© 2026 Shri Mata Vaishno Devi Shrine Board · Battery Vehicle Wristband ERP"/>
              <div className="text-[10px] text-[var(--bv-ink-muted)] mt-1">This is the exact text shown at the bottom of the public homepage. Type it fully as you want it to appear.</div>
            </Field>
          </div>

          {/* Wristband typography */}
          <div className="pt-4 mt-4 border-t border-[var(--bv-border)]">
            <div className="bv-label-mini text-[var(--bv-primary)] mb-3">Printed Wristband · Layout & Typography</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={`Logo Size (${b.wristband_logo_size || 14}px)`}>
                <input
                  type="range" min="8" max="28" step="1"
                  value={b.wristband_logo_size || 14}
                  onChange={(e) => setB({...b, wristband_logo_size: parseInt(e.target.value, 10)})}
                  className="w-full"
                  data-testid="branding-wristband-logo-size"
                />
                <div className="flex items-center gap-2 mt-1">
                  <input type="number" min="8" max="28" className="bv-input w-20 font-mono-erp" value={b.wristband_logo_size || 14} onChange={(e) => setB({...b, wristband_logo_size: parseInt(e.target.value, 10) || 14})}/>
                  <span className="text-[10px] text-[var(--bv-ink-muted)]">px · shown top-left on wristband</span>
                </div>
              </Field>
              <Field label={`Temple Name Size (${b.wristband_temple_name_size || 9}px)`}>
                <input
                  type="range" min="7" max="18" step="1"
                  value={b.wristband_temple_name_size || 9}
                  onChange={(e) => setB({...b, wristband_temple_name_size: parseInt(e.target.value, 10)})}
                  className="w-full"
                  data-testid="branding-wristband-temple-name-size"
                />
                <div className="flex items-center gap-2 mt-1">
                  <input type="number" min="7" max="18" className="bv-input w-20 font-mono-erp" value={b.wristband_temple_name_size || 9} onChange={(e) => setB({...b, wristband_temple_name_size: parseInt(e.target.value, 10) || 9})}/>
                  <span className="text-[10px] text-[var(--bv-ink-muted)]">px · temple-name line on wristband</span>
                </div>
              </Field>
              <Field label={`Devotee Name Size (${b.wristband_devotee_font_size || 13}px)`}>
                <input
                  type="range" min="10" max="22" step="1"
                  value={b.wristband_devotee_font_size || 13}
                  onChange={(e) => setB({...b, wristband_devotee_font_size: parseInt(e.target.value, 10)})}
                  className="w-full"
                  data-testid="branding-wristband-devotee-font-size"
                />
                <div className="flex items-center gap-2 mt-1">
                  <input type="number" min="10" max="22" className="bv-input w-20 font-mono-erp" value={b.wristband_devotee_font_size || 13} onChange={(e) => setB({...b, wristband_devotee_font_size: parseInt(e.target.value, 10) || 13})}/>
                  <span className="text-[10px] text-[var(--bv-ink-muted)]">px · large bold devotee name</span>
                </div>
              </Field>
              <Field label={`QR Code Size (${b.wristband_qr_size || 70}px)`}>
                <input
                  type="range" min="50" max="110" step="1"
                  value={b.wristband_qr_size || 70}
                  onChange={(e) => setB({...b, wristband_qr_size: parseInt(e.target.value, 10)})}
                  className="w-full"
                  data-testid="branding-wristband-qr-size"
                />
                <div className="flex items-center gap-2 mt-1">
                  <input type="number" min="50" max="110" className="bv-input w-20 font-mono-erp" value={b.wristband_qr_size || 70} onChange={(e) => setB({...b, wristband_qr_size: parseInt(e.target.value, 10) || 70})}/>
                  <span className="text-[10px] text-[var(--bv-ink-muted)]">px · QR square on wristband</span>
                </div>
              </Field>
              <Field label="QR Code Position">
                <select
                  className="bv-input"
                  value={b.wristband_qr_position || "right"}
                  onChange={(e) => setB({...b, wristband_qr_position: e.target.value})}
                  data-testid="branding-wristband-qr-position"
                >
                  <option value="right">Right (default)</option>
                  <option value="left">Left</option>
                </select>
                <span className="text-[10px] text-[var(--bv-ink-muted)]">side of the wristband where the QR prints</span>
              </Field>
              <Field label={`Colour Strip Width (${b.wristband_color_strip_width || 22}px)`}>
                <input
                  type="range" min="6" max="48" step="1"
                  value={b.wristband_color_strip_width || 22}
                  onChange={(e) => setB({...b, wristband_color_strip_width: parseInt(e.target.value, 10)})}
                  className="w-full"
                  data-testid="branding-wristband-color-strip-width"
                />
                <div className="flex items-center gap-2 mt-1">
                  <input type="number" min="6" max="48" className="bv-input w-20 font-mono-erp" value={b.wristband_color_strip_width || 22} onChange={(e) => setB({...b, wristband_color_strip_width: parseInt(e.target.value, 10) || 22})}/>
                  <span className="text-[10px] text-[var(--bv-ink-muted)]">px · vertical journey-colour band</span>
                </div>
              </Field>
            </div>
            <div className="text-[11px] text-[var(--bv-ink-muted)] mt-2">
              💡 Visit <b>Wristband Printer Setup</b> in the sidebar to preview these settings on a sample wristband before printing.
            </div>
          </div>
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
          {b.hero_image_url && (
            <div className="rounded-lg overflow-hidden relative h-32">
              <img src={b.hero_image_url} alt="" className="absolute inset-0 w-full h-full object-cover"/>
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"/>
              <div className="relative z-10 p-3 h-full flex flex-col justify-end text-white">
                <div className="font-serif-heritage text-sm leading-tight line-clamp-2">{b.hero_title}</div>
              </div>
            </div>
          )}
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

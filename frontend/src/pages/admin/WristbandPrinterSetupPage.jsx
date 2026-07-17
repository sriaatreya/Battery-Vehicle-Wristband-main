import React, { useState } from "react";
import PageHeader from "@/components/PageHeader";
import WristbandPreview from "@/components/WristbandPreview";
import { useBranding } from "@/context/BrandingContext";
import { printWristband } from "@/lib/print";
import { toast } from "sonner";
import { Printer, ClipboardCopy, ExternalLink, CheckCircle2, AlertTriangle, Terminal } from "lucide-react";

const SIZE_SPECS = [
  { key: "small",  label: "Small",   circ: "17.1 cm", best: "Children · slim wrist" },
  { key: "medium", label: "Medium",  circ: "18.7 cm", best: "Adult women · default", def: true },
  { key: "large",  label: "Large",   circ: "21.3 cm", best: "Adult men" },
  { key: "xlarge", label: "X-Large", circ: "24.1 cm", best: "Larger wrist / cuff" },
];

const KIOSK_CMD_WIN = `"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk-printing --kiosk https://your-erp.example.com/app/counter`;
const KIOSK_CMD_MAC = `open -a "Google Chrome" --args --kiosk-printing --kiosk https://your-erp.example.com/app/counter`;
const KIOSK_CMD_LIN = `google-chrome --kiosk-printing --kiosk https://your-erp.example.com/app/counter`;

function copy(text) {
  navigator.clipboard.writeText(text);
  toast.success("Copied to clipboard");
}

const SAMPLE_WRISTBAND = {
  temple_name: undefined, // will be filled from branding by WristbandPreview
  counter_name: "Counter C1",
  slot_time: "06:00",
  serial: "BV20260000001",
  qr_png_base64: null,
  booking: {
    devotee_name: "Sample Devotee",
    transaction_id: "BV20260000001",
    journey_date: "2026-10-05",
    journey_type: "up_down",
    wristband_color: "#D03D29",
    counter_name: "C1",
    num_persons: 1,
  },
};

export default function WristbandPrinterSetupPage() {
  const brand = useBranding();
  const [size, setSize] = useState("medium");

  const doTestPrint = () => {
    toast.dismiss();
    printWristband(size);
  };

  const sample = { ...SAMPLE_WRISTBAND, temple_name: brand.temple_name };

  return (
    <div>
      <PageHeader
        eyebrow="Super Admin · Hardware"
        title="Wristband Printer Setup"
        subtitle="Configure the Zebra HC100 wristband printer, verify label sizes, and enable browser kiosk-mode printing so counter operators can print without a dialog."
        right={
          <button onClick={doTestPrint} className="bv-btn-primary flex items-center gap-2" data-testid="printer-test-print">
            <Printer size={14}/> Test Print
          </button>
        }
      />

      {/* Zebra HC100 spec */}
      <div className="bv-card p-5 mb-4">
        <div className="bv-label-mini text-[var(--bv-primary)] mb-2">Zebra HC100 · Supported Label Media</div>
        <p className="text-sm text-[var(--bv-ink-muted)] mb-4">
          Each wristband roll ejects <b>one label at a time</b>. Pick the size that matches the roll loaded in the printer.
          The size chosen here is written to the <span className="font-mono-erp text-xs">@page</span> rule at print time so the media matches exactly.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {SIZE_SPECS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSize(s.key)}
              data-testid={`printer-size-${s.key}`}
              className={`text-left border rounded-lg p-3 transition ${size === s.key ? "border-[var(--bv-primary)] bg-[var(--bv-primary)]/5" : "border-[var(--bv-border)] hover:border-[var(--bv-primary)]/50"}`}
            >
              <div className="flex items-center gap-2">
                <span className="font-serif-heritage text-lg">{s.label}</span>
                {s.def && <span className="text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded bg-[var(--bv-primary)]/15 text-[var(--bv-primary)]">Default</span>}
                {size === s.key && <CheckCircle2 size={14} className="text-[var(--bv-primary)] ml-auto"/>}
              </div>
              <div className="text-xs font-mono-erp text-[var(--bv-ink)] mt-1">Circumference · {s.circ}</div>
              <div className="text-[11px] text-[var(--bv-ink-muted)] mt-0.5">{s.best}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Live preview */}
      <div className="bv-card p-5 mb-4">
        <div className="bv-label-mini mb-2">Live Preview — {size}</div>
        <div className="flex justify-center bg-[#F5F1EA] p-6 rounded-lg">
          <WristbandPreview data={sample} size={size} />
        </div>
        <div className="text-[11px] text-[var(--bv-ink-muted)] mt-2 text-center">
          Colours (band strip + journey pill) always print, even when the browser&rsquo;s &ldquo;Background graphics&rdquo; checkbox is off.
        </div>
      </div>

      {/* Silent print / kiosk instructions */}
      <div className="bv-card p-5 mb-4">
        <div className="bv-label-mini text-[var(--bv-primary)] mb-2 flex items-center gap-2">
          <Terminal size={12}/> Enable Silent Print (No Dialog) · Chrome Kiosk Mode
        </div>
        <p className="text-sm text-[var(--bv-ink-muted)] mb-3">
          Browsers cannot skip the print dialog by default. Launch Chrome with the <span className="font-mono-erp text-xs">--kiosk-printing</span> flag on the counter PC and every print job goes straight to the default printer with zero prompts.
        </p>
        <div className="space-y-2">
          {[
            ["Windows (Counter PC)", KIOSK_CMD_WIN],
            ["macOS", KIOSK_CMD_MAC],
            ["Linux", KIOSK_CMD_LIN],
          ].map(([label, cmd]) => (
            <div key={label} className="border border-[var(--bv-border)] rounded-lg p-3">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="uppercase tracking-widest text-[var(--bv-ink-muted)]">{label}</span>
                <button onClick={() => copy(cmd)} className="text-[var(--bv-primary)] hover:underline flex items-center gap-1 text-[11px]" data-testid={`printer-copy-${label.split(" ")[0].toLowerCase()}`}>
                  <ClipboardCopy size={12}/> Copy
                </button>
              </div>
              <div className="font-mono-erp text-[11px] bg-[var(--bv-surface)] p-2 rounded overflow-x-auto whitespace-pre">{cmd}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 text-[11px] text-[var(--bv-ink-muted)] flex items-start gap-2">
          <AlertTriangle size={12} className="text-amber-600 mt-0.5 shrink-0"/>
          <span>
            Replace <span className="font-mono-erp">your-erp.example.com</span> with your production URL. Set the Zebra HC100 as the <b>default printer</b> in Windows Settings → Printers before launching Chrome in kiosk mode.
          </span>
        </div>
      </div>

      {/* Driver install links */}
      <div className="bv-card p-5">
        <div className="bv-label-mini text-[var(--bv-primary)] mb-2">Printer Drivers & Documentation</div>
        <ul className="text-sm space-y-1.5">
          <li>
            <a href="https://www.zebra.com/us/en/support-downloads/printers/wristband/hc100.html" target="_blank" rel="noreferrer" className="text-[var(--bv-primary)] hover:underline inline-flex items-center gap-1">
              Zebra HC100 official downloads <ExternalLink size={11}/>
            </a>
          </li>
          <li>
            <a href="https://www.zebra.com/content/dam/zebra/manuals/printers/wristband/hc100/hc100-ug-en.pdf" target="_blank" rel="noreferrer" className="text-[var(--bv-primary)] hover:underline inline-flex items-center gap-1">
              HC100 User Guide (PDF) <ExternalLink size={11}/>
            </a>
          </li>
          <li className="text-[var(--bv-ink-muted)]">
            After installing the driver, print a test wristband using the button at the top. If the label doesn&rsquo;t eject, verify roll orientation (see page 12 of the HC100 guide).
          </li>
        </ul>
      </div>
    </div>
  );
}

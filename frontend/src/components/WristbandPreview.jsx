import React from "react";
import { useBranding } from "@/context/BrandingContext";

/**
 * Zebra HC100 wristband layout preview.
 * Sizes (circumference): small=17.1cm, medium=18.7cm, large=21.3cm, x-large=24.1cm.
 * We simulate by scaling the printable length (1cm ≈ 37.8px at 96 DPI).
 */
export default function WristbandPreview({ data, size = "medium" }) {
  const brand = useBranding();
  const sizeClass = { small: "wb-small", medium: "wb-medium", large: "wb-large", xlarge: "wb-xlarge" }[size] || "wb-medium";
  if (!data) return null;
  const b = data.booking;
  const qr = data.qr_png_base64;
  const logoSize = brand.wristband_logo_size || 14;
  const templeFontSize = brand.wristband_temple_name_size || 9;

  const journeyLabel = (b.journey_type || "").replace("_", " & ").toUpperCase();

  return (
    <div className={`bv-wristband wb-height ${sizeClass}`} data-testid="wristband-preview">
      <div className="band-color-strip" style={{ background: b.wristband_color }} />
      <div className="flex-1 flex items-stretch">
        <div className="flex-1 px-3 py-1.5 leading-tight flex flex-col justify-center border-r border-dashed border-gray-300">
          <div className="flex items-center gap-1.5">
            <img src={brand.logo_url || "/logo512.png"} alt="" style={{ width: logoSize, height: logoSize, objectFit: "contain" }} />
            <div className="uppercase tracking-widest text-gray-500" style={{ fontSize: `${templeFontSize}px` }}>{data.temple_name || brand.temple_name}</div>
          </div>
          <div className="text-[13px] font-bold text-black mt-0.5 truncate">{b.devotee_name || "Devotee"}</div>
          <div className="text-[10px] text-gray-700 mt-0.5">
            <span className="font-mono-erp">{b.transaction_id}</span> · {b.journey_date} · {data.slot_time}
          </div>
          <div className="flex items-center gap-1 mt-0.5">
            <span
              className="text-[9px] font-bold px-1 rounded text-white uppercase tracking-wider"
              style={{ background: b.wristband_color }}
            >
              {journeyLabel}
            </span>
            <span className="text-[9px] text-gray-600">{data.counter_name}</span>
            {b.num_persons > 1 && <span className="text-[9px] text-gray-600">· {b.num_persons} Pax</span>}
          </div>
        </div>
        <div className="w-[85px] flex flex-col items-center justify-center p-1">
          {qr && <img src={`data:image/png;base64,${qr}`} alt="QR" className="w-[70px] h-[70px]" />}
          <div className="text-[7px] text-gray-500 font-mono-erp truncate w-full text-center">{data.serial?.slice(-6)}</div>
        </div>
      </div>
    </div>
  );
}

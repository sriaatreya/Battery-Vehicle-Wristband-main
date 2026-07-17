import React, { createContext, useContext, useEffect, useState } from "react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const Ctx = createContext(null);

const DEFAULTS = {
  temple_name: "Shri Mata Vaishno Devi Shrine Board",
  tagline: "Battery Vehicle · Wristband ERP",
  logo_url: "/logo512.png",
  primary_color: "#D03D29",
  contact_phone: "1800-000-000",
  contact_email: "info@temple.gov.in",
  address: "Temple Administration Office",
  hero_image_url: "https://images.pexels.com/photos/22890480/pexels-photo-22890480.jpeg",
  hero_title: "Book your Battery Vehicle Wristband",
  hero_subtitle: "Skip the queue with QR-verified wristband tickets. Instant WhatsApp confirmation, secure Aadhaar-verified booking, and dedicated counters for VIPs & Protocol.",
  footer_description: "Official Battery Vehicle booking portal. Enterprise ERP + CMS by Temple Administration.",
  footer_copyright: "© 2026 Shri Mata Vaishno Devi Shrine Board · Battery Vehicle Wristband ERP",
  wristband_logo_size: 14,
  wristband_temple_name_size: 9,
  wristband_devotee_font_size: 13,
  wristband_qr_size: 70,
  wristband_qr_position: "right",
  wristband_color_strip_width: 22,
};

export function BrandingProvider({ children }) {
  const [branding, setBranding] = useState(DEFAULTS);
  useEffect(() => {
    axios.get(`${API}/branding`).then((r) => setBranding({ ...DEFAULTS, ...r.data })).catch(() => { /* keep defaults */ });
  }, []);
  return <Ctx.Provider value={branding}>{children}</Ctx.Provider>;
}

export const useBranding = () => useContext(Ctx) || DEFAULTS;

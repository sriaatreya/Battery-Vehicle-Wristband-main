import React from "react";
import { useBranding } from "@/context/BrandingContext";

/**
 * Brand logo — uses live branding from BrandingProvider (super admin editable via /app/branding).
 */
export default function BrandLogo({ size = 32, className = "", showText = false, textClass = "" }) {
  const brand = useBranding();
  return (
    <div className={`inline-flex items-center gap-2 ${className}`} data-testid="brand-logo">
      <img
        src={brand.logo_url}
        alt={brand.temple_name}
        width={size}
        height={size}
        style={{ width: size, height: size, objectFit: "contain" }}
        draggable={false}
        onError={(e) => { e.currentTarget.src = "/logo512.png"; }}
      />
      {showText && (
        <span className={`font-serif-heritage leading-none tracking-tight ${textClass}`} data-testid="brand-text">
          {brand.temple_name}
        </span>
      )}
    </div>
  );
}

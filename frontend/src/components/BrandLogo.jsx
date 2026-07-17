import React from "react";

/**
 * Temple gopuram-inside-A logo. Uses the public/logo512.png asset.
 * Pass size (px) and optional className for styling.
 */
export default function BrandLogo({ size = 32, className = "", showText = false, textClass = "" }) {
  return (
    <div className={`inline-flex items-center gap-2 ${className}`} data-testid="brand-logo">
      <img
        src="/logo512.png"
        alt="Temple Battery Vehicle ERP"
        width={size}
        height={size}
        style={{ width: size, height: size, objectFit: "contain" }}
        draggable={false}
      />
      {showText && (
        <span className={`font-serif-heritage leading-none tracking-tight ${textClass}`} data-testid="brand-text">
          Temple ERP
        </span>
      )}
    </div>
  );
}

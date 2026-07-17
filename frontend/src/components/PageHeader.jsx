import React from "react";

export default function PageHeader({ eyebrow, title, subtitle, right, testId }) {
  return (
    <div className="flex items-start justify-between mb-6 gap-4 flex-wrap" data-testid={testId || "page-header"}>
      <div>
        {eyebrow && <div className="bv-label-mini mb-1">{eyebrow}</div>}
        <h1 className="font-serif-heritage text-3xl lg:text-4xl tracking-tight text-[var(--bv-ink)] leading-none">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-[var(--bv-ink-muted)] mt-2 max-w-2xl">{subtitle}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

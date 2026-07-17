/**
 * Print helpers that dynamically set the @page rule right before window.print().
 *
 * Browsers do not allow scoped/conditional @page rules (e.g. `body.foo @page {}`).
 * The only reliable way to switch between Zebra HC100 wristband media and A4
 * for reports on the same tab is to inject/replace a <style> element with the
 * required @page rule immediately before window.print(), and remove it after.
 */
const STYLE_ID = "bv-dynamic-page-size";

// Zebra HC100 label media — 1" (25.4mm) tall, length varies by band size.
export const WRISTBAND_PAGE_CSS = {
  small:  "@page { size: 17.1cm 2.54cm; margin: 0; }",
  medium: "@page { size: 18.7cm 2.54cm; margin: 0; }",
  large:  "@page { size: 21.3cm 2.54cm; margin: 0; }",
  xlarge: "@page { size: 24.1cm 2.54cm; margin: 0; }",
};

export const A4_PAGE_CSS = "@page { size: A4; margin: 12mm; }";

function upsertStyle(cssText) {
  let el = document.getElementById(STYLE_ID);
  if (!el) {
    el = document.createElement("style");
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  el.textContent = cssText;
}

function removeStyle() {
  const el = document.getElementById(STYLE_ID);
  if (el) el.remove();
}

/**
 * Trigger a browser print with the given @page CSS applied for the duration.
 * The cleanup runs whether print succeeds, is cancelled, or the browser
 * fires afterprint. Also uses onafterprint if available for reliability.
 */
export function printWithPageSize(cssText) {
  upsertStyle(cssText);
  const cleanup = () => {
    removeStyle();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  // Also do a hard fallback: strip after ~2s in case afterprint doesn't fire
  // (some kiosk builds of Chrome miss it when the dialog is cancelled).
  setTimeout(cleanup, 2000);
  window.print();
}

export function printWristband(size = "medium") {
  const css = WRISTBAND_PAGE_CSS[size] || WRISTBAND_PAGE_CSS.medium;
  printWithPageSize(css);
}

export function printA4() {
  printWithPageSize(A4_PAGE_CSS);
}

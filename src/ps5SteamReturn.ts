const pending = new WeakMap<Document, HTMLStyleElement>();

/** Keep the PS5 surface at full size while Steam restores its underlying page. */
export function holdPs5ReturnSize(doc: Document, showImmediately = false) {
  pending.get(doc)?.remove();

  const style = doc.createElement("style");
  style.textContent = `
    #Main div:has(> div > [data-dht-root][data-dht-theme="ps5"]) {
      transition-property: opacity !important;
      transform: none !important;
    }
  `;
  doc.head.append(style);
  pending.set(doc, style);

  return () => {
    const win = doc.defaultView;
    if (!win) return;
    if (showImmediately) {
      style.textContent += `
        html:not(:has(#GamepadUI_Full_Root #header.FlexGrowWebBrowserURLBar))
          #Main div:has(> div > [data-dht-root][data-dht-theme="ps5"]) {
          transition: none !important;
          opacity: 1 !important;
        }
      `;
    }
    win.setTimeout(() => {
      style.remove();
      if (pending.get(doc) === style) pending.delete(doc);
    }, 450);
  };
}

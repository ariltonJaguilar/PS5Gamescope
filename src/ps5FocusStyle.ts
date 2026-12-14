// Both the Home cards and the Steam settings use this sweep.
export const ps5FocusShine = {
  stops: "transparent 0%, rgba(255,255,255,.06) 12%, rgba(255,255,255,.22) 30%, rgba(255,255,255,.4) 50%, rgba(255,255,255,.22) 70%, rgba(255,255,255,.06) 88%, transparent 100%",
  timing: "5s ease-in-out infinite",
  outline: "2px solid rgba(255,255,255,.92)",
};

/** Sweep inside the selected surface without clipping its outline or label. */
export function ps5SelectorSweep(selector: string, pseudo = "::after", tint?: string) {
  return `
    @keyframes cgs-ps5-selector-sweep {
      0% { background-position: 100% 0; opacity: 0; }
      8% { opacity: .95; }
      30% { background-position: 0 0; opacity: .65; }
      38%, 100% { background-position: 0 0; opacity: 0; }
    }
    ${selector} { position: relative; }
    ${selector}${pseudo} {
      content: "" !important;
      position: absolute !important;
      inset: 0 !important;
      z-index: 1 !important;
      border-radius: inherit !important;
      pointer-events: none !important;
      background-image: linear-gradient(108deg, ${tint ?? ps5FocusShine.stops}) !important;
      background-size: 230% 100% !important;
      background-repeat: no-repeat !important;
      background-position: 100% 0;
      opacity: 0;
      animation: cgs-ps5-selector-sweep 5s ease-in-out 5s infinite !important;
    }
    @media (prefers-reduced-motion: reduce) {
      ${selector}${pseudo} { animation: none !important; }
    }
  `;
}

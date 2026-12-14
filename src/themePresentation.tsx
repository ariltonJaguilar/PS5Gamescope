import { CSSProperties } from "react";
import { Settings } from "./settings";
import { PS5_PALETTE } from "./ps5Palette";

/** Scale only theme icon/tile surfaces, leaving navigation, text and backdrops legible. */
export function presentationVariables(s: Settings): CSSProperties {
  const skin = PS5_PALETTE;
  const raw = s.iconSizes?.[s.theme];
  const size = typeof raw === "number" && Number.isFinite(raw) ? Math.max(75, Math.min(110, raw)) : 100;
  return { "--dht-icon-scale": size / 100 / (s.tvMode ? 0.94 : 1), "--page-panel": skin.panel, "--page-text": skin.text, "--page-accent": skin.accent, "--page-sub": skin.sub, "--page-bg": skin.bg, "--page-font": skin.font ?? '"Segoe UI", Arial, sans-serif' } as CSSProperties;
}

export const PRESENTATION_CSS = `
.dht-root .dht-ps5-tile{scale:var(--dht-icon-scale);transform-origin:center}
.dht-destination button,.dht-destination input,.dht-store button,.dht-store input{font-family:var(--page-font)}
.dht-page-tabs{display:flex;gap:10px;flex-wrap:wrap;flex-shrink:0}
.dht-page-tabs button{cursor:pointer;padding:8px 16px;background:var(--page-panel);color:var(--page-text);border:1px solid var(--page-sub);font:inherit}
.dht-page-tabs button[aria-current=page]{outline:2px solid var(--page-sub);outline-offset:2px}
.dht-destination-row>svg{scale:var(--dht-icon-scale);flex-shrink:0}
.dht-themed-media{position:absolute;inset:0;z-index:90;color:var(--page-text);font-family:var(--page-font)}
`;

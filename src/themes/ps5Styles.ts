import { ps5FocusShine, ps5SelectorSweep } from "../ps5FocusStyle";
export const ps5CardGlass = "rgba(18, 25, 39, 0.42)";
export const ps5CardGlassFocused = "rgba(35, 48, 70, 0.62)";
export const ps5CardBlur = "blur(16px) saturate(1.2)";

export const CGS_PS5_STYLES = String.raw`
/* PS5Gamescope Home styles.
   This styles only our documented cgs-ps5-* hooks while PS5Gamescope's PS5 layout is active. */

${ps5SelectorSweep(`:root:not(:has(.dht-root[data-motion="false"])) :is(
  .cgs-ps5-dl-row,
  .cgs-ps5-notification-dnd,
  .cgs-ps5-notification-row,
  .cgs-ps5-profile-row,
  .cgs-ps5-power-row
)[data-selected="true"]`)}

.dht-root[data-dht-theme="ps5"] {
  --dht-ps5-bg: radial-gradient(ellipse at 76% 18%, #294b91 0%, #111d3b 43%, #070b16 100%);
  --dht-ps5-play: #ffffff;
  --cgs-ps5-ring: rgba(255, 255, 255, 0.98);
  --cgs-ps5-ring-glow: rgba(93, 151, 255, 0.38);
  --cgs-ps5-glass: ${ps5CardGlass};
  --cgs-ps5-glass-focused: ${ps5CardGlassFocused};
}

.cgs-ps5-home-content {
  transition: opacity 230ms ease, visibility 230ms;
}

.cgs-ps5-home-content[data-library-expanded="true"] {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}

.cgs-ps5-library-wallpaper {
  position: absolute;
  inset: 0;
  opacity: 0;
  overflow: hidden;
  pointer-events: none;
  transition: opacity 260ms ease;
  background:
    radial-gradient(ellipse at 81% 71%, #163764 0%, transparent 31%),
    radial-gradient(ellipse at 82% 19%, #203c6b 0%, transparent 30%),
    linear-gradient(135deg, #0d172e, #080f24 70%, #101c35);
}

.cgs-ps5-library-wallpaper canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.cgs-ps5-library-wallpaper[data-active="true"] { opacity: 1; }

.dht-root[data-motion="false"] :is(.cgs-ps5-home-content, .cgs-ps5-library-wallpaper) {
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  :is(.cgs-ps5-home-content, .cgs-ps5-library-wallpaper) { transition: none; }
}

.cgs-ps5-library-preview {
  position: absolute;
  bottom: 0;
  overflow: hidden;
  color: #fff;
}

.cgs-ps5-library-preview-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 24px;
  margin-bottom: 12px;
  font-size: 15px;
  font-weight: 550;
  text-shadow: 0 2px 6px #000;
}

.cgs-ps5-library-preview-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.cgs-ps5-library-preview-card {
  position: relative;
  aspect-ratio: 1;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid #ffffff26;
  border-radius: 7px;
  background: #0e192c;
  color: #fff;
  cursor: pointer;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-vignette {
  background:
    linear-gradient(90deg, rgba(3, 8, 20, 0.72) 0%, rgba(3, 8, 20, 0.28) 45%, rgba(3, 8, 20, 0.04) 78%),
    linear-gradient(180deg, rgba(5, 10, 22, 0.46) 0%, transparent 29%, rgba(4, 8, 18, 0.08) 57%, rgba(3, 7, 17, 0.76) 100%) !important;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols {
  position: absolute;
  inset: 0;
  overflow: visible;
  pointer-events: none;
  color: rgba(205, 221, 255, 0.14);
  text-shadow: 0 0 34px rgba(118, 160, 255, 0.2);
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols i {
  position: absolute;
  display: block;
  font-style: normal;
  font-weight: 200;
  line-height: 1;
  animation: cgs-ps5-drift 22s ease-in-out infinite alternate;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols i:nth-child(1) { left: 11%; top: 34%; font-size: 94px; }
.dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols i:nth-child(2) { left: 30%; top: 64%; font-size: 128px; animation-delay: -7s; }
.dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols i:nth-child(3) { left: 57%; top: 28%; font-size: 116px; animation-delay: -13s; }
.dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols i:nth-child(4) { left: 82%; top: 58%; font-size: 102px; animation-delay: -4s; }
.dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols i:nth-child(5) { left: 70%; top: 10%; font-size: 54px; animation-delay: -17s; }
.dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols i:nth-child(6) { left: 43%; top: 10%; font-size: 46px; animation-delay: -9s; }
.dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols i:nth-child(7) { left: 5%; top: 76%; font-size: 58px; animation-delay: -15s; }
.dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols i:nth-child(8) { left: 91%; top: 23%; font-size: 62px; animation-delay: -11s; }

@keyframes cgs-ps5-drift {
  from { transform: translate3d(-10px, 8px, 0) rotate(-10deg); opacity: 0.45; }
  to { transform: translate3d(12px, -12px, 0) rotate(8deg); opacity: 1; }
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-tabs {
  gap: 28px !important;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-tab {
  position: relative;
  display: inline-block;
  padding: 4px 2px 9px !important;
  border-radius: 0 !important;
  overflow: visible;
  letter-spacing: 0.01em;
  transition: opacity 180ms ease, color 180ms ease;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-tab[data-focused="true"]::after {
  content: "";
  position: absolute;
  inset: -6px;
  pointer-events: none;
  background: linear-gradient(108deg, transparent 0%, rgba(255,255,255,.025) 16%, rgba(255,255,255,.08) 32%, rgba(255,255,255,.2) 50%, rgba(255,255,255,.08) 68%, rgba(255,255,255,.025) 84%, transparent 100%);
  background-size: 200% 100%;
  background-position: 100% 0;
  animation: cgs-ps5-tab-shine 5s ease-in-out infinite;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-tab[data-focused="true"] {
  outline: 2px solid var(--cgs-ps5-ring) !important;
  outline-offset: 6px;
}

@keyframes cgs-ps5-tab-shine {
  0%, 4% { background-position: 100% 0; opacity: 0; }
  9% { opacity: .95; }
  36% { background-position: 0 0; opacity: .65; }
  42%, 100% { background-position: 0 0; opacity: 0; }
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-achievement-tile[data-selected="true"]::after,
.dht-root[data-dht-theme="ps5"] .cgs-ps5-community-media-tile[data-selected="true"]::after,
.dht-root[data-dht-theme="ps5"] .cgs-ps5-dlc-tile[data-selected="true"]::after,
.dht-root[data-dht-theme="ps5"] .cgs-ps5-card[data-selected="true"]::after,
.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-pill[data-selected="true"]::after,
.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-card[data-selected="true"]::after,
.dht-root[data-dht-theme="ps5"] .cgs-ps5-store-feature[data-selected="true"]::after,
.dht-root[data-dht-theme="ps5"] .cgs-ps5-store-card[data-selected="true"]::after,
.dht-root[data-dht-theme="ps5"] .cgs-ps5-friends-item[data-selected="true"]::after {
  content: "";
  position: absolute;
  inset: -30% auto -30% -92%;
  width: 84%;
  z-index: 1;
  pointer-events: none;
  transform: skewX(-18deg);
  background: linear-gradient(90deg, ${ps5FocusShine.stops});
  animation: cgs-ps5-home-card-shine ${ps5FocusShine.timing};
}

@keyframes cgs-ps5-home-card-shine {
  0%, 4% { left: -92%; opacity: 0; }
  9% { opacity: .95; }
  36% { left: 112%; opacity: .65; }
  42%, 100% { left: 112%; opacity: 0; }
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-tile {
  border-radius: 14px !important;
  box-shadow: 0 5px 16px rgba(0, 0, 0, 0.36) !important;
  transition: left 220ms cubic-bezier(0.2, 0.75, 0.25, 1), top 220ms ease, width 220ms ease, height 220ms ease, box-shadow 180ms ease !important;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-tile[data-focused="true"] {
  z-index: 2;
  border-radius: 20px !important;
  outline: 2px solid rgba(255, 255, 255, 0.78) !important;
  outline-offset: 1px;
  box-shadow: 0 7px 22px rgba(0, 0, 0, 0.42) !important;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-game-title {
  filter: drop-shadow(0 8px 26px rgba(0, 0, 0, 0.44));
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-actions .dht-ps5-play {
  min-width: 190px;
  justify-content: center;
  padding: 0 34px !important;
  border-radius: 28px !important;
  box-shadow: 0 9px 26px rgba(0, 0, 0, 0.26) !important;
  transition: transform 160ms ease, box-shadow 160ms ease, background-color 160ms ease !important;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-actions .dht-ps5-play[data-selected="true"] {
  outline: 3px solid rgba(255, 255, 255, 0.92) !important;
  outline-offset: 4px;
  box-shadow: 0 0 28px var(--cgs-ps5-ring-glow), 0 12px 30px rgba(0, 0, 0, 0.32) !important;
  transform: scale(1.035) !important;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-card {
  border: 1px solid rgba(224, 235, 255, 0.13);
  border-radius: 18px !important;
  background: var(--cgs-ps5-glass) !important;
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.22) !important;
  backdrop-filter: ${ps5CardBlur};
  transition: transform 180ms ease, background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease !important;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-card[data-selected="true"] {
  border-color: rgba(255, 255, 255, 0.78);
  background: var(--cgs-ps5-glass-focused) !important;
  outline: 2px solid rgba(255, 255, 255, 0.94);
  outline-offset: 3px;
  box-shadow: 0 0 24px var(--cgs-ps5-ring-glow), 0 16px 38px rgba(0, 0, 0, 0.28) !important;
  transform: translateY(-3px) scale(1.025) !important;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-card[data-selected="true"] {
  isolation: isolate;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-dashboard {
  color: #fff;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-pill,
.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-card {
  border: 1px solid rgba(224, 235, 255, 0.14);
  background: rgba(13, 17, 24, 0.86) !important;
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.24);
  backdrop-filter: blur(16px) saturate(1.15);
  transition: transform 180ms ease, background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-pill[data-selected="true"],
.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-card[data-selected="true"] {
  border-color: rgba(255, 255, 255, 0.82);
  background: rgba(31, 40, 55, 0.94) !important;
  outline: ${ps5FocusShine.outline};
  outline-offset: 3px;
  box-shadow: 0 0 22px var(--cgs-ps5-ring-glow), 0 16px 38px rgba(0, 0, 0, 0.3);
  transform: translateY(-2px) scale(1.015);
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-pill[data-selected="false"],
.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-card[data-selected="false"] {
  transform: none;
}

.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-pill[data-selected="true"],
.dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-card[data-selected="true"],
.dht-root[data-dht-theme="ps5"] .cgs-ps5-store-feature[data-selected="true"],
.dht-root[data-dht-theme="ps5"] .cgs-ps5-store-card[data-selected="true"] {
  isolation: isolate;
}

.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-symbols i,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-tile,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-tab,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-tab::after,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-achievement-tile::after,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-community-media-tile::after,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-dlc-tile::after,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-card::after,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-welcome-pill::after,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-welcome-card::after,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-store-feature::after,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-store-card::after,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-friends-item::after,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-card,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-welcome-pill,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .cgs-ps5-welcome-card,
.dht-root[data-dht-theme="ps5"][data-motion="false"] .dht-ps5-play {
  animation: none !important;
  transition: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-symbols i,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-tile,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-tab,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-tab::after,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-achievement-tile::after,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-community-media-tile::after,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-dlc-tile::after,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-card::after,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-pill::after,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-card::after,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-store-feature::after,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-store-card::after,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-friends-item::after,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-card,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-pill,
  .dht-root[data-dht-theme="ps5"] .cgs-ps5-welcome-card,
  .dht-root[data-dht-theme="ps5"] .dht-ps5-play {
    animation: none !important;
    transition: none !important;
  }
}

`;

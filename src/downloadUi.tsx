// Downloads shown the way each console showed them: a progress bar on the game's own
// tile (drawn by GameArt, so every theme has it) and a small status in the corner of the
// home while something downloads. Both are styled per theme with the CSS below.
import { CSSProperties, useLayoutEffect, useRef } from "react";
import { downloadLine, useDownloads } from "./downloads";
import type { Settings } from "./settings";
import { PS5_PALETTE } from "./ps5Palette";

/** A progress bar along the bottom of a game's tile while Steam downloads or updates it. */
export function DownloadBar({ appid }: { appid: number }) {
  const d = useDownloads().byApp.get(appid);
  const ref = useRef<HTMLDivElement>(null);
  // only on a tile that can hold it: the art's own box must be the positioned parent
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.style.display = el.offsetParent && el.offsetParent === el.parentElement ? "" : "none";
  });
  if (!d || d.completed) return null;
  const pct = d.progress >= 0 ? d.progress * 100 : 0;
  return (
    <div ref={ref} className="dht-dl-bar" data-paused={d.paused} data-waiting={!d.active} title={downloadLine(d)} style={{ "--dht-dl": `${pct}%` } as CSSProperties}>
      <i />
    </div>
  );
}

/** The corner status while something downloads: "Downloading… 45%" in the theme's own look. */
export function DownloadStatus({ settings, hidden }: { settings: Settings; hidden?: boolean }) {
  const { items, running } = useDownloads();
  const cur = items.find((d) => d.active && !d.completed) ?? items.find((d) => !d.completed);
  if (hidden || !cur || settings.downloadStatus === false) return null;
  const skin = PS5_PALETTE;
  const pct = cur.progress >= 0 ? Math.floor(cur.progress * 100) : -1;
  const waiting = items.filter((d) => !d.completed).length;
  return (
    <div className="dht-dl-status" data-theme={settings.theme} data-running={running} role="status"
      style={{ "--dl-panel": skin.panel, "--dl-text": skin.text, "--dl-sub": skin.sub, "--dl-fill": skin.sale, fontFamily: skin.font } as CSSProperties}>
      <span className="dht-dl-icon" aria-hidden="true">⬇</span>
      <span className="dht-dl-text">
        <b>Downloads{waiting > 1 ? ` (${waiting})` : ""}</b>
        <small>{downloadLine(cur)}</small>
      </span>
      {pct >= 0 && <span className="dht-dl-track"><i style={{ width: `${pct}%` }} /></span>}
    </div>
  );
}

const S = (t: string) => `.dht-dl-status[data-theme=${t}]`;
export const DOWNLOAD_CSS = [
  // tile bar
  `.dht-dl-bar{position:absolute;left:6%;right:6%;bottom:6%;height:6px;border-radius:3px;background:#0009;overflow:hidden;z-index:3;pointer-events:none;box-shadow:0 0 0 1px #fff3}`,
  `.dht-dl-bar i{display:block;height:100%;width:var(--dht-dl);background:var(--dht-accent,#3aa0ff);transition:width .6s}`,
  `.dht-dl-bar[data-paused=true] i{background:repeating-linear-gradient(45deg,#999 0 6px,#666 6px 12px)}`,
  `.dht-dl-bar[data-waiting=true] i{opacity:.55}`,
  `[data-dht-theme=ps5] .dht-dl-bar{height:4px}[data-dht-theme=ps5] .dht-dl-bar i{background:#fff}`,
  // corner status
  `.dht-dl-status{position:absolute;right:28px;bottom:60px;z-index:60;display:flex;align-items:center;gap:12px;min-width:250px;max-width:420px;padding:10px 16px;border-radius:10px;background:var(--dl-panel);color:var(--dl-text);box-shadow:0 8px 26px #0007;pointer-events:none;font-size:15px;flex-wrap:wrap}`,
  `.dht-dl-text{display:flex;flex-direction:column;flex:1;min-width:0}.dht-dl-text small{color:var(--dl-sub);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`,
  `.dht-dl-icon{font-size:20px}.dht-dl-status[data-running=true] .dht-dl-icon{animation:dhtDlBob 1.2s ease-in-out infinite}@keyframes dhtDlBob{50%{transform:translateY(3px)}}`,
  `.dht-dl-track{flex-basis:100%;height:4px;border-radius:2px;background:#0003;overflow:hidden}.dht-dl-track i{display:block;height:100%;background:var(--dl-fill)}`,
  `${S("ps5")}{bottom:36px;border-radius:14px;background:#1e222aee;color:#fff}${S("ps5")} .dht-dl-track i{background:#fff}`,
].join("\n");

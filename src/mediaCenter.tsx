import { ControllerButton, ControllerGlyph } from "./ControllerGlyph";
// The music player and the capture viewer every theme shares. There is one player (musicPlayer.ts)
// and one viewer (overlays.tsx); each theme only gives them its look, taken from the theme drawing
// the "media" page (its store skin plus a few console touches below). Because the state lives in
// one place, what is playing, the queue, shuffle / repeat and the viewer's place stay the same when
// you switch themes, open the player from another menu, or play a video (the music pauses for it
// and comes back afterwards).
import { CSSProperties, MouseEvent as RMouseEvent, ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "./common";
import { pushModalInput, Press, Stage } from "./input";
import { crossfadeName, CROSSFADE_MAX, fmtClock, MusicAlbum, musicPlayer, REPEAT_NAMES, useMusic, usePlayer } from "./musicPlayer";
import { Settings, useSettings } from "./settings";
import { playSwitchSound, playSound } from "./steam";
import { PS5_PALETTE } from "./ps5Palette";

/** The settings the player and viewer are drawn with (the "media" page can take another theme). */
export function useMediaSettings(): Settings {
  return useSettings();
}

/** CSS variables for the shared media screens, from the theme's skin. */
export function mediaVars(_s: Settings): CSSProperties {
  const k = PS5_PALETTE;
  return {
    "--m-bg": k.bg,
    "--m-panel": k.panel,
    "--m-text": k.text,
    "--m-sub": k.sub,
    "--m-accent": k.accent,
    "--m-accent-text": k.accentText,
    "--m-radius": `${k.radius}px`,
    "--m-font": k.font ?? '"Segoe UI", "Motiva Sans", Arial, sans-serif',
  } as CSSProperties;
}

export const MEDIA_CSS = `
.dht-media{position:absolute;inset:0;z-index:80;background:var(--m-bg);color:var(--m-text);font-family:var(--m-font);overflow:hidden}
.dht-media *{box-sizing:border-box}
.dht-media-head{position:absolute;left:56px;right:56px;top:30px;display:flex;align-items:center;gap:18px;height:52px}
.dht-media-title{font-size:30px;font-weight:300;margin:0;white-space:nowrap}
.dht-media-tabs{display:flex;gap:10px;margin-left:18px}
.dht-media-tabs button{font:inherit;font-size:18px;padding:7px 18px;border-radius:var(--m-radius);border:1px solid transparent;background:var(--m-panel);color:var(--m-text);cursor:pointer}
.dht-media-tabs button[aria-current=true]{background:var(--m-accent);color:var(--m-accent-text)}
.dht-media-hints{position:absolute;left:56px;right:56px;bottom:22px;font-size:15px;color:var(--m-sub);display:flex;gap:22px;flex-wrap:wrap}
.dht-media-panel{background:var(--m-panel);border-radius:var(--m-radius)}
.dht-media-row{display:flex;align-items:center;gap:14px;width:100%;min-height:54px;padding:8px 16px;border:0;border-radius:var(--m-radius);background:transparent;color:var(--m-text);font:inherit;font-size:19px;text-align:left;cursor:pointer}
.dht-media-row small{display:block;font-size:14px;color:var(--m-sub);margin-top:2px}
.dht-media-row[data-on=true]{background:var(--m-accent);color:var(--m-accent-text)}
.dht-media-row[data-on=true] small{color:inherit;opacity:.8}
.dht-media-row[data-playing=true]>.dht-media-eq{opacity:1}
.dht-media-eq{opacity:0;margin-left:auto;display:flex;gap:2px;align-items:flex-end;height:16px}
.dht-media-eq i{width:3px;background:currentColor;animation:dhtEq .9s ease-in-out infinite alternate}
.dht-media-eq i:nth-child(2){animation-delay:-.3s}.dht-media-eq i:nth-child(3){animation-delay:-.6s}
.dht-media-eq[data-paused=true] i{animation:none;height:4px}
@keyframes dhtEq{from{height:3px}to{height:16px}}
.dht-media-bar{position:relative;height:6px;border-radius:3px;background:color-mix(in srgb,var(--m-text) 22%,transparent);overflow:hidden;cursor:pointer}
.dht-media-bar>div{position:absolute;left:0;top:0;bottom:0;background:var(--m-text);border-radius:3px}
.dht-media-cover{background:color-mix(in srgb,var(--m-text) 12%,transparent);border-radius:var(--m-radius);display:grid;place-items:center;overflow:hidden;flex-shrink:0}
.dht-media-cover img{width:100%;height:100%;object-fit:cover}
.dht-media-ctl{display:flex;gap:10px;align-items:center}
.dht-media-ctl button{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;border:1px solid color-mix(in srgb,var(--m-text) 30%,transparent);background:transparent;color:var(--m-text);cursor:pointer;font:inherit;font-size:13px}
.dht-media-ctl button[data-on=true]{background:var(--m-accent);color:var(--m-accent-text)}
.dht-media-ctl button.dht-media-big{width:58px;height:58px}
.dht-media-ctl button.dht-media-xf{width:auto;min-width:46px;padding:0 12px;border-radius:23px;font-size:12px;line-height:1.1;white-space:nowrap}
.dht-media-ctl button.dht-media-xf small{display:block;font-size:10px;opacity:.75}
.dht-media-status{display:flex;gap:10px;font-size:13px;color:var(--m-sub);margin-top:4px;min-height:17px}
.dht-media-status b{font-weight:600;color:var(--m-text)}
.dht-media-status[data-error=true]{color:#ff8a80}
.dht-media-tile{position:absolute;overflow:hidden;border-radius:var(--m-radius);background:var(--m-panel);transition:transform 140ms}
.dht-media-tile img{width:100%;height:100%;object-fit:cover}
.dht-media-tile span{position:absolute;right:8px;bottom:6px;padding:2px 7px;font-size:13px;border-radius:4px;background:#000a;color:#fff}
.dht-media-info{position:absolute;left:0;right:0;bottom:0;padding:44px 48px 24px;color:var(--m-text);background:linear-gradient(180deg,transparent,color-mix(in srgb,var(--m-panel) 92%,#000) 60%);transition:opacity 600ms}
.dht-media[data-theme=ps5] .dht-media-info{background:transparent;isolation:isolate;overflow:hidden}
.dht-media[data-theme=ps5] .dht-media-info:before{content:"";position:absolute;z-index:0;inset:0;pointer-events:none;background:rgba(8,15,35,.52);backdrop-filter:blur(18px) saturate(1.12);-webkit-backdrop-filter:blur(18px) saturate(1.12);-webkit-mask-image:linear-gradient(to top,#000 0%,#000 30%,transparent 100%);mask-image:linear-gradient(to top,#000 0%,#000 30%,transparent 100%)}
.cgs-media-full-loader{position:absolute;inset:0;z-index:2;display:grid;place-items:center;background:rgba(5,10,23,.12);pointer-events:none}
.cgs-media-full-loader>div{display:flex;flex-direction:column;align-items:center;gap:12px;padding:18px 22px;border:1px solid rgba(255,255,255,.18);border-radius:12px;background:rgba(8,15,35,.68);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:#fff;font-size:15px;font-weight:600;text-shadow:0 1px 4px #000}
.cgs-media-full-spinner{width:34px;height:34px;border:3px solid rgba(255,255,255,.32);border-top-color:#fff;border-radius:50%;animation:cgs-media-spin .8s linear infinite}
@keyframes cgs-media-spin{to{transform:rotate(360deg)}}
.dht-media-mini{position:absolute;right:26px;bottom:26px;z-index:60;display:flex;align-items:center;gap:12px;padding:8px 14px 8px 8px;min-width:300px;max-width:440px;border-radius:var(--m-radius);background:var(--m-panel);color:var(--m-text);font-family:var(--m-font);box-shadow:0 8px 26px #0007;cursor:pointer;backdrop-filter:blur(12px)}
.dht-media-mini b{display:block;font-size:16px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dht-media-mini small{display:block;font-size:13px;color:var(--m-sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dht-media-mini .dht-media-bar{height:3px;margin-top:6px}
/* console touches */
.cgs-ps5-media-hint{display:inline-flex;align-items:center;gap:7px;white-space:nowrap}
.cgs-ps5-media-keys{display:inline-flex;align-items:center;gap:4px}
button.cgs-ps5-media-hint{border:0;padding:0;background:none;color:inherit;font:inherit;cursor:pointer}
button.cgs-ps5-media-hint:focus-visible{outline:2px solid #fff;outline-offset:4px}
.cgs-ps5-media-label{font-size:13px;font-weight:600;text-shadow:0 1px 3px #000}
@keyframes cgs-ps5-achievement-lights{0%{opacity:.38;transform:rotate(-1.8deg) scale(1)}50%{opacity:.72;transform:rotate(.7deg) scale(1.02)}100%{opacity:.46;transform:rotate(2deg) scale(1.04)}}
@keyframes cgs-ps5-achievement-ray{from{transform:rotate(-2deg) translate3d(-1%,0,0);opacity:.2}to{transform:rotate(2deg) translate3d(4%,2%,0);opacity:.48}}
.dht-media[data-theme=ps5] .dht-media-title{font-weight:200}
`;

/** The shared frame: background, title, optional tabs and the button hints, in the theme's look. */
function MediaFrame({ s, title, children, hints }: {
  s: Settings;
  title: ReactNode;
  children: ReactNode;
  hints?: (string | { keys: ControllerButton[]; label: string; run?: () => void })[];
}) {
  return (
    <div className="dht-media" data-theme={s.theme} style={mediaVars(s)}>
      <style>{MEDIA_CSS}</style>
        <Stage background="transparent">
          <header className="dht-media-head">
            <h1 className="dht-media-title">{title}</h1>
          </header>
          {children}
          {hints && <div className={`dht-media-hints${s.theme === "ps5" ? " cgs-ps5-media-controls" : ""}`}>{hints.map((hint, index) => {
            if (typeof hint !== "string") {
              const content = <><span className="cgs-ps5-media-keys">{hint.keys.map((key) => <ControllerGlyph key={key} button={key} size={25} fallback={key === "SELECT" ? "F10" : undefined} />)}</span><span className="cgs-ps5-media-label">{hint.label}</span></>;
              return hint.run
                ? <button type="button" className="cgs-ps5-media-hint" key={hint.label} aria-keyshortcuts="F10" onClick={hint.run}>{content}</button>
                : <span className="cgs-ps5-media-hint" key={hint.label}>{content}</span>;
            }
            return <span key={index}>{hint}</span>;
          })}</div>}
        </Stage>
    </div>
  );
}

function Eq({ paused }: { paused: boolean }) {
  return <span className="dht-media-eq" data-paused={paused} aria-hidden><i /><i /><i /></span>;
}

function Cover({ src, size }: { src?: string; size: number }) {
  const [bad, setBad] = useState(false);
  return <div className="dht-media-cover" style={{ width: size, height: size }}>{src && !bad ? <img src={src} alt="" onError={() => setBad(true)} /> : <Icon name="music" size={size * 0.45} />}</div>;
}

/** The crossfade steps a button / L2 R2 go through (every second from 1 to 12 is in the Y menu's "Music playback"). */
const XF_STEPS = [0, 2, 4, 6, 8, 10, CROSSFADE_MAX];
function nextCrossfade(cur: number, d: 1 | -1): number {
  const i = XF_STEPS.findIndex((v) => v >= cur);
  const at = i < 0 ? XF_STEPS.length - 1 : XF_STEPS[i] === cur ? i : d > 0 ? i - 1 : i;
  return XF_STEPS[(at + d + XF_STEPS.length) % XF_STEPS.length];
}

/** Where the player screen was left, so it reopens there (in any theme). */
const where = { album: 0, track: 0, zone: "albums" as "albums" | "tracks" };

// ───────────── the music player screen ─────────────
export function MusicPlayerView({ onClose }: { onClose: () => void }) {
  const s = useMediaSettings();
  const albums = useMusic();
  const p = usePlayer();
  const list: MusicAlbum[] = albums ?? [];
  const playingAlbum = p.album ? list.findIndex((a) => a.id === p.album!.id) : -1;
  const [album, setAlbum] = useState(() => (playingAlbum >= 0 && where.zone === "albums" ? playingAlbum : where.album));
  const [track, setTrack] = useState(where.track);
  const [zone, setZone] = useState(where.zone);
  const al = list[Math.min(album, Math.max(0, list.length - 1))];
  useEffect(() => { where.album = album; where.track = track; where.zone = zone; }, [album, track, zone]);
  const albumsRef = useRef<HTMLDivElement>(null), tracksRef = useRef<HTMLDivElement>(null);
  useEffect(() => { albumsRef.current?.querySelector("[data-on=true]")?.scrollIntoView({ block: "nearest" }); }, [album]);
  useEffect(() => { tracksRef.current?.querySelector("[data-on=true]")?.scrollIntoView({ block: "nearest" }); }, [track, album, zone]);
  const isPlaying = (a: MusicAlbum | undefined, i: number) => !!a && p.album?.id === a.id && p.index === i;
  const start = (a: MusicAlbum, i: number) => {
    if (isPlaying(a, i)) musicPlayer.toggle();
    else { musicPlayer.play(a, i); musicPlayer.show(false); }
  };
  const toggleShuffle = () => {
    const next = !musicPlayer.state().shuffle;
    musicPlayer.setShuffle(next);
    playSwitchSound(next);
  };
  const cycleRepeat = () => {
    const before = musicPlayer.state().repeat !== "off";
    musicPlayer.cycleRepeat();
    const after = musicPlayer.state().repeat !== "off";
    if (before !== after) playSwitchSound(after);
    else playSound("select");
  };
  const live = useRef({ album, track, zone, al, n: list.length });
  live.current = { album, track, zone, al, n: list.length };
  useEffect(() => pushModalInput((e: Press) => {
    const c = live.current;
    const move = (d: number) => {
      if (c.zone === "albums") { const nx = Math.max(0, Math.min(c.n - 1, c.album + d)); if (nx !== c.album) { setAlbum(nx); setTrack(0); playSound("move"); } }
      else { const nx = Math.max(0, Math.min((c.al?.tracks.length ?? 1) - 1, c.track + d)); if (nx !== c.track) { setTrack(nx); playSound("move"); } }
    };
    switch (e.btn) {
      case "up": move(-1); break;
      case "down": move(1); break;
      case "right": if (c.zone === "albums" && c.al) { setZone("tracks"); playSound("move"); } else musicPlayer.seek(10); break;
      case "left": if (c.zone === "tracks") { setZone("albums"); playSound("move"); } break;
      case "a":
        if (c.zone === "albums" && c.al) { setZone("tracks"); playSound("select"); }
        else if (c.al) { start(c.al, c.track); playSound("select"); }
        break;
      case "x": toggleShuffle(); break;
      case "y": cycleRepeat(); break;
      case "l2": case "r2": musicPlayer.setCrossfade(nextCrossfade(musicPlayer.state().crossfade, e.btn === "r2" ? 1 : -1)); playSound("select"); break;
      case "l1": musicPlayer.prev(); break;
      case "r1": musicPlayer.next(); break;
      case "menu": musicPlayer.stop(); break;
      case "b": playSound("back"); onClose(); break;
      default: break; // everything else is swallowed while open
    }
    return true;
  }), []);
  const cur = p.album?.tracks[p.index];
  const pct = p.duration ? Math.min(100, (p.time / p.duration) * 100) : 0;
  const seekAt = (ev: RMouseEvent<HTMLDivElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    if (p.duration) musicPlayer.seek((ev.clientX - r.left) / r.width * p.duration - p.time);
  };
  return (
    <MediaFrame s={s} title="Music" hints={[
      { keys: ["A"], label: "Play / Pause" },
      { keys: ["L1", "R1"], label: "Track" },
      { keys: ["X"], label: "Shuffle" },
      { keys: ["Y"], label: "Repeat" },
      { keys: ["L2", "R2"], label: "Crossfade" },
      { keys: ["MENU"], label: "Stop" },
      { keys: ["B"], label: "Close · music keeps playing" },
    ]}>
      <div ref={albumsRef} className="dht-media-panel" style={{ position: "absolute", left: 56, top: 100, width: 400, bottom: 210, overflowY: "auto", padding: 8 }}>
        {albums === null && <div style={{ padding: 16, opacity: 0.7 }}>Looking for music…</div>}
        {albums !== null && !list.length && <div style={{ padding: 16, opacity: 0.8, lineHeight: 1.4 }}>No music yet. Steam soundtracks and music in your Music folder or on an SD card show up here.</div>}
        {list.map((a, i) => (
          <button key={a.id} className="dht-media-row" data-on={i === album && zone === "albums"} data-playing={p.album?.id === a.id} onClick={() => { setAlbum(i); setTrack(0); setZone("tracks"); }} style={i === album && zone !== "albums" ? { outline: "1px solid var(--m-sub)" } : undefined}>
            <Cover src={a.cover} size={40} />
            <span style={{ minWidth: 0, overflow: "hidden" }}><span style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.name}</span><small>{[a.artist, `${a.tracks.length} track${a.tracks.length === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</small></span>
            <Eq paused={!p.playing} />
          </button>
        ))}
      </div>
      <div ref={tracksRef} className="dht-media-panel" style={{ position: "absolute", left: 476, right: 56, top: 100, bottom: 210, overflowY: "auto", padding: 8 }}>
        {al?.tracks.map((t, i) => (
          <button key={t.id} className="dht-media-row" data-on={zone === "tracks" && i === track} data-playing={isPlaying(al, i)} onClick={() => { setZone("tracks"); setTrack(i); start(al, i); }}>
            <span style={{ width: 30, textAlign: "right", opacity: 0.6, fontSize: 15 }}>{i + 1}</span>
            <span style={{ minWidth: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{t.title}</span>
            <Eq paused={!p.playing} />
          </button>
        ))}
      </div>
      <div className="dht-media-panel" style={{ position: "absolute", left: 56, right: 56, bottom: 62, height: 130, display: "flex", alignItems: "center", gap: 22, padding: "0 22px" }}>
        <Cover src={p.album?.cover} size={96} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 22, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{cur?.title ?? "Nothing playing"}</div>
          <div style={{ fontSize: 15, color: "var(--m-sub)", marginTop: 3 }}>{p.album ? [p.album.name, p.album.artist].filter(Boolean).join(" · ") : "Pick an album and a track"}</div>
          <div className="dht-media-status" data-error={!!p.error}>
            {p.error ? <span>{p.error}</span> : <>
              {p.shuffle && <span><b>⤨</b> Shuffle</span>}
              {p.repeat !== "off" && <span><b>{p.repeat === "one" ? "↻1" : "↻"}</b> Repeat {REPEAT_NAMES[p.repeat].toLowerCase()}</span>}
              {p.crossfade > 0 && <span><b>⇌</b> {p.fading ? "Crossfading" : `Crossfade ${p.crossfade} s`}</span>}
            </>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12, fontSize: 14 }}>
            <span>{fmtClock(p.time)}</span>
            <div className="dht-media-bar" style={{ flex: 1 }} onClick={seekAt}><div style={{ width: `${pct}%` }} /></div>
            <span>{fmtClock(p.duration)}</span>
          </div>
        </div>
        <div className="dht-media-ctl">
          <button aria-label="Shuffle" data-on={p.shuffle} onClick={toggleShuffle}>⤨</button>
          <button aria-label="Previous" onClick={() => musicPlayer.prev()}>⏮</button>
          <button className="dht-media-big" aria-label={p.playing ? "Pause" : "Play"} onClick={() => (p.album ? musicPlayer.toggle() : al && start(al, 0))}>{p.playing ? "❚❚" : "▶"}</button>
          <button aria-label="Next" onClick={() => musicPlayer.next()}>⏭</button>
          <button aria-label={`Repeat ${p.repeat}`} data-on={p.repeat !== "off"} onClick={cycleRepeat}>{p.repeat === "one" ? "↻1" : "↻"}</button>
          <button className="dht-media-xf" aria-label={`Crossfade ${crossfadeName(p.crossfade)}`} data-on={p.crossfade > 0} onClick={() => musicPlayer.setCrossfade(nextCrossfade(p.crossfade, 1))}>⇌ {p.crossfade ? `${p.crossfade} s` : "Off"}<small>Crossfade</small></button>
        </div>
      </div>
    </MediaFrame>
  );
}

/** The small "now playing" card on the home of every theme while the shared player has music. */
export function NowPlayingMini({ onOpen }: { onOpen: () => void }) {
  const s = useMediaSettings();
  const p = usePlayer();
  if (!p.album) return null;
  const t = p.album.tracks[p.index];
  return (
    <div className="dht-media-mini" data-theme={s.theme} style={mediaVars(s)} onClick={onOpen} role="button" aria-label="Open the music player">
      <style>{MEDIA_CSS}</style>
      <Cover src={p.album.cover} size={52} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{t?.title ?? p.album.name}</b>
        <small>{p.playing ? "Now playing" : "Paused"} · {p.album.name}</small>
        <div className="dht-media-bar"><div style={{ width: `${p.duration ? Math.min(100, (p.time / p.duration) * 100) : 0}%` }} /></div>
      </div>
      <button aria-label={p.playing ? "Pause" : "Play"} onClick={(e) => { e.stopPropagation(); musicPlayer.toggle(); }} style={{ background: "none", border: 0, color: "inherit", fontSize: 18, cursor: "pointer" }}>{p.playing ? "❚❚" : "▶"}</button>
    </div>
  );
}

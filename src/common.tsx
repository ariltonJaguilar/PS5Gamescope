// Shared building blocks for the themes: images with fallbacks, a small
// original icon set, an in-theme options menu, and the shared home context.
import { DownloadBar } from "./downloadUi";
import { createContext, CSSProperties, ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Btn, Press } from "./input";
import { Game, Library, listCollectionsForSettings } from "./library";
import { openWithEnterSound, playDialogOpenSound, playDialogSound, playSound, playSwitchSound } from "./steam";
import { getSettings, updateSettings, Settings, ThemeId } from "./settings";
import { essentialItems, themeSettingsItems } from "./themeSettingsMenu";

// ───────────── home context ─────────────
export interface HomeApi {
  lib: Library;
  refreshLibrary: () => void;
  settings: Settings;
  /** Ⓐ on a game, honouring the user's "Ⓐ does" setting. `themeDefault` is the theme's own behaviour. */
  activate: (g: Game, themeDefault: () => void) => void;
  launch: (g: Game) => void;
  details: (g: Game) => void;
  nativeMenu: (g: Game, anchor?: EventTarget) => void;
  showSteamHome: () => void;
  openSettings: () => void;
  openMedia: (appid?: number, index?: number) => void; // screenshot gallery
  playTrailer: (g: Game) => void; // full-screen store trailer
  user: string;
  busy: boolean; // a full-screen overlay (gallery, player) is open
}
export const HomeCtx = createContext<HomeApi | null>(null);
export function useHome(): HomeApi {
  const h = useContext(HomeCtx);
  if (!h) throw new Error("useHome outside HomeCtx");
  return h;
}

// ───────────── images ─────────────
/** <img> that walks through candidate URLs until one loads; shows `fallback` when none do. */
export function Img({
  srcs,
  style,
  className,
  fallback,
  fit = "cover",
  position,
}: {
  srcs: string[];
  style?: CSSProperties;
  className?: string;
  fallback?: ReactNode;
  fit?: "cover" | "contain";
  position?: string;
}) {
  const [i, setI] = useState(0);
  const key = srcs.join("|");
  useEffect(() => setI(0), [key]);
  if (i >= srcs.length) return <>{fallback !== undefined ? fallback : <div className={className} style={{ ...style, background: "linear-gradient(135deg,#2a3346,#151b26)" }} />}</>;
  return (
    <img
      className={className}
      src={srcs[i]}
      draggable={false}
      onError={() => setI((x) => x + 1)}
      style={{ objectFit: fit, objectPosition: position, display: "block", ...style }}
    />
  );
}

/** Placeholder art: the game's initials on a colour derived from its name. */
export function NameArt({ name, style }: { name: string; style?: CSSProperties }) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  const initials = name
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div
      style={{
        background: `linear-gradient(135deg, hsl(${h},55%,42%), hsl(${(h + 40) % 360},60%,22%))`,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: "2em",
        letterSpacing: 1,
        ...style,
      }}
    >
      {initials || "?"}
    </div>
  );
}

/** Game art of a kind, with a name placeholder when Steam has none. */
export function GameArt({
  g,
  kind,
  style,
  position,
  fit,
  logoFallback = null,
}: {
  logoFallback?: ReactNode;
  flat?: boolean;
  g: Game;
  kind: keyof Game["art"];
  style?: CSSProperties;
  position?: string;
  fit?: "cover" | "contain";
}) {
  const srcs = kind === "landscape" ? [...g.art.landscape, ...g.art.portrait] : kind === "portrait" ? [...g.art.portrait, ...g.art.landscape] : g.art[kind];
  const image = <Img srcs={srcs} style={style} position={position} fit={fit} fallback={kind === "logo" ? logoFallback : <NameArt name={g.name} style={style} />} />;
  const bar = kind === "portrait" || kind === "landscape" ? <DownloadBar appid={g.appid} /> : null;
  return <>{image}{bar}</>;
}

// ───────────── icons (original, monochrome, 24×24 grid) ─────────────
export type IconName =
  | "gear"
  | "photo"
  | "music"
  | "video"
  | "game"
  | "globe"
  | "friends"
  | "user"
  | "power"
  | "folder"
  | "store"
  | "download"
  | "library"
  | "search"
  | "bell"
  | "trophy"
  | "palette"
  | "steam"
  | "home"
  | "apps"
  | "info"
  | "play"
  | "dots"
  | "card"
  | "disc"
  | "trash"
  | "clock"
  | "restart"
  | "sound"
  | "back"
  | "cloud"
  | "wifi"
  | "network"
  | "tv"
  | "psn"
  | "plus"
  | "check";

const P: Record<IconName, ReactNode> = {
  check: <path d="m5 12 4.2 4.2L19.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" />,
  plus: <path d="M11 3h2v8h8v2h-8v8h-2v-8H3v-2h8z" />,
  psn:<><circle cx="12" cy="12" r="9" fill="none" strokeWidth="1.8"/><path d="M7 5l3 5H4zM14 5h5v5h-5zM5 14l5 5M5 19l5-5" fill="none" strokeWidth="1.4"/><circle cx="16.5" cy="16.5" r="2.5" fill="none" strokeWidth="1.4"/></>,
  network:<><circle cx="12" cy="12" r="9" fill="none" strokeWidth="1.5"/><path d="M12 3v18M3 12h18M5 6l14 12M5 18L19 6" fill="none" strokeWidth="1.2"/></>,
  tv:<><rect x="2" y="5" width="20" height="14" rx="2" fill="none" strokeWidth="1.8"/><path d="M8 22h8M9 1l3 4 3-4" fill="none" strokeWidth="1.5"/></>,
  cloud: <path d="M7 18.5h10.6a4.1 4.1 0 0 0 .5-8.15A6.1 6.1 0 0 0 6.4 9.1 4.7 4.7 0 0 0 7 18.5z" />,
  wifi: (
    <>
      <path d="M2.6 9.2a13.6 13.6 0 0 1 18.8 0M5.6 12.4a9.3 9.3 0 0 1 12.8 0M8.7 15.5a4.9 4.9 0 0 1 6.6 0" fill="none" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="18.8" r="1.7" />
    </>
  ),
  gear: (
    <path fillRule="evenodd" d="M10 2h4l.72 2.38c.58.2 1.12.51 1.62.9l2.4-.62 2 3.46-1.68 1.86c.1.66.1 1.34 0 2L20.74 13.8l-2 3.46-2.4-.62c-.5.39-1.04.7-1.62.9L14 22h-4l-.72-2.46a7.1 7.1 0 0 1-1.62-.9l-2.4.62-2-3.46L5 11.94a7 7 0 0 1 0-2L3.26 8.08l2-3.46 2.4.62c.5-.39 1.04-.7 1.62-.9L10 2zm2 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
  ),
  trash: <path d="M8 3h8l1 2h4v2H3V5h4zm-3 6h14l-1 12H6zm4 2v8h2v-8zm4 0v8h2v-8z" />,
  photo: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" fill="none" strokeWidth="1.8" />
      <path d="M5 17l5-6 4 4 2-2 3 4z" />
      <circle cx="16.5" cy="9" r="1.6" />
    </>
  ),
  music: <path d="M9 17.5a2.5 2.5 0 11-2-2.45V5l11-2v12.5a2.5 2.5 0 11-2-2.45V7.3L9 8.6z" />,
  video: (
    <>
      <rect x="2.5" y="6" width="13" height="12" rx="2" />
      <path d="M16.5 10l5-3v10l-5-3z" />
    </>
  ),
  game: (
    <path d="M7 8h10a5 5 0 014.9 6l-.6 2.6a2.3 2.3 0 01-4 .9L15.5 15h-7l-1.8 2.5a2.3 2.3 0 01-4-.9L2.1 14A5 5 0 017 8zm0 2.2v1.6H5.4v1.4H7v1.6h1.4v-1.6H10v-1.4H8.4v-1.6zm9.6.4a1 1 0 100 2 1 1 0 000-2zm-2 2a1 1 0 100 2 1 1 0 000-2z" />
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" fill="none" strokeWidth="1.7" />
      <path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" fill="none" strokeWidth="1.5" />
    </>
  ),
  friends: (
    <>
      <circle cx="8.5" cy="8" r="3.3" />
      <circle cx="16.5" cy="9" r="2.7" />
      <path d="M2.5 19c.5-3.6 3-5.6 6-5.6s5.5 2 6 5.6zM14.6 13.7c3.3-.6 6.2 1.2 6.9 5.3h-5.3c-.2-2-.8-3.8-1.6-5.3z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c.7-4.2 4-6.5 8-6.5s7.3 2.3 8 6.5z" />
    </>
  ),
  power: <path d="M11 3h2v9h-2zM7.1 5.6l1.4 1.5A6 6 0 1015.5 7l1.4-1.4A8 8 0 117.1 5.6z" />,
  folder: <path d="M3 6.5A1.5 1.5 0 014.5 5h5l2 2h8A1.5 1.5 0 0121 8.5v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5z" />,
  store: <path d="M5 8h14l-1.2 11.2a1 1 0 01-1 .8H7.2a1 1 0 01-1-.8zm3.5 0a3.5 3.5 0 017 0h-1.8a1.7 1.7 0 00-3.4 0z" />,
  download: <path d="M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16l-5.7-5.7 1.4-1.4 3.3 3.3zM4 18h16v2H4z" />,
  library: <path d="M4 4h3v16H4zm5 0h3v16H9zm5.2.6l2.9-.8 4.2 15.4-2.9.8z" />,
  search: <path d="M10 3a7 7 0 015.6 11.2l5 5-1.4 1.4-5-5A7 7 0 1110 3zm0 2a5 5 0 100 10 5 5 0 000-10z" />,
  bell: <path d="M12 3a6 6 0 016 6v4l2 3H4l2-3V9a6 6 0 016-6zm-2.5 15h5a2.5 2.5 0 01-5 0z" />,
  trophy: <path d="M7 3h10v2h3v2.5A4.5 4.5 0 0116.3 12 5 5 0 0113 14.9V17h3v3H8v-3h3v-2.1A5 5 0 017.7 12 4.5 4.5 0 014 7.5V5h3zm-1 4v.5A2.5 2.5 0 007.2 9.6 9 9 0 017 7zm12 0h-1a9 9 0 01-.2 2.6A2.5 2.5 0 0018 7.5z" />,
  palette: (
    <path d="M12 3a9 9 0 100 18c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.5-1-2.6 0-1 .8-1.7 1.8-1.7H17a4 4 0 004-4C21 6.4 17 3 12 3zM7 13a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm2.5-4a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm5 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" />
  ),
  steam: (
    <>
      <circle cx="12" cy="12" r="9" fill="none" strokeWidth="1.8" />
      <circle cx="15" cy="9.5" r="2.6" fill="none" strokeWidth="1.6" />
      <circle cx="9" cy="15" r="2" />
      <path d="M9 15l6-5.5" strokeWidth="1.6" fill="none" />
    </>
  ),
  home: <path d="M12 3l9 8h-2.5v9h-5v-6h-3v6h-5v-9H3z" />,
  apps: <path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z" />,
  info: <path d="M12 2.5a9.5 9.5 0 110 19 9.5 9.5 0 010-19zM11 10.5v7h2v-7zm1-4a1.3 1.3 0 100 2.6 1.3 1.3 0 000-2.6z" />,
  play: <path d="M7 4l13 8-13 8z" />,
  dots: (
    <>
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </>
  ),
  card: (
    <>
      <path d="M5 2h11l3 3v17H5z" />
      <path d="M8 16h2v4H8zm3 0h2v4h-2zm3 0h2v4h-2z" fill="#000" fillOpacity=".35" />
    </>
  ),
  disc: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="12" r="2.4" fill="#000" fillOpacity=".5" />
    </>
  ),
  clock: <path d="M12 2.5a9.5 9.5 0 110 19 9.5 9.5 0 010-19zm-1 4.5v6l4.6 2.8 1-1.6-3.6-2.2V7z" />,
  restart: <><path d="M21 7V2m0 5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M21 12a9 9 0 1 1-2.64-6.36L21 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>,
  sound: <path d="M3 9h4l5-4v14l-5-4H3zm12.5-1.5a6 6 0 010 9l-1.4-1.4a4 4 0 000-6.2zM18 5a9.5 9.5 0 010 14l-1.4-1.4a7.5 7.5 0 000-11.2z" />,
  back: <path d="M10 5l-7 7 7 7 1.4-1.4L6.8 13H21v-2H6.8l4.6-4.6z" />,
};

export function Icon({ name, size = 24, color = "currentColor", style }: { name: IconName; size?: number; color?: string; style?: CSSProperties }) {
  // a theme's own picture for this spot (icon set or picked by hand, see src/engine/registry.ts)
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke={color} strokeWidth={0} style={{ display: "block", ...style }}>
      {P[name]}
    </svg>
  );
}

/** Battery glyph used by several status bars. */
export function BatteryGlyph({ level, charging, color = "#fff", w = 30 }: { level: number; charging?: boolean; color?: string; w?: number }) {
  const h = w * 0.5;
  const fill = Math.max(0.06, Math.min(1, level));
  return (
    <svg width={w + 3} height={h} viewBox={`0 0 ${w + 3} ${h}`} style={{ display: "block" }}>
      <rect x="1" y="1" width={w - 2} height={h - 2} rx="2.5" fill="none" stroke={color} strokeWidth="1.6" />
      <rect x={w - 0.5} y={h * 0.3} width="3" height={h * 0.4} rx="1" fill={color} />
      <rect x="3.5" y="3.5" width={(w - 7) * fill} height={h - 7} rx="1.2" fill={fill < 0.2 && !charging ? "#ff5a4a" : color} />
      {charging && <path d={`M${w * 0.52} ${h * 0.15}l-${w * 0.14} ${h * 0.4}h${w * 0.1}l-${w * 0.04} ${h * 0.32}l${w * 0.16}-${h * 0.44}h-${w * 0.1}z`} fill="#000" fillOpacity=".7" />}
    </svg>
  );
}

// ───────────── in-theme options menu ─────────────
export interface MenuItem {
  label: string;
  action?: () => void; // runs and closes the menu
  sub?: () => MenuItem[]; // opens a nested menu
  checked?: boolean;
  disabled?: boolean;
  dialogOutcome?: "confirm" | "cancel";
  switchState?: () => boolean;
  keepOpen?: boolean; // run action without closing
}
export interface MenuLevel {
  title?: string;
  items: MenuItem[];
  sel: number;
}

export function collectionMenu(theme: ThemeId): MenuItem {
    const choice = () => getSettings().themeCollections?.[theme] ?? { source: getSettings().source };
    const choose = (source: string, ids?: string[]) => updateSettings(s => ({ themeCollections: { ...s.themeCollections, [theme]: { source, ids } } }));
    return { label: "Collections", sub: () => {
      const collections = listCollectionsForSettings();
      return [
        { label: "Installed games", checked: choice().source === "installed", action: () => choose("installed") },
        { label: "All games", checked: choice().source === "all", action: () => choose("all") },
        ...collections.map(c => ({ label: `${c.name} (${c.count})`, checked: choice().source === `col:${c.id}`, action: () => choose(`col:${c.id}`) })),
        { label: "Choose multiple collections", disabled: !collections.length, sub: () => [
          ...collections.map(c => ({ label: c.name, get checked() { return choice().source === "collections" && !!choice().ids?.includes(c.id); }, keepOpen: true, action: () => {
            const current = choice();
            const ids = current.source === "collections" ? current.ids ?? [] : current.source.startsWith("col:") ? [current.source.slice(4)] : [];
            choose("collections", ids.includes(c.id) ? ids.filter(id => id !== c.id) : [...ids, c.id]);
          } })),
          { label: "Done", action: () => {} },
        ] },
        ...(!collections.length ? [{ label: "Create collections in your Steam Library", disabled: true }] : []),
      ];
    } };
}

/** Combine contextual actions with the PS5Gamescope shortcuts and settings. */
export function optionsMenu(items: MenuItem[]): MenuItem[] {
  const steamHome = items.find((item) => /^(?:home|steam home|início)$/i.test(item.label));
  const own = items.filter((item) => item !== steamHome && !/^(?:home screen settings|configurações da tela inicial)$/i.test(item.label));
  return [...own, ...essentialItems(steamHome ? [{ ...steamHome, label: "Steam Home" }] : []), ...themeSettingsItems()];
}

/** State machine for the theme's own options menu (△ / Y). Each theme draws it in its own style. */
export function useMenu() {
  const [stack, setStack] = useState<MenuLevel[]>([]);
  const ref = useRef(stack);
  ref.current = stack;
  /** page: a settings picker inside the theme's own interface (Presets, Clock, Audio…) — it shows only
   *  its own entries, not the context menu's shared extras (icon size, Hub, Delete theme…). */
  const open = (items: MenuItem[], title?: string, opts?: { page?: boolean }) => {
    if (opts?.page) {
      const first = Math.max(0, items.findIndex((i) => !i.disabled));
      setStack([{ items, title, sel: first }]);
      if (items.some((item) => item.dialogOutcome)) playDialogOpenSound();
      else playSound("menu");
      return;
    }
    items = optionsMenu(items);
    const first = Math.max(0, items.findIndex((i) => !i.disabled));
    setStack([{ items, title, sel: first }]);
    if (items.some((item) => item.dialogOutcome)) playDialogOpenSound();
    else playSound("menu");
  };
  const close = () => {
    if (ref.current[ref.current.length - 1]?.items.some((item) => item.dialogOutcome)) playDialogSound("dismiss");
    setStack([]);
  };
  const handle = (p: Press): boolean => {
    const st = ref.current;
    if (!st.length) return false;
    const top = st[st.length - 1];
    const n = top.items.length;
    const move = (d: number) => {
      let i = top.sel;
      for (let k = 0; k < n; k++) {
        i = (i + d + n) % n;
        if (!top.items[i].disabled) break;
      }
      if (i !== top.sel) playSound("move");
      setStack([...st.slice(0, -1), { ...top, sel: i }]);
    };
    const b: Btn = p.btn;
    if (b === "up") move(-1);
    else if (b === "down") move(1);
    else if (b === "a" || (b === "right" && top.items[top.sel]?.sub)) {
      const it = top.items[top.sel];
      if (!it || it.disabled) return true;
      if (it.sub) {
        const items = it.sub();
        setStack([...st, { title: it.label, items, sel: Math.max(0, items.findIndex((x) => x.checked)) }]);
        if (items.some((item) => item.dialogOutcome)) playDialogOpenSound();
        else openWithEnterSound(() => playSound("select"));
      } else {
        const readSwitch = it.switchState ?? (it.keepOpen && it.checked !== undefined ? () => !!it.checked : undefined);
        const before = readSwitch?.();
        const run = () => {
          if (it.dialogOutcome) playDialogSound(it.dialogOutcome);
          else if (!readSwitch) playSound("select");
          if (!it.keepOpen) setStack([]);
          it.action?.();
        };
        if (it.action && !it.dialogOutcome && !readSwitch && it.checked === undefined && !it.keepOpen) openWithEnterSound(run);
        else run();
        if (readSwitch) {
          const after = readSwitch();
          if (after !== before) playSwitchSound(after);
        }
      }
    } else if (b === "b" || b === "y" || b === "left") {
      if (b === "left" && st.length === 1) return true;
      setStack(st.slice(0, -1));
      if (top.items.some((item) => item.dialogOutcome)) playDialogSound("dismiss");
      else playSound(b === "b" && getSettings().theme === "ps5" ? "back" : "close");
    }
    return true; // an open menu swallows everything
  };
  /** Touch: tap an item = select + activate it. */
  const clickItem = (i: number) => {
    const st = ref.current;
    if (!st.length) return;
    const top = st[st.length - 1];
    setStack([...st.slice(0, -1), { ...top, sel: i }]);
    ref.current = [...st.slice(0, -1), { ...top, sel: i }];
    handle({ btn: "a", repeat: false });
  };
  return { stack, isOpen: stack.length > 0, open, close, handle, clickItem };
}
export type MenuState = ReturnType<typeof useMenu>;

export function MenuView({ menu }: { menu: MenuState }) {
  const panel = useRef<HTMLDivElement>(null);
  const selected = menu.stack[menu.stack.length - 1]?.sel;
  useEffect(() => { panel.current?.querySelector("[data-selected=true]")?.scrollIntoView({block:"nearest"}); }, [selected, menu.stack.length]);
  if (!menu.isOpen) return null;
  const top = menu.stack[menu.stack.length - 1];
  const st: { panel: CSSProperties; item: (selected: boolean, disabled?: boolean) => CSSProperties; title: CSSProperties } = {
      panel: { position: "absolute", right: 60, bottom: 90, minWidth: 380, background: "rgba(30,32,38,0.96)", borderRadius: 16, padding: "10px 0", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" },
      item: (s, d) => ({ color: d ? "#666" : s ? "#000" : "#eee", fontSize: 21, padding: "13px 26px", margin: "0 8px", borderRadius: 10, background: s ? "#fff" : "none" }),
      title: { color: "#999", fontSize: 15, padding: "6px 26px 8px" },
  };
  return (
    <div className="dht-menu-backdrop" aria-hidden={!menu.isOpen} onClick={(e) => e.target === e.currentTarget && menu.handle({ btn: "b", repeat: false })} style={{ position: "absolute", inset: 0, zIndex: 50, pointerEvents:menu.isOpen?"auto":"none", background: "rgba(0,0,0,0.25)" }}>
      <div className="dht-menu dht-menu--ps5" ref={panel} style={{ ...st.panel, maxHeight: "82%", overflowY: "auto", boxSizing: "border-box" }}>
        {top.title && <div style={st.title}>{top.title}</div>}
        {top.items.map((it, i) => (
          <div key={i} className="dht-menu-item" data-selected={i === top.sel} onClick={() => menu.clickItem(i)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, ...st.item(i === top.sel, it.disabled) }}>
            <span>{it.label}</span>
            <span style={{ opacity: 0.8 }}>{it.checked ? "✓" : it.sub ? "›" : ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Interval-driven animation clock (seconds), paused when `on` is false. */
const memory = new Map<string, any>();
export function useRemembered<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, setV] = useState<T>(() => (memory.has(key) ? memory.get(key) : initial));
  const set = (x: T | ((p: T) => T)) =>
    setV((prev) => {
      const nv = typeof x === "function" ? (x as (p: T) => T)(prev) : x;
      memory.set(key, nv);
      return nv;
    });
  return [v, set];
}

import { keyboardClasses, steamDocuments } from "./keyboardSkins";
import { tintOf } from "./color";
// Small bridges to Steam's own UI: sounds, the native game menu, the top
// bar, battery and user info. None of this is public API, so all of it is
// defensive and every DOM change is undone on teardown.
import { findClassModule, Navigation, showContextMenu } from "@decky/ui";
import { callable } from "@decky/api";
import { createElement, useEffect, useRef, useState } from "react";
import { getUiDocument } from "./cssvars";
import { getSettings, ThemeId } from "./settings";
import { holdOtherMusic } from "./otherPlugins";

declare const SteamClient: any;

// ───────────── backend calls ─────────────
export interface SoundPack {
  name: string;
  folder: string; // relative to ~/homebrew/sounds
  files: string[];
  mappings: Record<string, string[]>;
  ignore: string[];
  music: boolean;
  author: string;
  /** Packs that belong to a data theme are served from the theme's folder. */
  base?: string;
}
const PS5_FOCUS_SOUND_PACK = "PS5Gamescope Focus";
const PS5_FOCUS_SOUND_FILE = "ps5-focus.wav";
const PS5_HOME_MUSIC_PACK = "PS5Gamescope Home";

const backendPacks = callable<[], SoundPack[]>("list_sound_packs");
const backendWallpapers = callable<[], { dir: string; files: string[] }>("list_wallpapers");
const backendWallpaper = callable<[name: string], string | null>("get_wallpaper");
const backendPowerAction = callable<[action: string], boolean>("power_action");

export async function runPowerAction(action: "suspend" | "poweroff" | "reboot" | "desktop"): Promise<boolean> {
  try { return !!(await backendPowerAction(action)); }
  catch (error) { console.error("[PS5Gamescope] power action failed", action, error); return false; }
}

let packs: SoundPack[] = [];
let packsLoaded = false;
export async function refreshPacks(): Promise<SoundPack[]> {
  try {
    packs = (await backendPacks()) ?? [];
  } catch {
    packs = [];
  }
  packsLoaded = true;
  if (getSettings().theme === "ps5") void preloadPs5FocusSound();
  return packs;
}
export const getPacks = () => packs;
export const packsReady = () => packsLoaded;

export async function listWallpapers() {
  try {
    return (await backendWallpapers()) ?? { dir: "", files: [] };
  } catch {
    return { dir: "", files: [] };
  }
}

const wallCache = new Map<string, string | null>();
let wallpaperOverride: ((name: string) => string | null) | null = null;
export function setWallpaperOverride(f: typeof wallpaperOverride) {
  wallpaperOverride = f;
}
/** Data URL of a wallpapers-folder picture (cached), or null. */
export async function loadWallpaper(name: string): Promise<string | null> {
  if (!name) return null;
  if (wallpaperOverride) return wallpaperOverride(name);
  const key = `@wp/${name}`;
  if (wallCache.has(key)) return wallCache.get(key)!;
  const u = (await backendWallpaper(name).catch(() => null)) ?? null;
  wallCache.set(key, u);
  return u;
}
/** Picture a theme uses when none is chosen (if that file is in the wallpapers folder). */
/** The one background of the look on screen (presets v2: the preset's Background choice, from any installed source;
 *  else a wallpapers-folder picture chosen before v2; else the theme's own or the look's default picture), with game
 *  art, brightness and colour applied. null = the look draws its own background. */
export function useWallpaper(theme: ThemeId): string | null {
  const chosen = getSettings().wallpapers[theme];
  const ref = chosen || "";
  const [state, setState] = useState<{ ref: string; url: string | null }>({ ref, url: ref ? wallCache.get(ref) ?? null : null });
  useEffect(() => {
    if (!ref) return setState({ ref, url: null });
    if (wallCache.has(ref)) return setState({ ref, url: wallCache.get(ref)! });
    let alive = true;
    loadWallpaper(ref)
      .then((u) => {
        wallCache.set(ref, u ?? null);
        if (alive) setState({ ref, url: u ?? null });
      })
      .catch(() => alive && setState({ ref, url: null }));
    return () => {
      alive = false;
    };
  }, [ref]);
  const raw = state.ref === ref ? state.url : null;
  return useDimmed(raw, getSettings().bgBrightness, tintOf(getSettings()));
}

/** Recolours what's drawn to the colour's hue, keeping its light and shade (the PSP tints its background the same way). */
export function tintCanvas(g: CanvasRenderingContext2D, w: number, h: number, tint: string, strength = 0.75) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "color";
  g.globalAlpha = strength;
  g.fillStyle = tint;
  g.fillRect(0, 0, w, h);
  g.restore();
}

// Standard options → Background brightness: the picture itself is darkened, so every
// theme that draws a wallpaper honours it without code of its own.
const dimCache = new Map<string, string>();
function useDimmed(src: string | null, pct: number, tint?: string): string | null {
  const key = src && (pct < 100 || tint) ? `${pct}|${tint ?? ""}|${src}` : "";
  const [out, setOut] = useState<string | null>(key ? dimCache.get(key) ?? null : src);
  useEffect(() => {
    if (!key || !src) return setOut(src);
    const hit = dimCache.get(key);
    if (hit) return setOut(hit);
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const g = c.getContext("2d")!;
        g.drawImage(img, 0, 0);
        if (tint) tintCanvas(g, c.width, c.height, tint);
        g.fillStyle = `rgba(0,0,0,${(100 - pct) / 100})`;
        g.fillRect(0, 0, c.width, c.height);
        const url = c.toDataURL("image/jpeg", 0.9);
        if (dimCache.size > 12) dimCache.delete(dimCache.keys().next().value!);
        dimCache.set(key, url);
        if (alive) setOut(url);
      } catch {
        if (alive) setOut(src); // a picture the browser won't let us read: shown as it is
      }
    };
    img.onerror = () => alive && setOut(src);
    img.src = src;
    return () => {
      alive = false;
    };
  }, [key, src]);
  return key ? out ?? src : src;
}
// ───────────── sounds ─────────────
// Each theme uses an AudioLoader pack: the one picked in Quick Access, or
// automatically the installed pack whose name matches the console (e.g.
// "PSP Sounds" for PSP). Pack files are streamed by the plugin's own local
// server and played with Web Audio; anything a pack lacks (or any failure)
// falls back to Steam's own UI sounds, so a theme is never silent.
export const SOUND_FILES = {
  move: "deck_ui_navigation.wav",
  tile: "deck_ui_tile_scroll.wav",
  select: "deck_ui_default_activation.wav",
  open: "deck_ui_into_game_detail.wav",
  back: "deck_ui_out_of_game_detail.wav",
  launch: "deck_ui_launch_game.wav",
  tab: "deck_ui_tab_transition_01.wav",
  end: "deck_ui_bumper_end_02.wav",
  menu: "deck_ui_show_modal.wav",
  close: "deck_ui_hide_modal.wav",
  toggle: "deck_ui_switch_toggle_on.wav",
  // Steam's own notification cues; a pack can map several files to each (the iiSU pack does). Played only from a pack: Steam
  // plays its own sound when the pack has none, so there is no fallback (see playNoticeSound).
  friendOnline: "ui_steam_smoother_friend_online.m4a",
  friendJoin: "ui_steam_smoother_friend_join.m4a",
  message: "ui_steam_message_old_smooth.m4a",
  // the PSP's own confirm / cancel sounds of the Game, Music and Photo areas (from a theme's sound pack);
  // without them the usual select / back sounds play
  gameSelect: "dht_game_decide.wav",
  gameBack: "dht_game_cancel.wav",
  musicSelect: "dht_music_decide.wav",
  musicBack: "dht_music_cancel.wav",
  photoSelect: "dht_photo_decide.wav",
  photoBack: "dht_photo_cancel.wav",
} as const;
export type SoundKind = keyof typeof SOUND_FILES;
let previewSound: ((k: SoundKind, variation?: number) => void) | null = null;
export function setPreviewSound(f: typeof previewSound) {
  previewSound = f;
}

/**
 * Packs to look for, per theme (first matching group wins) and the store name
 * to suggest. Xbox 360 presets have their own entries ("x360:blades" …).
 */
const PS5_PACK_NAMES = [/(^|[^a-z0-9])ps5(?!\s*_?\s*plus)/i, /playstation\s*5/i, /ps5/i];
export type PackKind = "sfx" | "music";
/** How many of the UI sounds this theme uses a pack replaces. */
export function sfxCoverage(p: SoundPack): number {
  return Object.values(SOUND_FILES).filter((f) => !f.startsWith("dht_") && !f.startsWith("ui_steam_") && packFile(p, f)).length;
}
export function autoPack(_theme: ThemeId, kind: PackKind = "sfx"): SoundPack | null {
  for (const re of PS5_PACK_NAMES) {
    const hits = packs.filter((p) => (re.test(p.name) || re.test(p.folder)));
    if (kind === "music") {
      const m = hits.find((p) => !!musicFile(p));
      if (m) return m;
    } else {
      const ranked = hits.map((p) => [p, sfxCoverage(p)] as const).filter(([, n]) => n > 0).sort((a, b) => Number(b[0].name.startsWith("DHT Verified"))-Number(a[0].name.startsWith("DHT Verified")) || b[1] - a[1]);
      if (ranked.length) return ranked[0][0];
    }
  }
  return null;
}
/** Effects: settings.packs, music: settings.musicPacks. "" = automatic, "steam"/"none" = off. */
export function packFor(theme: ThemeId, kind: PackKind = "sfx"): SoundPack | null {
  const s = getSettings();
  const set = (kind === "sfx" ? s.packs[theme] : s.musicPacks?.[theme]) ?? "";
  if (set === "steam" || set === "none") return null;
  if (set) return packs.find((p) => p.folder === set) ?? autoPack(theme, kind);
  // The PS5 home menu has its own user-supplied music by default. An explicit
  // Music selection above still takes precedence.
  if (theme === "ps5" && kind === "music") {
    const homeMusic = packs.find((p) => p.folder === PS5_HOME_MUSIC_PACK && !!musicFile(p));
    if (homeMusic) return homeMusic;
  }
  return autoPack(theme, kind);
}
export function packFile(pack: SoundPack, file: string): string | null {
  const exact = (name:string) => {
    if(pack.ignore.includes(name))return null;
    const mapped=pack.mappings[name];
    if(Array.isArray(mapped))return mapped.find(f=>pack.files.includes(f))??null;
    return pack.files.includes(name)?name:null;
  };
  const found=exact(file);if(found)return found;
  const related:Record<string,string[]>={
    "deck_ui_tile_scroll.wav":["deck_ui_navigation.wav"],
    "deck_ui_tab_transition_01.wav":["deck_ui_navigation.wav"],
    "deck_ui_default_activation.wav":["deck_ui_into_game_detail.wav"],
    "deck_ui_hide_modal.wav":["deck_ui_out_of_game_detail.wav"],
    "deck_ui_show_modal.wav":["deck_ui_into_game_detail.wav"],
    "deck_ui_switch_toggle_on.wav":["deck_ui_default_activation.wav","deck_ui_into_game_detail.wav"],
    ...Object.fromEntries(Object.entries(AREA_BASE).map(([k, v]) => [k, [v, ...(v === "deck_ui_default_activation.wav" ? ["deck_ui_into_game_detail.wav"] : [])]])),
  };
  for(const alternate of related[file]??[]){const result=exact(alternate);if(result)return result;}
  return null;
}
export function musicFile(pack: SoundPack): string | null {
  const m = packFile(pack, "menu_music.mp3");
  if (m) return m;
  return pack.files.find((f) => /music/i.test(f) && /\.(mp3|ogg|wav|flac|m4a)$/i.test(f)) ?? null;
}

const backendServer = callable<[], { base: string } | null>("media_server");
let serverBase: string | null = null;
let serverAsk: Promise<string | null> | null = null;
function mediaBase(): Promise<string | null> {
  if (serverBase) return Promise.resolve(serverBase);
  if (!serverAsk)
    serverAsk = backendServer()
      .then((r) => (serverBase = r?.base ?? null))
      .catch(() => null)
      .finally(() => (serverAsk = null));
  return serverAsk;
}
let previewSoundBase: string | null = null;
export function setPreviewSoundBase(b: string) {
  previewSoundBase = b;
}
async function packUrl(pack: SoundPack, file: string): Promise<string | null> {
  if (pack.base) return `${pack.base}/${encodeURIComponent(file)}`;
  const base = previewSoundBase ?? (await mediaBase());
  return base ? `${base}/s/${encodeURIComponent(pack.folder)}/${encodeURIComponent(file)}` : null;
}

export function uiWindow(): any {
  try {
    return getUiDocument()?.defaultView ?? window;
  } catch {
    return window;
  }
}
let ctx: AudioContext | null = null;
function audioCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const W = uiWindow();
      const AC = W.AudioContext ?? W.webkitAudioContext ?? (globalThis as any).AudioContext;
      ctx = AC ? new AC() : null;
    }
    if (ctx?.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}
const buffers = new Map<string, Promise<AudioBuffer | null>>();
function loadBuffer(url: string): Promise<AudioBuffer | null> {
  let p = buffers.get(url);
  if (!p) {
    p = (async () => {
      const c = audioCtx();
      if (!c) return null;
      const r = await fetch(url);
      if (!r.ok) return null;
      const data = await r.arrayBuffer();
      // the promise form only: with callbacks Chromium still rejects the returned promise unhandled on bad data
      return await c.decodeAudioData(data).catch(() => null);
    })().catch(() => null);
    buffers.set(url, p);
  }
  return p;
}
function playBuffer(b: AudioBuffer, volume: number) {
  const c = audioCtx();
  if (!c || c.state !== "running") return null;
  const src = c.createBufferSource();
  const g = c.createGain();
  g.gain.value = volume;
  src.buffer = b;
  src.connect(g).connect(c.destination);
  src.start();
  return src;
}
declare const __DHT_VIRTUAL_KEYBOARD_KEY__: string;
declare const __DHT_SCREENSHOT_SOUND__: string;
declare const __DHT_CANCEL__: string;
declare const __DHT_ERROR__: string;
declare const __DHT_ENTER__: string;
declare const __DHT_CHANGE_SPACE__: string;
declare const __DHT_OPEN_HOME__: string;
declare const __DHT_OPEN_SIDE_MENU__: string;
declare const __DHT_OPEN_CONTROL_CENTER__: string;
declare const __DHT_CLOSE_SIDE_MENU__: string;
declare const __DHT_CLOSE_CONTROL_CENTER__: string;
declare const __DHT_SWITCH_ON__: string;
declare const __DHT_SWITCH_OFF__: string;
declare const __DHT_INTERACTIVE_TOAST__: string;
declare const __DHT_INFORMATIVE_TOAST__: string;
declare const __DHT_ACHIEVEMENT_TOAST__: string;
declare const __DHT_LOG_OUT__: string;
declare const __DHT_DIALOG_OPEN__: string;
declare const __DHT_DIALOG_CONFIRM__: string;
declare const __DHT_DIALOG_CANCEL__: string;
declare const __DHT_DIALOG_DISMISS__: string;

export type DialogOutcome = "confirm" | "cancel" | "dismiss";

const dialogOpenCue = typeof __DHT_DIALOG_OPEN__ === "string" ? __DHT_DIALOG_OPEN__ : undefined;
const dialogCues: Record<DialogOutcome, string | undefined> = {
  confirm: typeof __DHT_DIALOG_CONFIRM__ === "string" ? __DHT_DIALOG_CONFIRM__ : undefined,
  cancel: typeof __DHT_DIALOG_CANCEL__ === "string" ? __DHT_DIALOG_CANCEL__ : undefined,
  dismiss: typeof __DHT_DIALOG_DISMISS__ === "string" ? __DHT_DIALOG_DISMISS__ : undefined,
};

function bundledSoundsEnabled() {
  const s = getSettings();
  return s.enabled && s.sounds;
}

export function preloadDialogSounds() {
  if (!bundledSoundsEnabled()) return;
  preloadBundledCue(dialogOpenCue);
  for (const cue of Object.values(dialogCues)) if (cue) void loadBuffer(cue);
}

async function playBundledCue(cue: string | undefined, isCurrent: () => boolean = () => true) {
  if (!cue || !bundledSoundsEnabled()) return null;
  const c = audioCtx();
  if (!c) return null;
  try {
    const [buffer] = await Promise.all([loadBuffer(cue), c.state === "suspended" ? c.resume() : undefined]);
    if (!buffer || !isCurrent() || !bundledSoundsEnabled()) return null;
    const volume = Math.max(0, Math.min(1, (getSettings().sfxVolume ?? 80) / 100));
    return volume > 0 ? playBuffer(buffer, volume) : null;
  } catch { return null; }
}

export const playDialogOpenSound = () => playBundledCue(dialogOpenCue);
export const playDialogSound = (outcome: DialogOutcome) => playBundledCue(dialogCues[outcome]);

const logOutCue = typeof __DHT_LOG_OUT__ === "string" ? __DHT_LOG_OUT__ : undefined;
const cancelCue = typeof __DHT_CANCEL__ === "string" ? __DHT_CANCEL__ : undefined;
const errorCue = typeof __DHT_ERROR__ === "string" ? __DHT_ERROR__ : undefined;
const enterCue = typeof __DHT_ENTER__ === "string" ? __DHT_ENTER__ : undefined;
const changeSpaceCue = typeof __DHT_CHANGE_SPACE__ === "string" ? __DHT_CHANGE_SPACE__ : undefined;
const openHomeCue = typeof __DHT_OPEN_HOME__ === "string" ? __DHT_OPEN_HOME__ : undefined;
const toastCues = {
  interactive: typeof __DHT_INTERACTIVE_TOAST__ === "string" ? __DHT_INTERACTIVE_TOAST__ : undefined,
  informative: typeof __DHT_INFORMATIVE_TOAST__ === "string" ? __DHT_INFORMATIVE_TOAST__ : undefined,
  achievement: typeof __DHT_ACHIEVEMENT_TOAST__ === "string" ? __DHT_ACHIEVEMENT_TOAST__ : undefined,
};
const sideMenuCues = {
  main: {
    open: typeof __DHT_OPEN_SIDE_MENU__ === "string" ? __DHT_OPEN_SIDE_MENU__ : undefined,
    close: typeof __DHT_CLOSE_SIDE_MENU__ === "string" ? __DHT_CLOSE_SIDE_MENU__ : undefined,
  },
  quickAccess: {
    open: typeof __DHT_OPEN_CONTROL_CENTER__ === "string" ? __DHT_OPEN_CONTROL_CENTER__ : undefined,
    close: typeof __DHT_CLOSE_CONTROL_CENTER__ === "string" ? __DHT_CLOSE_CONTROL_CENTER__ : undefined,
  },
};
const switchOnCue = typeof __DHT_SWITCH_ON__ === "string" ? __DHT_SWITCH_ON__ : undefined;
const switchOffCue = typeof __DHT_SWITCH_OFF__ === "string" ? __DHT_SWITCH_OFF__ : undefined;
const screenshotCue = typeof __DHT_SCREENSHOT_SOUND__ === "string" ? __DHT_SCREENSHOT_SOUND__ : undefined;
const keyboardKeyCue = typeof __DHT_VIRTUAL_KEYBOARD_KEY__ === "string" ? __DHT_VIRTUAL_KEYBOARD_KEY__ : undefined;

function preloadBundledCue(cue: string | undefined) {
  if (cue && bundledSoundsEnabled()) void loadBuffer(cue);
}

function replaceSoundWithBundledCue(cue: string | undefined, fallback: () => void): boolean {
  if (!cue || !bundledSoundsEnabled() || audioCtx()?.state !== "running") return false;
  void loadBuffer(cue).then((buffer) => {
    const volume = Math.max(0, Math.min(1, (getSettings().sfxVolume ?? 80) / 100));
    return bundledSoundsEnabled() && buffer ? playBuffer(buffer, volume) : false;
  }).catch(() => false).then((played) => { if (!played) fallback(); });
  return true;
}

export function preloadToastSounds() {
  for (const cue of Object.values(toastCues)) preloadBundledCue(cue);
}
export const playToastSound = (type: keyof typeof toastCues, fallback: () => void) =>
  replaceSoundWithBundledCue(toastCues[type], fallback);
export function preloadSteamUiActionSounds() {
  preloadBundledCue(keyboardKeyCue);
  preloadBundledCue(screenshotCue);
  preloadBundledCue(openHomeCue);
  preloadBundledCue(changeSpaceCue);
  preloadBundledCue(enterCue);
  preloadBundledCue(cancelCue);
  preloadBundledCue(errorCue);
  preloadBundledCue(logOutCue);
  for (const { open, close } of Object.values(sideMenuCues)) {
    preloadBundledCue(open);
    preloadBundledCue(close);
  }
  preloadBundledCue(switchOnCue);
  preloadBundledCue(switchOffCue);
}
export const playLogOutSound = () => { void playBundledCue(logOutCue); };
let playingEnterAction = false;

export function openWithEnterSound(action: () => void) {
  if (playingEnterAction || getSettings().theme !== "ps5") {
    action();
    return;
  }
  playingEnterAction = replaceSoundWithBundledCue(enterCue, () => playSound("select"));
  try { action(); }
  finally { playingEnterAction = false; }
}

export function playBackUnavailableSound() {
  void playBundledCue(errorCue);
}

export function playChangeSpaceSound() {
  const fallback = () => playSound("move");
  if (!replaceSoundWithBundledCue(changeSpaceCue, fallback)) fallback();
}
export const playHomeOpenSound = (isCurrent: () => boolean) => playBundledCue(openHomeCue, isCurrent);
export const playSideMenuSound = (menu: keyof typeof sideMenuCues, phase: "open" | "close", fallback: () => void) =>
  replaceSoundWithBundledCue(sideMenuCues[menu][phase], fallback);
export const playSwitchSound = (on: boolean, fallback: () => void = () => {}) =>
  replaceSoundWithBundledCue(on ? switchOnCue : switchOffCue, fallback);
export const playScreenshotSound = (fallback: () => void) => replaceSoundWithBundledCue(screenshotCue, fallback);
export const playVirtualKeyboardSound = (fallback: () => void) => replaceSoundWithBundledCue(keyboardKeyCue, fallback);

/** Steam's own UI sound: its file played directly (reliable), else through Steam's audio store. */
/** Area sounds fall back to these when a pack (or Steam) has no own file for them. */
const AREA_BASE: Record<string, string> = {
  "dht_game_decide.wav": "deck_ui_default_activation.wav", "dht_music_decide.wav": "deck_ui_default_activation.wav", "dht_photo_decide.wav": "deck_ui_default_activation.wav",
  "dht_game_cancel.wav": "deck_ui_out_of_game_detail.wav", "dht_music_cancel.wav": "deck_ui_out_of_game_detail.wav", "dht_photo_cancel.wav": "deck_ui_out_of_game_detail.wav",
};
function steamSound(file: string) {
  file = AREA_BASE[file] ?? file;
  const vol = Math.max(0, Math.min(1, (getSettings().sfxVolume ?? 80) / 100));
  loadBuffer(`https://steamloopback.host/sounds/${file}`)
    .then((b) => {
      if (!b || !playBuffer(b, vol)) legacySound(file);
    })
    .catch(() => legacySound(file));
}
function legacySound(file: string) {
  const url = `/sounds/${file}`;
  try {
    const store = (globalThis as any).SteamUIStore?.m_GamepadUIAudioStore;
    if (store?.PlayAudioURL) {
      Promise.resolve(store.PlayAudioURL(url)).catch(() => {});
      return;
    }
  } catch {
    /* fall through */
  }
  try {
    const a = new (uiWindow().Audio ?? Audio)(`https://steamloopback.host${url}`);
    a.volume = 0.6;
    a.play().catch(() => {});
  } catch {
    /* no audio */
  }
}
/** Decode a theme's pack sounds ahead of time so the first click isn't late. */
export async function preloadSounds(theme: ThemeId) {
  if (theme === "ps5") void preloadPs5FocusSound();
  const pack = packFor(theme);
  if (!pack) return;
  for (const file of Object.values(SOUND_FILES)) {
    const mapped = pack.mappings[file];
    const files = Array.isArray(mapped) ? mapped.filter(f => pack.files.includes(f)) : [packFile(pack, file)].filter((f): f is string => !!f);
    for (const f of files) {
      const url = await packUrl(pack, f);
      if (url) loadBuffer(url);
    }
  }
}
async function preloadPs5FocusSound() {
  const pack = packs.find((p) => p.folder === PS5_FOCUS_SOUND_PACK);
  if (!pack?.files.includes(PS5_FOCUS_SOUND_FILE)) return;
  const url = await packUrl(pack, PS5_FOCUS_SOUND_FILE);
  if (url) void loadBuffer(url);
}
/** For Diagnostics. */
export function soundDiag(theme: ThemeId): string {
  const pack = packFor(theme);
  const music = packFor(theme, "music");
  return `${pack ? pack.name : "Steam sounds"} · music ${music ? music.name : "none"} · audio ${ctx?.state ?? "idle"} · server ${serverBase ? "on" : "off"}`;
}
/** The notification cues (friend online / joined a game / message): a random one of the files the active pack maps, nothing
 *  when it has none (Steam's own sound is not touched). */
export const NOTICE_SOUNDS = ["friendOnline", "friendJoin", "message"] as const;
export type NoticeSound = (typeof NOTICE_SOUNDS)[number];
export function pickNoticeFile(pack: SoundPack | null, kind: NoticeSound, random: () => number = Math.random): string | null {
  if (!pack) return null;
  const name = SOUND_FILES[kind];
  if (pack.ignore.includes(name)) return null;
  const mapped = pack.mappings[name];
  const list = (Array.isArray(mapped) ? mapped : mapped ? [mapped] : []).filter((f) => pack.files.includes(f));
  return list.length ? list[Math.min(list.length - 1, Math.floor(random() * list.length))] : null;
}
export function playNoticeSound(kind: NoticeSound) {
  const s = getSettings();
  if (!s.sounds) return;
  const pack = packFor(s.theme);
  const f = pickNoticeFile(pack, kind);
  if (!pack || !f) return;
  const vol = Math.max(0, Math.min(1, (s.sfxVolume ?? 80) / 100));
  const ready = audioCtx();
  const resumed = ready?.state === "suspended" ? ready.resume().catch(() => {}) : Promise.resolve();
  packUrl(pack, f)
    .then((url) => (url ? loadBuffer(url) : null))
    .then(async (b) => { await resumed; if (b && getSettings().sounds) playBuffer(b, vol); })
    .catch(() => {});
}
let lastPlay = 0;
let lastPs5FocusPlay = 0;
function playPs5FocusSound(kind: SoundKind, variation: number): void {
  if (previewSound) return previewSound(kind, variation);
  const now = Date.now();
  if (now - lastPs5FocusPlay < 45) return;
  lastPs5FocusPlay = now;

  const pack = packs.find((p) => p.folder === PS5_FOCUS_SOUND_PACK);
  if (!pack?.files.includes(PS5_FOCUS_SOUND_FILE)) return playSound(kind, variation, true);

  const ready = audioCtx();
  const resumed = ready?.state === "suspended" ? ready.resume().catch(() => {}) : Promise.resolve();
  const volume = Math.max(0, Math.min(1, (getSettings().sfxVolume ?? 80) / 100));
  packUrl(pack, PS5_FOCUS_SOUND_FILE)
    .then((url) => (url ? loadBuffer(url) : null))
    .then(async (buffer) => {
      await resumed;
      const current = getSettings();
      if (!current.sounds || current.theme !== "ps5") return;
      if (!buffer || !playBuffer(buffer, volume)) playSound(kind, variation, true);
    })
    .catch(() => playSound(kind, variation, true));
}

export function playSound(kind: SoundKind, variation = 0, bypassPs5FocusSound = false): void {
  // Opening a screen can pass through several UI actions with their own generic cues.
  if (playingEnterAction && (kind === "open" || kind === "select" || kind === "launch" || kind === "menu")) return;
  const s = getSettings();
  if (!s.sounds) return;
  if (!bypassPs5FocusSound && s.theme === "ps5" && kind === "back" &&
      replaceSoundWithBundledCue(cancelCue, () => playSound(kind, variation, true))) return;
  // While the PS5 look is active, every navigation/focus cue shares its custom sound.
  if (!bypassPs5FocusSound && s.theme === "ps5" && (kind === "move" || kind === "tile")) return playPs5FocusSound(kind, variation);
  // Holding the d-pad fires many moves: don't stack identical clicks.
  const now = Date.now();
  if ((kind === "move" || kind === "tile") && now - lastPlay < 45) return;
  lastPlay = now;
  if ((NOTICE_SOUNDS as readonly string[]).includes(kind)) return playNoticeSound(kind as NoticeSound);
  if (previewSound) return previewSound(kind, variation);
  const file = SOUND_FILES[kind];
  const ready = audioCtx();
  const resumed = ready?.state === "suspended" ? ready.resume().catch(()=>{}) : Promise.resolve();
  const pack = packFor(s.theme);
  const alternatives = pack?.mappings[file];
  const f = pack && kind === "tab" && Array.isArray(alternatives) && alternatives.length > 1 ? alternatives[Math.abs(variation) % alternatives.length] : pack ? packFile(pack, file) : null;
  if (!pack) return steamSound(file);
  if (!f) return; // Missing cues stay silent instead of switching console identities.
  const vol = Math.max(0, Math.min(1, (s.sfxVolume ?? 80) / 100));
  packUrl(pack, f)
    .then((url) => (url ? loadBuffer(url) : null))
    .then(async (b) => {
      await resumed;
      if (getSettings().sounds && packFor(getSettings().theme)?.folder === pack.folder && b) playBuffer(b, vol);
    })
    .catch(() => {});
}

// Something with its own audio is playing (trailer in an icon): music fades out meanwhile.
let ducks = 0;
const duckListeners = new Set<() => void>();
export function duckMusic(on: boolean) {
  ducks = Math.max(0, ducks + (on ? 1 : -1));
  duckListeners.forEach((l) => l());
}
function useDucked() {
  const [d, setD] = useState(ducks > 0);
  useEffect(() => {
    const l = () => setD(ducks > 0);
    duckListeners.add(l);
    return () => void duckListeners.delete(l);
  }, []);
  return d;
}

/** The theme's music (the pack's menu music), looping while the home is shown. */
export function useHomeMusic(theme: ThemeId, active: boolean) {
  const s = getSettings();
  const on = s.backgroundMusic !== false && s.music[theme] !== false && active;
  const pack = packFor(theme, "music");
  const file = pack ? musicFile(pack) : null;
  const ducked = useDucked();
  const vol = ducked ? 0 : Math.max(0, Math.min(1, s.musicVolume / 100));
  const key = pack && file ? `${pack.folder}/${file}` : "";
  const targetVolume = useRef(vol);
  targetVolume.current = vol;
  useEffect(() => {
    preloadSounds(theme);
  }, [theme, pack?.folder]);
  useEffect(() => {
    if (!on || !pack || !file) return;
    let dead = false;
    let a: HTMLAudioElement | null = null;
    let fade: any = null;
    let release: (() => void) | null = null;
    (async () => {
      const url = await packUrl(pack, file);
      if (dead || !url) return;
      try {
        a = new (uiWindow().Audio ?? Audio)(url) as HTMLAudioElement;
        a.loop = true;
        a.volume = 0;
        await a.play();
        if (dead) { a.pause(); return; }
        // AudioLoader's / ThemeDeck's menu music would play underneath ours.
        release = holdOtherMusic();
        // One envelope follows current volume/ducking, including changes while
        // the file is loading. Competing fades must not restore stale volume.
        fade = setInterval(() => {
          if (!a) return;
          const target = targetVolume.current;
          const delta = target - a.volume;
          a.volume = Math.abs(delta) <= .02 ? target : Math.max(0, Math.min(1, a.volume + Math.sign(delta) * .02));
        }, 60);
      } catch {
        /* blocked or missing */
      }
    })();
    return () => {
      dead = true;
      clearInterval(fade);
      const el = a;
      if (!el) return;
      const done = release;
      release = null;
      // short fade out
      let v = el.volume;
      const out = setInterval(() => {
        v -= 0.06;
        if (v <= 0) {
          clearInterval(out);
          try {
            el.pause();
            el.src = "";
          } catch {
            /* ignore */
          }
          done?.();
        } else el.volume = v;
      }, 30);
    };
  }, [on, key]);

}

// ───────────── Steam's native game menu (≡) ─────────────
// Found inside Steam's webpack bundle by content (minified names change).
let req: any;
function getRequire(): any {
  if (req) return req;
  try {
    (globalThis as any).webpackChunksteamui?.push([[Math.random()], {}, (r: any) => (req = r)]);
  } catch {
    /* ignore */
  }
  return req;
}
function findModuleExports(...needles: string[]): Record<string, any> | null {
  const r = getRequire();
  if (!r?.m) return null;
  for (const id of Object.keys(r.m)) {
    try {
      const src = String(r.m[id]);
      if (needles.every((n) => src.includes(n))) return r(id) ?? null;
    } catch {
      /* skip */
    }
  }
  return null;
}
type SteamGlyphInput = { eControllerSource: number; eControllerModeInput: number };
type SteamGlyphLookup = {
  inputForAction: (action: number) => SteamGlyphInput;
  find: (source: number, input: number, controller?: number, style?: number) => { strPath?: string } | undefined;
};
let steamGlyphLookup: SteamGlyphLookup | null | undefined;

export function getSteamControllerGlyph(action: number, controller?: number, style?: number): string | undefined {
  if (steamGlyphLookup === undefined && getRequire()?.m) {
    const module = findModuleExports("NavigationSourceGlyphInfo.GetValue", "Couldn't generate controller glyph for", "eControllerModeInput");
    const exports = Object.values(module ?? {}).filter((value) => typeof value === "function");
    const inputForAction = exports.find((fn) => String(fn).includes("switch(") && String(fn).includes("eControllerModeInput:"));
    const find = exports.find((fn) => String(fn).includes("bKnockout") && String(fn).includes("eControllerStyle"));
    steamGlyphLookup = inputForAction && find ? { inputForAction, find } : null;
  }
  const input = steamGlyphLookup?.inputForAction(action);
  const path = input && steamGlyphLookup?.find(input.eControllerSource, input.eControllerModeInput, controller, style)?.strPath;
  return path?.startsWith("/steaminputglyphs/") ? `https://steamloopback.host${path}` : undefined;
}
let appMenu: { Menu: any; options: any } | null | undefined;
function findAppMenu() {
  if (appMenu !== undefined) return appMenu;
  appMenu = null;
  try {
    const mod = findModuleExports("ContextMenuAction", "launchSource", "LibraryContextMenu");
    let Menu: any, options: any;
    for (const v of Object.values(mod ?? {})) {
      if (typeof v !== "function") continue;
      const t = String(v);
      if (t.includes("navigator:") && t.includes("instance:")) Menu = v;
      if (t.includes("bFitToWindow") && t.includes("LibraryContextMenu")) options = v;
    }
    if (Menu) appMenu = { Menu, options };
  } catch {
    /* ignore */
  }
  return appMenu;
}

/**
 * Steam's own Media (screenshots) page. Its route isn't a stable API, so it's
 * looked up in Steam's bundle by content; falls back to the steam:// URL.
 */
let mediaRoute: string | null | undefined;
export function findMediaRoute(): string | null {
  if (mediaRoute !== undefined) return mediaRoute;
  mediaRoute = null;
  try {
    const r = getRequire();
    const found = new Set<string>();
    for (const id of Object.keys(r?.m ?? {})) {
      const src = String(r.m[id]);
      if (!src.includes('"/media') && !src.includes('"/screenshots')) continue;
      for (const m of src.matchAll(/"(\/(?:media|screenshots)[\w\/:?-]*)"/g)) found.add(m[1]);
    }
    const clean = [...found].map((p) => p.replace(/\/:[^/]+\??/g, "").replace(/\?$/, "")).filter(Boolean);
    clean.sort((a, b) => a.length - b.length);
    mediaRoute = clean.find((p) => p.startsWith("/media")) ?? clean[0] ?? null;
  } catch {
    mediaRoute = null;
  }
  return mediaRoute;
}

function steamRunningAppIds(): Set<number> {
  const store = window.SteamUIStore as any;
  return new Set<number>((store?.RunningApps ?? []).map((app: { appid: number }) => app.appid));
}

export function useSteamRunningAppIds() {
  const [running, setRunning] = useState(steamRunningAppIds);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = steamRunningAppIds();
      setRunning((previous) => next.size === previous.size && [...next].every((id) => previous.has(id)) ? previous : next);
    }, 650);
    return () => window.clearInterval(timer);
  }, []);
  return running;
}

/** Follow Steam's running-game menu action and keep the existing process. */
export function resumeSteamGame(appid: number, gameid: string): boolean {
  if (!steamRunningAppIds().has(appid)) return false;
  const store = window.SteamUIStore as any;
  try {
    store.NavigateToRunningApp?.();
    store.SetRunningApp?.(appid);
    const overlays = store.WindowStore?.GetOverlayInstances?.(appid) ?? [];
    for (const overlay of overlays) overlay.NavigateToRunningApp?.();
    if (overlays.length) (globalThis as any).SteamClient?.Apps?.RaiseWindowForGame?.(gameid);
    store.CloseSideMenus?.();
  } catch (error) {
    console.warn("[PS5Gamescope] could not resume running game", error);
  }
  // A failed focus handoff must never launch a second copy.
  return true;
}

/** Open the native media grid with Steam's own per-game filter when provided. */
export function openNativeMediaGallery(gameid?: string) {
  const instance = (window.SteamUIStore as any)?.WindowStore?.GamepadUIMainWindowInstance;
  const path = "/media/grid";
  if (typeof instance?.Navigate === "function") {
    const state = gameid ? { filter: { listSource: { type: "app", gameid } } } : undefined;
    instance.Navigate(path, false, false, state);
  } else {
    Navigation.Navigate(path);
  }
}

export function openNativeGameMenu(appid: number, overview: any, anchor: EventTarget | undefined) {
  const found = findAppMenu();
  if (!found || !overview) {
    try {
      Navigation.Navigate(`/library/app/${appid}`);
    } catch {
      /* ignore */
    }
    return;
  }
  try {
    const win = (anchor as any)?.ownerDocument?.defaultView ?? window;
    const el = createElement(found.Menu, { overview, client: "mostavailable", launchSource: 100, bInGamepadUI: true, ownerWindow: win });
    showContextMenu(el, anchor as any, found.options ? found.options() : undefined);
  } catch {
    Navigation.Navigate(`/library/app/${appid}`);
  }
}

// ───────────── clock / battery / user ─────────────
export function useClock(intervalMs = 10000): Date {
  const [now, setNow] = useState(() => new Date());
  // a clock with seconds (Standard options) ticks every second
  const every = getSettings().clockSeconds ? Math.min(intervalMs, 1000) : intervalMs;
  useEffect(() => {
    const iv = setInterval(() => setNow(new Date()), every);
    return () => clearInterval(iv);
  }, [every]);
  return now;
}

/** The home's clock text. Standard options decide whether it shows, and with seconds. */
export function fmtTime(d: Date, h24: boolean, seconds = false): string {
  const opt = getSettings();
  if (!opt.clockShown) return "";
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const s = seconds || opt.clockSeconds ? ":" + String(d.getSeconds()).padStart(2, "0") : "";
  if (h24) return `${String(h).padStart(2, "0")}:${m}${s}`;
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m}${s} ${ap}`;
}

/** A date in the format chosen in Standard options. `year` adds the year. */
export function fmtDate(d: Date, year = false): string {
  const opt = getSettings();
  if (!opt.clockShown) return "";
  const D = String(d.getDate()), M = String(d.getMonth() + 1), Y = String(d.getFullYear());
  const pad = (v: string) => (year ? v.padStart(2, "0") : v);
  switch (opt.dateFormat) {
    case "DMY": return year ? `${pad(D)}/${pad(M)}/${Y}` : `${D}/${M}`;
    case "YMD": return year ? `${Y}/${pad(M)}/${pad(D)}` : `${M}/${D}`;
    default: return year ? `${pad(M)}/${pad(D)}/${Y}` : `${M}/${D}`;
  }
}

export interface Battery {
  level: number; // 0–1
  charging: boolean;
}
let previewBattery: Battery | null = null;
export function setPreviewBattery(b: Battery | null) {
  previewBattery = b;
}
export function useBattery(): Battery | null {
  const [b, setB] = useState<Battery | null>(previewBattery);
  useEffect(() => {
    if (previewBattery) return;
    let reg: any;
    try {
      reg = SteamClient?.System?.RegisterForBatteryStateChanges?.((st: any) => {
        if (st?.bHasBattery === false) {
          setB(null);
        } else if (st && typeof st.flLevel === "number") {
          setB({ level: st.flLevel, charging: st.eACState === 2 || st.eACState === 3 });
        }
      });
    } catch {
      /* ignore */
    }
    return () => {
      try {
        reg?.unregister?.();
      } catch {
        /* ignore */
      }
    };
  }, []);
  return b;
}

let previewUser: string | null = null;
export function setPreviewUser(n: string) {
  previewUser = n;
}
export function userName(): string {
  const set = getSettings().profileName.trim();
  if (set) return set;
  if (previewUser) return previewUser;
  const g: any = globalThis;
  const tries = [
    () => g.App?.m_CurrentUser?.strPersonaName,
    () => g.friendStore?.m_FriendsUIFriendStore?.m_self?.m_persona?.m_strPlayerName,
    () => g.FriendStore?.self?.display_name,
    () => g.App?.m_CurrentUser?.strAccountName,
    () => g.loginStore?.m_strAccountName,
  ];
  for (const t of tries) {
    try {
      const v = t();
      if (typeof v === "string" && v.trim()) return v.trim();
    } catch {
      /* ignore */
    }
  }
  return "Player";
}

export interface SteamProfileSummary {
  level: number | null;
  games: number | null;
  badges: string[];
}
const getSteamProfileSummary = callable<[steamid: string], SteamProfileSummary | null>("steam_profile_summary");
export function currentSteamId(): string {
  const g: any = globalThis;
  const id = String(g.App?.m_CurrentUser?.strSteamID ?? "");
  return /^\d{17}$/.test(id) ? id : "";
}
export function steamPersonaName(): string {
  const g: any = globalThis;
  const candidates = [
    g.friendStore?.m_FriendsUIFriendStore?.m_self?.m_persona?.m_strPlayerName,
    g.App?.m_CurrentUser?.strPersonaName,
  ];
  return candidates.find((value: unknown) => typeof value === "string" && value.trim())?.trim() ?? userName();
}
export function useSteamProfileSummary(): SteamProfileSummary | null {
  const [summary, setSummary] = useState<SteamProfileSummary | null>(null);
  useEffect(() => {
    const id = currentSteamId();
    if (!id) return;
    let alive = true;
    getSteamProfileSummary(id).then((data) => { if (alive && data) setSummary(data); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return summary;
}

// ───────────── Steam's top bar ─────────────
// While the themed home is on screen, Steam's own header strip (search,
// clock, battery) is hidden so it doesn't sit on top of the theme. Found by
// geometry: full-width strips at the very top of the window, outside our layer.
const HIDDEN_ATTR = "data-dht-hidden";
function hideHeader(doc: Document) {
  const view = doc.defaultView;
  if (!view) return;
  const W = view.innerWidth || 1280;
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>("body *"))) {
    if (el.hasAttribute(HIDDEN_ATTR) || ours(el) || touchesKeyboard(el) || el.closest('[role="dialog"],[role="menu"]') || el.querySelector('[role="dialog"],[role="menu"]')) continue;
    const r = el.getBoundingClientRect();
    if (r.top > 2 || r.top < -4 || r.height < 24 || r.height > 90 || r.width < W * 0.8) continue;
    // Only the outermost strip: skip if an ancestor is already hidden.
    if (el.parentElement?.closest(`[${HIDDEN_ATTR}]`)) continue;
    el.setAttribute(HIDDEN_ATTR, JSON.stringify({ value: el.style.visibility, priority: el.style.getPropertyPriority("visibility") }));
    el.style.visibility = "hidden";
  }
}
export function restoreHeader(doc: Document | null | undefined) {
  if (!doc) return;
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>(`[${HIDDEN_ATTR}]`))) {
    const prev = JSON.parse(el.getAttribute(HIDDEN_ATTR)!) as { value: string; priority: string };
    if (el.style.visibility === "hidden" && !el.style.getPropertyPriority("visibility")) {
      if (prev.value) el.style.setProperty("visibility", prev.value, prev.priority);
      else el.style.removeProperty("visibility");
    }
    el.removeAttribute(HIDDEN_ATTR);
  }
}
export function useHiddenHeader(doc: Document | null | undefined, on: boolean) {
  useEffect(() => {
    if (!doc || !on) return;
    const run = () => {
      try {
        if (!homeVisible(doc) || steamKeyboardBusy(doc)) {
          restoreHeader(doc);
          return;
        }
        hideHeader(doc);
      } catch {
        /* ignore */
      }
    };
    const stop = watchSteamChrome(doc, run);
    return () => {
      stop();
      restoreHeader(doc);
    };
  }, [doc, on]);
}

// ───────────── Steam's bottom bar ─────────────
// The footer strip with "STEAM Menu · Ⓐ Select · Ⓑ Back". "hints" hides only
// the button legend (like CSS Loader's Icon Hider, which targets
// footer_FooterLegend), "hide" makes the whole strip invisible. Preserve Steam's
// layout: its keyboard manager can measure it even from a different UI window.
// Only positively identified footer legends are hidden. Everything is restored when the home
// closes or the setting is switched back.
const FOOT_ATTR = "data-dht-foot";
let legendClass: string | null | undefined;
function footerLegendClass(): string | null {
  if (legendClass !== undefined) return legendClass;
  try {
    const m: any = findClassModule((x: any) => typeof x?.FooterLegend === "string" && !x.FooterLegend.includes(" "));
    legendClass = m?.FooterLegend ?? null;
  } catch {
    legendClass = null;
  }
  return legendClass ?? null;
}
const ours = (el: Element) => !!(el.closest("[data-dht-root]") || el.querySelector("[data-dht-root]"));
// Steam's on-screen keyboard is drawn in the page itself (class names like "virtualkeyboard_...", "...Keyboard...").
// Its own bottom row / button legend looks exactly like the footer strip, and hiding it (or a parent that holds
// it) collapses the keyboard's height, so it slides down while it opens. Nothing in or around it is ever touched.
const KEYBOARD_SEL = '[class*="eyboard"],[class*="KEYBOARD"],[data-keyboard],[aria-label*="eyboard"]';
function keyboardSelector(): string {
  const { classes } = keyboardClasses();
  return `${KEYBOARD_SEL},.${classes.Keyboard},.${classes.VirtualKeyboardContainer}`;
}
export const touchesKeyboard = (el: Element) => {
  const selector = keyboardSelector();
  return !!(el.closest(selector) || el.querySelector(selector));
};
function uiDocuments(doc: Document): Document[] {
  return [...new Set([doc, ...steamDocuments()])];
}
function steamKeyboardBusy(doc: Document): boolean {
  return uiDocuments(doc).some((d) => {
    try {
      const ae = d.activeElement as HTMLElement | null;
      if (ae && (ae.isContentEditable || /^(INPUT|TEXTAREA)$/.test(ae.tagName))) return true;
      return Array.from(d.querySelectorAll<HTMLElement>(keyboardSelector())).some((el) =>
        el.getClientRects().length > 0 || !!el.closest('[data-dht-foot],[data-dht-hidden]'));
    } catch { return false; } // a Steam window may be closing
  });
}
// Focus restores synchronously, before Steam positions its keyboard. Mutation
// observers cover controller opening, hashed keyboard nodes and window cleanup.
function watchSteamChrome(doc: Document, run: () => void): () => void {
  const watched = new Map<Document, () => void>();
  const refresh = () => {
    const docs = new Set(uiDocuments(doc));
    for (const [d, stop] of watched) if (!docs.has(d)) { stop(); watched.delete(d); }
    for (const d of docs) {
      if (watched.has(d) || !d.body || !d.defaultView) continue;
      try {
        const observer = new (d.defaultView as any).MutationObserver((records: MutationRecord[]) => {
          // Theme animations mutate every frame; only native UI changes and the
          // home root's own visibility can affect Steam chrome or its keyboard.
          if (records.some(({ target }) => !target.parentElement?.closest("[data-dht-root]"))) run();
        });
        observer.observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
        d.addEventListener("focusin", run);
        d.addEventListener("focusout", run);
        watched.set(d, () => {
          observer.disconnect();
          d.removeEventListener("focusin", run);
          d.removeEventListener("focusout", run);
        });
      } catch { /* a Steam window may be closing */ }
    }
    run();
  };
  refresh();
  const iv = setInterval(refresh, 250); // discover newly opened Quick Access windows
  return () => { clearInterval(iv); for (const stop of watched.values()) stop(); watched.clear(); };
}

// The themed home stays mounted under other pages (chat, settings): the bar is only ours to hide while it is on screen.
const homeVisible = (doc: Document) => {
  const r = doc.querySelector<HTMLElement>("[data-dht-root]");
  return !!r && r.getClientRects().length > 0 && getComputedStyle(r).visibility !== "hidden";
};
function markFooter(el: HTMLElement, how: "display" | "visibility") {
  if (el.hasAttribute(FOOT_ATTR) || ours(el) || touchesKeyboard(el)) return;
  el.setAttribute(FOOT_ATTR, JSON.stringify({ how, value: el.style.getPropertyValue(how), priority: el.style.getPropertyPriority(how) }));
  el.style.setProperty(how, how === "display" ? "none" : "hidden", "important");
}
function hideFooter(doc: Document, mode: "hints" | "hide") {
  const view = doc.defaultView;
  const W = view?.innerWidth || 1280;
  const cls = footerLegendClass();
  const legends = cls ? Array.from(doc.querySelectorAll<HTMLElement>(`.${cls}`)).filter((e) => !ours(e) && !touchesKeyboard(e)) : [];
  if (mode === "hints") {
    if (legends.length) legends.forEach((e) => markFooter(e, "visibility"));

    return;
  }
  // Whole bar: climb from the legend to the outermost full-width strip.
  const bars = new Set<HTMLElement>();
  for (const l of legends) {
    let bar: HTMLElement = l;
    for (let p = l.parentElement; p && p !== doc.body; p = p.parentElement) {
      if (ours(p) || touchesKeyboard(p)) break;
      const r = p.getBoundingClientRect();
      if (r.height > 110) break;
      if (r.width >= W * 0.8) bar = p;
    }
    bars.add(bar);
  }

  bars.forEach((e) => markFooter(e, "visibility"));
}
function restoreOne(el: HTMLElement) {
  const { how, value, priority } = JSON.parse(el.getAttribute(FOOT_ATTR)!) as { how: string; value: string; priority: string };
  // Another plugin may have changed this property while we held it.
  if (el.style.getPropertyValue(how) === (how === "display" ? "none" : "hidden") && el.style.getPropertyPriority(how) === "important") {
    if (!value) el.style.removeProperty(how);
    else el.style.setProperty(how, value, priority);
  }
  el.removeAttribute(FOOT_ATTR);
}
export function restoreFooter(doc: Document | null | undefined) {
  if (!doc) return;
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>(`[${FOOT_ATTR}]`))) restoreOne(el);
}
export function useHiddenFooter(doc: Document | null | undefined, mode: "show" | "hints" | "hide") {
  useEffect(() => {
    if (!doc || mode === "show") return;
    const run = () => {
      try {
        if (!homeVisible(doc)) {
          restoreFooter(doc); // another page is on top: leave Steam's own bar alone
          return;
        }
        if (steamKeyboardBusy(doc)) {
          restoreFooter(doc);
          return;
        }
        // if the keyboard ended up inside something we hid earlier, give that back at once
        for (const el of Array.from(doc.querySelectorAll<HTMLElement>(`[${FOOT_ATTR}]`))) if (touchesKeyboard(el)) restoreOne(el);
        hideFooter(doc, mode);
      } catch {
        /* ignore */
      }
    };
    const stop = watchSteamChrome(doc, run);
    return () => {
      stop();
      restoreFooter(doc);
    };
  }, [doc, mode]);
}

// ───────────── live status (friends / downloads / notifications) ─────────────
// Read from Steam's UI stores when present; any value can be undefined.
export interface SteamStatus {
  friendsOnline?: number;
  downloads?: number; // queued or running
  notifications?: number; // unread
  online: boolean;
  avatar?: string;
  personaState?: number;
  cloud?: boolean; // Steam Cloud enabled
}

/** Resolve Steam's notification store across the plugin realm and the Big Picture window. Steam
 *  has exposed it as both NotificationStore and notificationStore on different client builds. */
export function getSteamNotificationStore(): any | null {
  const g: any = globalThis as any;
  const roots: any[] = [g, g.window, g.document?.defaultView, getUiDocument()?.defaultView];
  try {
    const mainWindow = g.SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance;
    const mainDocument = mainWindow?.BrowserWindow?.document ?? mainWindow?.m_BrowserWindow?.document;
    if (mainDocument?.defaultView) roots.push(mainDocument.defaultView);
    for (const entry of g.SteamUIStore?.WindowStore?.SteamUIWindows ?? []) {
      const doc = entry?.BrowserWindow?.document ?? entry?.m_BrowserWindow?.document;
      if (doc?.defaultView) roots.push(doc.defaultView);
    }
  } catch { /* Steam windows can close while resolving stores. */ }
  for (const root of roots) {
    if (!root) continue;
    let store: any = root.NotificationStore ?? root.notificationStore;
    if (!store) {
      try {
        const key = Object.getOwnPropertyNames(root).find((name) => name.toLowerCase() === "notificationstore");
        if (key) store = root[key];
      } catch { /* Some Steam window properties are restricted. */ }
    }
    if (store) return store;
  }
  return null;
}

export function getSteamNotificationTray(): any[] | null {
  const store = getSteamNotificationStore();
  if (store) {
    let tray = store.m_rgNotificationTray ?? store.m_rgTrayNotifications;
    if (!Array.isArray(tray)) {
      try { tray = store.GetNotificationsInTray?.(); } catch { /* Use the public getter when available. */ }
    }
    if (Array.isArray(tray)) return tray.flatMap((group: any) => Array.isArray(group?.notifications) ? group.notifications : [group]);
  }
  return null;
}

/** Open a Steam notification's destination when its payload contains one, then remove that item from the tray. */
export function activateSteamNotification(id: string, openUrl: (url: string) => void): boolean {
  try {
    const store = getSteamNotificationStore();
    const notification = (getSteamNotificationTray() ?? []).find((item: any) => String(item?.notificationID ?? item?.id ?? "") === id);
    if (!notification) return false;
    if (typeof notification.fnNotificationResolved === "function") {
      notification.fnNotificationResolved();
      return true;
    }

    const data = notification.data ?? {};
    const item = data.item ?? data;
    let payload: any = {};
    try { payload = JSON.parse(String(item.body_data ?? "{}")); } catch { /* Some notification payloads are not JSON. */ }
    const type = Number(item.notification_type ?? notification.eType ?? 0);
    let destination = String(data.url ?? item.url ?? payload.url ?? "").trim();
    if (destination && !/^https?:\/\//i.test(destination)) destination = `https://steamcommunity.com/${destination.replace(/^\/+/, "")}`;
    if (!destination && (type === 8 || Number(notification.eType) === 28)) {
      const appids = Array.isArray(payload.appids) ? payload.appids : [];
      const appid = Number(payload.appid ?? (appids.length === 1 ? appids[0] : 0));
      destination = appid ? `https://store.steampowered.com/app/${appid}/` : "https://store.steampowered.com/wishlist/";
    }
    if (!destination && type === 2) destination = "https://steamcommunity.com/my/friends/pending";
    if (destination) openUrl(destination);
    const notificationId = String(item.notification_id ?? "");
    if (notificationId && typeof store?.MarkNotificationRead === "function") store.MarkNotificationRead(notificationId);
    return !!destination;
  } catch (error) {
    console.warn("[PS5Gamescope] Could not open Steam notification", error);
    return false;
  }
}

/** Match Steam's own notification popup behavior: opening it marks notifications viewed. */
export function viewSteamNotifications(): boolean {
  try {
    const store = getSteamNotificationStore();
    if (typeof store?.Viewed !== "function") return false;
    store.Viewed();
    return true;
  } catch { return false; }
}

function getSteamFriendStore(): any | null {
  const g: any = globalThis as any;
  const roots: any[] = [g, g.window, g.document?.defaultView, getUiDocument()?.defaultView];
  try {
    const main = g.SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance;
    const doc = main?.BrowserWindow?.document ?? main?.m_BrowserWindow?.document;
    if (doc?.defaultView) roots.push(doc.defaultView);
  } catch { /* Steam window may close during lookup. */ }
  for (const root of roots) {
    if (!root) continue;
    const store = root.friendStore ?? root.FriendStore;
    const internal = store?.m_FriendsUIFriendStore ?? store;
    if (internal && (typeof internal.GetUserDoNotDisturb === "function" || typeof internal.SetUserDoNotDisturb === "function")) return internal;
    try {
      const key = Object.getOwnPropertyNames(root).find((name) => name.toLowerCase() === "friendstore");
      if (key && root[key]) {
        const found = root[key]?.m_FriendsUIFriendStore ?? root[key];
        if (typeof found.GetUserDoNotDisturb === "function" || typeof found.SetUserDoNotDisturb === "function") return found;
      }
    } catch { /* Ignore restricted properties. */ }
  }
  return null;
}

export function getSteamDoNotDisturb(): boolean | null {
  try {
    const store = getSteamFriendStore();
    const value = store?.GetUserDoNotDisturb?.() ?? store?.m_bDoNotDisturb;
    return typeof value === "boolean" ? value : null;
  } catch { return null; }
}

export function setSteamDoNotDisturb(enabled: boolean): boolean {
  try {
    const store = getSteamFriendStore();
    if (typeof store?.SetUserDoNotDisturb !== "function") return false;
    store.SetUserDoNotDisturb(enabled);
    return true;
  } catch { return false; }
}

/** Set Steam presence; this is separate from the Do Not Disturb notification preference. */
export function setSteamPersonaState(state: number): boolean {
  if (![0, 1, 2, 3, 4, 5, 6, 7].includes(state)) return false;
  try {
    const store = getSteamFriendStore();
    if (typeof store?.SetUserPersonaState !== "function") return false;
    store.SetUserPersonaState(state);
    return true;
  } catch { return false; }
}

async function playLogOutBeforeRestart() {
  let active = true;
  let timer: number | undefined;
  try {
    // Steam destroys the audio context on restart. Bound the wait in case audio is unavailable.
    await Promise.race([
      playBundledCue(logOutCue, () => active).then((source) => source
        ? new Promise<void>((resolve) => source.addEventListener("ended", () => resolve(), { once: true }))
        : undefined),
      new Promise<void>((resolve) => { timer = window.setTimeout(resolve, 2500); }),
    ]);
  } finally {
    active = false;
    window.clearTimeout(timer);
  }
}

export async function runSteamAccountAction(action: "switch-user" | "logout"): Promise<boolean> {
  try {
    const user = (globalThis as any).SteamClient?.User;
    const fn = action === "switch-user" ? user?.RestartToUserChooser : user?.SignOutAndRestart;
    if (typeof fn !== "function") return false;
    if (action === "logout") await playLogOutBeforeRestart();
    fn.call(user);
    return true;
  } catch { return false; }
}

let previewStatus: SteamStatus | null = null;
export function setPreviewStatus(st: SteamStatus) {
  previewStatus = st;
}
export function readSteamStatusSnapshot(): SteamStatus {
  const g: any = globalThis as any;
  const st: SteamStatus = { online: typeof navigator === "undefined" ? true : navigator.onLine !== false };
  try {
    const fs = g.friendStore;
    const list: any[] = fs?.allFriends ?? fs?.m_FriendsUIFriendStore?.allFriends ?? [];
    if (Array.isArray(list) && list.length)
      st.friendsOnline = list.filter((f) => {
        const p = f?.persona ?? f;
        return p?.is_online === true || p?.m_bIsOnline === true || Number(p?.m_ePersonaState ?? p?.ePersonaState ?? 0) > 0;
      }).length;
  } catch {
    /* ignore */
  }
  try {
    const ds = g.downloadsStore;
    const items: any[] = ds?.m_DownloadItems ?? ds?.downloadItems ?? [];
    if (Array.isArray(items)) st.downloads = items.filter((i) => !i?.completed).length;
  } catch {
    /* ignore */
  }
  try {
    const notificationStore = getSteamNotificationStore();
    const unviewed = notificationStore?.m_nUnviewedNotifications;
    const tray = getSteamNotificationTray();
    if (typeof unviewed === "number") st.notifications = unviewed;
    else if (tray) st.notifications = tray.filter((n: any) => n && n.bNewIndicator !== false && !n.bViewed && !n.viewed && !n.data?.item?.viewed).length;
  } catch { /* ignore */ }
  try {
    const ss = g.settingsStore;
    const v = ss?.settings?.bCloudEnabled ?? ss?.m_ClientSettings?.cloud_enabled ?? ss?.settings?.bCloudEnabledForAccount;
    if (typeof v === "boolean") st.cloud = v;
  } catch {
    /* ignore */
  }
  try {
    const u = g.App?.m_CurrentUser;
    const hash = u?.strAvatarHash;
    if (typeof hash === "string" && /^[0-9a-f]{40}$/i.test(hash) && !/^0+$/.test(hash)) st.avatar = `https://avatars.steamstatic.com/${hash}_full.jpg`;
  } catch {
    /* ignore */
  }
  try {
    const friends = g.friendStore?.m_FriendsUIFriendStore;
    if (friends?.BIsInvisibleMode?.()) st.personaState = 7;
    else if (friends?.BIsOfflineMode?.()) st.personaState = 0;
    else {
      const state = Number(friends?.m_eUserPersonaState);
      if (Number.isFinite(state)) st.personaState = state;
    }
  } catch {
    /* ignore */
  }
  return st;
}
export async function readSteamCurrentUserAvatar(): Promise<string | undefined> {
  try {
    const g: any = globalThis;
    const current = g.App?.m_CurrentUser;
    const users = await g.SteamClient?.User?.GetLoginUsers?.();
    if (!Array.isArray(users)) return undefined;
    const user = users.find((u: any) => current?.strSteamID && String(u?.avatarUrl ?? "").includes(String(current.strSteamID)))
      ?? users.find((u: any) => current?.strAccountName && u?.accountName === current.strAccountName)
      ?? users[0];
    const path = String(user?.avatarUrl ?? "");
    if (!path) return undefined;
    const base = getUiDocument()?.location?.origin;
    return new URL(path, base && base !== "null" ? base : "https://steamloopback.host").href;
  } catch {
    return undefined;
  }
}
export function useSteamStatus(): SteamStatus {
  const [st, setSt] = useState<SteamStatus>(() => previewStatus ?? readSteamStatusSnapshot());
  useEffect(() => {
    if (previewStatus) return;
    let alive = true;
    const read = () => {
      const current = readSteamStatusSnapshot();
      setSt((old) => ({ ...current, avatar: old.avatar ?? current.avatar }));
    };
    const readAvatar = () => {
      void readSteamCurrentUserAvatar().then((avatar) => {
        if (alive && avatar) setSt((old) => ({ ...old, avatar }));
      });
    };
    read();
    readAvatar();
    const iv = setInterval(read, 5000);
    const avatarIv = setInterval(readAvatar, 30000);
    return () => { alive = false; clearInterval(iv); clearInterval(avatarIv); };
  }, []);
  return st;
}

import { callable } from "@decky/api";
import { useEffect, useState } from "react";
import { setSettingsBackend } from "./diag";

export type ThemeId = "ps5";
export type StyleValue = string | number | boolean;
export type SortMode = "recent" | "alpha" | "playtime";
export type TitleMode = "show" | "selected" | "hide";
type DateFormat = "MDY" | "DMY" | "YMD";
type FooterMode = "show" | "hints" | "hide";
type ThemeOption<T> = Partial<Record<ThemeId, T>>;

export const TITLE_MODES: { id: TitleMode; name: string }[] = [
  { id: "show", name: "Show all" },
  { id: "selected", name: "Selected only" },
  { id: "hide", name: "Hide" },
];
export const FOOTER_MODES: { id: FooterMode; name: string }[] = [
  { id: "hide", name: "Hide the whole bar" },
  { id: "hints", name: "Hide only the button hints" },
  { id: "show", name: "Show (Steam default)" },
];

export interface Settings {
  theme: ThemeId;
  enabled: boolean;
  source: string;
  sort: SortMode;
  aAction: "theme" | "launch" | "details";
  maxGames: number;
  themeCollections: ThemeOption<{ source: string; ids?: string[] }>;
  styles: ThemeOption<Record<string, StyleValue>>;
  titles: ThemeOption<TitleMode>;
  iconSizes: ThemeOption<number>;
  wallpapers: ThemeOption<string>;
  tint: string;
  bgBrightness: number;
  tvMode: boolean;
  animations: boolean;
  hideSteamHeader: boolean;
  footer: FooterMode;
  keyboardSkin: boolean;
  clockShown: boolean;
  clock24: boolean;
  clockSeconds: boolean;
  dateFormat: DateFormat;
  profileName: string;
  downloadStatus: boolean;
  badges: { deck: boolean; protondb: boolean };
  sounds: boolean;
  sfxVolume: number;
  packs: ThemeOption<string>;
  backgroundMusic: boolean;
  music: ThemeOption<boolean>;
  musicPacks: ThemeOption<string>;
  musicVolume: number;
  musicShuffle: boolean;
  musicRepeat: "off" | "all" | "one";
  musicCrossfade: number;
}

export const DEFAULTS: Settings = {
  theme: "ps5", enabled: true, source: "installed", sort: "recent", aAction: "theme", maxGames: 400,
  themeCollections: {}, styles: {}, titles: {}, iconSizes: {}, wallpapers: {}, tint: "", bgBrightness: 100,
  tvMode: false, animations: true, hideSteamHeader: true, footer: "hide", keyboardSkin: false,
  clockShown: true, clock24: false, clockSeconds: false, dateFormat: "MDY", profileName: "",
  downloadStatus: true, badges: { deck: false, protondb: false },
  sounds: true, sfxVolume: 80, packs: {}, backgroundMusic: true, music: {}, musicPacks: {},
  musicVolume: 40, musicShuffle: false, musicRepeat: "off", musicCrossfade: 0,
};

export function showTitle(s: Settings, theme: ThemeId, selected: boolean) {
  const mode = s.titles[theme] ?? "show";
  return mode === "show" || (mode === "selected" && selected);
}

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

function ps5Value<T>(value: unknown, valid: (item: unknown) => item is T): ThemeOption<T> {
  const item = record(value).ps5;
  return valid(item) ? { ps5: item } : {};
}

const isString = (value: unknown): value is string => typeof value === "string";
const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const titleMode = (value: unknown): value is TitleMode => TITLE_MODES.some((mode) => mode.id === value);
const legacyOverrides = [
  "clockShown", "clock24", "clockSeconds", "dateFormat", "bgBrightness", "animations", "tint",
  "downloadStatus", "sounds", "sfxVolume", "musicVolume", "aAction", "sort",
];

export function cleanSettings(saved: unknown): Settings {
  const original = record(saved);
  const raw = { ...original };
  // The previous settings format stored per-look overrides. Migrate only the PS5 values.
  const overrides = record(record(original.themeOptions).ps5);
  for (const key of legacyOverrides) if (key in overrides) raw[key] = overrides[key];

  const clean = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) {
    const fallback = DEFAULTS[key];
    const value = raw[key];
    if (typeof fallback !== "object" && typeof value === typeof fallback &&
        (typeof value !== "number" || Number.isFinite(value))) Object.assign(clean, { [key]: value });
  }

  clean.theme = "ps5";
  if (!["recent", "alpha", "playtime"].includes(clean.sort)) clean.sort = DEFAULTS.sort;
  if (!["theme", "launch", "details"].includes(clean.aAction)) clean.aAction = DEFAULTS.aAction;
  if (!["MDY", "DMY", "YMD"].includes(clean.dateFormat)) clean.dateFormat = DEFAULTS.dateFormat;
  if (!["off", "one", "all"].includes(clean.musicRepeat)) clean.musicRepeat = DEFAULTS.musicRepeat;
  if (!FOOTER_MODES.some((mode) => mode.id === clean.footer)) clean.footer = DEFAULTS.footer;
  clean.musicVolume = Math.min(100, Math.max(0, clean.musicVolume));
  clean.sfxVolume = Math.min(100, Math.max(0, clean.sfxVolume));
  clean.musicCrossfade = Math.max(0, clean.musicCrossfade);
  clean.bgBrightness = Math.min(100, Math.max(0, clean.bgBrightness));
  clean.maxGames = Math.min(10000, Math.max(1, clean.maxGames));

  const styles = record(record(raw.styles).ps5);
  const validStyles = Object.fromEntries(Object.entries(styles).filter((entry): entry is [string, StyleValue] =>
    isString(entry[1]) || isBoolean(entry[1]) || isNumber(entry[1])));
  clean.styles = Object.keys(validStyles).length ? { ps5: validStyles } : {};
  clean.titles = ps5Value(raw.titles, titleMode);
  clean.packs = ps5Value(raw.packs, isString);
  if (clean.packs.ps5 === "CustomGameScope PS5 Focus") clean.packs.ps5 = "PS5Gamescope Focus";
  clean.music = ps5Value(raw.music, isBoolean);
  clean.musicPacks = ps5Value(raw.musicPacks, isString);
  if (clean.musicPacks.ps5 === "CustomGameScope PS5 Home") clean.musicPacks.ps5 = "PS5Gamescope Home";
  clean.wallpapers = ps5Value(raw.wallpapers, isString);
  clean.iconSizes = ps5Value(raw.iconSizes, isNumber);
  const collection = record(record(raw.themeCollections).ps5);
  clean.themeCollections = isString(collection.source) ? {
    ps5: { source: collection.source, ids: Array.isArray(collection.ids) ? collection.ids.filter(isString) : undefined },
  } : {};
  const badges = record(raw.badges);
  clean.badges = { deck: badges.deck === true, protondb: badges.protondb === true };
  return clean;
}

const backendGet = callable<[], unknown>("get_settings");
const backendSet = callable<[settings: Settings], boolean>("set_settings");
let current = DEFAULTS;
let loaded = false;
let unread = false;
let pending: Partial<Settings> = {};
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
export function onSettingsChange(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void backendSet(current).catch((error) => console.error("[PS5Gamescope] failed to save settings", error));
  }, 400);
}

function retryLoad(attempt = 0) {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(async () => {
    try {
      const saved = await backendGet();
      if (saved === null) throw new Error("Stored settings unavailable");
      const hasPending = Object.keys(pending).length > 0;
      current = { ...cleanSettings(saved), ...pending, theme: "ps5" };
      pending = {};
      unread = false;
      setSettingsBackend("ok");
      emit();
      if (hasPending) saveSoon();
    } catch { retryLoad(attempt + 1); }
  }, attempt < 40 ? 3000 : 30000);
}

export async function initSettings() {
  try {
    const saved = await Promise.race([
      backendGet(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Backend timeout")), 3000)),
    ]);
    if (saved === null) throw new Error("Stored settings unavailable");
    current = cleanSettings(saved);
    setSettingsBackend("ok");
  } catch (error) {
    console.error("[PS5Gamescope] failed to load settings", error);
    setSettingsBackend("failed");
    unread = true;
    retryLoad();
  }
  loaded = true;
  emit();
}

export const getSettings = () => current;
export const getRawSettings = getSettings;
export const settingsLoaded = () => loaded;

export function updateSettings(patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) {
  const changes = typeof patch === "function" ? patch(current) : patch;
  current = { ...current, ...changes, theme: "ps5" };
  emit();
  if (unread) pending = { ...pending, ...changes };
  else saveSoon();
}

export function resetThemeSettings() {
  updateSettings({
    styles: {}, titles: {}, iconSizes: {}, wallpapers: {}, tint: DEFAULTS.tint,
    bgBrightness: DEFAULTS.bgBrightness, animations: DEFAULTS.animations,
  });
}

export function resetAllSettings() {
  updateSettings({ ...DEFAULTS, enabled: current.enabled });
}

function useStore<T>(read: () => T): T {
  const [value, setValue] = useState(read);
  useEffect(() => {
    const update = () => setValue(read());
    const unsubscribe = onSettingsChange(update);
    update();
    return unsubscribe;
  }, [read]);
  return value;
}
export const useSettings = () => useStore(getSettings);
export const useSettingsLoaded = () => useStore(settingsLoaded);

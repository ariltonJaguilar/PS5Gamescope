import { collectionMenu } from "./common";
import type { MenuItem } from "./common";
import { openDestination } from "./destinations";
import { setStyle, style, THEME_STYLES } from "./engine/themeStyles";
import { openSteam } from "./library";
import { musicPlaybackItems } from "./musicPlayer";
import { FOOTER_MODES, getSettings, resetThemeSettings, TITLE_MODES, updateSettings } from "./settings";
import { getPacks, listWallpapers, refreshPacks } from "./steam";

let openSettings: (() => void) | null = null;
let wallpapers: string[] = [];
export const setThemeSettingsOpener = (open: (() => void) | null) => { openSettings = open; };
export const openThemeSettings = () => openSettings?.();

export function refreshThemeLists() {
  void refreshPacks();
  void listWallpapers().then(({ files }) => { wallpapers = files; });
}

const group = (label: string, sub: () => MenuItem[]): MenuItem => ({ label, sub });
const toggle = (label: string, read: () => boolean, write: (value: boolean) => void): MenuItem => ({
  label,
  get checked() { return read(); },
  keepOpen: true,
  switchState: read,
  action: () => write(!read()),
});
function choice<T>(label: string, options: { id: T; name: string }[], read: () => T, write: (value: T) => void) {
  return group(label, () => options.map(({ id, name }) => ({
    label: name, checked: id === read(), action: () => write(id),
  })));
}

export function essentialItems(moved: MenuItem[] = [], steamHome?: () => void): MenuItem[] {
  return [
    ...moved,
    ...(steamHome ? [{ label: "Steam Home", action: steamHome }] : []),
    { label: "Music player", action: () => { openDestination({ place: "music" }); } },
    group("Music playback", musicPlaybackItems),
    { label: "Captures", action: () => { openDestination({ place: "media" }); } },
  ];
}

export function themeSettingsItems(): MenuItem[] {
  const options = THEME_STYLES.ps5 ?? [];
  const sections = new Map<string, MenuItem[]>();
  for (const option of options) {
    const name = option.group ?? "Appearance";
    const items = sections.get(name) ?? [];
    items.push(choice(option.label, option.choices, () => style(getSettings(), "ps5", option.key), (value) => setStyle("ps5", option.key, value)));
    sections.set(name, items);
  }
  return [
    ...Array.from(sections, ([label, items]) => group(label, () => items)),
    group("Appearance", () => [
      choice("Game titles", TITLE_MODES, () => getSettings().titles.ps5 ?? "show", (value) =>
        updateSettings((s) => ({ titles: { ...s.titles, ps5: value } }))),
      choice("Wallpaper", [{ id: "", name: "Default" }, ...wallpapers.map((name) => ({ id: name, name }))],
        () => getSettings().wallpapers.ps5 ?? "",
        (value) => updateSettings((s) => ({ wallpapers: { ...s.wallpapers, ps5: value } }))),
      toggle("Background animations", () => getSettings().animations, (animations) => updateSettings({ animations })),
      toggle("TV mode", () => getSettings().tvMode, (tvMode) => updateSettings({ tvMode })),
      toggle("24-hour clock", () => getSettings().clock24, (clock24) => updateSettings({ clock24 })),
    ]),
    collectionMenu("ps5"),
    group("Audio", () => [
      toggle("Navigation sounds", () => getSettings().sounds, (sounds) => updateSettings({ sounds })),
      toggle("Background music", () => getSettings().backgroundMusic !== false, (backgroundMusic) => updateSettings({ backgroundMusic })),
      choice("Music pack", [{ id: "", name: "Default" }, ...getPacks().filter((pack) => pack.music).map((pack) => ({ id: pack.folder, name: pack.name }))],
        () => getSettings().musicPacks?.ps5 ?? "",
        (value) => updateSettings((s) => ({ musicPacks: { ...s.musicPacks, ps5: value } }))),
      ...(["sfxVolume", "musicVolume"] as const).map((key) =>
        choice(key === "sfxVolume" ? "Sound volume" : "Music volume",
          [0, 20, 40, 60, 80, 100].map((id) => ({ id, name: `${id}%` })),
          () => Math.round(getSettings()[key] / 20) * 20, (value) => updateSettings({ [key]: value }))),
    ]),
    group("Steam interface", () => [
      choice("Bottom bar", FOOTER_MODES, () => getSettings().footer, (footer) => updateSettings({ footer })),
      toggle("Themed keyboard", () => getSettings().keyboardSkin === true, (keyboardSkin) => updateSettings({ keyboardSkin })),
      { label: "Steam Quick Access", action: () => openSteam("qam") },
    ]),
    group("Reset appearance", () => [
      { label: "Reset PS5 settings", action: () => resetThemeSettings(), dialogOutcome: "confirm" },
      { label: "Cancel", dialogOutcome: "cancel" },
    ]),
  ];
}

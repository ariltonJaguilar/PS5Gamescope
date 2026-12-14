import { findModuleByExport, findModuleExport } from "@decky/ui";
import { keyboardClasses, steamDocuments } from "./keyboardSkins";
import { onSettingsChange } from "./settings";
import { playSideMenuSound, playScreenshotSound, playSwitchSound, playVirtualKeyboardSound, preloadSteamUiActionSounds } from "./steam";

type SoundDispatcher = {
  RegisterCallbackOnPlaySound: (callback: (type: number, immediate?: boolean) => void) => void;
  SuppressImminentNavSound: () => void;
  PlayNavSound(type: number, immediate?: boolean): void;
};

type SteamSoundSettings = {
  clientSettings: { enable_ui_sounds: boolean; enable_screenshot_sound?: boolean };
};

function isDispatcher(value: unknown): value is SoundDispatcher {
  const dispatcher = value as Partial<SoundDispatcher> | undefined;
  return typeof dispatcher?.PlayNavSound === "function" &&
    typeof dispatcher.RegisterCallbackOnPlaySound === "function" &&
    typeof dispatcher.SuppressImminentNavSound === "function";
}

type SideMenuStore = {
  GetOpenSideMenu(): number;
  OpenSideMenu(menu: number): void;
  CloseSideMenus(): void;
};

const NO_SIDE_MENU = 0;
const MAIN_MENU = 1;
const QUICK_ACCESS_MENU = 2;

type NativeAudioStore = {
  m_pendingSoundHandle?: number | null;
  m_pendingSoundType?: number | null;
  PlayNavSound(type: number): void;
};

function installSideMenuSound(openSound: number, closeSound: number, settings: SteamSoundSettings) {
  const store = (window as Window & { SteamUIStore?: {
    GamepadUIAudio?: NativeAudioStore;
    WindowStore?: { GamepadUIMainWindowInstance?: { MenuStore?: SideMenuStore } };
  } }).SteamUIStore;
  const main = store?.WindowStore?.GamepadUIMainWindowInstance?.MenuStore;
  const audio = store?.GamepadUIAudio;
  if (!main || !audio?.PlayNavSound) return undefined;
  const prototype = Object.getPrototypeOf(main) as SideMenuStore;
  const openOriginal = Object.getOwnPropertyDescriptor(prototype, "OpenSideMenu");
  const closeOriginal = Object.getOwnPropertyDescriptor(prototype, "CloseSideMenus");
  if (!openOriginal?.writable || typeof openOriginal.value !== "function" ||
      !closeOriginal?.writable || typeof closeOriginal.value !== "function") return undefined;

  const transition = (menus: SideMenuStore, next: number, run: () => void) => {
    const before = menus.GetOpenSideMenu();
    const previousSound = audio.m_pendingSoundHandle;
    run();
    if (before === next || menus.GetOpenSideMenu() !== next || !settings.clientSettings.enable_ui_sounds) return;
    const closing = next === NO_SIDE_MENU;
    const menu = closing ? before : next;
    if (menu !== MAIN_MENU && menu !== QUICK_ACCESS_MENU) return;
    const nativeCue = closing ? closeSound : openSound;
    const kind = menu === QUICK_ACCESS_MENU ? "quickAccess" : "main";
    if (!playSideMenuSound(kind, closing ? "close" : "open", () => audio.PlayNavSound(nativeCue))) return;
    // Replace only the native cue queued by this transition.
    const pending = audio.m_pendingSoundHandle;
    if (pending != null && pending !== previousSound && audio.m_pendingSoundType === nativeCue) {
      window.clearTimeout(pending);
      audio.m_pendingSoundHandle = null;
    }
  };
  const open = function (this: SideMenuStore, menu: number) {
    transition(this, menu, () => openOriginal.value.call(this, menu));
  };
  const close = function (this: SideMenuStore) {
    transition(this, NO_SIDE_MENU, () => closeOriginal.value.call(this));
  };
  prototype.OpenSideMenu = open;
  prototype.CloseSideMenus = close;
  return () => {
    if (prototype.OpenSideMenu === open) Object.defineProperty(prototype, "OpenSideMenu", openOriginal);
    if (prototype.CloseSideMenus === close) Object.defineProperty(prototype, "CloseSideMenus", closeOriginal);
  };
}

function installUiActionSounds() {
  const module = findModuleByExport(isDispatcher);
  const exports = Object.values(module ?? {});
  const dispatcher = exports.find(isDispatcher);
  const soundTypes = exports.find((value): value is { Typing: number; Screenshot?: number; ToggleOn?: number; ToggleOff?: number; OpenSideMenu?: number; CloseSideMenu?: number } =>
    typeof (value as { Typing?: unknown } | undefined)?.Typing === "number");
  const steam = findModuleExport((value) =>
    typeof value?.clientSettings?.enable_ui_sounds === "boolean") as SteamSoundSettings | undefined;
  if (!dispatcher || !soundTypes || !steam) return undefined;

  const original = dispatcher.PlayNavSound;
  const attached = new Map<Document, () => void>();
  const switchSignals = { on: 0, off: 0 };
  const switchSelector = ':is([role="switch"], [role="checkbox"])[aria-checked]';
  let typingSignals = 0;
  let active = true;
  let stopSideMenuSound: (() => void) | undefined;
  const keyboard = `.${keyboardClasses().classes.VirtualKeyboardContainer}`;
  const touch = (event: TouchEvent) => {
    const keys = new Set<Element>();
    for (const touch of Array.from(event.changedTouches)) {
      const target = touch.target as Element | null;
      const key = target?.closest?.("[data-key]");
      if (key?.closest(keyboard)) keys.add(key);
    }
    if (!keys.size) return;
    const before = typingSignals;
    // SteamOS gives touch keys haptic feedback without emitting the Typing cue.
    // Wait until Steam has handled this touch so platforms with audio keep one cue.
    queueMicrotask(() => {
      if (!active || !steam.clientSettings.enable_ui_sounds) return;
      const missing = keys.size - (typingSignals - before);
      for (let i = 0; i < missing; i++) playVirtualKeyboardSound(() => {});
    });
  };
  const attach = (doc: Document) => {
    const pending = new WeakMap<Element, { state: string; signal: number; time: number }>();
    const armSwitch = (event: Event) => {
      if (event.type === "keydown") {
        const press = event as KeyboardEvent;
        if (press.repeat || (press.key !== "Enter" && press.key !== " ")) return;
      }
      const target = event.target as Element | null;
      const control = target?.closest?.(switchSelector) ??
        target?.closest?.(".Panel")?.querySelector(switchSelector);
      if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;
      const state = control.getAttribute("aria-checked");
      if (state !== "true" && state !== "false") return;
      const time = performance.now();
      const old = pending.get(control);
      if (old?.state === state && time - old.time < 100) return;
      pending.set(control, { state, signal: state === "false" ? switchSignals.on : switchSignals.off, time });
    };
    const observer = new MutationObserver((changes) => {
      for (const { target } of changes) {
        const control = target as Element;
        const input = pending.get(control);
        if (!input) continue;
        const changed = control.getAttribute("aria-checked");
        if (changed === input.state) continue;
        pending.delete(control);
        if ((changed !== "true" && changed !== "false") || performance.now() - input.time > 1500) continue;
        const on = changed === "true";
        if (steam.clientSettings.enable_ui_sounds && input.signal === (on ? switchSignals.on : switchSignals.off)) {
          playSwitchSound(on);
        }
      }
    });
    observer.observe(doc.documentElement, { subtree: true, attributes: true, attributeFilter: ["aria-checked"] });
    const toggleInputs = ["click", "keydown", "vgp_onok"];
    for (const event of toggleInputs) doc.addEventListener(event, armSwitch, true);
    doc.addEventListener("touchstart", touch, { capture: true, passive: true });
    return () => {
      observer.disconnect();
      for (const event of toggleInputs) doc.removeEventListener(event, armSwitch, true);
      doc.removeEventListener("touchstart", touch, true);
    };
  };
  const scan = () => {
    if (!stopSideMenuSound && typeof soundTypes.OpenSideMenu === "number" && typeof soundTypes.CloseSideMenu === "number") {
      stopSideMenuSound = installSideMenuSound(soundTypes.OpenSideMenu, soundTypes.CloseSideMenu, steam);
    }
    const docs = new Set(steamDocuments());
    for (const doc of docs) if (!attached.has(doc)) attached.set(doc, attach(doc));
    for (const [doc, detach] of attached) if (!docs.has(doc)) {
      detach();
      attached.delete(doc);
    }
  };
  const play = function (this: SoundDispatcher, type: number, immediate?: boolean) {
    // Steam emits Typing on key activation, including pointer, touch and gamepad.
    // Use that signal before the audio store throttles consecutive navigation cues.
    const fallback = () => original.call(this, type, immediate);
    if (type === soundTypes.Typing) {
      typingSignals++;
      if (steam.clientSettings.enable_ui_sounds && playVirtualKeyboardSound(fallback)) return;
    } else if (type === soundTypes.Screenshot && steam.clientSettings.enable_ui_sounds &&
               steam.clientSettings.enable_screenshot_sound !== false && playScreenshotSound(fallback)) {
      return;
    } else if (type === soundTypes.ToggleOn || type === soundTypes.ToggleOff) {
      const on = type === soundTypes.ToggleOn;
      switchSignals[on ? "on" : "off"]++;
      if (steam.clientSettings.enable_ui_sounds && playSwitchSound(on, fallback)) return;
    }
    fallback();
  };
  dispatcher.PlayNavSound = play;
  scan();
  const refresh = window.setInterval(scan, 500);
  return () => {
    active = false;
    window.clearInterval(refresh);
    stopSideMenuSound?.();
    for (const detach of attached.values()) detach();
    if (dispatcher.PlayNavSound === play) dispatcher.PlayNavSound = original;
  };
}

export function startSteamUiActionSounds() {
  const off = onSettingsChange(preloadSteamUiActionSounds);
  preloadSteamUiActionSounds();
  let uninstall = installUiActionSounds();
  const timer = uninstall ? undefined : window.setInterval(() => {
    uninstall = installUiActionSounds();
    if (uninstall) window.clearInterval(timer);
  }, 1000);
  return () => {
    off();
    if (timer !== undefined) window.clearInterval(timer);
    uninstall?.();
  };
}

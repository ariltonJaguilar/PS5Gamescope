import { ControllerGlyph } from "./ControllerGlyph";
import { ButtonItem, DropdownItem, Navigation, PanelSection, PanelSectionRow, SliderField, staticClasses, TextField, ToggleField } from "@decky/ui";
import { definePlugin, routerHook } from "@decky/api";
import { useEffect, useRef, useState } from "react";
import { GamepadHomeFallback, HomeSwitch, SafeBoundary, showThemedHomeAgain, ThemedHome } from "./Home";
import { loadLibrary } from "./library";
import { useDiag, logInfo, reportError } from "./diag";
const PLUGIN_VERSION = "__DHT_VERSION__";
import { retryHome, useHomeFailure } from "./compatibility";
import { restoreFooter } from "./steam";
import { getSettings, initSettings, onSettingsChange, settingsLoaded, resetAllSettings, resetThemeSettings, SortMode, updateSettings, useSettings, useSettingsLoaded, FOOTER_MODES } from "./settings";
import { playHomeOpenSound, playSound, refreshPacks, restoreHeader, soundDiag } from "./steam";
import { getUiDocument } from "./cssvars";
import { useOtherPlugins } from "./otherPlugins";
import { startKeyboardSkins } from "./keyboardSkins";
import { startPs5SteamMenu } from "./ps5SteamMenu";
import { startSteamDownloadsStyle } from "./steamDownloadsStyle";
import { startSteamSystemSettingsStyle } from "./steamSystemSettingsStyle";
import { startSteamMediaAndGameStyle } from "./steamMediaStyle";
import { startSteamQuickAccessStyle } from "./steamQuickAccessStyle";
import { startSteamDialogSounds } from "./steamDialogSounds";
import { startSteamUiActionSounds } from "./steamUiActionSounds";
import { startSteamToastSounds } from "./steamToastSounds";
import { startPs5SteamToastStyle } from "./ps5SteamToastStyle";
import { startRuntimeDiagnostics } from "./runtimeDiagnostics";
import { refreshThemeLists } from "./themeSettingsMenu";

const ROUTE = "/ps5gamescope";
const HOME_ROUTE = "/library/home";
// Current Big Picture builds boot into the root route (recent games) instead
// of navigating through the older /library/home page first.
const GAMEPAD_HOME_ROUTE = "/";

type GamepadHistory = {
  location?: { pathname: string };
  listen(callback: (location: { pathname: string }, action: string) => void): () => void;
};

function startHomeOpenSound() {
  let history: GamepadHistory | undefined;
  let unlisten: (() => void) | undefined;
  let onHome = false;
  let entry = 0;

  const update = () => {
    if (!settingsLoaded()) return;
    const pathname = history?.location?.pathname;
    const route = pathname?.replace(/^\/routes(?=\/|$)/, "").replace(/\/$/, "") || GAMEPAD_HOME_ROUTE;
    const isHome = !!pathname && (route === HOME_ROUTE || route === GAMEPAD_HOME_ROUTE || route === ROUTE);
    if (isHome === onHome) return;
    onHome = isHome;
    const currentEntry = ++entry;
    if (isHome) playHomeOpenSound(() => entry === currentEntry);
  };

  const bindHistory = () => {
    const steam = window.SteamUIStore as { WindowStore?: {
      GamepadUIMainWindowInstance?: { m_history?: GamepadHistory };
    } } | undefined;
    const next = steam?.WindowStore?.GamepadUIMainWindowInstance?.m_history;
    if (next !== history) {
      unlisten?.();
      history = next;
      let previousPath = history?.location?.pathname;
      unlisten = history?.listen?.(({ pathname }, action) => {
        const from = previousPath;
        previousPath = pathname;
        if (action === "POP" && from && from !== pathname &&
            ![from, pathname].some((path) => /^(?:\/routes)?\/apprunning(?:\/|$)/.test(path)) &&
            settingsLoaded() && getSettings().enabled && getSettings().theme === "ps5") playSound("back");
        update();
      });
    }
    update();
  };

  const unsubscribeSettings = onSettingsChange(bindHistory);
  bindHistory();
  const timer = window.setInterval(bindHistory, 1000);
  return () => {
    ++entry;
    window.clearInterval(timer);
    unsubscribeSettings();
    unlisten?.();
  };
}

const HomeIcon = () => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="7" cy="8" r="4" />
    <circle cx="16.5" cy="7" r="3" opacity=".75" />
    <circle cx="13" cy="16" r="5" opacity=".9" />
  </svg>
);

function DeferredText({ label, initial, onCommit }: { label: string; initial: string; onCommit: (v: string) => void }) {
  const [v, setV] = useState(initial);
  const t = useRef<any>(null);
  useEffect(() => () => clearTimeout(t.current), []);
  return (
    <TextField
      label={label}
      value={v}
      onChange={(e: any) => {
        const nv = e.target.value;
        setV(nv);
        clearTimeout(t.current);
        t.current = setTimeout(() => onCommit(nv), 900);
      }}
      onBlur={() => onCommit(v)}
    />
  );
}

function Panel() {
  const failure = useHomeFailure();
  const s = useSettings();
  const loaded = useSettingsLoaded();
  const [advanced, setAdvanced] = useState(false);

  return (
    <>
      <PanelSection title="PS5Gamescope">
        <PanelSectionRow>
          <ToggleField label="Themed home screen" description="Replace Steam's home with the console theme" checked={s.enabled} onChange={(v) => updateSettings({ enabled: v })} />
        </PanelSectionRow>
        <PanelSectionRow>
          <ButtonItem
            layout="below"
            onClick={() => {
              showThemedHomeAgain();
              Navigation.CloseSideMenus();
              // The standalone page works even if Steam's home can't be patched.
              setTimeout(() => Navigation.Navigate(ROUTE), 80);
            }}
          >
            Open themed home
          </ButtonItem>
        </PanelSectionRow>
      </PanelSection>
      {failure && <PanelSection title="Steam Home restored"><PanelSectionRow><ButtonItem layout="below" description={failure} onClick={retryHome}>Retry themed home</ButtonItem></PanelSectionRow></PanelSection>}

      <PanelSection title="Advanced">
        <PanelSectionRow>
          <ToggleField label="Show advanced options" description="Steam UI, audio and library settings" checked={advanced} onChange={setAdvanced} />
        </PanelSectionRow>
        {advanced && (
          <>
            {s.enabled && (
              <PanelSectionRow>
                <ButtonItem layout="below" description="Steam's Home button / Library → Home shows the theme" onClick={() => { showThemedHomeAgain(); Navigation.CloseSideMenus(); setTimeout(() => Navigation.Navigate(HOME_ROUTE), 80); }}>
                  Go to Steam Home
                </ButtonItem>
              </PanelSectionRow>
            )}
            <PanelSectionRow><ToggleField label="TV mode" description="Safe screen margins and larger menu text" checked={s.tvMode} onChange={(tvMode) => updateSettings({ tvMode })} /></PanelSectionRow>
            <PanelSectionRow>
              <DropdownItem label="Library sort" rgOptions={[{ data: "recent", label: "Recently played" }, { data: "alpha", label: "A–Z" }, { data: "playtime", label: "Most played" }]} selectedOption={s.sort} onChange={(o) => updateSettings({ sort: o.data as SortMode })} />
            </PanelSectionRow>
            <PanelSectionRow>
              <DropdownItem label={<><ControllerGlyph button="A" /> on a game</>} rgOptions={[{ data: "theme", label: "Default" }, { data: "launch", label: "Launch right away" }, { data: "details", label: "Open Steam's game page" }]} selectedOption={s.aAction} onChange={(o) => updateSettings({ aAction: o.data })} />
            </PanelSectionRow>
            <PanelSectionRow><ToggleField label="ProtonDB badges" description="Community rating on game details (needs internet)" checked={s.badges.protondb} onChange={(v) => updateSettings((p) => ({ badges: { ...p.badges, protondb: v } }))} /></PanelSectionRow>
            <PanelSectionRow><ToggleField label="Steam Deck compatibility badges" checked={s.badges.deck} onChange={(v) => updateSettings((p) => ({ badges: { ...p.badges, deck: v } }))} /></PanelSectionRow>
            <PanelSectionRow><ToggleField label="Hide Steam's top bar" description="While the themed home is on screen" checked={s.hideSteamHeader} onChange={(v) => updateSettings({ hideSteamHeader: v })} /></PanelSectionRow>
            <PanelSectionRow><ToggleField label="Themed keyboard" description="Off by default. Steam's on-screen keyboard looks like the active console's keyboard, (a CSS Loader keyboard theme or a Points Shop keyboard wins)" checked={s.keyboardSkin === true} onChange={(v) => updateSettings({ keyboardSkin: v })} /></PanelSectionRow>
            <PanelSectionRow><DropdownItem label="Steam's bottom bar" description={<>Steam Menu · <ControllerGlyph button="A" /> Select · <ControllerGlyph button="B" /> Back, while the themed home is on screen</>} rgOptions={FOOTER_MODES.map((f) => ({ data: f.id, label: f.name }))} selectedOption={s.footer} onChange={(o) => updateSettings({ footer: o.data })} /></PanelSectionRow>
            <PanelSectionRow><ToggleField label="Background animations" checked={s.animations} onChange={(v) => updateSettings({ animations: v })} /></PanelSectionRow>
            <PanelSectionRow><ToggleField label="24-hour clock" checked={s.clock24} onChange={(v) => updateSettings({ clock24: v })} /></PanelSectionRow>
            <PanelSectionRow><DeferredText key={String(loaded)} label="Profile name (blank = Steam name)" initial={s.profileName} onCommit={(v) => updateSettings({ profileName: v })} /></PanelSectionRow>
            <PanelSectionRow><ToggleField label="Background music" description="Play menu music while the Home is visible" checked={s.backgroundMusic !== false} onChange={(v) => updateSettings({ backgroundMusic: v })} /></PanelSectionRow>
            <PanelSectionRow><ToggleField label="Navigation sounds" checked={s.sounds} onChange={(v) => updateSettings({ sounds: v })} /></PanelSectionRow>
            <PanelSectionRow><SliderField label="Sound volume" min={0} max={100} step={5} value={s.sfxVolume} showValue onChange={(v) => updateSettings({ sfxVolume: v })} /></PanelSectionRow>
            <PanelSectionRow><SliderField label="Music volume" min={0} max={100} step={5} value={s.musicVolume} showValue onChange={(v) => updateSettings({ musicVolume: v })} /></PanelSectionRow>
            <PanelSectionRow>
              <ButtonItem layout="below" description="After adding sound packs or wallpapers" onClick={refreshThemeLists}>
                Rescan sound packs and wallpapers
              </ButtonItem>
            </PanelSectionRow>
            <ResetSection />
          </>
        )}
      </PanelSection>
    </>
  );
}

function ResetSection() {
  const [armed, setArmed] = useState<"theme" | "all" | null>(null);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(null), 5000);
    return () => clearTimeout(timer);
  }, [armed]);
  return <>
    <PanelSectionRow><ButtonItem onClick={() => {
      if (armed === "theme") { resetThemeSettings(); setArmed(null); }
      else setArmed("theme");
    }}>{armed === "theme" ? "Press again to reset" : "Reset appearance"}</ButtonItem></PanelSectionRow>
    <PanelSectionRow><ButtonItem onClick={() => {
      if (armed === "all") { resetAllSettings(); setArmed(null); }
      else setArmed("all");
    }}>{armed === "all" ? "Press again to reset" : "Reset all settings"}</ButtonItem></PanelSectionRow>
  </>;
}

function Diagnostics() {
  const d = useDiag();
  const lib = loadLibrary(useSettings().source, "recent", 9999);
  const others = useOtherPlugins();
  const row = (k: string, v: string, bad?: boolean) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "2px 0" }}>
      <span style={{ color: "#8b929a" }}>{k}</span>
      <span style={{ color: bad ? "#ff8a80" : "#dcdedf", textAlign: "right", wordBreak: "break-word" }}>{v}</span>
    </div>
  );
  return (
    <PanelSection title="Diagnostics">
      <PanelSectionRow><div style={{fontSize:12}}>Automatic keyboard, input lifecycle and idle-overlay diagnostics run for thirty minutes after plugin load. Logs: ~/homebrew/logs/PS5Gamescope. Messages and typed text are excluded.</div></PanelSectionRow>
      <PanelSectionRow>
        <div>
          {row("Version", PLUGIN_VERSION)}
          {row("Settings (backend)", d.settingsBackend, d.settingsBackend !== "ok")}
          {row("Steam home patched", d.homePatchRenders ? `yes (${d.homePatchRenders}×)` : "not yet — open Steam's Home", !d.homePatchRenders)}
          {row("Themed home shown", d.themedMounts ? `${d.themedMounts}×` : "not yet", !d.themedMounts)}
          {row("Sound", soundDiag(useSettings().theme))}
          {row("Library", `${lib.games.length} games · ${lib.apps.length} apps · ${lib.collections.length} collections`, !lib.games.length)}
          {others.homes.length > 0 && row("Also replacing Home", `${others.homes.join(", ")}: only one home can show. Turn off its home option or this plugin.`, true)}
          {others.music.length > 0 && row("Other music", `${others.music.join(", ")} paused while theme music plays`)}
          {row("Last error", d.lastError || "none", !!d.lastError)}
        </div>
      </PanelSectionRow>
    </PanelSection>
  );
}

function BrowserChromeStyle() {
  return <style>{`
    #GamepadUI_Full_Root #header.FlexGrowWebBrowserURLBar { display: none !important; }
    .BasicUI:has(#header.FlexGrowWebBrowserURLBar) { --basicui-header-height: 0px !important; }
  `}</style>;
}

export default definePlugin(() => {
  logInfo(`frontend loaded v${PLUGIN_VERSION}`);
  initSettings();
  const stopHomeOpenSound = startHomeOpenSound();
  const stopDiagnostics = startRuntimeDiagnostics();
  const stopPs5SteamMenu = startPs5SteamMenu(showThemedHomeAgain);
  const stopSteamDownloadsStyle = startSteamDownloadsStyle();
  const stopSteamSystemSettingsStyle = startSteamSystemSettingsStyle();
  const stopSteamMediaAndGameStyle = startSteamMediaAndGameStyle();
  const stopSteamQuickAccessStyle = startSteamQuickAccessStyle();
  const stopPs5SteamToastStyle = startPs5SteamToastStyle();
  const stopSteamToastSounds = startSteamToastSounds();
  const stopSteamUiActionSounds = startSteamUiActionSounds();
  const stopSteamDialogSounds = startSteamDialogSounds();
  refreshPacks();
  let stopKeyboardSkins: (() => void) | null = null;
  try {
    stopKeyboardSkins = startKeyboardSkins();
  } catch (e) {
    reportError("keyboard skin", e);
  }
  routerHook.addRoute(
    ROUTE,
    () => (
      <SafeBoundary where="page" fallback={<div style={{ padding: 48, color: "#ccc" }}>PS5Gamescope: something went wrong. See Quick Access → Diagnostics.</div>}>
        <ThemedHome standalone />
      </SafeBoundary>
    ),
    { exact: true },
  );
  const patches: { route: string; patch: any }[] = [];
  const gamepadHomeFallbackName = "PS5GamescopeGamepadHomeFallback";
  try {
    routerHook.addGlobalComponent(gamepadHomeFallbackName, GamepadHomeFallback);
  } catch (e) {
    reportError("add gamepad home fallback", e);
  }
  const browserChromeStyleName = "PS5GamescopeBrowserChromeStyle";
  try {
    routerHook.addGlobalComponent(browserChromeStyleName, BrowserChromeStyle);
  } catch (e) {
    reportError("hide browser address bar", e);
  }
  for (const route of [HOME_ROUTE, GAMEPAD_HOME_ROUTE]) {
    try {
      const patch = routerHook.addPatch(route, (props: any) => {
        try {
          const original = props.children;
          if (original != null && original?.type !== HomeSwitch) props.children = <HomeSwitch original={original} />;
        } catch (e) {
          reportError(`home patch ${route}`, e);
        }
        return props;
      });
      patches.push({ route, patch });
    } catch (e) {
      reportError(`addPatch ${route}`, e);
    }
  }
  return {
    name: "PS5Gamescope",
    titleView: <div className={staticClasses.Title}>PS5Gamescope</div>,
    content: (
      <SafeBoundary fallback={<div style={{ padding: 16, color: "#ccc" }}>Settings failed to load.</div>}>
        <Panel />
        <Diagnostics />
      </SafeBoundary>
    ),
    icon: <HomeIcon />,
    onDismount() {
      stopHomeOpenSound();
      stopDiagnostics();
      stopPs5SteamMenu();
      stopSteamDownloadsStyle();
      stopSteamSystemSettingsStyle();
      stopSteamMediaAndGameStyle();
      stopSteamQuickAccessStyle();
      stopPs5SteamToastStyle();
      stopSteamToastSounds();
      stopSteamUiActionSounds();
      stopSteamDialogSounds();
      routerHook.removeRoute(ROUTE);
      routerHook.removeGlobalComponent(gamepadHomeFallbackName);
      routerHook.removeGlobalComponent(browserChromeStyleName);
      patches.forEach(({ route, patch }) => routerHook.removePatch(route, patch));
      stopKeyboardSkins?.();
      try {
        restoreHeader(getUiDocument() ?? document);
        restoreFooter(getUiDocument() ?? document);
      } catch {
        /* ignore */
      }
    },
  };
});

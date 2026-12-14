import { Navigation } from "@decky/ui";
import { Component, CSSProperties, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { DOWNLOAD_CSS, DownloadStatus } from "./downloadUi";
import { tintOf } from "./color";
import { transitionPage } from "./pageTransition";
import { failHome, useHomeFailure } from "./compatibility";
import { Destination, DestinationView, setDestinationOpener } from "./destinations";
import { LaunchView, useLaunchState, dismissLaunch } from "./launch";
import { essentialItems, setThemeSettingsOpener, themeSettingsItems } from "./themeSettingsMenu";
import { HomeApi, HomeCtx, MenuView, useMenu } from "./common";
import { Game, launchGame, loadLibrary, openGamePage } from "./library";
import { presentationVariables, PRESENTATION_CSS } from "./themePresentation";
import { getSettings, useSettings, useSettingsLoaded } from "./settings";
import { openNativeMediaGallery, playSound, refreshPacks, resumeSteamGame, restoreFooter, restoreHeader, useHiddenFooter, useHiddenHeader, useHomeMusic, userName } from "./steam";
import { bump, diag, logInfo, reportError, useDiag } from "./diag";
import { currentRoute } from "./otherPlugins";
import { setUiDocument } from "./cssvars";
import { Overlay, TrailerPlayer } from "./overlays";
import { MusicPlayerView, NowPlayingMini } from "./mediaCenter";
import { pushModalInput, StageHost } from "./input";
import { keyboardInset } from "./keyboardSkins";
import { Ps5Home } from "./themes/Ps5";

/** Falls back to `fallback` if anything inside throws (e.g. a Steam update). */
export class SafeBoundary extends Component<{ fallback: ReactNode; children: ReactNode; where?: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    reportError(this.props.where ?? "render", e);
    if (this.props.where === "home" || this.props.where?.startsWith("theme ")) failHome(e);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// "Show Steam's home" from inside a theme lasts until the home is left.
let steamHomeShown = false;
const steamHomeListeners = new Set<() => void>();
function setSteamHomeShown(v: boolean) {
  steamHomeShown = v;
  steamHomeListeners.forEach((l) => l());
}
function useSteamHomeShown() {
  const [v, setV] = useState(steamHomeShown);
  useEffect(() => {
    const l = () => setV(steamHomeShown);
    steamHomeListeners.add(l);
    return () => {
      steamHomeListeners.delete(l);
      setSteamHomeShown(false); // leaving the home resets it
    };
  }, []);
  return v;
}
export const showThemedHomeAgain = () => setSteamHomeShown(false);

/** Rendered in place of Steam's home route. */
export function HomeSwitch({ original }: { original: ReactNode }) {
  const s = useSettings();
  const loaded = useSettingsLoaded();
  const steamShown = useSteamHomeShown();
  const failure = useHomeFailure();
  useEffect(() => bump("homePatchRenders"), []);
  useEffect(() => {
    if (!loaded || !s.enabled || steamShown || failure) {
      logInfo(`[home-switch] showing Steam original: settingsLoaded=${loaded}, enabled=${s.enabled}, steamHomeShown=${steamShown}, failure=${failure || "none"}`);
    }
  }, [loaded, s.enabled, steamShown, failure]);
  if (!loaded || !s.enabled || steamShown || failure) return <>{original}</>;
  return (
    <SafeBoundary
      where="home"
      fallback={
        <>
          {original}
          <ErrorBanner />
        </>
      }
    >
      <ThemedHome />
    </SafeBoundary>
  );
}

/** Steam's newer Big Picture home can bypass the old /library/home route patch.
 * Keep the themed home available as a global fallback only on that route. */
export function GamepadHomeFallback() {
  const settings = useSettings();
  const loaded = useSettingsLoaded();
  const diagnostics = useDiag();
  const [ready, setReady] = useState(false);
  const [, refreshRoute] = useState(0);
  useEffect(() => {
    const delay = setTimeout(() => setReady(true), 300);
    const interval = setInterval(() => refreshRoute((value) => value + 1), 500);
    return () => { clearTimeout(delay); clearInterval(interval); };
  }, []);
  const isHome = currentRoute() === "/library/home";
  if (!ready || !loaded || !settings.enabled || !isHome || diagnostics.homePatchRenders > 0) return null;
  return <ThemedHome standalone />;
}

/** Shown over Steam's home when the themed home failed, so it's never silent. */
function ErrorBanner() {
  return (
    <div style={{ position: "fixed", left: 20, right: 20, bottom: 60, zIndex: 50, padding: "10px 16px", borderRadius: 8, background: "rgba(120,20,20,0.9)", color: "#fff", fontSize: 14 }}>
      PS5Gamescope couldn't show the themed home: {diag.lastError || "unknown error"}. Quick Access → PS5Gamescope → Diagnostics has details.
    </div>
  );
}

export function ThemedHome({ standalone }: { standalone?: boolean }) {
  const s = useSettings();
  const root = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<Document | null>(null);
  // Steam's keyboard (STEAM + X, a search box) opens under our fixed home: end the home above it while it is open
  const [kbInset, setKbInset] = useState(0);
  useEffect(() => {
    if (!doc) return;
    const iv = setInterval(() => { const h = keyboardInset(doc); setKbInset((v) => (v === h ? v : h)); }, 250);
    return () => clearInterval(iv);
  }, [doc]);
  useEffect(() => {
    setDoc(root.current?.ownerDocument ?? null);
    setUiDocument(root.current?.ownerDocument ?? null);
    bump("themedMounts");
  }, []);

  // Library: re-read on mount and periodically (installs, new plays).
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => setRev((r) => r + 1), 30000);
    return () => clearInterval(iv);
  }, []);
  const collectionChoice = s.themeCollections?.[s.theme];
  const librarySource = collectionChoice?.source ?? s.source;
  const lib = useMemo(() => loadLibrary(librarySource, s.sort, s.maxGames, collectionChoice?.ids), [librarySource, collectionChoice, s.sort, s.maxGames, rev]);
  // Empty libraries are valid; a missing/changed Steam API is a compatibility failure.
  if (lib.error) throw new Error(lib.error);

  useHiddenHeader(doc, s.hideSteamHeader);
  useHiddenFooter(doc, s.footer);
  useEffect(() => () => { restoreHeader(doc); restoreFooter(doc); }, [doc]);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [destination,setDestination] = useState<Destination|null>(null);
  const launching = useLaunchState();
  const themeMenu = useMenu();
  useEffect(() => (themeMenu.isOpen ? pushModalInput((p) => themeMenu.handle(p)) : undefined), [themeMenu.isOpen]);
  const openThemeSettings = () => {
    themeMenu.open([...essentialItems([], () => api.showSteamHome()), ...themeSettingsItems()], "PS5Gamescope", { page: true });
  };
  useEffect(() => { setThemeSettingsOpener(openThemeSettings); return () => setThemeSettingsOpener(null); });
  useEffect(() => {
    setDestinationOpener((next) => {
      transitionPage(s, () => {
        if (next.place === "media" || next.place === "downloads") {
          setOverlay(null);
          setDestination(null);
          if (next.place === "media") openNativeMediaGallery(next.game?.gameid);
          else { Navigation.Navigate("/library/downloads"); Navigation.CloseSideMenus(); }
        } else if (next.place === "music") {
          setOverlay({ kind: "music" });
          setDestination(null);
        } else {
          setOverlay(null);
          setDestination(next);
        }
      }, doc);
    });
    return () => setDestinationOpener(null);
  }, [s.animations, doc]);
  useEffect(()=>()=>dismissLaunch(),[]);
  useEffect(()=>{if(overlay)setDestination(null);},[overlay]);

  const [, setPacksRevision] = useState(0);
  useEffect(() => {
    let active = true;
    void refreshPacks().then(() => { if (active) setPacksRevision((revision) => revision + 1); });
    return () => { active = false; };
  }, []);
  useHomeMusic("ps5", !launching && !overlay);

  const api: HomeApi = useMemo(
    () => ({
      lib,
      refreshLibrary: () => setRev((r) => r + 1),
      settings: s,
      activate: (g: Game, themeDefault: () => void) => {
        if (resumeSteamGame(g.appid, g.gameid)) return;
        const a = getSettings().aAction;
        if (a === "launch") launchGame(g);
        else if (a === "details") openGamePage(g);
        else themeDefault();
      },
      launch: (g: Game) => {
        launchGame(g);
      },
      details: (g: Game) => {
        playSound("open");
        openGamePage(g);
      },
      nativeMenu: (g: Game) => setDestination({place:"game",game:g}),
      showSteamHome: () => setDestination({ place: "mainmenu" }),
      openSettings: openThemeSettings,
      openMedia: (appid?: number) => {
        playSound("open");
        openNativeMediaGallery(appid === undefined ? undefined : lib.byId.get(appid)?.gameid ?? String(appid));
      },
      playTrailer: (g: Game) => {
        playSound("open");
        setOverlay({ kind: "trailer", game: g });
      },
      user: userName(),
      busy: overlay !== null || destination !== null || launching !== null,
    }),
    [lib, s, overlay !== null, destination !== null, launching !== null],
  );

  const accent = tintOf(s);
  const themeStyle = accent ? { "--dht-accent": accent } as CSSProperties : {};
  return (
    // zIndex 1: Steam's own popups (context menus, modals) must paint above us.
    <div ref={root} data-dht-root="" data-tv={s.tvMode} data-motion={s.animations} data-dht-theme="ps5" className="dht-root dht-theme-ps5" style={{ position: "fixed", inset: 0, bottom: kbInset, zIndex: standalone ? 900 : 1, background: "#000", overflow: "hidden", fontFamily: "var(--dht-font, inherit)", userSelect: "none" }}>
      <div className="dht-safe-area" style={{ position: "absolute", inset: s.tvMode ? "3%" : "0", ...presentationVariables(s), ...themeStyle }}>
      <style>{PRESENTATION_CSS}</style>
      <style>{`.dht-root[data-tv=true] .dht-menu-item{font-size:25px!important;min-height:44px}.dht-root[data-motion=false] *{animation:none!important;transition:none!important}@media(prefers-reduced-motion:reduce){.dht-root *{animation:none!important;transition:none!important}}`}</style>
      <HomeCtx.Provider value={api}>
        <SafeBoundary
          key="ps5"
          where="theme ps5"
          fallback={
            <div style={{ color: "#ddd", padding: 60, fontSize: 20, lineHeight: 1.5 }}>
              PS5Gamescope hit an error. Use Diagnostics in Quick Access to retry.
              <div style={{ marginTop: 16, fontSize: 15, color: "#f99", fontFamily: "monospace" }}>{diag.lastError}</div>
            </div>
          }
        >
          <StageHost><Ps5Home /></StageHost>
        </SafeBoundary>
      </HomeCtx.Provider>
      {overlay?.kind === "trailer" && <div className="dht-themed-media"><TrailerPlayer game={overlay.game} onClose={() => setOverlay(null)} /></div>}
      {overlay?.kind === "music" && <div className="dht-themed-media"><MusicPlayerView onClose={() => setOverlay(null)} /></div>}
      {!overlay && !destination && !launching && <NowPlayingMini onOpen={() => { playSound("open"); setOverlay({ kind: "music" }); }} />}
      {destination && <DestinationView destination={destination} settings={s} lib={lib}
        onClose={() => transitionPage(s, () => setDestination(null), doc)}
        onLaunch={launchGame}
        onMedia={() => { setDestination(null); openNativeMediaGallery(destination.game?.gameid); }}
        onTrailer={(game) => setOverlay({ kind: "trailer", game })} />}
      <style>{DOWNLOAD_CSS}</style>
      <DownloadStatus settings={s} hidden={!!overlay || !!destination || !!launching} />
      <MenuView menu={themeMenu} />
      {launching && <LaunchView value={launching} settings={s} />}
      </div>
    </div>
  );
}

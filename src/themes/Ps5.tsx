// PS5 home: Games / Media tabs, a row of rounded tiles at the top with a
// larger focused game and its logo beneath the compact part of the row,
// full-bleed hero art, a Play button and activity cards underneath.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BatteryGlyph, GameArt, Icon, IconName, MenuItem, MenuView, useHome, useMenu, useRemembered } from "../common";
import { clamp, hasModalInput, Press, Stage, ThemeRoot, useStage } from "../input";
import { Game, openAchievementLibrary, openAchievements, openNativeGamePage, openSteam, SteamPlace } from "../library";
import { useAchievementList, useFriendsWhoPlay } from "../activity";
import { GameCommunityMedia, loadGameCommunityMedia, useCommunityScreenshots, useScreenshots } from "../media";
import { GameNewsItem, loadGameNews } from "../gameNews";
import { openSteamWebWithGlass } from "../steamNewsBack";
import { openSteamTradingCards } from "../steamTradingCards";
import { showTitle } from "../settings";
import { Badges } from "../badges";
import { fmtTime, openWithEnterSound, playBackUnavailableSound, playChangeSpaceSound, playSound, SteamStatus, useBattery, useClock, useSteamRunningAppIds, useSteamStatus, useWallpaper } from "../steam";
import { setStyle, styleOf } from "../engine/themeStyles";
import { useReportFocus } from "../focus";
import { keyboardInset } from "../keyboardSkins";
import { onPs5LibraryRequested } from "../ps5LibraryShortcut";
import { fmtPrice, loadStoreDetails, loadStoreLists, StoreDetails, StoreItem } from "../store";
import { CGS_PS5_STYLES } from "./ps5Styles";
import { openSteamNews, Ps5WelcomeDashboard } from "./Ps5Welcome";
import { Ps5AchievementInfoDialog } from "./Ps5AchievementInfoDialog";
import { Ps5FriendsDialog } from "./Ps5FriendsDialog";
import { Ps5GameOptionsMenu } from "./Ps5GameOptionsMenu";
import { Ps5PowerMenu } from "./Ps5PowerMenu";
import { Ps5NotificationMenu } from "./Ps5NotificationMenu";
import { Ps5ProfileMenu } from "./Ps5ProfileMenu";
import { Ps5ConfirmDialog } from "./Ps5ConfirmDialog";
import { ps5CompactPlaytime, ps5Text, usePs5Locale } from "./ps5Locale";
import { openSteamGameProperties } from "../steamProperties";
import { openDestination } from "../destinations";
import { loadSteamGameTradingCards, SteamGameTradingCardSet } from "../steamCards";
import { Ps5DownloadsMenu } from "./Ps5Downloads";
import { LibrarySort, librarySortOptions, Ps5LibraryPage, sortLibraryGames } from "./Ps5LibraryPage";
import { Ps5LibraryWallpaper } from "./Ps5LibraryWallpaper";

// Welcome-hub style wallpaper colours (shown behind non-game tiles, or always with "Wallpaper colour").
const WALLS: Record<string, string> = {
  dark: "radial-gradient(ellipse at 70% 30%, #263040, #07090d 70%)",
  black: "#000",
  blue: "radial-gradient(ellipse at 70% 30%, #1d4f9a, #061633 70%)",
  purple: "radial-gradient(ellipse at 70% 30%, #5a3a8c, #120a24 70%)",
  light: "radial-gradient(ellipse at 70% 30%, #e9edf3, #9aa6b8 75%)",
};
const warmedGameArt = new Set<string>();
const PS5_PIN_LIMIT = 5;
const PS5_HOME_GAME_LIMIT = 10;
function readPinnedGameIds(value: string | undefined): number[] {
  try {
    const parsed = JSON.parse(value ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, PS5_PIN_LIMIT);
  } catch { return []; }
}
// [unfocused tile, focused tile] on the 1280px design surface. The PS5 home
// keeps the focused cover prominent while its neighbours stay compact.
const SIZES: Record<string, [number, number]> = {
  small: [100, 168],
  normal: [116, 194],
  large: [130, 216],
};

type Tile = { key: string; label: string; game?: Game; icon?: IconName; place?: SteamPlace; run?: () => void; welcome?: boolean };
type Zone = "tabs" | "tiles" | "play" | "cards" | "achievementShowcase" | "communityMedia" | "dlc";

/** Read an explicit player limit only when Steam's app overview exposes one. */
function playerCountLabel(game: Game | undefined, locale: "pt-BR" | "en"): string | null {
  const overview = game?.overview;
  if (!overview || typeof overview !== "object") return null;
  const keys = ["m_nMaxPlayers", "m_nMaxPlayersSupported", "max_players", "maxPlayers", "player_count", "playerCount"];
  const minKeys = ["m_nMinPlayers", "min_players", "minPlayers"];
  const readNumber = (obj: any, names: string[]) => {
    for (const key of names) {
      const value = Number(obj?.[key]);
      if (Number.isFinite(value) && value > 0) return value;
    }
    return 0;
  };
  const max = readNumber(overview, keys);
  const min = readNumber(overview, minKeys);
  if (!max) return null;
  const count = min > 1 && min < max ? `${min}–${max}` : `${max}`;
  return locale === "pt-BR" ? `${count} ${max === 1 ? "jogador" : "jogadores"}` : `${count} ${max === 1 ? "player" : "players"}`;
}

function playerModeLabel(details: StoreDetails | null, locale: "pt-BR" | "en"): string | null {
  const labels: Record<number, string> = locale === "pt-BR"
    ? { 2: "Um jogador", 1: "Multijogador", 9: "Cooperativo", 36: "Cooperativo online", 37: "Cooperativo local", 38: "Cooperativo em tela dividida", 39: "PvP em tela dividida", 47: "Cooperativo em LAN", 48: "PvP em LAN", 49: "PvP", 24: "Tela dividida", 27: "Multijogador multiplataforma" }
    : { 2: "Single-player", 1: "Multiplayer", 9: "Co-op", 36: "Online co-op", 37: "Local co-op", 38: "Shared/split-screen co-op", 39: "Shared/split-screen PvP", 47: "LAN co-op", 48: "LAN PvP", 49: "PvP", 24: "Shared/split screen", 27: "Cross-platform multiplayer" };
  const modes = [...new Set((details?.playerModes ?? []).map((id) => labels[id]).filter(Boolean))];
  return modes.length ? modes.slice(0, 3).join(" · ") : null;
}

function dlcOwnership(appid: number, games: Game[]): boolean | null {
  if (games.some((game) => game.appid === appid)) return true;
  const root = globalThis as any;
  try {
    const overview = root.appStore?.GetAppOverviewByAppID?.(appid) ?? root.appStore?.GetAppOverviewByAppID?.(String(appid));
    for (const key of ["m_bIsOwned", "m_bIsSubscribed", "is_owned", "owned", "isSubscribed"]) {
      if (typeof overview?.[key] === "boolean") return overview[key];
    }
    // Steam's client API confirms ownership when installed; false also means
    // simply "not installed", so it cannot establish that a DLC was never bought.
    if (root.SteamClient?.Apps?.BIsDlcInstalled?.(appid) === true) return true;
  } catch { /* unknown is safer than showing a false ownership claim */ }
  return null;
}

/** Keep the focused item inside its shelf immediately, including while a key repeats. */
function keepShelfItemVisible(viewport: HTMLElement | null, target: HTMLElement | null, margin: number) {
  if (!viewport || !target) return;
  const view = viewport.getBoundingClientRect();
  const item = target.getBoundingClientRect();
  if (item.right > view.right - margin) viewport.scrollLeft += item.right - view.right + margin;
  else if (item.left < view.left + margin) viewport.scrollLeft += item.left - view.left - margin;
}

export function Ps5Home() {
  const api = useHome();
  const s = api.settings;
  const { W, H, scale } = useStage();
  const now = useClock(15000);
  const locale = usePs5Locale();
  const bat = useBattery();
  const profile = useSteamStatus();
  const runningAppIds = useSteamRunningAppIds();
  const playLabel = (game: Game) => runningAppIds.has(game.appid)
    ? (locale === "pt-BR" ? "Continuar" : "Resume")
    : ps5Text(locale, "play");
  const wall = useWallpaper("ps5");
  const menu = useMenu();
  const st = styleOf(s, "ps5");
  const hubBg = st<string>("hubBackground");
  const fade = st<string>("transition");
  const labelPos = st<string>("tileLabel");
  const showCards = st<boolean>("activityCards");
  const pinnedGameIds = readPinnedGameIds(st<string>("pinnedGames"));
  const gameOrder = [...pinnedGameIds.map((id) => api.lib.games.find((game) => game.appid === id)).filter((game): game is Game => !!game), ...api.lib.games.filter((game) => !pinnedGameIds.includes(game.appid))].slice(0, PS5_HOME_GAME_LIMIT);
  const wallCss = WALLS[st<string>("wallpaper")] ?? WALLS.dark;

  const [tab, setTab] = useRemembered<"games" | "media">("ps5-tab", st<string>("startTab") === "media" ? "media" : "games");
  const gamesTiles: Tile[] = [
    { key: "store", label: ps5Text(locale, "steamStore"), icon: "store", place: "store" },
    { key: "welcome", label: ps5Text(locale, "welcome"), welcome: true },
    ...gameOrder.map((g) => ({ key: `g${g.appid}`, label: g.name, game: g })),
    { key: "lib", label: ps5Text(locale, "gameLibrary"), icon: "library", place: "library" },
  ];
  const mediaTiles: Tile[] = [
    { key: "shots", label: ps5Text(locale, "mediaGallery"), icon: "photo", place: "media" },
    { key: "web", label: ps5Text(locale, "webBrowser"), icon: "globe", place: "browser" },
    { key: "dl", label: ps5Text(locale, "downloads"), icon: "download", place: "downloads" },
    { key: "friends", label: ps5Text(locale, "friends"), icon: "friends", place: "friends" },
    ...api.lib.apps.map((g) => ({ key: `a${g.appid}`, label: g.name, game: g })),
  ];
  const tiles = tab === "games" ? gamesTiles : mediaTiles;
  const [selG, setSelG] = useRemembered("ps5-g-welcome-v2", 1);
  const [selM, setSelM] = useRemembered("ps5-m", 0);
  const sel = clamp(tab === "games" ? selG : selM, 0, tiles.length - 1);
  const setSel = (i: number) => (tab === "games" ? setSelG(i) : setSelM(i));
  const [zone, setZone] = useState<Zone>("tiles");
  const [psel, setPsel] = useState(0);
  const [csel, setCsel] = useState(0);
  const [achievementSel, setAchievementSel] = useState(0);
  const [achievementInfoId, setAchievementInfoId] = useState<string | null>(null);
  const [revealedAchievementIds, setRevealedAchievementIds] = useState<Set<string>>(() => new Set());
  const [friendsDialogOpen, setFriendsDialogOpen] = useState(false);
  const [gameOptionsOpen, setGameOptionsOpen] = useState(false);
  const [gameContextOpen, setGameContextOpen] = useState(false);
  const [steamSideMenuContainer, setSteamSideMenuContainer] = useState<HTMLElement | null>(null);
  const [steamSideMenu, setSteamSideMenu] = useState<"notifications" | "profile" | "power" | "downloads" | null>(null);
  const [steamSideMenuAnchor, setSteamSideMenuAnchor] = useState({ left: 0, top: 0 });
  const [notificationMenuOpen, setNotificationMenuOpen] = useState(false);
  const [notificationMenuAnchor, setNotificationMenuAnchor] = useState({ left: 0, top: 0 });
  const [dismissedNotificationCount, setDismissedNotificationCount] = useState(0);
  const notificationBellRef = useRef<HTMLDivElement>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileMenuAnchor, setProfileMenuAnchor] = useState({ left: 0, top: 0 });
  const profileAvatarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<{ kind: "notifications" | "profile" | "power" | "downloads"; container: HTMLElement; rect: DOMRect }>).detail;
      if (!detail?.container || !detail.rect) return;
      const rect = detail.rect;
      setSteamSideMenuContainer(detail.container);
      const panelHeight = detail.kind === "notifications" || detail.kind === "downloads" ? Math.min(620, H - 82) : detail.kind === "profile" ? Math.min(500, H - 28) : 0;
      setSteamSideMenuAnchor({
        left: (rect.left + rect.width / 2) / scale,
        top: Math.max(12, rect.top / scale - panelHeight - 12),
      });
      setSteamSideMenu(detail.kind);
      if (detail.kind === "notifications") setDismissedNotificationCount(profile.notifications ?? 0);
    };
    const close = () => setSteamSideMenu(null);
    window.addEventListener("cgs-ps5-steam-side-menu", receive);
    window.addEventListener("cgs-ps5-steam-side-menu-close", close);
    return () => {
      window.removeEventListener("cgs-ps5-steam-side-menu", receive);
      window.removeEventListener("cgs-ps5-steam-side-menu-close", close);
    };
  }, [profile.notifications, scale]);
  const [uninstallConfirm, setUninstallConfirm] = useState<Game | null>(null);
  const [gameOptionsAnchor, setGameOptionsAnchor] = useState({ left: 0, top: 0 });
  const [communityMediaSel, setCommunityMediaSel] = useState(0);
  const [dlcSel, setDlcSel] = useState(0);
  const [showHiddenGames, setShowHiddenGames] = useRemembered("ps5-library-show-hidden", false);
  const [librarySort, setLibrarySort] = useState<LibrarySort>("name");
  const [libraryMode, setLibraryMode] = useState<"closed" | "grid" | "search">("closed");
  const libraryExpanded = libraryMode !== "closed";
  useEffect(() => onPs5LibraryRequested(() => {
    setTab("games");
    setSelG(gamesTiles.length - 1);
    setZone("tiles");
    setLibraryMode("grid");
  }), [gamesTiles.length, setTab, setSelG]);
  const [welcomeNewsCount, setWelcomeNewsCount] = useState(0);
  const [welcomeNewsUrls, setWelcomeNewsUrls] = useState<string[]>([]);
  const [storeLists, setStoreLists] = useState<Record<string, StoreItem[]> | null>(null);
  const [storeFeatureDetails, setStoreFeatureDetails] = useState<StoreDetails | null>(null);
  const [gameStoreDetails, setGameStoreDetails] = useState<StoreDetails | null>(null);
  const [gameDlcDetails, setGameDlcDetails] = useState<StoreDetails[]>([]);
  const storeShelfRef = useRef<HTMLDivElement>(null);
  const achievementShelfRef = useRef<HTMLDivElement>(null);
  const gamePanelsRef = useRef<HTMLDivElement>(null);
  const communityMediaShelfRef = useRef<HTMLDivElement>(null);
  const dlcShelfRef = useRef<HTMLDivElement>(null);
  const gameOptionsButtonRef = useRef<HTMLDivElement>(null);
  const gameOptionsLayerRef = useRef<HTMLDivElement>(null);
  const [tsel, setTsel] = useState(0);
  const cur = tiles[sel];
  const g = cur?.game;
  const playerCount = playerCountLabel(g, locale);
  const isWelcome = !!cur?.welcome;
  const isStorePreview = cur?.place === "store";
  const isLibraryPreview = cur?.place === "library";
  const installedLibraryGames = isLibraryPreview ? api.lib.allOwned.filter((game) => game.installed && (showHiddenGames || !game.hidden)) : [];
  const libraryPreviewGames = sortLibraryGames(installedLibraryGames, librarySort, locale).slice(0, 10);
  const librarySortLabel = librarySortOptions(locale).find((option) => option.id === librarySort)?.label;
  const gameAchievements = useAchievementList(g, 350);
  const gameFriends = useFriendsWhoPlay(g);
  const gameFriendsOnline = gameFriends.filter((friend) => friend.online);
  const gameFriendsOnlineSummary = gameFriendsOnline.length === 1
    ? `${gameFriendsOnline[0].name} ${locale === "pt-BR" ? "está online" : "is online"}`
    : gameFriendsOnline.length > 1
      ? locale === "pt-BR"
        ? `${gameFriendsOnline[0].name} e outros ${gameFriendsOnline.length - 1} estão online`
        : `${gameFriendsOnline[0].name} and ${gameFriendsOnline.length - 1} others are online`
      : "";
  const localScreenshots = useScreenshots();
  const communityScreenshots = useCommunityScreenshots();
  const [gameCommunityMedia, setGameCommunityMedia] = useState<GameCommunityMedia[] | null>(null);
  useEffect(() => {
    let alive = true;
    setGameCommunityMedia(null);
    if (g) loadGameCommunityMedia(g.appid).then((items) => alive && setGameCommunityMedia(items));
    return () => { alive = false; };
  }, [g?.appid]);
  const [gameTradingCards, setGameTradingCards] = useState<SteamGameTradingCardSet | null>(null);
  useEffect(() => {
    let alive = true;
    setGameTradingCards(null);
    if (g) loadSteamGameTradingCards(g.appid).then((set) => alive && setGameTradingCards(set));
    return () => { alive = false; };
  }, [g?.appid]);
  const gameScreenshots = [
    ...(localScreenshots ?? []).filter((shot) => shot.appid === g?.appid).map((shot) => ({ url: shot.url, href: "" })),
    ...(communityScreenshots ?? []).filter((shot) => shot.appid === g?.appid).map((shot) => ({ url: shot.url, href: shot.href })),
  ].filter((shot, index, all) => all.findIndex((entry) => entry.url === shot.url) === index);
  const [gameNews, setGameNews] = useState<GameNewsItem>();
  useEffect(() => {
    let alive = true;
    setGameNews(undefined);
    if (g) loadGameNews([g], locale).then((items) => alive && setGameNews(items[0]));
    return () => { alive = false; };
  }, [g?.appid, locale]);
  const storeFeature = storeLists?.featured?.[0] ?? storeLists?.top?.[0];
  const storeShelfItems = [
    ...(storeLists?.top ?? []).slice(0, 8).map((item) => ({ ...item, shelf: locale === "pt-BR" ? "Mais vendidos" : "Top sellers" })),
    ...(storeLists?.specials ?? []).slice(0, 6).map((item) => ({ ...item, shelf: locale === "pt-BR" ? "Ofertas" : "Special offers" })),
    ...(storeLists?.new ?? []).slice(0, 6).map((item) => ({ ...item, shelf: locale === "pt-BR" ? "Lançamentos" : "New releases" })),
  ].filter((item, index, all) => all.findIndex((entry) => entry.id === item.id) === index);
  const storeFocusableCount = storeShelfItems.length + (storeFeature ? 1 : 0);
  useReportFocus(g);

  useEffect(() => { loadStoreLists().then(setStoreLists).catch(() => {}); }, []);
  useEffect(() => {
    let alive = true;
    const visibleGames = Array.from(new Map(tiles.slice(Math.max(0, sel - 1), sel + 13).flatMap((tile) => tile.game ? [[tile.game.appid, tile.game] as const] : [])).values());
    for (const game of visibleGames) {
      for (const url of game.art.logo.slice(0, 2)) {
        if (!url || warmedGameArt.has(url)) continue;
        warmedGameArt.add(url);
        const image = new Image();
        image.src = url;
      }
    }
    let cursor = 0;
    const worker = async () => {
      while (alive && cursor < visibleGames.length) {
        const game = visibleGames[cursor++];
        try { await loadStoreDetails(game.appid); } catch { /* details can load later if selected */ }
      }
    };
    void Promise.all(Array.from({ length: Math.min(4, visibleGames.length) }, worker));
    return () => { alive = false; };
  }, [sel, tab, api.lib.games.length]);
  useEffect(() => {
    let alive = true;
    setStoreFeatureDetails(null);
    if (isStorePreview && storeFeature) loadStoreDetails(storeFeature.id).then((details) => alive && setStoreFeatureDetails(details)).catch(() => {});
    return () => { alive = false; };
  }, [isStorePreview, storeFeature?.id]);
  useEffect(() => {
    if (!isStorePreview || zone !== "cards") return;
    const viewport = storeShelfRef.current;
    const target = csel > 0 ? viewport?.querySelector<HTMLElement>(`[data-store-index="${csel - 1}"]`) : undefined;
    if (!viewport || !target) return;
    keepShelfItemVisible(viewport, target, 28);
  }, [isStorePreview, zone, csel, storeShelfItems.length, storeFeature?.id]);

  useEffect(() => {
    let alive = true;
    setGameStoreDetails(null);
    setGameDlcDetails([]);
    if (g) loadStoreDetails(g.appid).then(async (details) => {
      if (!alive) return;
      setGameStoreDetails(details);
      const dlcIds = details?.dlc ?? [];
      if (dlcIds.length) {
        const items = await Promise.all(dlcIds.slice(0, 12).map((appid) => loadStoreDetails(appid).catch(() => null)));
        if (alive) setGameDlcDetails(items.filter((item): item is StoreDetails => !!item));
      }
    }).catch(() => {});
    return () => { alive = false; };
  }, [g?.appid]);
  const overview = g?.overview;
  const localDescription = [overview?.short_description, overview?.shortDescription, overview?.m_strShortDescription, overview?.description, overview?.summary]
    .find((value) => typeof value === "string" && value.trim());
  const gameDescription = typeof localDescription === "string"
    ? localDescription.replace(/<[^>]*>/g, "").trim()
    : gameStoreDetails && gameStoreDetails.id === g?.appid ? gameStoreDetails.short : "";

  const [bg, setBg] = useState<Game | undefined>(g);
  const [previousBg, setPreviousBg] = useState<Game | undefined>();
  const bgRef = useRef<Game | undefined>(g);
  useEffect(() => {
    let finishFade: ReturnType<typeof setTimeout> | undefined;
    const t = setTimeout(() => {
      const previous = bgRef.current;
      if (previous?.appid === g?.appid) return;
      setPreviousBg(previous);
      setBg(g);
      bgRef.current = g;
      finishFade = setTimeout(() => setPreviousBg(undefined), 550);
    }, 250);
    return () => { clearTimeout(t); if (finishFade) clearTimeout(finishFade); };
  }, [g?.appid, tab]);

  const achievementItems = gameAchievements.items;
  const achievementInfo = achievementItems.find((achievement) => achievement.id === achievementInfoId);
  const achievementInfoHidden = !!achievementInfo?.hidden && !achievementInfo.achieved && !revealedAchievementIds.has(achievementInfo.id);
  const communityMedia = (gameCommunityMedia ?? []).filter((media) => media.appid === g?.appid);
  const hasAchievements = !!g && (gameAchievements.total > 0 || (gameStoreDetails?.id === g.appid && (gameStoreDetails.achievementsTotal ?? 0) > 0));
  const hasTradingCards = !!gameTradingCards?.cards.length;
  const hasCommunityMedia = communityMedia.length > 0;
  const hasDlc = gameDlcDetails.length > 0;
  const cards = g && showCards
    ? [
        ...(hasAchievements ? [{ kind: "achievements", title: ps5Text(locale, "gameAchievements"), sub: `${gameAchievements.unlocked} / ${gameAchievements.total || gameStoreDetails?.achievementsTotal || 0}`, run: () => openAchievements(g) }] : []),
        ...(hasTradingCards ? [{ kind: "tradingCards", title: locale === "pt-BR" ? "Cartinhas do jogo" : "Game trading cards", sub: (() => {
          const ownedKinds = gameTradingCards!.cards.filter((card) => card.owned > 0).length;
          const ownedCopies = gameTradingCards!.cards.reduce((sum, card) => sum + card.owned, 0);
          return locale === "pt-BR" ? `${ownedKinds}/${gameTradingCards!.cards.length} tipos · ${ownedCopies} cópias` : `${ownedKinds}/${gameTradingCards!.cards.length} types · ${ownedCopies} copies`;
        })(), run: () => openSteamTradingCards(g.appid) }] : []),
        { kind: "friends", title: ps5Text(locale, "friendsWithGame"), sub: gameFriends.length ? `${gameFriends.length} ${ps5Text(locale, gameFriends.length === 1 ? "friend" : "friendsPlural")}` : ps5Text(locale, "noFriendsWithGame"), run: () => setFriendsDialogOpen(true) },
        ...(gameScreenshots.length ? [{ kind: "screenshots", title: ps5Text(locale, "gameScreenshots"), sub: `${gameScreenshots.length} ${ps5Text(locale, gameScreenshots.length === 1 ? "capture" : "captures")}`, run: () => api.openMedia(g.appid), image: gameScreenshots[0]?.url }] : []),
        { kind: "news", title: ps5Text(locale, "gameNews"), sub: gameNews?.title ?? ps5Text(locale, "noGameNews"), run: () => openSteamNews(gameNews?.url ?? `https://store.steampowered.com/news/app/${g.appid}`), image: gameNews?.image || gameNews?.fallbackImage || g.art.landscape[0] },
      ]
    : [];
  const lowerRows: Zone[] = [hasAchievements ? "achievementShowcase" : null, hasCommunityMedia ? "communityMedia" : null, hasDlc ? "dlc" : null].filter((row): row is Zone => !!row);
  const lowerRowNext = (from: Zone, direction: -1 | 1): Zone | null => {
    const index = lowerRows.indexOf(from);
    return lowerRows[index + direction] ?? null;
  };
  useEffect(() => {
    const viewport = achievementShelfRef.current;
    const target = viewport?.querySelector<HTMLElement>(`[data-achievement-index="${achievementSel}"]`);
    if (!viewport || !target) return;
    keepShelfItemVisible(viewport, target, 24);
  }, [achievementSel, achievementItems.length]);
  useEffect(() => {
    const viewport = gamePanelsRef.current;
    const target = viewport?.querySelector<HTMLElement>(`[data-game-card-index="${csel}"]`);
    if (!viewport || zone !== "cards" || !target) return;
    keepShelfItemVisible(viewport, target, 22);
  }, [zone, csel, cards.length]);
  useEffect(() => {
    const viewport = communityMediaShelfRef.current;
    const target = viewport?.querySelector<HTMLElement>(`[data-community-media-index="${communityMediaSel}"]`);
    if (!viewport || !target) return;
    keepShelfItemVisible(viewport, target, 24);
  }, [communityMediaSel, communityMedia.length]);
  useEffect(() => {
    const viewport = dlcShelfRef.current;
    const target = viewport?.querySelector<HTMLElement>(`[data-dlc-index="${dlcSel}"]`);
    if (!viewport || !target) return;
    keepShelfItemVisible(viewport, target, 24);
  }, [dlcSel, gameDlcDetails.length]);
  useEffect(() => {
    if (!profile.notifications) setDismissedNotificationCount(0);
  }, [profile.notifications]);
  const openNotificationMenu = () => {
    const rect = notificationBellRef.current?.getBoundingClientRect();
    if (rect) setNotificationMenuAnchor({ left: (rect.left + rect.width / 2) / scale, top: rect.bottom / scale + 10 });
    setDismissedNotificationCount(profile.notifications ?? 0);
    setNotificationMenuOpen(true);
  };
  const openProfileMenu = () => {
    const rect = profileAvatarRef.current?.getBoundingClientRect();
    if (rect) setProfileMenuAnchor({ left: (rect.left + rect.width / 2) / scale, top: rect.bottom / scale + 12 });
    setProfileMenuOpen(true);
  };
  const openLibrarySearch = () => {
    setTab("games");
    setSelG(gamesTiles.length - 1);
    setZone("tiles");
    setLibraryMode("search");
    playSound("open");
  };
  const topIcons: { icon: IconName; run: () => void }[] = [
    { icon: "search", run: openLibrarySearch },
    { icon: "gear", run: () => openSteam("settings") },
    { icon: "bell", run: openNotificationMenu },
    { icon: "user", run: openProfileMenu },
  ];

  const openLibraryGame = (game: Game) => {
    setLibraryMode("closed");
    playSound("open");
    openNativeGamePage(game);
  };

  const activateLibraryGame = (game: Game) => openWithEnterSound(() => {
    if (runningAppIds.has(game.appid)) {
      setLibraryMode("closed");
      api.launch(game);
    } else openLibraryGame(game);
  });

  const activateTile = (t: Tile | undefined) => {
    if (!t) return;
    openWithEnterSound(() => {
      if (t.welcome) { setZone("cards"); setCsel(0); }
      else if (t.game) api.activate(t.game, () => api.launch(t.game!));
      else if (t.place === "media") api.openMedia();
      else if (t.place === "store") openSteamWebWithGlass("https://store.steampowered.com/");
      else if (t.place === "library") { setLibraryMode("grid"); playSound("open"); }
      else if (t.place) openSteam(t.place);
    });
  };

  const latestGame = [...api.lib.all].sort((a, b) => b.lastPlayed - a.lastPlayed || b.playtime - a.playtime)[0];
  const activateWelcome = (index: number, _game?: Game, url?: string, appId?: number) => openWithEnterSound(() => {
    if (index === 0) latestGame ? api.activate(latestGame, () => api.launch(latestGame)) : openSteam("library");
    else if (index === 1) {
      const releaseAppId = appId ?? storeLists?.new?.[0]?.id ?? storeLists?.featured?.[0]?.id;
      if (releaseAppId) openSteamWebWithGlass(`https://store.steampowered.com/app/${releaseAppId}/`);
      else openSteam("store");
    }
    else if (index === 2) latestGame ? openAchievements(latestGame) : openSteam("library");
    else if (index === 3) openSteamWebWithGlass("https://steamcommunity.com/my/");
    else if (index === 4) api.openMedia();
    else if (index === 5) openAchievementLibrary();
    else if (index === 6) openDestination({ place: "friends" });
    else if (index >= 7 && (url ?? welcomeNewsUrls[index - 7])) openSteamNews(url ?? welcomeNewsUrls[index - 7]);
  });

  const openGameOptions = () => {
    if (!g) return;
    const button = gameOptionsButtonRef.current?.getBoundingClientRect();
    const layer = gameOptionsLayerRef.current?.getBoundingClientRect();
    const menuHeight = 5 * 45 + 18;
    if (button && layer) {
      const left = (button.right - layer.left) / scale + 12;
      const top = (button.bottom - layer.top) / scale - menuHeight;
      setGameOptionsAnchor({ left, top });
    } else setGameOptionsAnchor({ left: x0 + 300, top: playY - menuHeight });
    setZone("tiles");
    setGameContextOpen(false);
    setGameOptionsOpen(true);
    playSound("menu");
  };

  const openGameContextMenu = (tileIndex = sel, targetGame = tiles[tileIndex]?.game) => {
    if (!targetGame) return;
    if (tileIndex !== sel) setSel(tileIndex);
    const selectedTile = gameOptionsLayerRef.current?.querySelector<HTMLElement>(`[data-ps5-tile-index="${tileIndex}"]`);
    const layer = gameOptionsLayerRef.current?.getBoundingClientRect();
    const menuHeight = 3 * 45 + 18;
    if (selectedTile && layer) {
      const tile = selectedTile.getBoundingClientRect();
      const rightLeft = (tile.right - layer.left) / scale + 12;
      const leftLeft = (tile.left - layer.left) / scale - 322;
      const left = rightLeft + 310 <= W - 16 ? rightLeft : Math.max(16, leftLeft);
      const top = ((tile.top + tile.bottom) / 2 - layer.top) / scale - menuHeight / 2;
      setGameOptionsAnchor({ left, top });
    } else setGameOptionsAnchor({ left: x0 + 300, top: playY - menuHeight });
    setGameOptionsOpen(false);
    setGameContextOpen(true);
    playSound("menu");
  };

  const closeGameOptions = () => { setGameOptionsOpen(false); setGameContextOpen(false); };
  const toggleGamePin = () => {
    if (!g) return;
    const pinned = pinnedGameIds.includes(g.appid);
    if (!pinned && pinnedGameIds.length >= PS5_PIN_LIMIT) return;
    const nextPins = pinned ? pinnedGameIds.filter((id) => id !== g.appid) : [...pinnedGameIds, g.appid];
    setStyle("ps5", "pinnedGames", JSON.stringify(nextPins));
    const nextOrder = [...nextPins.map((id) => api.lib.games.find((game) => game.appid === id)).filter((game): game is Game => !!game), ...api.lib.games.filter((game) => !nextPins.includes(game.appid))].slice(0, PS5_HOME_GAME_LIMIT);
    const nextIndex = nextOrder.findIndex((game) => game.appid === g.appid);
    if (nextIndex >= 0) setSel(nextIndex + 2);
  };
  const canPinGame = pinnedGameIds.includes(g?.appid ?? -1) || pinnedGameIds.length < PS5_PIN_LIMIT;
  const confirmUninstall = (game: Game) => {
    closeGameOptions();
    setUninstallConfirm(game);
  };
  const performUninstall = () => {
    const game = uninstallConfirm;
    setUninstallConfirm(null);
    if (!game) return;
    const installs = (globalThis as any).SteamClient?.Installs;
    if (typeof installs?.OpenUninstallWizard === "function") {
      // Steam's current signature is (appIds, remoteClientId, dontPrompt).
      installs.OpenUninstallWizard([game.appid], "0", true);
    }
  };
  const gameOptions = g ? [
    { label: locale === "pt-BR" ? "Ver detalhes" : "View details", icon: "info" as const, opensScreen: true, run: () => openNativeGamePage(g) },
    { label: ps5Text(locale, "gameAchievements"), icon: "trophy" as const, opensScreen: true, run: () => openAchievements(g) },
    { label: ps5Text(locale, "gameScreenshots"), icon: "photo" as const, opensScreen: true, run: () => api.openMedia(g.appid) },
    { label: ps5Text(locale, "watchTrailer"), icon: "video" as const, opensScreen: true, run: () => api.playTrailer(g) },
    { label: locale === "pt-BR" ? "Abrir loja" : "Browse Store", icon: "store" as const, opensScreen: true, run: () => openSteamWebWithGlass(`https://store.steampowered.com/app/${g.appid}/`) },
  ] : [];
  const installGame = (game: Game) => {
    const installs = (globalThis as any).SteamClient?.Installs;
    if (typeof installs?.OpenInstallWizard === "function") {
      installs.OpenInstallWizard([game.appid], "0");
    } else openNativeGamePage(game);
  };
  const baseGameContextOptions = (game: Game) => [
    game.installed
      ? { label: locale === "pt-BR" ? "Desinstalar" : "Uninstall", icon: "trash" as const, run: () => confirmUninstall(game) }
      : { label: locale === "pt-BR" ? "Instalar" : "Install", icon: "download" as const, opensScreen: true, run: () => installGame(game) },
    { label: locale === "pt-BR" ? "Propriedades" : "Properties", icon: "gear" as const, opensScreen: true, run: () => openSteamGameProperties(game.appid) },
  ];
  const libraryGameContextOptions = (game: Game) => [
    ...(game.installed ? [{ label: playLabel(game), icon: "play" as const, opensScreen: true, run: () => api.launch(game) }] : []),
    { label: locale === "pt-BR" ? "Abrir detalhes" : "Open details", icon: "info" as const, opensScreen: true, run: () => openLibraryGame(game) },
    ...baseGameContextOptions(game),
  ];
  const gameContextOptions = g ? [
    ...baseGameContextOptions(g),
    { label: locale === "pt-BR" ? "Manter na tela inicial" : "Keep in Home", icon: "home" as const, checked: pinnedGameIds.includes(g.appid), disabled: !canPinGame, run: toggleGamePin },
  ] : [];

  const options = () => {
    const extra: MenuItem[] = [
      { label: ps5Text(locale, "homeSettings"), action: api.openSettings },
      { label: ps5Text(locale, "home"), action: api.showSteamHome },
    ];
    menu.open(g ? [{ label: playLabel(g), action: () => api.launch(g) }, { label: ps5Text(locale, "watchTrailer"), action: () => api.playTrailer(g) }, { label: ps5Text(locale, "gameDetails"), action: () => api.details(g) }, { label: ps5Text(locale, "gameOptions"), action: () => api.nativeMenu(g) }, ...extra] : extra, g?.name);
  };

  const switchTab = (t: "games" | "media") => {
    if (t === tab) return;
    setTab(t);
    setZone("tiles");
    playSound("tab");
  };

  const onInput = (p: Press): boolean => {
    if (p.btn === "b" && p.repeat) return true;
    if (libraryExpanded || menu.handle(p)) return true;
    const b = p.btn;
    if (b === "y" || b === "menu") {
      if (b === "menu" && g) openGameOptions();
      else options();
      return true;
    }
    if (b === "b") {
      if (zone === "tiles") {
        playBackUnavailableSound();
        return true;
      }
      if (lowerRows.includes(zone)) setZone(lowerRowNext(zone, -1) ?? "cards");
      else if (zone === "cards" && !isWelcome && !isStorePreview) setZone("play");
      else setZone("tiles");
      playSound("back");
      return true;
    }
    if (b === "select" && g) { openGameContextMenu(); return true; }
    if (b === "l1") return switchTab("games"), true;
    if (b === "r1") return switchTab("media"), true;
    const lr = b === "left" ? -1 : b === "right" ? 1 : 0;
    if (g && (b === "up" || b === "down")) {
      const fromOverview = zone === "cards";
      if ((fromOverview && b === "down") || lowerRows.includes(zone)) {
        const next = fromOverview ? lowerRows[0] : lowerRowNext(zone, b === "up" ? -1 : 1);
        const destination = next ?? (b === "up" ? "cards" : null);
        if (destination) {
          setZone(destination);
          if (b === "down") {
            if (fromOverview) setAchievementSel(0);
            if (zone !== "communityMedia") setCommunityMediaSel(0);
            setDlcSel(0);
          }
          playChangeSpaceSound();
        }
        return true;
      }
    }
    switch (zone) {
      case "tabs": {
        // 0 games, 1 media, 2.. top-right icons
        const n = 2 + topIcons.length;
        if (lr) {
          const nx = clamp(tsel + lr, 0, n - 1);
          if (nx !== tsel) (setTsel(nx), playSound("move"));
        } else if (b === "down") (setZone("tiles"), playSound("move"));
        else if (b === "a") {
          if (tsel === 0) switchTab("games");
          else if (tsel === 1) switchTab("media");
          else openWithEnterSound(topIcons[tsel - 2].run);
        }
        return true;
      }
      case "tiles":
        if (lr) {
          const nx = clamp(sel + lr, 0, tiles.length - 1);
          if (nx !== sel) (setSel(nx), playSound("tile"));
        } else if (b === "up") (setZone("tabs"), setTsel(tab === "games" ? 0 : 1), playSound("move"));
        else if (b === "down") {
          if (isLibraryPreview) { setLibraryMode("grid"); playSound("open"); }
          else { setZone(isWelcome || isStorePreview ? "cards" : "play"); if (isWelcome || isStorePreview) setCsel(0); else setPsel(0); }
          playSound("move");
        } else if (b === "a") activateTile(cur);
        else if (b === "x" && g) openWithEnterSound(() => api.launch(g));
        return true;
      case "play":
        if (lr) setPsel(clamp(psel + lr, 0, 1));
        else if (b === "up") (setZone("tiles"), playSound("move"));
        else if (b === "down" && cards.length) (setZone("cards"), setCsel(0), playSound("move"));
        else if (b === "a") {
          if (psel === 0) {
            if (g) openWithEnterSound(() => api.launch(g));
            else activateTile(cur);
          } else openWithEnterSound(g ? openGameOptions : options);
        }
        return true;
      case "cards":
        if (isStorePreview) {
          if (lr) {
            const nx = clamp(csel + lr, 0, Math.max(0, storeFocusableCount - 1));
            if (nx !== csel) (setCsel(nx), playSound("move"));
          } else if (b === "down") {
            if (csel === 0 && storeShelfItems.length) (setCsel(1), playSound("move"));
          } else if (b === "up") {
            if (csel > 0) (setCsel(0), playSound("move"));
            else (setZone("tiles"), playSound("move"));
          } else if (b === "a") {
            const item = csel === 0 ? storeFeature : storeShelfItems[csel - 1];
            if (item) openWithEnterSound(() => openSteamWebWithGlass(`https://store.steampowered.com/app/${item.id}/`));
          }
          return true;
        }
        if (isWelcome) {
          let nx = csel;
          if (lr) {
            if (csel < 2) nx = clamp(csel + lr, 0, 1);
            else if (csel === 2) nx = lr > 0 ? 3 : 2;
            else if (csel === 3) nx = lr > 0 ? 4 : 2;
            else if (csel === 4) nx = lr > 0 && welcomeNewsCount ? 7 : 3;
            else if (csel === 5) nx = lr > 0 ? 6 : 5;
            else if (csel === 6) nx = lr > 0 && welcomeNewsCount ? 7 : 5;
            else if (csel === 7) nx = lr > 0 && welcomeNewsCount > 1 ? 8 : 4;
            else if (csel > 7) nx = lr > 0 ? clamp(csel + 1, 7, 6 + welcomeNewsCount) : csel - 1;
          } else if (b === "down") {
            if (csel === 0) nx = 2; else if (csel === 1) nx = 3;
            else if (csel === 2) nx = 5; else if (csel === 3) nx = 6;
          } else if (b === "up") {
            if (csel === 2) nx = 0; else if (csel === 3 || csel === 4) nx = 1;
            else if (csel === 5) nx = 2; else if (csel === 6) nx = 3;
            else if (csel >= 7) nx = 4;
            else { setZone("tiles"); playSound("move"); return true; }
          } else if (b === "a") { activateWelcome(csel); return true; }
          if (nx !== csel) (setCsel(nx), playSound("move"));
          return true;
        }
        if (lr) {
          const nx = clamp(csel + lr, 0, cards.length - 1);
          if (nx !== csel) (setCsel(nx), playSound("move"));
        } else if (b === "up") (setZone("play"), playSound("move"));
        else if (b === "a" && cards[csel]) openWithEnterSound(cards[csel].run);
        return true;
      case "achievementShowcase":
        if (lr) {
          const nx = clamp(achievementSel + lr, 0, Math.max(0, achievementItems.length - 1));
          if (nx !== achievementSel) (setAchievementSel(nx), playSound("move"));
        } else if (b === "a") {
          const achievement = achievementItems[achievementSel];
          if (achievement) openWithEnterSound(() => setAchievementInfoId(achievement.id));
        }
        return true;
      case "communityMedia":
        if (lr) {
          const nx = clamp(communityMediaSel + lr, 0, Math.max(0, communityMedia.length - 1));
          if (nx !== communityMediaSel) (setCommunityMediaSel(nx), playSound("move"));
        } else if (b === "a") {
          const shot = communityMedia[communityMediaSel];
          if (shot) openWithEnterSound(() => openSteamWebWithGlass(shot.href));
        }
        return true;
      case "dlc":
        if (lr) {
          const nx = clamp(dlcSel + lr, 0, Math.max(0, gameDlcDetails.length - 1));
          if (nx !== dlcSel) (setDlcSel(nx), playSound("move"));
        } else if (b === "a") {
          const item = gameDlcDetails[dlcSel];
          if (item) openWithEnterSound(() => openSteamWebWithGlass(`https://store.steampowered.com/app/${item.id}/`));
        }
        return true;
    }
    return false;
  };

  const homeInput = useRef(onInput);
  homeInput.current = onInput;
  useEffect(() => {
    const doc = gameOptionsLayerRef.current?.ownerDocument;
    const view = doc?.defaultView;
    if (!doc || !view) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.repeat ||
          event.altKey || event.ctrlKey || event.metaKey || hasModalInput()) return;
      const steam = (window as Window & { SteamUIStore?: {
        WindowStore?: { GamepadUIMainWindowInstance?: { MenuStore?: { GetOpenSideMenu(): number } } };
      } }).SteamUIStore;
      if (steam?.WindowStore?.GamepadUIMainWindowInstance?.MenuStore?.GetOpenSideMenu() || keyboardInset(doc)) return;
      const dialogs = doc.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"], [role="alertdialog"], .DialogContent:has(.DialogFooter .DialogButton)');
      if (Array.from(dialogs).some((dialog) => dialog.getClientRects().length && !dialog.closest('[aria-hidden="true"]'))) return;
      if (homeInput.current({ btn: "b", repeat: false })) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    view.addEventListener("keydown", keydown, true);
    return () => view.removeEventListener("keydown", keydown, true);
  }, []);

  // ───── layout ─────
  const [tileSize, selectedTileSize] = SIZES[st<string>("tileSize")] ?? SIZES.normal;
  const T = isLibraryPreview ? Math.round(tileSize * .75) : tileSize;
  const TS = isLibraryPreview ? Math.round(selectedTileSize * .73) : selectedTileSize;
  const GAP = 14;
  const rowY = 96;
  // Keep the action row clear of the game description and let the lower rows
  // sit just below the fold until the user navigates down to them.
  const cardsY = H - 25;
  const playY = cardsY - 92;
  const cardHeight = 148;
  const achievementY = cardsY + cardHeight + 18;
  const communityMediaY = achievementY + (hasAchievements ? 240 : 0);
  const dlcY = communityMediaY + (hasCommunityMedia ? 222 : hasAchievements ? 250 : 0);
  const x0 = 70;
  const gamePanelCardWidth = Math.max(160, Math.min(340, (W - x0 * 2 - 42) / 4));
  const visibleTradingCardCount = Math.max(1, Math.floor((gamePanelCardWidth - 34 + 6) / (38 + 6)));
  const labelW = labelPos === "beside" ? Math.min(330, 14 * (cur?.label.length ?? 0) + 40) : 0;
  const belowX = x0 + TS + GAP;
  const xOf = (i: number) => {
    if (i < sel) return x0 - (sel - i) * (T + GAP);
    if (i === sel) return x0;
    return x0 + TS + GAP + labelW + (i - sel - 1) * (T + GAP);
  };
  const focusedRowY = zone === "achievementShowcase" ? achievementY : zone === "communityMedia" ? communityMediaY : zone === "dlc" ? dlcY : 0;
  const scrollOffset = !isWelcome && !isStorePreview
    ? zone === "cards" ? Math.max(0, cardsY + cardHeight - H * 0.62)
      : focusedRowY ? Math.max(0, focusedRowY - H * 0.52) : 0
    : 0;
  const storeHeroTop = rowY + TS + 20;
  const storeHeroHeight = Math.max(160, Math.min(H * 0.17, 360));
  const storeShelfTop = storeHeroTop + storeHeroHeight + 22;

  return (
    <ThemeRoot onInput={onInput} hints={libraryExpanded ? undefined : { a: g ? playLabel(g) : ps5Text(locale, "select"), y: ps5Text(locale, "options"), menu: ps5Text(locale, "options") }}>
      <Stage background="#000">
        {/* background */}
        <div className="dht-ps5-bg cgs-ps5-background" style={{ position: "absolute", inset: 0, background: `var(--dht-ps5-bg, ${wallCss})` }} />
        {wall && hubBg !== "solid" && <img src={wall} style={{ position: "absolute", inset: 0, width: W, height: H, objectFit: "cover" }} />}
        {previousBg && hubBg !== "solid" && (
          <div key={`previous-${previousBg.appid}`} style={{ position: "absolute", inset: 0, overflow: "hidden", animation: fade === "cut" ? "none" : "dhtCrossfadeOut5 550ms ease-out forwards" }}>
            <GameArt g={previousBg} kind="hero" style={{ width: W, height: H, ...(hubBg === "blur" ? { filter: "blur(28px) saturate(1.2)", transform: "scale(1.12)" } : {}) }} />
          </div>
        )}
        {bg && hubBg !== "solid" && (
          <div key={bg.appid} style={{ position: "absolute", inset: 0, overflow: "hidden", animation: fade === "cut" ? "none" : "dhtCrossfade5 450ms ease-out" }}>
            <GameArt g={bg} kind="hero" style={{ width: W, height: H, ...(hubBg === "blur" ? { filter: "blur(28px) saturate(1.2)", transform: "scale(1.12)" } : {}) }} />
          </div>
        )}
        {!g && <div className="cgs-ps5-symbols" aria-hidden="true"><i>△</i><i>○</i><i>×</i><i>□</i><i>△</i><i>○</i><i>×</i><i>□</i></div>}
        <div className="cgs-ps5-vignette" style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.25) 55%, rgba(0,0,0,0.1) 100%), linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0.0) 60%, rgba(0,0,0,0.8) 100%)" }} />
        <style>{`@keyframes dhtCrossfade5 { from { opacity: 0 } to { opacity: 1 } } @keyframes dhtCrossfadeOut5 { from { opacity: 1 } to { opacity: 0 } }`}</style>

        <Ps5LibraryWallpaper active={isLibraryPreview || libraryExpanded} animated={s.animations} />

        <div ref={gameOptionsLayerRef} className="cgs-ps5-home-content" data-library-expanded={libraryExpanded} aria-hidden={libraryExpanded || undefined} style={{ position: "absolute", inset: 0, transform: scrollOffset ? `translateY(-${scrollOffset}px)` : "none" }}>
          {/* tabs */}
          <div className="cgs-ps5-tabs" style={{ position: "absolute", left: x0, top: 30, display: "flex", gap: 34, fontSize: 22, color: "#fff" }}>
            {(["games", "media"] as const).map((t, i) => (
              <span key={t} className="dht-ps5-tab cgs-ps5-tab" data-selected={tab === t} data-focused={zone === "tabs" && tsel === i} style={{ fontWeight: tab === t ? 600 : 300, opacity: tab === t ? 1 : 0.6, padding: "2px 10px", borderRadius: 16 }}>
                {t === "games" ? ps5Text(locale, "games") : ps5Text(locale, "media")}
              </span>
            ))}
          </div>
          {/* top-right */}
          <div className="cgs-ps5-topbar" style={{ position: "absolute", right: 40, top: 26, display: "flex", alignItems: "center", gap: 22, color: "#fff" }}>
            {st<string>("topBar") !== "clock" && topIcons.map((ic, i) => (
              <div key={i} ref={ic.icon === "bell" ? notificationBellRef : ic.icon === "user" ? profileAvatarRef : undefined} onClick={() => openWithEnterSound(ic.run)} style={{ position: "relative", width: 40, height: 40, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", background: zone === "tabs" && tsel === i + 2 ? "rgba(255,255,255,0.18)" : "transparent" }}>
                {ic.icon === "user" ? <Ps5ProfileAvatar status={profile} /> : <Ps5TopIcon name={ic.icon} />}
                {ic.icon === "bell" && !!profile.notifications && profile.notifications > dismissedNotificationCount && <i aria-label={`${profile.notifications - dismissedNotificationCount} unread notifications`} style={{ position: "absolute", right: 3, top: 3, width: 9, height: 9, borderRadius: "50%", background: "#ff476f", border: "2px solid rgba(7,25,55,.95)" }} />}
              </div>
            ))}
            {bat && st<string>("topBar") !== "clock" && <BatteryGlyph level={bat.level} charging={bat.charging} w={28} />}
            <span style={{ fontSize: 22, fontWeight: 300 }}>{fmtTime(now, s.clock24)}</span>
          </div>

          {/* tiles */}
          {tiles.map((t, i) => {
            if (i < sel - 1 || i > sel + 12) return null;
            const on = i === sel;
            const size = on ? TS : T;
            return (
              <div key={t.key} data-ps5-tile-index={i} onContextMenu={t.game ? (event) => { event.preventDefault(); event.stopPropagation(); openGameContextMenu(i, t.game); } : undefined} onClick={()=>{setZone("tiles");if(t.place==="library"){setSel(i);activateTile(t);}else if(on || (t.game && runningAppIds.has(t.game.appid))){setSel(i);activateTile(t);}else{setSel(i);playSound("move");}}} className="dht-ps5-tile dht-tile cgs-ps5-tile" data-selected={on} data-name={t.label} data-focused={on && zone === "tiles"} style={{ position: "absolute", left: xOf(i), top: rowY, width: size, height: size, borderRadius: on ? 20 : 14, overflow: "hidden", transition: "left 220ms cubic-bezier(.2,.75,.25,1), width 220ms, height 220ms", boxShadow: "0 5px 16px rgba(0,0,0,0.36)", background: t.welcome || t.place === "store" || t.place === "library" ? "rgba(8,18,36,.32)" : "#1b1f27", backdropFilter: t.welcome || t.place === "store" || t.place === "library" ? "blur(16px) saturate(1.2)" : undefined, border: t.welcome || t.place === "store" || t.place === "library" ? "1px solid rgba(255,255,255,.2)" : undefined, boxSizing: "border-box" }}>
                {t.welcome ? (
                  <Ps5WelcomeMark />
                ) : t.game ? (
                  <GameArt g={t.game} kind="portrait" position="50% 25%" style={{ width: "100%", height: "100%" }} />
                ) : (
                    <div style={{ width: "100%", height: "100%", background: t.place === "store" || t.place === "library" ? "rgba(255,255,255,.055)" : "linear-gradient(145deg,#3b4352,#1a1e26)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon name={t.icon ?? "apps"} size={on ? 54 : 40} color="#fff" />
                  </div>
                )}
              </div>
            );
          })}
          {cur && !isWelcome && !isStorePreview && labelPos !== "hidden" && (
            <div className="cgs-ps5-tile-label" style={{ position: "absolute", ...(labelPos === "below" ? { left: belowX, top: rowY + T + 18, width: Math.max(180, W - belowX - 48) } : { left: x0 + TS + 20, top: rowY + TS / 2 - 16, width: labelW }), color: "#fff", fontSize: labelPos === "below" ? 22 : 22, fontWeight: 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textShadow: "0 2px 6px #000" }}>{!cur.game || showTitle(s, "ps5", true) ? cur.label : ""}</div>
          )}
          {isWelcome && <div className="cgs-ps5-welcome-label" style={{ position: "absolute", left: belowX, top: rowY + TS - 40, color: "#fff", fontSize: 22, lineHeight: 1.2, fontWeight: 400, whiteSpace: "nowrap", textShadow: "0 2px 8px rgba(0,0,0,.65)" }}>{ps5Text(locale, "welcome")}</div>}

          {isLibraryPreview && (
            <section className="cgs-ps5-library-preview" style={{ left: x0, right: x0, top: rowY + TS + 38 }}>
              <header className="cgs-ps5-library-preview-header">
                <span>{locale === "pt-BR" ? "Jogos instalados" : "Installed games"}: {installedLibraryGames.length.toLocaleString(locale)}</span>
                <span>{locale === "pt-BR" ? "Classificar por" : "Sort by"}: {librarySortLabel}</span>
              </header>
              <div className="cgs-ps5-library-preview-grid">
                {libraryPreviewGames.map((game) => (
                  <button key={game.appid} type="button" aria-label={game.name} title={game.name}
                    className="cgs-ps5-library-preview-card" onClick={() => activateLibraryGame(game)}>
                    <GameArt g={game} kind="portrait" position="50% 35%" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* The PS5 game mark sits below the cover on the left, with its blurb underneath. */}
          {!isWelcome && !isStorePreview && !isLibraryPreview && <div className="cgs-ps5-game-title" style={{ position: "absolute", left: x0, top: rowY + TS + 50, width: Math.min(600, W - x0 * 2), display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10, textAlign: "left" }}>
            {g && (playerModeLabel(gameStoreDetails, locale) || playerCount) && <span className="cgs-ps5-player-count" style={{ display: "inline-flex", alignItems: "center", minHeight: 24, padding: "1px 8px", borderRadius: 0, color: "rgba(255,255,255,.96)", background: "rgba(18,27,42,.42)", border: "1px solid rgba(255,255,255,.9)", backdropFilter: "blur(14px) saturate(1.2)", fontSize: 11, fontWeight: 600, letterSpacing: ".01em", textShadow: "0 1px 4px #000" }}>{playerModeLabel(gameStoreDetails, locale) || playerCount}</span>}
            {g ? (
              <GameArtLogo g={g} />
            ) : (
              <div style={{ color: "#fff", fontSize: 36, fontWeight: 500 }}>{cur?.label}</div>
            )}
            {g && gameDescription && <div className="cgs-ps5-description" style={{ maxWidth: 580, color: "rgba(255,255,255,0.88)", fontSize: 17, fontWeight: 300, lineHeight: 1.35, textShadow: "0 2px 8px rgba(0,0,0,0.8)", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 3, overflow: "hidden" }}>{gameDescription}</div>}
          </div>}

          {isStorePreview && (
            <>
              <div role="button" tabIndex={0} onMouseEnter={() => setCsel(0)} onClick={() => storeFeature && openWithEnterSound(() => openSteamWebWithGlass(`https://store.steampowered.com/app/${storeFeature.id}/`))} className="cgs-ps5-store-feature" data-selected={zone === "cards" && csel === 0} style={{ position: "absolute", left: x0, right: x0, top: storeHeroTop, height: storeHeroHeight, overflow: "hidden", borderRadius: 20, background: "rgba(5,12,22,.3)", boxShadow: zone === "cards" && csel === 0 ? "0 0 0 3px rgba(255,255,255,.95),0 8px 26px rgba(0,0,0,.45)" : "none", cursor: "pointer" }}>
                {(storeFeatureDetails?.background || storeFeatureDetails?.screenshots?.[0] || storeFeature?.header) && <img src={storeFeatureDetails?.background || storeFeatureDetails?.screenshots?.[0] || storeFeature?.header} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 35%" }} />}
                <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg,rgba(4,10,18,.82),rgba(4,10,18,.22) 80%),linear-gradient(0deg,rgba(4,10,18,.8),transparent 65%)" }} />
                <div style={{ position: "absolute", left: 30, bottom: 24, maxWidth: Math.min(660, W * .58), color: "#fff", textShadow: "0 2px 8px #000" }}>
                  <div style={{ fontSize: 14, letterSpacing: 2, textTransform: "uppercase", opacity: .8, marginBottom: 8 }}>{ps5Text(locale, "storeFeatured")}</div>
                  <div style={{ fontSize: 34, lineHeight: 1.1, fontWeight: 650, marginBottom: 8 }}>{storeFeatureDetails?.name || storeFeature?.name || ps5Text(locale, "storeLoading")}</div>
                  {storeFeatureDetails?.short && <div style={{ fontSize: 16, lineHeight: 1.35, opacity: .9, maxWidth: 620, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}>{storeFeatureDetails.short}</div>}
                  {storeFeature && <div style={{ marginTop: 12, fontSize: 17, fontWeight: 600 }}>{storeFeature.discount ? `-${storeFeature.discount}%  ` : ""}{storeFeature.free ? ps5Text(locale, "free") : fmtPrice(storeFeature.price, storeFeature.currency)}</div>}
                </div>
              </div>
              <div style={{ position: "absolute", left: x0, top: storeShelfTop, color: "#fff", fontSize: 21, fontWeight: 600, textShadow: "0 2px 8px #000" }}>{ps5Text(locale, "storeExplore")}</div>
              <div ref={storeShelfRef} className="cgs-ps5-store-shelf" style={{ position: "absolute", left: x0, right: 0, top: storeShelfTop + 34, bottom: 20, display: "flex", alignItems: "stretch", gap: 18, overflowX: "auto", overflowY: "hidden", padding: "8px 36px 14px 6px", boxSizing: "border-box", scrollbarWidth: "none" }}>
                {storeShelfItems.map((item, index) => (
                  <div key={item.id} data-store-index={index} onMouseEnter={() => setCsel(index + 1)} onClick={() => openWithEnterSound(() => openSteamWebWithGlass(`https://store.steampowered.com/app/${item.id}/`))} className="cgs-ps5-store-card" data-selected={zone === "cards" && csel === index + 1} style={{ position: "relative", flex: "0 0 clamp(210px, 21vw, 330px)", minWidth: 210, minHeight: 160, flexShrink: 0, borderRadius: 12, overflow: "hidden", background: "rgba(8,15,25,.82)", color: "#fff", boxShadow: zone === "cards" && csel === index + 1 ? "0 0 0 3px rgba(255,255,255,.95),0 8px 26px rgba(0,0,0,.45)" : "0 5px 18px rgba(0,0,0,.35)", transform: zone === "cards" && csel === index + 1 ? "scale(1.025)" : "none", transition: "transform 150ms,box-shadow 150ms" }}>
                    <img src={item.header} loading="lazy" style={{ width: "100%", height: "48%", objectFit: "cover", display: "block" }} />
                    <div style={{ padding: "6px 13px", fontSize: 12, letterSpacing: .6, opacity: .72, textTransform: "uppercase" }}>{item.shelf}</div>
                    <div style={{ padding: "0 13px", fontSize: 16, lineHeight: 1.2, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.name}</div>
                    <div style={{ padding: "4px 13px", fontSize: 14, opacity: .9 }}>{item.discount ? `-${item.discount}%  ` : ""}{item.free ? ps5Text(locale, "free") : fmtPrice(item.price, item.currency)}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {isWelcome && <Ps5WelcomeDashboard lib={api.lib} locale={locale} top={rowY + TS + 24} left={x0} selected={csel} active={zone === "cards"} onSelect={setCsel} onActivate={activateWelcome} onNewsCount={setWelcomeNewsCount} onNewsUrls={setWelcomeNewsUrls} />}

          {/* play row */}
          {!isWelcome && !isStorePreview && !isLibraryPreview && <div className="cgs-ps5-actions" style={{ position: "absolute", left: x0, right: x0, top: playY, display: "flex", justifyContent: "space-between", gap: 18, alignItems: "center" }}>
            <div className="cgs-ps5-action-buttons" style={{ display: "flex", gap: 16, alignItems: "center", minWidth: 0 }}>
              <div onClick={() => g ? openWithEnterSound(() => api.launch(g)) : activateTile(cur)} className="dht-ps5-play" data-selected={zone === "play" && psel === 0} style={{ height: 56, padding: "0 64px", borderRadius: 28, background: zone === "play" && psel === 0 ? "#fff" : "rgba(60,60,60,0.8)", color: zone === "play" && psel === 0 ? "#000" : "#fff", fontSize: 22, fontWeight: 600, display: "flex", alignItems: "center", boxShadow: zone === "play" && psel === 0 ? "0 0 0 4px rgba(255,255,255,0.4)" : "none", transform: zone === "play" && psel === 0 ? "scale(1.05)" : "none", transition: "transform 150ms" }}>
                {g ? playLabel(g) : ps5Text(locale, "open")}
              </div>
              <div ref={gameOptionsButtonRef} role="button" tabIndex={0} aria-label={locale === "pt-BR" ? "Opções do jogo" : "Game options"} onMouseEnter={() => { setZone("play"); setPsel(1); }} onClick={() => openWithEnterSound(openGameOptions)} style={{ width: 56, height: 56, flex: "0 0 56px", borderRadius: 28, background: zone === "play" && psel === 1 ? "#fff" : "rgba(60,60,60,0.8)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <Icon name="dots" size={26} color={zone === "play" && psel === 1 ? "#000" : "#fff"} />
              </div>
              <Badges g={g} size={15} />
            </div>
            {g && st<boolean>("playtime") && <div className="cgs-ps5-playtime-pill" style={{ display: "flex", flex: "0 0 auto", alignItems: "center", gap: 8, minHeight: 42, padding: "0 14px", borderRadius: 12, color: "rgba(255,255,255,.96)", background: "rgba(18,27,42,.42)", border: "1px solid rgba(255,255,255,.16)", backdropFilter: "blur(16px) saturate(1.25)", boxShadow: "0 5px 18px rgba(0,0,0,.16)", fontSize: 15, textShadow: "0 1px 4px rgba(0,0,0,.65)" }}><Icon name="clock" size={18} color="rgba(255,255,255,.88)" />{ps5CompactPlaytime(g.playtime, g.lastPlayed, locale)}</div>}
          </div>}

          {gameOptionsOpen && g && <Ps5GameOptionsMenu
            options={gameOptions}
            gameName={g.name}
            locale={locale}
            left={gameOptionsAnchor.left}
            top={gameOptionsAnchor.top}
            maxLeft={W - 330}
            maxTop={H - (5 * 45 + 18) - 16}
            onClose={closeGameOptions}
          />}

          {gameContextOpen && g && <Ps5GameOptionsMenu
            options={gameContextOptions}
            gameName={g.name}
            title={locale === "pt-BR" ? "Opções do jogo" : "Game options"}
            locale={locale}
            left={gameOptionsAnchor.left}
            top={gameOptionsAnchor.top}
            maxLeft={W - 330}
            maxTop={H - (3 * 45 + 18) - 42 - 16}
            onClose={closeGameOptions}
          />}

          {notificationMenuOpen && <Ps5NotificationMenu games={api.lib.all} anchor={notificationMenuAnchor} stage={{ W, H }} onClose={() => setNotificationMenuOpen(false)} />}
          {profileMenuOpen && <Ps5ProfileMenu onClose={() => setProfileMenuOpen(false)} anchor={profileMenuAnchor} stage={{ W, H }} status={profile} locale={locale} />}
          {steamSideMenu && steamSideMenuContainer && createPortal(
            <div data-cgs-ps5-steam-submenu={steamSideMenu} style={{ position: "absolute", inset: 0, zIndex: 2147483000, pointerEvents: "none" }}>
              {steamSideMenu === "notifications" && <div style={{ pointerEvents: "auto" }}><Ps5NotificationMenu games={api.lib.all} anchor={steamSideMenuAnchor} stage={{ W, H }} embedded onClose={() => setSteamSideMenu(null)} /></div>}
              {steamSideMenu === "profile" && <div style={{ pointerEvents: "auto" }}><Ps5ProfileMenu onClose={() => setSteamSideMenu(null)} anchor={steamSideMenuAnchor} stage={{ W, H }} status={profile} locale={locale} embedded /></div>}
              {steamSideMenu === "power" && <div style={{ pointerEvents: "auto" }}><Ps5PowerMenu onClose={() => setSteamSideMenu(null)} anchor={steamSideMenuAnchor} stage={{ W, H }} /></div>}
              {steamSideMenu === "downloads" && <div style={{ pointerEvents: "auto" }}><Ps5DownloadsMenu games={api.lib.all} anchor={steamSideMenuAnchor} stage={{ W, H }} onClose={() => setSteamSideMenu(null)} onOpenFull={() => {
                setSteamSideMenu(null);
                openWithEnterSound(() => openDestination({ place: "downloads" }));
              }} /></div>}
            </div>,
            steamSideMenuContainer,
          )}

          {/* Game panels: achievements, friends, screenshots, and Steam news. */}
          {!isWelcome && !isStorePreview && !isLibraryPreview && <div ref={gamePanelsRef} className="cgs-ps5-game-panels" style={{ position: "absolute", left: x0 - 16, top: cardsY - 12, width: W - x0 * 2 + 32, height: cardHeight + 24, padding: "12px 16px", display: "flex", gap: 14, alignItems: "stretch", overflowX: "auto", overflowY: "hidden", scrollbarWidth: "none", boxSizing: "border-box", overscrollBehaviorX: "contain" }}>
            {cards.map((c, i) => (
              <div key={c.kind} data-game-card-index={i} onMouseEnter={() => { setZone("cards"); setCsel(i); }} onClick={() => openWithEnterSound(c.run)} className="dht-ps5-card cgs-ps5-card" data-selected={zone === "cards" && i === csel} style={{ position: "relative", width: gamePanelCardWidth, height: cardHeight, flex: "0 0 auto", borderRadius: 16, padding: 16, boxSizing: "border-box", overflow: "hidden", background: "rgba(13,22,37,.42)", backdropFilter: "blur(18px) saturate(1.25)", WebkitBackdropFilter: "blur(18px) saturate(1.25)", border: "1px solid rgba(255,255,255,.14)", color: "#fff", boxShadow: zone === "cards" && i === csel ? "0 0 0 3px rgba(255,255,255,.95),0 8px 26px rgba(0,0,0,.4)" : "0 5px 18px rgba(0,0,0,.28)", transform: zone === "cards" && i === csel ? "scale(1.025)" : "none", transition: "transform 150ms,box-shadow 150ms", cursor: "pointer" }}>
                {c.image && <img src={c.image} alt="" loading="lazy" draggable={false} onError={(event) => {
                  const image = event.currentTarget;
                  const fallback = c.kind === "news" ? gameNews?.fallbackImage : undefined;
                  if (fallback && fallback !== c.image && image.dataset.fallbackApplied !== "true") {
                    image.dataset.fallbackApplied = "true";
                    image.src = fallback;
                  } else image.style.display = "none";
                }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "brightness(.42) saturate(.8)" }} />}
                <div style={{ position: "absolute", inset: 0, background: c.image ? "linear-gradient(180deg,rgba(5,10,18,.16),rgba(5,10,18,.58))" : "linear-gradient(145deg,rgba(30,43,62,.34),rgba(9,14,23,.48))" }} />
                <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 9, fontSize: 16, fontWeight: 600, lineHeight: 1.15, minHeight: 24 }}>
                  <Icon name={c.kind === "achievements" ? "trophy" : c.kind === "tradingCards" ? "card" : c.kind === "friends" ? "friends" : c.kind === "screenshots" ? "photo" : "bell"} size={19} color="#fff" />
                  <span style={{ overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{c.title}</span>
                </div>
                {c.kind === "achievements" ? (
                  <>
                    <div style={{ position: "relative", marginTop: 8, fontSize: 14, opacity: .92 }}>{c.sub}</div>
                    {gameAchievements.total > 0 && <div style={{ position: "relative", height: 5, marginTop: 8, borderRadius: 4, background: "rgba(255,255,255,.22)" }}><div style={{ width: `${gameAchievements.percent}%`, height: "100%", borderRadius: 4, background: "#53b7ff" }} /></div>}
                    <div style={{ position: "relative", display: "flex", gap: 7, marginTop: 8 }}>
                      {gameAchievements.recent.slice(0, 5).map((achievement) => achievement.image ? <img key={achievement.id} src={achievement.image} title={achievement.name} alt="" style={{ width: 29, height: 29, borderRadius: 5, objectFit: "cover" }} /> : null)}
                    </div>
                  </>
                ) : c.kind === "tradingCards" ? (
                  <>
                    <div style={{ position: "relative", marginTop: 8, fontSize: 13, opacity: .9, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.sub}</div>
                    <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 6, marginTop: 8, height: 60, minWidth: 0, overflow: "hidden" }}>
                      {gameTradingCards?.cards.slice(0, visibleTradingCardCount).map((card) => (
                        <span key={card.name} title={card.owned ? `${card.title} · ×${card.owned}` : `${card.title} · ${locale === "pt-BR" ? "Não obtida" : "Not owned"}`} style={{ position: "relative", display: "block", width: 38, height: 56, flex: "0 0 38px", overflow: "hidden", borderRadius: 4, background: "rgba(0,0,0,.35)", boxShadow: "0 2px 7px #0007" }}>
                          <img src={card.image || card.art} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", filter: card.owned ? "none" : "grayscale(1) brightness(.55)", opacity: card.owned ? 1 : .72 }} />
                          {card.owned > 0 && <small style={{ position: "absolute", right: 2, bottom: 2, padding: "1px 3px", borderRadius: 3, background: "rgba(0,0,0,.78)", color: "#fff", fontSize: 9, fontWeight: 700 }}>×{card.owned}</small>}
                        </span>
                      ))}
                    </div>
                  </>
                ) : c.kind === "friends" ? (
                  <>
                    <div style={{ position: "relative", marginTop: 8, fontSize: 14, opacity: .9 }}>{c.sub}</div>
                    <div style={{ position: "relative", display: "flex", flexWrap: "nowrap", gap: 6, marginTop: 8, height: 29, minWidth: 0, overflow: "hidden", whiteSpace: "nowrap" }}>
                      {[...gameFriends].sort((a, b) => Number(b.online) - Number(a.online)).slice(0, 8).map((friend) => <span key={friend.id} title={friend.name} style={{ width: 29, height: 29, flex: "0 0 29px", borderRadius: "50%", overflow: "hidden", display: "grid", placeItems: "center", background: "linear-gradient(145deg,#627da5,#24344f)", color: "#fff", fontSize: 12, fontWeight: 600 }}>{friend.avatar ? <img src={friend.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : friend.name.slice(0, 1).toUpperCase()}</span>)}
                    </div>
                    {!!gameFriendsOnlineSummary && <div style={{ position: "relative", marginTop: 6, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", fontSize: 12, lineHeight: 1.2, opacity: .84 }} title={gameFriendsOnlineSummary}>{gameFriendsOnlineSummary}</div>}
                  </>
                ) : (
                  <div style={{ position: "absolute", left: 16, right: 16, top: 46, color: "#fff", textShadow: "0 1px 5px #000" }}>
                    <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.25, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}>{c.sub}</div>
                    <div style={{ marginTop: 5, fontSize: 11, opacity: .8 }}>{c.kind === "screenshots" ? g?.name : gameNews?.gameName}</div>
                  </div>
                )}
              </div>
            ))}
          </div>}

          {g && hasAchievements && <>
            <div className="cgs-ps5-achievement-row-title" style={{ position: "absolute", left: x0, top: achievementY, color: "#fff", fontSize: 18, fontWeight: 600, textShadow: "0 2px 8px #000" }}>
              {locale === "pt-BR" ? "Conquistas" : "Achievements"}{gameAchievements.total ? ` · ${gameAchievements.unlocked}/${gameAchievements.total}` : ""}
            </div>
            <div ref={achievementShelfRef} className="cgs-ps5-achievement-shelf" style={{ position: "absolute", left: 0, right: 0, top: achievementY + 30, height: 218, display: "flex", alignItems: "stretch", gap: 12, overflowX: "auto", overflowY: "hidden", padding: `8px 42px 12px ${x0 + 4}px`, boxSizing: "border-box", scrollbarWidth: "none" }}>
              {achievementItems.length ? achievementItems.map((achievement, index) => {
                const hiddenAchievement = !!achievement.hidden && !achievement.achieved && !revealedAchievementIds.has(achievement.id);
                const achievementTitle = hiddenAchievement ? (locale === "pt-BR" ? "Conquista oculta" : "Hidden achievement") : achievement.name;
                const achievementDescription = hiddenAchievement ? "" : achievement.desc;
                const achievementPercent = hiddenAchievement ? NaN : achievement.percent;
                return (
                <div key={achievement.id} data-achievement-index={index} data-selected={zone === "achievementShowcase" && achievementSel === index} onMouseEnter={() => { setZone("achievementShowcase"); setAchievementSel(index); }} onClick={() => { setZone("achievementShowcase"); setAchievementSel(index); openWithEnterSound(() => setAchievementInfoId(achievement.id)); }} className="cgs-ps5-achievement-tile" style={{ position: "relative", flex: "0 0 192px", height: 190, overflow: "hidden", borderRadius: 16, border: zone === "achievementShowcase" && achievementSel === index ? "2px solid rgba(255,255,255,.96)" : "1px solid rgba(255,255,255,.18)", boxShadow: zone === "achievementShowcase" && achievementSel === index ? "0 0 0 2px rgba(255,255,255,.35),0 8px 22px #0008" : "0 6px 18px #0006", transform: zone === "achievementShowcase" && achievementSel === index ? "scale(1.035)" : "none", transition: "transform 150ms,border-color 150ms", background: "rgba(14,22,35,.68)", color: "#fff" }}>
                  {achievement.image ? <img src={achievement.image} alt="" draggable={false} loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: achievement.achieved ? "brightness(.82)" : "brightness(.36) grayscale(.7)" }} /> : <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "linear-gradient(145deg,#28364b,#111722)" }}><Icon name="trophy" size={58} color={achievement.achieved ? "#f5cc66" : "#8993a1"} /></div>}
                  <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(4,8,16,.12),rgba(4,8,16,.92))" }} />
                  {!achievement.achieved && <div style={{ position: "absolute", top: 10, right: 10, minWidth: 25, height: 25, padding: "0 6px", display: "grid", placeItems: "center", boxSizing: "border-box", borderRadius: 13, background: "rgba(0,0,0,.64)", color: "#fff", fontSize: 11, fontWeight: 700 }}>{!hiddenAchievement && Number.isFinite(achievementPercent) ? `${achievementPercent!.toFixed(1)}%` : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-label={locale === "pt-BR" ? "Bloqueada" : "Locked"}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>}</div>}
                  <div style={{ position: "absolute", left: 12, right: 12, bottom: 12, textShadow: "0 1px 5px #000" }}>
                    <div style={{ fontSize: 11, opacity: .78, marginBottom: 4 }}>{achievement.achieved ? (locale === "pt-BR" ? "Desbloqueada" : "Unlocked") : (locale === "pt-BR" ? "Bloqueada" : "Locked")}</div>
                    <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.15, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}>{achievementTitle}</div>
                    {!!achievementDescription && <div style={{ marginTop: 4, fontSize: 11, opacity: .82, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 1, overflow: "hidden" }}>{achievementDescription}</div>}
                  </div>
                </div>
              )}) : <div className="cgs-ps5-glass-row-empty" data-selected={zone === "achievementShowcase"} onClick={() => g && openWithEnterSound(() => openAchievements(g))} style={{ flex: "0 0 360px", height: 150, display: "flex", alignItems: "center", gap: 12, padding: 18, boxSizing: "border-box", borderRadius: 16, color: "#fff", background: "rgba(15,24,39,.56)", border: "1px solid rgba(255,255,255,.18)" }}><Icon name="trophy" size={34} color="#fff" />{locale === "pt-BR" ? "As conquistas deste jogo não estão disponíveis" : "This game's achievements are unavailable"}</div>}
            </div>

          </>}

          {g && hasCommunityMedia && <>
            <div className="cgs-ps5-community-row-title" style={{ position: "absolute", left: x0, top: communityMediaY, color: "#fff", fontSize: 18, fontWeight: 600, textShadow: "0 2px 8px #000" }}>{locale === "pt-BR" ? "Mídias da comunidade" : "Community media"}</div>
            <div ref={communityMediaShelfRef} className="cgs-ps5-community-media-shelf" style={{ position: "absolute", left: 0, right: 0, top: communityMediaY + 30, height: 174, display: "flex", alignItems: "stretch", gap: 14, overflowX: "auto", overflowY: "hidden", padding: `8px 42px 12px ${x0 + 4}px`, boxSizing: "border-box", scrollbarWidth: "none" }}>
              {communityMedia.map((media, index) => (
                <div key={`${media.kind}:${media.id}`} data-community-media-index={index} data-selected={zone === "communityMedia" && communityMediaSel === index} onMouseEnter={() => { setZone("communityMedia"); setCommunityMediaSel(index); }} onClick={() => openWithEnterSound(() => openSteamWebWithGlass(media.href))} className="cgs-ps5-community-media-tile" style={{ position: "relative", flex: "0 0 250px", height: 150, overflow: "hidden", borderRadius: 0, border: zone === "communityMedia" && communityMediaSel === index ? "2px solid rgba(255,255,255,.96)" : "1px solid rgba(255,255,255,.18)", boxShadow: zone === "communityMedia" && communityMediaSel === index ? "0 0 0 2px rgba(255,255,255,.35),0 8px 22px #0008" : "0 6px 18px #0006", transform: zone === "communityMedia" && communityMediaSel === index ? "scale(1.035)" : "none", transition: "transform 150ms,border-color 150ms", background: "rgba(14,22,35,.68)", color: "#fff" }}>
                  <img src={media.url} alt="" draggable={false} loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                  <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,transparent 38%,rgba(3,8,15,.88))" }} />
                  {media.kind === "video" && <span style={{ position: "absolute", left: 12, top: 10, width: 29, height: 29, borderRadius: 18, display: "grid", placeItems: "center", background: "rgba(0,0,0,.6)", color: "#fff" }}>▶</span>}
                  <div style={{ position: "absolute", left: 12, right: 12, bottom: 10, fontSize: 13, fontWeight: 650, textShadow: "0 1px 5px #000" }}>{media.title || g.name}<div style={{ marginTop: 3, fontSize: 11, fontWeight: 400, opacity: .8 }}>{media.author || (locale === "pt-BR" ? "Comunidade Steam" : "Steam Community")} · {media.kind === "video" ? (locale === "pt-BR" ? "Vídeo" : "Video") : media.kind === "artwork" ? (locale === "pt-BR" ? "Arte" : "Artwork") : (locale === "pt-BR" ? "Captura" : "Screenshot")}</div></div>
                </div>
              ))}
            </div>
          </>}

          {g && hasDlc && <>
            <div className="cgs-ps5-dlc-row-title" style={{ position: "absolute", left: x0, top: dlcY, color: "#fff", fontSize: 18, fontWeight: 600, textShadow: "0 2px 8px #000" }}>{locale === "pt-BR" ? "Expansões e DLC" : "Expansions & DLC"}</div>
            <div ref={dlcShelfRef} className="cgs-ps5-dlc-shelf" style={{ position: "absolute", left: 0, right: 0, top: dlcY + 30, height: 174, display: "flex", alignItems: "stretch", gap: 14, overflowX: "auto", overflowY: "hidden", padding: `8px 42px 12px ${x0 + 4}px`, boxSizing: "border-box", scrollbarWidth: "none" }}>
              {gameDlcDetails.map((item, index) => {
                const owned = dlcOwnership(item.id, api.lib.all);
                const status = owned === true ? (locale === "pt-BR" ? "Na biblioteca" : "In library") : owned === false ? (locale === "pt-BR" ? "Não comprado" : "Not owned") : (item.priceText || item.originalText || (locale === "pt-BR" ? "Ver na Steam" : "View on Steam"));
                return <div key={item.id} className="cgs-ps5-dlc-tile" data-dlc-index={index} data-selected={zone === "dlc" && dlcSel === index} onMouseEnter={() => { setZone("dlc"); setDlcSel(index); }} onClick={() => openWithEnterSound(() => openSteamWebWithGlass(`https://store.steampowered.com/app/${item.id}/`))} style={{ position: "relative", flex: "0 0 250px", height: 150, overflow: "hidden", borderRadius: 0, border: zone === "dlc" && dlcSel === index ? "2px solid rgba(255,255,255,.96)" : "1px solid rgba(255,255,255,.18)", boxShadow: zone === "dlc" && dlcSel === index ? "0 0 0 2px rgba(255,255,255,.35),0 8px 22px #0008" : "0 6px 18px #0006", transform: zone === "dlc" && dlcSel === index ? "scale(1.035)" : "none", transition: "transform 150ms,border-color 150ms", background: "rgba(14,22,35,.68)", color: "#fff", cursor: "pointer" }}>
                  <img src={item.header} alt="" draggable={false} loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "brightness(.48)" }} />
                  <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(4,8,16,.05),rgba(4,8,16,.9))" }} />
                  <div style={{ position: "absolute", left: 12, right: 12, bottom: 11, textShadow: "0 1px 5px #000" }}>
                    <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.15, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}>{item.name}</div>
                    <div style={{ marginTop: 5, fontSize: 12, opacity: .9 }}>{status}</div>
                  </div>
                </div>;
              })}
            </div>
          </>}
        </div>
        {achievementInfo && g && <Ps5AchievementInfoDialog
          game={g}
          achievement={achievementInfo}
          hidden={achievementInfoHidden}
          locale={locale}
          revealGlyph="R"
          openAll={{ glyph: "Enter", label: locale === "pt-BR" ? "Abrir todas as conquistas" : "Open all achievements", run: () => { const selectedGame = g; setAchievementInfoId(null); openWithEnterSound(() => openAchievements(selectedGame)); } }}
          onReveal={() => setRevealedAchievementIds((previous) => new Set(previous).add(achievementInfo.id))}
          onClose={() => setAchievementInfoId(null)}
        />}
        {friendsDialogOpen && g && <Ps5FriendsDialog friends={gameFriends} gameName={g.name} locale={locale} onClose={() => setFriendsDialogOpen(false)} />}
        {uninstallConfirm && <Ps5ConfirmDialog
          title={locale === "pt-BR" ? `Desinstalar ${uninstallConfirm.name}?` : `Uninstall ${uninstallConfirm.name}?`}
          description={locale === "pt-BR"
            ? "O jogo será removido deste dispositivo, mas continuará na sua biblioteca Steam. Você poderá instalá-lo novamente depois."
            : "The game will be removed from this device, but it will remain in your Steam library. You can install it again later."}
          confirmLabel={locale === "pt-BR" ? "Desinstalar" : "Uninstall"}
          cancelLabel={locale === "pt-BR" ? "Cancelar" : "Cancel"}
          onConfirm={performUninstall}
          onClose={() => setUninstallConfirm(null)}
        />}
        {libraryExpanded && <Ps5LibraryPage startInSearch={libraryMode === "search"} games={api.lib.allOwned}
          showHidden={showHiddenGames} onShowHiddenChange={setShowHiddenGames} onRefresh={api.refreshLibrary}
          gameContextOptions={libraryGameContextOptions} dialogOpen={!!uninstallConfirm} locale={locale} sort={librarySort} onSortChange={setLibrarySort} onClose={() => { setLibraryMode("closed"); setZone("tiles"); }} onOpenDetails={activateLibraryGame} />}
        <style>{CGS_PS5_STYLES}</style>
        <MenuView menu={menu} />
      </Stage>
    </ThemeRoot>
  );
}

function GameArtLogo({ g }: { g: Game }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [g.appid]);
  if (failed || !g.art.logo.length) return <div style={{ color: "#fff", fontSize: 34, fontWeight: 600, lineHeight: 1.1, textAlign: "left", textShadow: "0 3px 12px #000" }}>{g.name}</div>;
  return <LogoImg srcs={g.art.logo} onAllFailed={() => setFailed(true)} />;
}

function Ps5WelcomeMark() {
  return (
    <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", background: "rgba(255,255,255,.055)" }}>
      {/* White symbol from Steam's official icon SVG; source: https://commons.wikimedia.org/wiki/File:Steam_icon_logo.svg */}
      <svg width="54" height="54" viewBox="0 0 65 65" fill="#fff" aria-label="Steam" style={{ flex: "none", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.2))" }}>
        <path d="M30.31 23.985l.003.158-7.83 11.375c-1.268-.058-2.54.165-3.748.662a8.14 8.14 0 0 0-1.498.8L.042 29.893s-.398 6.546 1.26 11.424l12.156 5.016c.6 2.728 2.48 5.12 5.242 6.27a8.88 8.88 0 0 0 11.603-4.782 8.89 8.89 0 0 0 .684-3.656L42.18 36.16l.275.005c6.705 0 12.155-5.466 12.155-12.18s-5.44-12.16-12.155-12.174c-6.702 0-12.155 5.46-12.155 12.174zm-1.88 23.05c-1.454 3.5-5.466 5.147-8.953 3.694a6.84 6.84 0 0 1-3.524-3.362l3.957 1.64a5.04 5.04 0 0 0 6.591-2.719 5.05 5.05 0 0 0-2.715-6.601l-4.1-1.695c1.578-.6 3.372-.62 5.05.077 1.7.703 3 2.027 3.696 3.72s.692 3.56-.01 5.246M42.466 32.1a8.12 8.12 0 0 1-8.098-8.113 8.12 8.12 0 0 1 8.098-8.111 8.12 8.12 0 0 1 8.1 8.111 8.12 8.12 0 0 1-8.1 8.113m-6.068-8.126a6.09 6.09 0 0 1 6.08-6.095c3.355 0 6.084 2.73 6.084 6.095a6.09 6.09 0 0 1-6.084 6.093 6.09 6.09 0 0 1-6.081-6.093z" />
      </svg>
    </div>
  );
}

function Ps5TopIcon({ name }: { name: IconName }) {
  if (name === "search") return (
    <svg width="27" height="27" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
      <path fillRule="evenodd" d="M10 2a8 8 0 105.3 14l5.2 5.2 2-2-5.2-5.2A8 8 0 0010 2zm0 3a5 5 0 110 10 5 5 0 010-10z" />
    </svg>
  );
  if (name === "gear") return (
    <svg width="27" height="27" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
      <path d="M19.14 12.94c.04-.31.06-.62.06-.94s-.02-.63-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.3 7.3 0 0 0-1.63-.94l-.36-2.54A.49.49 0 0 0 13.88 2h-3.76a.49.49 0 0 0-.49.42L9.27 4.96c-.59.23-1.14.55-1.63.94l-2.39-.96a.49.49 0 0 0-.61.22L2.72 8.48a.5.5 0 0 0 .12.64l2.02 1.58a6.2 6.2 0 0 0 0 1.88l-2.02 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.12.21.37.3.61.22l2.39-.96c.49.39 1.04.71 1.63.94l.36 2.54c.04.24.24.42.49.42h3.76c.25 0 .45-.18.49-.42l.36-2.54c.59-.23 1.14-.55 1.63-.94l2.39.96c.24.09.49-.01.61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.02-1.58ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" />
    </svg>
  );
  return <Icon name={name} size={25} color="#fff" />;
}

function Ps5ProfileAvatar({ status }: { status: SteamStatus }) {
  const state = status.personaState;
  const visibleState = typeof state === "number" && state !== 7;
  const color = state === 1 ? "#56d17d" : state === 2 ? "#ee5963" : state === 3 || state === 4 ? "#f4c65e" : state === 5 || state === 6 ? "#69a9ff" : "#a5adba";
  if (!status.avatar) return <Ps5TopIcon name="user" />;
  return (
    <span style={{ position: "relative", display: "block", width: 34, height: 34, borderRadius: "50%" }}>
      <img src={status.avatar} alt="" draggable={false} style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover" }} />
      {visibleState && <i aria-hidden="true" style={{ position: "absolute", right: -1, bottom: -1, width: 9, height: 9, borderRadius: "50%", background: color, border: "2px solid rgba(7,25,55,0.9)", boxSizing: "content-box" }} />}
    </span>
  );
}

function LogoImg({ srcs, onAllFailed }: { srcs: string[]; onAllFailed: () => void }) {
  const [i, setI] = useState(0);
  return (
    <img
      src={srcs[i]}
      style={{ maxWidth: 460, maxHeight: 82, objectFit: "contain", objectPosition: "left center", filter: "drop-shadow(0 4px 14px rgba(0,0,0,0.7))" }}
      onError={() => (i + 1 < srcs.length ? setI(i + 1) : onAllFailed())}
    />
  );
}

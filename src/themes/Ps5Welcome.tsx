import { CSSProperties, useEffect, useRef, useState } from "react";
import { Ach, Friend, useAchievementList, useFriends } from "../activity";
import { achievements as getGameAchievementProgress, Game, Library } from "../library";
import { Icon, IconName } from "../common";
import { GameNewsItem, loadGameNews } from "../gameNews";
import { useCommunityScreenshots, useScreenshots } from "../media";
import { loadStoreLists, StoreItem } from "../store";
import { Ps5Locale, ps5Playtime, ps5Text } from "./ps5Locale";
import { openSteamWebWithGlass } from "../steamNewsBack";
import { steamPersonaName, useSteamProfileSummary, useSteamStatus } from "../steam";

export interface Ps5WelcomeProps {
  lib: Library;
  locale: Ps5Locale;
  top: number;
  left: number;
  selected: number;
  active: boolean;
  onSelect: (index: number) => void;
  onActivate: (index: number, game?: Game, url?: string, appId?: number) => void;
  onNewsCount: (count: number) => void;
  onNewsUrls: (urls: string[]) => void;
}

const recentGame = (games: Game[]) =>
  [...games].sort((a, b) => b.lastPlayed - a.lastPlayed || b.playtime - a.playtime)[0];

export function Ps5WelcomeDashboard({ lib, locale, top, left, selected, active, onSelect, onActivate, onNewsCount, onNewsUrls }: Ps5WelcomeProps) {
  const tx = (key: Parameters<typeof ps5Text>[1]) => ps5Text(locale, key);
  const latestGame = recentGame(lib.all);
  const trophies = useAchievementList(latestGame, 450);
  const friends = useFriends();
  const steamStatus = useSteamStatus();
  const profileSummary = useSteamProfileSummary();
  const screenshots = useScreenshots();
  const communityShots = useCommunityScreenshots();
  const [newGames, setNewGames] = useState<StoreItem[]>([]);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [newsItems, setNewsItems] = useState<GameNewsItem[]>([]);
  const [viewportWidth, setViewportWidth] = useState(0);
  const gridViewport = useRef<HTMLDivElement>(null);
  const gameKey = lib.all.map((game) => `${game.appid}:${game.lastPlayed}`).join(",");

  useEffect(() => {
    let alive = true;
    loadStoreLists().then((lists) => alive && setNewGames(lists.new ?? lists.featured ?? [])).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    loadGameNews(lib.all, locale).then((items) => {
      if (!alive) return;
      setNewsItems(items);
      onNewsCount(items.length);
      onNewsUrls(items.map((item) => item.url));
    });
    return () => { alive = false; };
  }, [gameKey, locale, onNewsCount]);

  useEffect(() => {
    const viewport = gridViewport.current;
    if (!viewport) return;
    const measure = () => setViewportWidth(viewport.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const viewport = gridViewport.current;
    const target = viewport?.querySelector<HTMLElement>(`[data-card-index="${selected}"]`);
    if (!viewport || !target) return;
    const view = viewport.getBoundingClientRect();
    const card = target.getBoundingClientRect();
    if (card.right > view.right - 8) viewport.scrollBy({ left: card.right - view.right + 28, behavior: "smooth" });
    else if (card.left < view.left + 8) viewport.scrollBy({ left: card.left - view.left - 28, behavior: "smooth" });
  }, [selected, newsItems.length]);

  const shotList = screenshots ?? [];
  const galleryShots = [
    ...(communityShots ?? []),
    ...shotList.map((shot, index) => ({ id: `local-${index}-${shot.created}`, appid: shot.appid, url: shot.url, href: "" })),
  ].filter((shot, index, all) => all.findIndex((item) => item.url === shot.url) === index);
  const galleryShot = galleryShots.length ? galleryShots[galleryIndex % galleryShots.length] : undefined;
  const galleryGameName = galleryShot ? lib.byId.get(galleryShot.appid)?.name : undefined;
  const galleryImage = galleryShot?.url;

  useEffect(() => {
    if (galleryShots.length < 2) return;
    const timer = window.setInterval(() => setGalleryIndex((index) => (index + 1) % galleryShots.length), 5000);
    return () => window.clearInterval(timer);
  }, [galleryShots.length]);
  const newRelease = newGames[0];
  const progress = trophies.total ? trophies.percent : 0;
  const pill = (index: number, label: string, title: string, sub: string, image?: string, bar?: number) => (
    <div
      role="button"
      tabIndex={0}
      className="cgs-ps5-welcome-pill"
      data-selected={active && selected === index}
      onMouseEnter={() => onSelect(index)}
      onClick={() => { onSelect(index); onActivate(index, latestGame, undefined, index === 1 ? newRelease?.id : undefined); }}
      style={{ position: "relative", minWidth: 0, overflow: "hidden", display: "flex", alignItems: "center", gap: 14, padding: "12px 18px", borderRadius: 18, background: "rgba(8,13,23,0.82)", color: "#fff", textAlign: "left", cursor: "pointer", boxSizing: "border-box" }}
    >
      {image && <img src={image} alt="" draggable={false} onError={(event) => { event.currentTarget.style.display = "none"; }} style={{ position: "absolute", inset: -3, width: "calc(100% + 6px)", height: "calc(100% + 6px)", objectFit: "cover", opacity: 0.9, filter: "brightness(.38) blur(1px) saturate(.8)" }} />}
      <span style={{ position: "relative", width: 38, height: 38, flex: "0 0 38px", borderRadius: "50%", display: "grid", placeItems: "center", background: bar !== undefined ? "rgba(55,214,135,0.18)" : "rgba(255,255,255,0.11)", color: bar !== undefined ? "#36d687" : "#e7c34e" }}>
        <Icon name={bar !== undefined ? "trophy" : "store"} size={23} color="currentColor" />
      </span>
      {bar !== undefined && <span className="cgs-ps5-welcome-ring" style={{ position: "absolute", left: 16, top: 18, width: 42, height: 42, borderRadius: "50%", background: `conic-gradient(#35d483 ${bar * 3.6}deg, rgba(255,255,255,0.2) 0deg)`, mask: "radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 2px))" }} />}
      <span style={{ position: "relative", minWidth: 0, display: "flex", flexDirection: "column", gap: 3, flex: 1, lineHeight: 1.2 }}>
        <small style={{ fontSize: 13, lineHeight: 1.2, opacity: 0.72, letterSpacing: ".04em", textTransform: "uppercase" }}>{label}</small>
        <strong style={{ overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", fontSize: 18, lineHeight: 1.2, fontWeight: 500 }}>{title}</strong>
        <span style={{ overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", fontSize: 14, lineHeight: 1.2, opacity: 0.84 }}>{sub}</span>
      </span>
      {bar !== undefined && <strong style={{ position: "relative", color: "#35d483", fontSize: 21, fontWeight: 600 }}>{bar}%</strong>}
      {index === 1 && newRelease?.header && <img src={newRelease.header} alt="" draggable={false} onError={(event) => { event.currentTarget.style.display = "none"; }} style={{ position: "relative", width: 74, height: 42, borderRadius: 8, objectFit: "cover", flex: "0 0 auto" }} />}
    </div>
  );

  const card = (index: number, title: string, sub: string, icon: IconName, opts: {
    value?: string;
    image?: string;
    progress?: number;
    friends?: Friend[];
    mediaName?: string;
    profile?: { name: string; avatar?: string; level: number | null; games: number; badges: string[]; personaState?: number };
    achievementShowcase?: { items: Ach[]; unlocked: number | null; perfect: number | null; average: number | null };
    layout?: CSSProperties;
    newsUrl?: string;
  } = {}) => (
    <div
      key={index}
      role="button"
      tabIndex={0}
      className="cgs-ps5-welcome-card"
      data-card-index={index}
      data-selected={active && selected === index}
      onMouseEnter={() => onSelect(index)}
      onClick={() => { onSelect(index); onActivate(index, latestGame, opts.newsUrl); }}
      style={{ position: "relative", minWidth: 0, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column", padding: 22, borderRadius: 18, background: "rgba(12,18,30,0.85)", color: "#fff", textAlign: "left", cursor: "pointer", boxSizing: "border-box", ...opts.layout }}
    >
      {opts.image && <img src={opts.image} alt="" draggable={false} onError={(event) => { event.currentTarget.style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 1, filter: "brightness(.76) saturate(.9)", transition: "opacity 450ms ease" }} />}
      {opts.image && <span aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(4,8,15,.28) 0%,transparent 36%,transparent 58%,rgba(4,8,15,.82) 100%)" }} />}
      {opts.profile ? <span style={{ position: "relative", minWidth: 0, display: "flex", alignItems: "center", gap: 13, marginBottom: 10 }}>
        <span style={{ position: "relative", width: 54, height: 54, flex: "0 0 54px", display: "grid", placeItems: "center" }}>
          <span style={{ position: "absolute", inset: 2, borderRadius: "50%", overflow: "hidden", display: "grid", placeItems: "center", background: "linear-gradient(145deg,#7890bb,#314365)", boxShadow: "0 0 0 2px #ffffff35" }}>
            {opts.profile.avatar ? <img src={opts.profile.avatar} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : <Icon name="user" size={28} color="#fff" />}
          </span>
          {typeof opts.profile.personaState === "number" && opts.profile.personaState !== 7 && <i aria-label={opts.profile.personaState === 0 ? "Offline" : "Online"} style={{ position: "absolute", right: 0, bottom: 0, zIndex: 2, width: 13, height: 13, borderRadius: "50%", background: opts.profile.personaState === 1 ? "#56d17d" : opts.profile.personaState === 2 ? "#ee5963" : opts.profile.personaState === 3 || opts.profile.personaState === 4 ? "#f4c65e" : opts.profile.personaState === 5 || opts.profile.personaState === 6 ? "#69a9ff" : "#a5adba", border: "2px solid #111827", boxSizing: "border-box" }} />}
        </span>
        <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          <small style={{ fontSize: 12, opacity: .68, letterSpacing: ".04em", textTransform: "uppercase" }}>{locale === "pt-BR" ? "Perfil Steam" : "Steam profile"}</small>
          <strong style={{ overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", fontSize: 19, fontWeight: 650 }}>{opts.profile.name}</strong>
        </span>
      </span> : <span style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, marginBottom: opts.mediaName ? 0 : 16 }}>
        <Icon name={icon} size={23} color="#fff" />
        <strong style={{ fontSize: 18, fontWeight: 600, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{title}</strong>
        {opts.value && <b style={{ marginLeft: "auto", fontSize: 19, whiteSpace: "nowrap" }}>{opts.value}</b>}
      </span>}
      {!!sub && !opts.mediaName && <span style={{ position: "relative", fontSize: 15, lineHeight: 1.35, opacity: 0.78, overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2 }}>{sub}</span>}
      {opts.profile && <span style={{ position: "relative", minWidth: 0, display: "flex", alignItems: "center", gap: 12, marginTop: "auto", overflow: "hidden", whiteSpace: "nowrap" }}>
        <span style={{ flex: "0 0 auto", fontSize: 13, opacity: .86 }}>{locale === "pt-BR" ? `Nível ${opts.profile.level ?? "—"} · ${opts.profile.games} jogos` : `Level ${opts.profile.level ?? "—"} · ${opts.profile.games} games`}</span>
        <span aria-label={locale === "pt-BR" ? "Medalhas Steam" : "Steam badges"} style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 5, overflow: "hidden" }}>
          {opts.profile.badges.slice(0, 7).map((badge, index) => <img key={`${badge}-${index}`} src={badge} alt="" draggable={false} loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ width: 24, height: 24, flex: "0 0 24px", objectFit: "cover", borderRadius: 3, background: "#ffffff12" }} />)}
        </span>
      </span>}
      {opts.mediaName && <strong style={{ position: "relative", zIndex: 1, marginTop: "auto", paddingTop: 12, textAlign: "left", fontSize: 17, fontWeight: 600, lineHeight: 1.25, textShadow: "0 2px 8px rgba(0,0,0,.9)", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{opts.mediaName}</strong>}
      {opts.achievementShowcase && <>
        <span style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8, marginTop: 0, marginBottom: "auto" }}>
          {[
            [opts.achievementShowcase.unlocked, tx("unlocked")],
            [opts.achievementShowcase.perfect, tx("perfectGames")],
            [opts.achievementShowcase.average === null ? null : `${opts.achievementShowcase.average}%`, tx("avgCompletion")],
          ].map(([value, label]) => <span key={String(label)} style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}><b style={{ fontSize: 18, lineHeight: 1.05, fontWeight: 600 }}>{value ?? "—"}</b><small style={{ fontSize: 11, lineHeight: 1.2, opacity: 0.68, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</small></span>)}
        </span>
        <span style={{ position: "relative", display: "flex", alignItems: "center", gap: 7, marginTop: "auto", overflow: "hidden", minHeight: 32, maxHeight: 32 }}>
          {opts.achievementShowcase.items.length ? opts.achievementShowcase.items.slice(0, 11).map((achievement) => achievement.image
            ? <img key={achievement.id} src={achievement.image} alt={achievement.name} title={achievement.name} draggable={false} style={{ width: 30, height: 30, flex: "0 0 30px", objectFit: "cover", borderRadius: 4, background: "rgba(0,0,0,.42)" }} />
            : <span key={achievement.id} title={achievement.name} style={{ width: 30, height: 30, flex: "0 0 30px", display: "grid", placeItems: "center", borderRadius: 4, background: "rgba(255,255,255,.08)" }}><Icon name="trophy" size={19} color="#e7c34e" /></span>)
            : <small style={{ fontSize: 12, opacity: 0.64 }}>{tx("noRecentAchievements")}</small>}
        </span>
      </>}
      {opts.progress !== undefined && <span className="cgs-ps5-welcome-progress" style={{ position: "relative", display: "block", height: 6, marginTop: "auto", borderRadius: 4, background: "rgba(255,255,255,0.16)", overflow: "hidden" }}><i style={{ display: "block", width: `${opts.progress}%`, height: "100%", borderRadius: 4, background: "#42a5ff" }} /></span>}
      {opts.friends && opts.friends.length > 0 && <span style={{ position: "relative", display: "flex", flexWrap: "wrap", alignContent: "flex-start", gap: 5, marginTop: "auto", padding: "10px 2px 2px", maxHeight: 57, overflow: "hidden" }}>{opts.friends.map((f) => <span key={f.id} title={f.name} style={{ position: "relative", width: 26, height: 26, flex: "0 0 26px", borderRadius: "50%", display: "grid", placeItems: "center", overflow: "hidden", background: "linear-gradient(145deg,#6488c9,#283d67)", fontSize: 11, fontWeight: 700 }}>{f.name.slice(0, 1).toUpperCase()}{f.avatar && <img src={f.avatar} alt="" draggable={false} loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}</span>)}</span>}
    </div>
  );

  const trophySub = trophies.total
    ? locale === "pt-BR"
      ? `${trophies.unlocked} de ${trophies.total} conquistas em ${latestGame?.name ?? "seu jogo recente"}`
      : `${trophies.unlocked} of ${trophies.total} achievements in ${latestGame?.name ?? "your recent game"}`
    : latestGame ? `${locale === "pt-BR" ? "Conquistas de" : "Achievements for"} ${latestGame.name}`
      : locale === "pt-BR" ? "Jogue para começar a ganhar conquistas" : "Play a game to start earning achievements";
  const profileAchievementProgress = lib.all.filter((game) => game.kind === "game" && !game.shortcut).map((game) => getGameAchievementProgress(game)).filter((item): item is { unlocked: number; total: number } => !!item && item.total > 0);
  const profileUnlocked = profileAchievementProgress.length ? profileAchievementProgress.reduce((sum, item) => sum + item.unlocked, 0) : null;
  const profilePerfect = profileAchievementProgress.length ? profileAchievementProgress.filter((item) => item.unlocked === item.total).length : null;
  const profileAverage = profileAchievementProgress.length ? Math.round(profileAchievementProgress.reduce((sum, item) => sum + (item.unlocked / item.total) * 100, 0) / profileAchievementProgress.length) : null;
  const profileGameCount = lib.allOwned.filter((game) => game.kind === "game" && !game.shortcut).length;
  const profile = { name: steamPersonaName(), avatar: steamStatus.avatar, level: profileSummary?.level ?? null, games: profileSummary?.games ?? profileGameCount, badges: profileSummary?.badges ?? [], personaState: steamStatus.personaState };
  const recentAchievements = trophies.items.filter((achievement) => achievement.achieved).sort((a, b) => b.time - a.time).slice(0, 11);
  const storeSub = newRelease ? `${tx("newOnSteam")} · ${newRelease.name}` : tx("exploreReleases");
  const baseGridWidth = Math.max(760, (viewportWidth || window.innerWidth) - left * 2);
  const firstCol = baseGridWidth * 0.355;
  const secondCol = baseGridWidth * 0.355;
  const mediaCol = baseGridWidth * 0.29;

  return (
    <div className="cgs-ps5-welcome-dashboard" style={{ position: "absolute", left, right: left, top, bottom: 22, display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="cgs-ps5-welcome-highlights" style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: 14, height: 78, flex: "0 0 78px" }}>
        {pill(0, tx("continuePlaying"), latestGame?.name ?? tx("yourLibrary"), latestGame ? `${ps5Playtime(latestGame.playtime, latestGame.lastPlayed, locale, true)} · ${trophies.total ? `${progress}% ${tx("achievements")}` : tx("pickUp")}` : tx("chooseGame"), latestGame?.art.hero[0], trophies.total ? progress : undefined)}
        {pill(1, tx("whatsNew"), newRelease?.name ?? tx("exploreReleases"), storeSub, newRelease?.header)}
      </div>
      <div ref={gridViewport} className="cgs-ps5-welcome-grid-viewport" style={{ flex: 1, minHeight: 0, marginLeft: -left, marginRight: -left, marginTop: -8, marginBottom: -8, paddingLeft: left, paddingRight: left, paddingTop: 8, paddingBottom: 8, boxSizing: "border-box", overflowX: "auto", overflowY: "hidden", scrollbarWidth: "none" }}>
      <div className="cgs-ps5-welcome-grid" style={{ height: "100%", width: `${baseGridWidth + newsItems.length * 362}px`, display: "grid", gridTemplateColumns: `${firstCol}px ${secondCol}px ${mediaCol}px repeat(${newsItems.length}, 350px)`, gridTemplateRows: "repeat(2,minmax(0,1fr))", gridAutoFlow: "column", gap: 12 }}>
        {card(2, tx("gameAchievements"), trophySub, "trophy", { value: trophies.total ? `${trophies.percent}%` : "—", progress: trophies.total ? trophies.percent : undefined, layout: { gridColumn: 1, gridRow: 1 } })}
        {card(3, locale === "pt-BR" ? "Perfil" : "Profile", "", "user", { profile, layout: { gridColumn: 2, gridRow: 1, padding: "16px 20px 14px" } })}
        {card(4, tx("mediaGallery"), "", "photo", { image: galleryImage, mediaName: galleryGameName ?? (galleryShot ? tx("recentlyCaptured") : communityShots === null || screenshots === null ? tx("loadingScreenshots") : tx("noScreenshots")), layout: { gridColumn: 3, gridRow: "1 / span 2" } })}
        {card(5, tx("achievementsShowcase"), "", "trophy", { achievementShowcase: { items: recentAchievements, unlocked: profileUnlocked, perfect: profilePerfect, average: profileAverage }, layout: { gridColumn: 1, gridRow: 2, padding: "16px 20px 14px" } })}
        {card(6, tx("onlineFriends"), "", "friends", { value: String(friends.length), friends, layout: { gridColumn: 2, gridRow: 2, padding: "16px 22px 14px" } })}
        {newsItems.map((item, offset) => {
          const index = 7 + offset;
          return <div key={item.id} role="button" tabIndex={0} className="cgs-ps5-welcome-card cgs-ps5-news-card" data-card-index={index} data-selected={active && selected === index} onMouseEnter={() => onSelect(index)} onClick={() => { onSelect(index); onActivate(index, latestGame, item.url); }} style={{ position: "relative", width: 350, height: "100%", minHeight: 0, gridRow: "1 / span 2", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 20, borderRadius: 18, boxSizing: "border-box", color: "white", background: "#0c121e", cursor: "pointer", textAlign: "left" }}>
            {item.image && <img src={item.image} alt="" draggable={false} onError={(event) => {
              const image = event.currentTarget;
              if (item.fallbackImage && item.fallbackImage !== item.image && image.dataset.fallbackApplied !== "true") {
                image.dataset.fallbackApplied = "true";
                image.src = item.fallbackImage;
              } else image.style.display = "none";
            }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
            <span aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(5,9,15,.56),transparent 40%,rgba(5,9,15,.92))" }} />
            <small style={{ position: "relative", fontSize: 13, fontWeight: 600, letterSpacing: ".04em", textTransform: "uppercase", textShadow: "0 2px 6px #000" }}>{item.gameName}</small>
            <span style={{ position: "relative", display: "flex", flexDirection: "column", gap: 7, textShadow: "0 2px 7px #000" }}>
              <strong style={{ fontSize: 19, lineHeight: 1.2, fontWeight: 700, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}>{item.title}</strong>
              {!!item.summary && <span style={{ fontSize: 14, lineHeight: 1.3, opacity: 0.88, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 3, overflow: "hidden" }}>{item.summary}</span>}
            </span>
          </div>;
        })}
      </div>
      </div>
    </div>
  );
}

export function openSteamNews(url: string) {
  try { openSteamWebWithGlass(url); } catch { /* Steam UI navigation changed */ }
}


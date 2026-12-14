import { playSound } from "../steam";
import { ControllerGlyph } from "../ControllerGlyph";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Game } from "../library";
import { Ach } from "../activity";
import { Btn, pushModalInput } from "../input";
import { Ps5AchievementInfoDialog } from "./Ps5AchievementInfoDialog";

type RawAchievement = Ach & {
  hidden?: boolean;
  bHidden?: boolean;
  strImageGray?: string;
  strIconGray?: string;
  strDescriptionUnlocked?: string;
};

type Props = {
  game: Game;
  items: RawAchievement[];
  selected: number;
  onSelect: (index: number) => void;
  locale: "pt-BR" | "en";
  sortFocused: boolean;
  onSortFocusChange: (focused: boolean) => void;
  onRegisterSortOpener: (open: () => void) => void;
  onRegisterDetailsOpener: (open: () => void) => void;
  onRegisterRevealHandler: (reveal: () => void) => void;
  onRevealAvailability: (available: boolean) => void;
  unlockedFallback?: number;
  totalFallback?: number;
};

type SortMode = "default" | "unearned" | "rarity" | "date";
type ActiveInputFamily = "keyboard" | "gamepad";

function iconUrl(game: Game, achievement: RawAchievement, unlocked: boolean): string | undefined {
  const direct = unlocked
    ? achievement.image ?? (achievement as any).strImage ?? (achievement as any).strIconURL
    : (achievement as any).strImageGray ?? (achievement as any).strIconGray ?? achievement.image ?? (achievement as any).strImage;
  if (typeof direct !== "string" || !direct) return undefined;
  if (/^(https?:|data:|blob:)/.test(direct)) return direct;
  if (/^[0-9a-f]{40}$/i.test(direct)) return `https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${game.appid}/${direct}.jpg`;
  return undefined;
}

export function Ps5Achievements({ game, items, selected, onSelect, locale, sortFocused, onSortFocusChange, onRegisterSortOpener, onRegisterDetailsOpener, onRegisterRevealHandler, onRevealAvailability, unlockedFallback = 0, totalFallback = 0 }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const [sortMode, setSortMode] = useState<SortMode>("default");
  const [sortOpen, setSortOpen] = useState(false);
  const [sortSelection, setSortSelection] = useState(0);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [activeInput, setActiveInput] = useState<ActiveInputFamily>("keyboard");
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const safeIndex = Math.max(0, Math.min(selected, Math.max(0, items.length - 1)));
  const unlocked = items.length ? items.filter((item) => item.achieved).length : unlockedFallback;
  const total = items.length || totalFallback;
  const percent = total ? Math.round((unlocked / total) * 100) : 0;
  const labels = locale === "pt-BR"
    ? { progress: "Progresso", earned: "Conquistadas", all: "Todas as conquistas", sort: "Ordenar por: padrão do jogo", hidden: "Conquista oculta", unlocked: "Desbloqueada", loading: "Carregando conquistas…", unavailable: "As conquistas detalhadas não estão disponíveis nesta sessão da Steam." }
    : { progress: "Progress", earned: "Unlocked", all: "All achievements", sort: "Sort by: game's default", hidden: "Hidden achievement", unlocked: "Unlocked", loading: "Loading achievements…", unavailable: "Detailed achievements are unavailable in this Steam session." };
  const rarityLabel = (percent: number) => {
    const tier = percent >= 50 ? 0 : percent >= 25 ? 1 : percent >= 10 ? 2 : percent >= 5 ? 3 : 4;
    const pt = ["Comum", "Incomum", "Rara", "Muito rara", "Ultrarrara"];
    const en = ["Common", "Uncommon", "Rare", "Very rare", "Ultra rare"];
    return (locale === "pt-BR" ? pt : en)[tier];
  };
  // PlayStation's rarity mark stays white: the three stacked bands change
  // brightness with rarity instead of switching to different hues.
  const rarityWhiteness = (percent: number) => percent >= 50 ? [0.42, 0.58, 0.76] : percent >= 25 ? [0.55, 0.7, 0.86] : percent >= 10 ? [0.68, 0.82, 0.94] : percent >= 5 ? [0.8, 0.92, 1] : [0.9, 1, 1];
  const sortOptions: { id: SortMode; label: string }[] = locale === "pt-BR"
    ? [{ id: "default", label: "Padrão do jogo" }, { id: "unearned", label: "Não conquistado" }, { id: "rarity", label: "Raridade (ultrarraro - comum)" }, { id: "date", label: "Data da conquista (novo - antigo)" }]
    : [{ id: "default", label: "Game default" }, { id: "unearned", label: "Unachieved" }, { id: "rarity", label: "Rarity (ultra rare - common)" }, { id: "date", label: "Unlock date (newest - oldest)" }];
  const selectedSort = sortOptions.findIndex((option) => option.id === sortMode);
  const openSortRef = useRef<() => void>(() => {});
  openSortRef.current = () => { setSortSelection(Math.max(0, selectedSort)); setSortOpen(true); onSortFocusChange(true); };
  const sortedItems = [...items].map((item, index) => ({ item, index })).sort((a, b) => {
    const av = Number(a.item.percent ?? (a.item as any).flAchieved ?? NaN);
    const bv = Number(b.item.percent ?? (b.item as any).flAchieved ?? NaN);
    if (sortMode === "unearned") return Number(a.item.achieved) - Number(b.item.achieved) || a.index - b.index;
    if (sortMode === "rarity") return (Number.isFinite(av) && av > 0 ? av : Infinity) - (Number.isFinite(bv) && bv > 0 ? bv : Infinity) || a.index - b.index;
    if (sortMode === "date") return (Number(b.item.time) || 0) - (Number(a.item.time) || 0) || a.index - b.index;
    return a.index - b.index;
  }).map(({ item }) => item);
  const focusedAchievement = sortedItems[safeIndex];
  const detailsAchievement = detailsId ? sortedItems.find((item) => item.id === detailsId) : undefined;
  const detailsHidden = !!detailsAchievement && !!(detailsAchievement.hidden ?? detailsAchievement.bHidden) && !detailsAchievement.achieved && !revealedIds.has(detailsAchievement.id);
  const openDetailsRef = useRef<() => void>(() => {});
  openDetailsRef.current = () => { if (focusedAchievement) setDetailsId(focusedAchievement.id); };
  const canRevealFocused = !!focusedAchievement && !!(focusedAchievement.hidden ?? (focusedAchievement as any).bHidden) && !focusedAchievement.achieved && !revealedIds.has(focusedAchievement.id);
  const revealRef = useRef<() => void>(() => {});
  revealRef.current = () => {
    if (canRevealFocused && focusedAchievement) setRevealedIds((previous) => new Set(previous).add(focusedAchievement.id));
  };

  useEffect(() => {
    if (!sortOpen) return;
    const onInput = (press: { btn: Btn }) => {
      if (press.btn === "up" || press.btn === "down") {
        setSortSelection((index) => (index + (press.btn === "down" ? 1 : sortOptions.length - 1)) % sortOptions.length);
        return true;
      }
      if (press.btn === "a") {
        setSortMode(sortOptions[sortSelection]?.id ?? "default");
        setSortOpen(false);
        return true;
      }
      if (press.btn === "b") { playSound("back"); setSortOpen(false); return true; }
      return true;
    };
    const pop = pushModalInput(onInput);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.repeat) { event.preventDefault(); playSound("back"); setSortOpen(false); }
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setSortSelection((index) => (index + (event.key === "ArrowDown" ? 1 : sortOptions.length - 1)) % sortOptions.length);
      }
      else if (event.key === "Enter") { event.preventDefault(); setSortMode(sortOptions[sortSelection]?.id ?? "default"); setSortOpen(false); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => { pop(); window.removeEventListener("keydown", onKeyDown); };
  }, [sortOpen, sortSelection, locale]);

  useEffect(() => {
    onRegisterSortOpener(() => openSortRef.current());
    return () => onRegisterSortOpener(() => {});
  }, [onRegisterSortOpener]);
  useEffect(() => {
    onRegisterDetailsOpener(() => openDetailsRef.current());
    return () => onRegisterDetailsOpener(() => {});
  }, [onRegisterDetailsOpener]);
  useEffect(() => {
    onRegisterRevealHandler(() => revealRef.current());
    return () => onRegisterRevealHandler(() => {});
  }, [onRegisterRevealHandler]);
  useEffect(() => { onRevealAvailability(canRevealFocused); }, [canRevealFocused, onRevealAvailability]);
  useEffect(() => {
    const handled = new WeakSet<Event>();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.length === 1 || event.key.startsWith("Arrow")) setActiveInput("keyboard");
      if ((event.key.toLowerCase() !== "r" && event.code !== "KeyR") || event.altKey || event.ctrlKey || event.metaKey || !canRevealFocused || sortOpen) return;
      if (handled.has(event)) return;
      handled.add(event);
      const target = event.target as HTMLElement | null;
      if (target?.closest("input,textarea,[contenteditable=true]")) return;
      event.preventDefault();
      revealRef.current();
    };
    const docs = new Set<Document>([document]);
    const windowsToListen = new Set<Window>([window]);
    try {
      const windows = (globalThis as any).SteamUIStore?.WindowStore?.SteamUIWindows ?? [];
      for (const steamWindow of windows) {
        const doc = steamWindow?.BrowserWindow?.document ?? steamWindow?.m_BrowserWindow?.document;
        if (doc?.addEventListener) { docs.add(doc); if (doc.defaultView) windowsToListen.add(doc.defaultView); }
      }
    } catch { /* a Steam window may be closing */ }
    docs.forEach((doc) => doc.addEventListener("keydown", onKeyDown, true));
    windowsToListen.forEach((view) => view.addEventListener("keydown", onKeyDown, true));
    return () => {
      docs.forEach((doc) => doc.removeEventListener("keydown", onKeyDown, true));
      windowsToListen.forEach((view) => view.removeEventListener("keydown", onKeyDown, true));
    };
  }, [canRevealFocused, sortOpen]);

  const activeRevealGlyph = activeInput === "keyboard" ? "R" : "X";

  useLayoutEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-ps5-achievement="${safeIndex}"]`)?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [safeIndex]);

  return <main className="cgs-ps5-achievement-screen" aria-label={labels.all}>
    <style>{`
      .cgs-ps5-achievement-screen{position:absolute;inset:0;overflow:hidden;color:#f7f8ff;font-family:inherit;background:linear-gradient(122deg,#68647d 0%,#393958 33%,#202a51 63%,#0b1937 100%);}
      .cgs-ps5-achievement-screen:before{content:"";position:absolute;inset:-12% -10% -5% -9%;pointer-events:none;background:repeating-conic-gradient(from 96deg at 0% 0%,rgba(255,241,225,.1) 0deg .22deg,transparent .32deg 8deg,rgba(224,232,255,.075) 8.2deg 8.43deg,transparent 8.55deg 15deg,rgba(255,248,235,.08) 15.15deg 15.38deg,transparent 15.5deg 23deg),radial-gradient(ellipse at 0% 0%,rgba(244,221,215,.17),transparent 42%);mask-image:linear-gradient(155deg,#000 0%,#000 28%,transparent 74%);filter:blur(2px);mix-blend-mode:screen;transform-origin:0 0;animation:cgs-ps5-achievement-lights 14s ease-in-out infinite alternate;}
      .cgs-ps5-achievement-screen:after{content:"";position:absolute;inset:-12% 25% 10% -30%;pointer-events:none;opacity:.32;background:repeating-conic-gradient(from 102deg at 0% 0%,transparent 0deg 5deg,rgba(211,225,255,.08) 5.2deg 5.5deg,transparent 5.65deg 12deg);mask-image:linear-gradient(150deg,#000 0%,transparent 76%);filter:blur(5px);mix-blend-mode:screen;transform-origin:0 0;animation:cgs-ps5-achievement-ray 21s ease-in-out infinite alternate;}
      @keyframes cgs-ps5-achievement-lights{0%{opacity:.38;transform:rotate(-1.8deg) scale(1)}50%{opacity:.72;transform:rotate(.7deg) scale(1.02)}100%{opacity:.46;transform:rotate(2deg) scale(1.04)}}
      @keyframes cgs-ps5-achievement-ray{from{transform:rotate(-2deg) translate3d(-1%,0,0);opacity:.2}to{transform:rotate(2deg) translate3d(4%,2%,0);opacity:.48}}
      .cgs-ps5-achievement-content{position:absolute;inset:4.5% 7.2% 0;display:flex;flex-direction:column;gap:15px;min-height:0;}
      .cgs-ps5-achievement-header{display:flex;justify-content:space-between;align-items:flex-start;gap:32px;min-height:72px;text-shadow:0 2px 10px #080b20aa}
      .cgs-ps5-achievement-game{display:flex;align-items:center;gap:15px;min-width:0;padding-top:5px;font-size:clamp(23px,2.25vw,38px);font-weight:600;letter-spacing:-.025em}
      .cgs-ps5-achievement-game img{width:48px;height:48px;object-fit:cover;border-radius:9px;box-shadow:0 5px 18px #0005}
      .cgs-ps5-achievement-summary{display:flex;align-items:flex-start;gap:24px;flex:0 0 auto}
      .cgs-ps5-achievement-progress{min-width:92px;font-size:13px;font-weight:600;color:#e9ebf9}
      .cgs-ps5-achievement-progress b{display:block;margin-top:3px;font-size:21px}
      .cgs-ps5-achievement-track{height:4px;margin-top:7px;overflow:hidden;border-radius:9px;background:#ffffff48}
      .cgs-ps5-achievement-track i{display:block;height:100%;border-radius:inherit;background:#fff;box-shadow:0 0 9px #fff}
      .cgs-ps5-achievement-all{font-size:17px;font-weight:600;text-shadow:0 2px 9px #10132c}
      .cgs-ps5-achievement-list-region{position:relative;display:flex;flex:1;min-height:0;overflow:visible;z-index:1}
      .cgs-ps5-achievement-list-region[data-sort-open=true]{z-index:50}
      .cgs-ps5-achievement-sort-trigger{position:absolute;z-index:70;left:-50px;top:13px;display:grid;place-items:center;width:40px;height:40px;padding:0;border:1px solid transparent;border-radius:50%;background:transparent;color:#fff;cursor:pointer;transition:background .15s,box-shadow .15s}
      .cgs-ps5-achievement-sort-trigger[data-focused=true]{background:rgba(220,230,255,.12);box-shadow:0 0 0 2px rgba(255,255,255,.86),0 0 12px rgba(206,226,255,.28)}
      .cgs-ps5-achievement-sort-trigger:focus-visible{outline:2px solid #fff;outline-offset:2px}
      .cgs-ps5-achievement-sort-menu{position:absolute;z-index:90;left:0;top:8px;width:min(360px,82vw);padding:8px;border:1px solid #ffffff55;border-radius:8px;background:linear-gradient(145deg,rgba(153,148,171,.98) 0%,rgba(94,102,139,.99) 43%,rgba(32,48,89,.995) 100%);backdrop-filter:blur(24px) saturate(1.3);-webkit-backdrop-filter:blur(24px) saturate(1.3);box-shadow:0 12px 34px #05091c99}
      .cgs-ps5-achievement-sort-option{display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:8px 12px;border:1px solid transparent;border-radius:4px;background:transparent;color:#fff;text-align:left;font:inherit;font-size:15px;cursor:pointer}
      .cgs-ps5-achievement-sort-option[data-selected=true]{border-color:#fff;background:rgba(220,228,255,.15);box-shadow:0 0 12px #fff2}
      .cgs-ps5-achievement-sort-option[data-selected=true]:after{content:"";position:absolute;inset:-30% auto -30% -92%;width:84%;pointer-events:none;transform:skewX(-18deg);background:linear-gradient(90deg,transparent 0%,rgba(255,255,255,.06) 12%,rgba(255,255,255,.22) 30%,rgba(255,255,255,.4) 50%,rgba(255,255,255,.22) 70%,rgba(255,255,255,.06) 88%,transparent 100%);animation:cgs-ps5-achievement-shine 5s ease-in-out infinite}
      .cgs-ps5-achievement-sort-option{position:relative;overflow:hidden}
      .cgs-ps5-achievement-sort-option>*{position:relative;z-index:1}
      .cgs-ps5-achievement-sort-check{width:17px;flex:0 0 17px;text-align:center;font-weight:700}
      .cgs-ps5-achievement-list{position:relative;z-index:0;display:flex;flex:1;flex-direction:column;gap:8px;min-height:0;overflow-y:auto;overflow-x:hidden;padding:14px 10px 76px 6px;scrollbar-width:none;overscroll-behavior:contain;scroll-padding-block:14px}
      .cgs-ps5-achievement-list::-webkit-scrollbar{display:none}
      .cgs-ps5-achievement-row{position:relative;display:grid;grid-template-columns:minmax(0,1.06fr) 1px minmax(220px,.62fr);align-items:center;gap:16px;flex:0 0 auto;min-height:82px;padding:8px 14px;border:1px solid rgba(255,255,255,.13);border-radius:11px;overflow:hidden;background:rgba(105,117,149,.13);backdrop-filter:blur(24px) saturate(1.18);-webkit-backdrop-filter:blur(24px) saturate(1.18);box-shadow:0 5px 16px #05091925;box-sizing:border-box;text-align:left;color:inherit;cursor:pointer;transition:background .16s,border-color .16s,box-shadow .16s}
      .cgs-ps5-achievement-row[data-selected=true]{border:2px solid rgba(255,255,255,.94);padding:7px 13px;background:rgba(119,132,165,.17);box-shadow:0 0 0 1px rgba(255,255,255,.32),0 0 18px rgba(154,205,255,.22)}
      .cgs-ps5-achievement-row[data-selected=true]:after{content:"";position:absolute;inset:-30% auto -30% -92%;width:84%;pointer-events:none;transform:skewX(-18deg);background:linear-gradient(90deg,transparent 0%,rgba(255,255,255,.06) 12%,rgba(255,255,255,.22) 30%,rgba(255,255,255,.4) 50%,rgba(255,255,255,.22) 70%,rgba(255,255,255,.06) 88%,transparent 100%);animation:cgs-ps5-achievement-shine 5s ease-in-out infinite}
      @keyframes cgs-ps5-achievement-shine{0%,4%{left:-92%;opacity:0}9%{opacity:.95}36%{left:112%;opacity:.65}42%,100%{left:112%;opacity:0}}
      .cgs-ps5-achievement-main{position:relative;z-index:1;display:flex;align-items:center;gap:12px;min-width:0}
      .cgs-ps5-achievement-icon{position:relative;display:grid;place-items:center;flex:0 0 54px;width:54px;height:54px;overflow:hidden;border-radius:4px;background:linear-gradient(145deg,#aebbd0,#677a9b);box-shadow:inset 0 0 0 1px #fff3}
      .cgs-ps5-achievement-icon img{width:100%;height:100%;object-fit:cover}
      .cgs-ps5-achievement-icon[data-locked=true] img{filter:grayscale(1) brightness(.5)}
      .cgs-ps5-achievement-lock{position:absolute;inset:0;display:grid;place-items:center;color:rgba(255,255,255,.88);background:rgba(4,9,19,.12);filter:drop-shadow(0 1px 3px rgba(0,0,0,.9))}
      .cgs-ps5-achievement-text{min-width:0}
      .cgs-ps5-achievement-name{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:clamp(15px,1.08vw,18px);font-weight:650;line-height:1.18}
      .cgs-ps5-achievement-meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px 12px;margin-top:4px;font-size:12px;color:#f0f1f8}
      .cgs-ps5-achievement-meta b{font-weight:600}
      .cgs-ps5-achievement-divider{position:relative;z-index:1;width:1px;height:70%;min-height:46px;background:rgba(255,255,255,.52)}
      .cgs-ps5-achievement-description{position:relative;z-index:1;display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:3;font-size:13px;line-height:1.32;color:rgba(255,255,255,.94)}
      .cgs-ps5-achievement-empty{display:grid;place-items:center;flex:1;min-height:120px;padding:28px;text-align:center;font-size:20px;color:#ffffffd9}
      .cgs-ps5-achievement-controls{position:absolute;z-index:100;right:7.2%;bottom:18px;display:flex;align-items:center;max-width:85%;padding:7px 10px;border:1px solid rgba(255,255,255,.1);border-radius:7px;background:rgba(7,13,31,.72);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 4px 14px #05091c55;color:#fff;font-size:13px;font-weight:600;text-shadow:0 1px 3px #000}
      .cgs-ps5-achievement-control{display:inline-flex;align-items:center;gap:7px;padding:0;border:0;background:transparent;color:inherit;font:inherit;white-space:nowrap;cursor:pointer}
      .cgs-ps5-achievement-key{display:inline-grid;place-items:center;width:25px;height:25px;min-width:25px;padding:0;box-sizing:border-box;border:1px solid rgba(255,255,255,.78);border-radius:50%;background:rgba(255,255,255,.13);font-size:13px;font-weight:700;line-height:1;white-space:nowrap;flex:0 0 25px}
      .cgs-ps5-achievement-key{display:flex;align-items:center;justify-content:center;line-height:25px;text-align:center;font-family:Arial,sans-serif;transform:translateY(-.25px)}
      .cgs-ps5-achievement-details-scrim{position:absolute;inset:0;z-index:140;display:grid;place-items:center start;padding:24px 7.2%;background:linear-gradient(rgba(3,6,17,.44),rgba(3,6,17,.44)),radial-gradient(ellipse at 48% 45%,transparent 12%,rgba(1,3,12,.72) 100%);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
      .cgs-ps5-achievement-details{width:min(300px,80vw);max-height:min(78vh,680px);overflow-y:auto;overscroll-behavior:contain;padding:16px 17px 13px;border:1px solid rgba(255,255,255,.2);border-radius:13px;background:linear-gradient(145deg,rgba(120,132,163,.94),rgba(48,65,104,.94));box-shadow:0 18px 55px #030817aa,inset 0 1px 0 #ffffff25;scrollbar-width:thin;scrollbar-color:#ffffff70 transparent}
      .cgs-ps5-achievement-details-title{margin:0 0 14px;font-size:15px;font-weight:700}
      .cgs-ps5-achievement-details-hero{display:grid;justify-items:center;gap:8px;margin-bottom:13px;text-align:center}
      .cgs-ps5-achievement-details-image{position:relative;display:grid;place-items:center;width:72px;height:72px;overflow:hidden;border-radius:3px;background:#8fa2c5}
      .cgs-ps5-achievement-details-image img{width:100%;height:100%;object-fit:cover}
      .cgs-ps5-achievement-details-image[data-locked=true] img{filter:grayscale(1) brightness(.62)}
      .cgs-ps5-achievement-details-image .cgs-ps5-achievement-lock{background:rgba(4,9,19,.12)}
      .cgs-ps5-achievement-details-name{font-size:16px;font-weight:650;line-height:1.25}
      .cgs-ps5-achievement-detail-row{display:grid;grid-template-columns:23px minmax(0,1fr);gap:8px;align-items:start;padding:9px 0;border-top:1px solid rgba(255,255,255,.25)}
      .cgs-ps5-achievement-detail-row:first-of-type{border-top:0}
      .cgs-ps5-achievement-detail-symbol{display:flex;justify-content:center;padding-top:2px;color:#fff}
      .cgs-ps5-achievement-detail-value{font-size:14px;line-height:1.32;overflow-wrap:anywhere}
      .cgs-ps5-achievement-detail-label{display:block;margin-top:3px;font-size:11px;color:rgba(255,255,255,.8)}
      .cgs-ps5-achievement-details .cgs-ps5-achievement-controls{position:sticky;right:auto;bottom:0;justify-content:center;width:max-content;max-width:100%;margin:13px auto 0;background:rgba(7,13,31,.76)}
      @media(max-width:1100px){.cgs-ps5-achievement-controls{right:4%;bottom:10px;font-size:11px;padding:6px 8px}.cgs-ps5-achievement-key{width:22px;height:22px;min-width:22px;flex-basis:22px;line-height:22px;font-size:11px}.cgs-ps5-achievement-details{padding:16px 18px 12px}}
      @media(max-width:1100px){.cgs-ps5-achievement-content{inset:3.5% 4% 0;gap:11px}.cgs-ps5-achievement-header{gap:10px;min-height:62px}.cgs-ps5-achievement-game{font-size:22px}.cgs-ps5-achievement-game img{width:38px;height:38px}.cgs-ps5-achievement-summary{gap:11px}.cgs-ps5-achievement-progress{min-width:68px;font-size:11px}.cgs-ps5-achievement-progress b{font-size:18px}.cgs-ps5-achievement-row{grid-template-columns:minmax(0,1fr) 1px minmax(155px,.62fr);gap:12px;padding:7px 11px}.cgs-ps5-achievement-row[data-selected=true]{padding:6px 10px}.cgs-ps5-achievement-icon{flex-basis:50px;width:50px;height:50px}.cgs-ps5-achievement-name{font-size:16px}.cgs-ps5-achievement-description{font-size:11px}}
      @media(prefers-reduced-motion:reduce){.cgs-ps5-achievement-screen:before,.cgs-ps5-achievement-screen:after,.cgs-ps5-achievement-row[data-selected=true]:after{animation:none}}
    `}</style>
    <div className="cgs-ps5-achievement-content">
      <header className="cgs-ps5-achievement-header">
        <div className="cgs-ps5-achievement-game">
          {game.art.portrait[0] && <img src={game.art.portrait[0]} alt="" />}
          <span>{game.name}</span>
        </div>
        <div className="cgs-ps5-achievement-summary">
          <div className="cgs-ps5-achievement-progress">{labels.progress}<b>{percent}%</b><div className="cgs-ps5-achievement-track"><i style={{ width: `${percent}%` }} /></div></div>
          <div className="cgs-ps5-achievement-progress">{labels.earned}<b>{unlocked}/{total || "—"}</b></div>
        </div>
      </header>
      <div className="cgs-ps5-achievement-all">{labels.all}: {total || "—"}</div>
      <div className="cgs-ps5-achievement-list-region" data-sort-open={sortOpen}>
        <button type="button" className="cgs-ps5-achievement-sort-trigger" data-focused={sortFocused} aria-label={`${locale === "pt-BR" ? "Ordenar conquistas" : "Sort achievements"}: ${sortOptions[selectedSort]?.label}`} aria-expanded={sortOpen} onClick={() => { onSortFocusChange(true); setSortSelection(Math.max(0, selectedSort)); setSortOpen((open) => !open); }}>
          {/* Lucide arrow-down-wide-narrow SVG, ISC: https://lucide.dev/icons/arrow-down-wide-narrow */}
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/></svg>
        </button>
        {sortOpen && <div className="cgs-ps5-achievement-sort-menu" role="menu" aria-label={locale === "pt-BR" ? "Ordenar conquistas" : "Sort achievements"}>
          {sortOptions.map((option, index) => <button key={option.id} type="button" role="menuitemradio" aria-checked={option.id === sortMode} data-selected={sortSelection === index} className="cgs-ps5-achievement-sort-option" onMouseEnter={() => setSortSelection(index)} onClick={() => { setSortMode(option.id); setSortOpen(false); }}><span className="cgs-ps5-achievement-sort-check">{option.id === sortMode ? "✓" : ""}</span>{option.label}</button>)}
        </div>}
      <section ref={listRef} className="cgs-ps5-achievement-list" aria-label={labels.all}>
        {sortedItems.length ? sortedItems.map((item, index) => {
          const hidden = !!(item.hidden ?? item.bHidden) && !item.achieved && !revealedIds.has(item.id);
          const image = iconUrl(game, item, item.achieved);
          const title = hidden ? labels.hidden : item.name;
          const description = hidden ? "" : String((item as any).strDescriptionUnlocked ?? (item as any).strDescription ?? item.desc ?? (item as any).description ?? "");
          const percentage = Number(item.percent ?? (item as any).flAchieved ?? NaN);
          const hasPercentage = !hidden && Number.isFinite(percentage) && percentage > 0;
          const rarity = hidden ? "" : hasPercentage ? String((item as any).rarity ?? rarityLabel(percentage)) : String((item as any).rarity ?? "");
          const rarityLevels = rarityWhiteness(percentage);
          const percentageText = hasPercentage ? `${percentage < 0.1 ? percentage.toFixed(2) : percentage.toFixed(1)}% ${locale === "pt-BR" ? "dos jogadores conquistaram" : "of players earned"}` : "";
          return <button key={item.id} type="button" data-ps5-achievement={index} data-selected={safeIndex === index && !sortFocused} className="cgs-ps5-achievement-row" onMouseEnter={() => { onSortFocusChange(false); onSelect(index); }} onFocus={() => { onSortFocusChange(false); onSelect(index); }} onClick={() => { onSortFocusChange(false); onSelect(index); setDetailsId(item.id); }} aria-haspopup="dialog" aria-current={safeIndex === index && !sortFocused ? "true" : undefined}>
            <span className="cgs-ps5-achievement-main">
              <span className="cgs-ps5-achievement-icon" data-locked={!item.achieved}>
                {image ? <img src={image} alt="" draggable={false} /> : <span style={{ color: "#f5e8bf", fontSize: 30 }}>🏆</span>}
                {!item.achieved && <span className="cgs-ps5-achievement-lock" aria-label={locale === "pt-BR" ? "Conquista bloqueada" : "Locked achievement"}><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>}
              </span>
              <span className="cgs-ps5-achievement-text">
                <span className="cgs-ps5-achievement-name">{title}</span>
                {(rarity || percentageText) && <span className="cgs-ps5-achievement-meta">{hasPercentage && <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style={{ color: "#fff", flex: "0 0 auto" }}><path d="M12 2 15.1 8.2H8.9Z" fill="currentColor" opacity={rarityLevels[0]}/><path d="M8.2 9.2h7.6l3.1 6.1H5.1Z" fill="currentColor" opacity={rarityLevels[1]}/><path d="M4.5 16.2h15l2.4 4.8H2.1Z" fill="currentColor" opacity={rarityLevels[2]}/><path d="M12 2 2.5 21h19Z" fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round"/></svg>}{rarity}{rarity && percentageText ? " · " : ""}{percentageText}</span>}
              </span>
            </span>
            <span className="cgs-ps5-achievement-divider" />
            <span className="cgs-ps5-achievement-description">{description}</span>
          </button>;
        }) : <div className="cgs-ps5-achievement-empty">{items.length === 0 && total === 0 ? labels.loading : labels.unavailable}</div>}
        </section>
      </div>
    </div>
    {canRevealFocused && !detailsId && <footer className="cgs-ps5-achievement-controls" aria-label={locale === "pt-BR" ? "Revelar conquista oculta" : "Reveal hidden achievement"}>
      <button type="button" className="cgs-ps5-achievement-control" aria-keyshortcuts="R" onClick={() => revealRef.current()}>{activeRevealGlyph === "X" ? <ControllerGlyph button="X" size={25} /> : <span className="cgs-ps5-achievement-key" aria-hidden="true">{activeRevealGlyph}</span>}{locale === "pt-BR" ? "Revelar" : "Reveal"}</button>
    </footer>}
    {detailsAchievement && <Ps5AchievementInfoDialog game={game} achievement={detailsAchievement} hidden={detailsHidden} locale={locale} revealGlyph={activeRevealGlyph} onReveal={() => setRevealedIds((previous) => new Set(previous).add(detailsAchievement.id))} onClose={() => setDetailsId(null)} />}
  </main>;
}

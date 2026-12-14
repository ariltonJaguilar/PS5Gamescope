import { playSound } from "../steam";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GameArt } from "../common";
import { Game } from "../library";
import { Btn, pushModalInput } from "../input";

export type AchievementGameProgress = { unlocked: number; total: number } | null;
export type AchievementGameSort = "completion" | "completion-low" | "name" | "lastPlayed" | "playtime";

type Props = {
  games: Game[];
  progress: Record<number, AchievementGameProgress | undefined>;
  selected: number;
  sort: AchievementGameSort;
  sortFocused: boolean;
  locale: "pt-BR" | "en";
  onSelect: (index: number) => void;
  onChoose: (game: Game) => void;
  onSortFocus: (focused: boolean) => void;
  onSortChange: (sort: AchievementGameSort) => void;
  onRegisterSortOpener: (open: () => void) => void;
};

export function Ps5AchievementGamePicker({ games, progress, selected, sort, sortFocused, locale, onSelect, onChoose, onSortFocus, onSortChange, onRegisterSortOpener }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const [sortSelection, setSortSelection] = useState(0);
  const safeIndex = Math.max(0, Math.min(selected, Math.max(0, games.length - 1)));
  const labels = locale === "pt-BR"
    ? { title: "Conquistas", count: `${games.length} jogos`, loading: "Carregando progresso…", unavailable: "Sem dados de conquistas", progress: (unlocked: number, total: number, percent: number) => `${unlocked} de ${total} · ${percent}% concluído` }
    : { title: "Achievements", count: `${games.length} games`, loading: "Loading progress…", unavailable: "Achievement data unavailable", progress: (unlocked: number, total: number, percent: number) => `${unlocked} of ${total} · ${percent}% complete` };
  const sortOptions: { id: AchievementGameSort; label: string }[] = locale === "pt-BR"
    ? [{ id: "completion", label: "Porcentagem concluída (maior primeiro)" }, { id: "completion-low", label: "Porcentagem concluída (menor primeiro)" }, { id: "name", label: "Nome (A–Z)" }, { id: "lastPlayed", label: "Data do último jogo (recente)" }, { id: "playtime", label: "Tempo jogado" }]
    : [{ id: "completion", label: "Completion (highest first)" }, { id: "completion-low", label: "Completion (lowest first)" }, { id: "name", label: "Name (A–Z)" }, { id: "lastPlayed", label: "Last played (newest first)" }, { id: "playtime", label: "Play time" }];
  const selectedSort = sortOptions.findIndex((option) => option.id === sort);
  const openSortRef = useRef<() => void>(() => {});
  openSortRef.current = () => { setSortSelection(Math.max(0, selectedSort)); setSortOpen(true); onSortFocus(true); };

  useEffect(() => {
    onRegisterSortOpener(() => openSortRef.current());
    return () => onRegisterSortOpener(() => {});
  }, [onRegisterSortOpener]);
  useEffect(() => {
    if (!sortOpen) return;
    const onInput = (press: { btn: Btn }) => {
      if (press.btn === "up" || press.btn === "down") {
        setSortSelection((index) => (index + (press.btn === "down" ? 1 : sortOptions.length - 1)) % sortOptions.length);
        return true;
      }
      if (press.btn === "a") { onSortChange(sortOptions[sortSelection]?.id ?? "lastPlayed"); setSortOpen(false); return true; }
      if (press.btn === "b") { playSound("back"); setSortOpen(false); return true; }
      return true;
    };
    const pop = pushModalInput(onInput);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.repeat) { event.preventDefault(); playSound("back"); setSortOpen(false); }
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setSortSelection((index) => (index + (event.key === "ArrowDown" ? 1 : sortOptions.length - 1)) % sortOptions.length);
      } else if (event.key === "Enter") { event.preventDefault(); onSortChange(sortOptions[sortSelection]?.id ?? "lastPlayed"); setSortOpen(false); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => { pop(); window.removeEventListener("keydown", onKeyDown); };
  }, [sortOpen, sortSelection, locale, onSortChange]);

  useLayoutEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-achievement-game="${safeIndex}"]`)?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [safeIndex]);

  return <main className="cgs-ps5-achievement-screen cgs-ps5-achievement-game-picker" aria-label={labels.title}>
    <style>{`
      .cgs-ps5-achievement-game-picker{position:absolute;inset:0;overflow:hidden;color:#f7f8ff;font-family:inherit;background:linear-gradient(122deg,#68647d 0%,#393958 33%,#202a51 63%,#0b1937 100%)}
      .cgs-ps5-achievement-game-picker:before{content:"";position:absolute;inset:-12% -10% -5% -9%;pointer-events:none;background:repeating-conic-gradient(from 96deg at 0% 0%,rgba(255,241,225,.1) 0deg .22deg,transparent .32deg 8deg,rgba(224,232,255,.075) 8.2deg 8.43deg,transparent 8.55deg 15deg,rgba(255,248,235,.08) 15.15deg 15.38deg,transparent 15.5deg 23deg),radial-gradient(ellipse at 0% 0%,rgba(244,221,215,.17),transparent 42%);mask-image:linear-gradient(155deg,#000 0%,#000 28%,transparent 74%);filter:blur(2px);mix-blend-mode:screen;transform-origin:0 0;animation:cgs-ps5-achievement-lights 14s ease-in-out infinite alternate}
      .cgs-ps5-achievement-game-picker:after{content:"";position:absolute;inset:-12% 25% 10% -30%;pointer-events:none;opacity:.32;background:repeating-conic-gradient(from 102deg at 0% 0%,transparent 0deg 5deg,rgba(211,225,255,.08) 5.2deg 5.5deg,transparent 5.65deg 12deg);mask-image:linear-gradient(150deg,#000 0%,transparent 76%);filter:blur(5px);mix-blend-mode:screen;transform-origin:0 0;animation:cgs-ps5-achievement-picker-ray 21s ease-in-out infinite alternate}
      @keyframes cgs-ps5-achievement-lights{0%{opacity:.38;transform:rotate(-1.8deg) scale(1)}50%{opacity:.72;transform:rotate(.7deg) scale(1.02)}100%{opacity:.46;transform:rotate(2deg) scale(1.04)}}
      @keyframes cgs-ps5-achievement-picker-ray{from{transform:rotate(-2deg) translate3d(-1%,0,0);opacity:.2}to{transform:rotate(2deg) translate3d(4%,2%,0);opacity:.48}}
      @keyframes cgs-ps5-achievement-shine{0%,4%{left:-92%;opacity:0}9%{opacity:.95}36%{left:112%;opacity:.65}42%,100%{left:112%;opacity:0}}
      .cgs-ps5-achievement-picker-content{position:absolute;inset:8% 7.2% 0;display:flex;flex-direction:column;gap:15px;min-height:0}
      .cgs-ps5-achievement-picker-header{display:flex;align-items:flex-start;justify-content:flex-start;gap:28px;min-height:72px;text-shadow:0 2px 10px #080b20aa}
      .cgs-ps5-achievement-picker-title{margin:0;font-size:clamp(25px,2.25vw,38px);font-weight:600;letter-spacing:-.025em}
      .cgs-ps5-achievement-list-region{position:relative;display:flex;flex:1;min-height:0;overflow:visible;z-index:1}
      .cgs-ps5-achievement-list-region[data-sort-open=true]{z-index:50}
      .cgs-ps5-achievement-sort-trigger{position:absolute;z-index:70;left:-50px;top:13px;display:grid;place-items:center;width:40px;height:40px;padding:0;border:1px solid transparent;border-radius:50%;background:transparent;color:#fff;cursor:pointer;transition:background .15s,box-shadow .15s}
      .cgs-ps5-achievement-sort-trigger[data-focused=true]{background:rgba(220,230,255,.12);box-shadow:0 0 0 2px rgba(255,255,255,.86),0 0 12px rgba(206,226,255,.28)}
      .cgs-ps5-achievement-sort-trigger:focus-visible{outline:2px solid #fff;outline-offset:2px}
      .cgs-ps5-achievement-sort-menu{position:absolute;z-index:90;left:0;top:8px;width:min(360px,82vw);padding:8px;border:1px solid #ffffff55;border-radius:8px;background:linear-gradient(145deg,rgba(153,148,171,.98) 0%,rgba(94,102,139,.99) 43%,rgba(32,48,89,.995) 100%);backdrop-filter:blur(24px) saturate(1.3);-webkit-backdrop-filter:blur(24px) saturate(1.3);box-shadow:0 12px 34px #05091c99}
      .cgs-ps5-achievement-sort-option{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:8px 12px;border:1px solid transparent;border-radius:4px;overflow:hidden;background:transparent;color:#fff;text-align:left;font:inherit;font-size:15px;cursor:pointer}
      .cgs-ps5-achievement-sort-option[data-selected=true]{border-color:#fff;background:rgba(220,228,255,.15);box-shadow:0 0 12px #fff2}
      .cgs-ps5-achievement-sort-option[data-selected=true]:after{content:"";position:absolute;inset:-30% auto -30% -92%;width:84%;pointer-events:none;transform:skewX(-18deg);background:linear-gradient(90deg,transparent 0%,rgba(255,255,255,.06) 12%,rgba(255,255,255,.22) 30%,rgba(255,255,255,.4) 50%,rgba(255,255,255,.22) 70%,rgba(255,255,255,.06) 88%,transparent 100%);animation:cgs-ps5-achievement-picker-shine 5s ease-in-out infinite}
      .cgs-ps5-achievement-sort-option>*{position:relative;z-index:1}
      .cgs-ps5-achievement-sort-check{width:17px;flex:0 0 17px;text-align:center;font-weight:700}
      @keyframes cgs-ps5-achievement-picker-shine{0%,4%{left:-92%;opacity:0}9%{opacity:.95}36%{left:112%;opacity:.65}42%,100%{left:112%;opacity:0}}
      .cgs-ps5-achievement-picker-list{position:relative;z-index:0;display:flex;flex:1;flex-direction:column;gap:0;min-height:0;overflow-y:auto;overflow-x:hidden;padding:24px 22px 76px;scrollbar-width:none;overscroll-behavior:contain}
      .cgs-ps5-achievement-picker-list::-webkit-scrollbar{display:none}
      .cgs-ps5-achievement-game-row{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(150px,.34fr);align-items:center;gap:20px;flex:0 0 auto;min-height:82px;padding:8px 14px;border:0;border-bottom:1px solid rgba(255,255,255,.19);border-radius:0;overflow:hidden;background:transparent;box-shadow:none;box-sizing:border-box;text-align:left;color:inherit;cursor:pointer;transition:background .16s,border-color .16s,box-shadow .16s}
      .cgs-ps5-achievement-game-row[data-selected=true]{padding:8px 14px;border:0;border-bottom:1px solid rgba(255,255,255,.55);background:linear-gradient(90deg,rgba(255,255,255,.15),rgba(255,255,255,.035));box-shadow:0 0 18px rgba(154,205,255,.18)}
      .cgs-ps5-achievement-game-row[data-selected=true]:after{content:"";position:absolute;inset:-30% auto -30% -92%;width:84%;pointer-events:none;transform:skewX(-18deg);background:linear-gradient(90deg,transparent 0%,rgba(255,255,255,.06) 12%,rgba(255,255,255,.22) 30%,rgba(255,255,255,.4) 50%,rgba(255,255,255,.22) 70%,rgba(255,255,255,.06) 88%,transparent 100%);animation:cgs-ps5-achievement-shine 5s ease-in-out infinite}
      .cgs-ps5-achievement-game-main{position:relative;z-index:1;display:flex;align-items:center;gap:14px;min-width:0}
      .cgs-ps5-achievement-game-cover{width:54px;height:54px;flex:0 0 54px;overflow:hidden;border-radius:4px;background:linear-gradient(145deg,#aebbd0,#677a9b);box-shadow:inset 0 0 0 1px #fff3}
      .cgs-ps5-achievement-game-cover img{width:100%;height:100%;object-fit:cover}
      .cgs-ps5-achievement-game-name{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:clamp(15px,1.08vw,18px);font-weight:650;line-height:1.18}
      .cgs-ps5-achievement-game-sub{margin-top:5px;font-size:13px;color:#f0f1f8;opacity:.88}
      .cgs-ps5-achievement-game-stat{position:relative;z-index:1;justify-self:end;text-align:right;font-size:18px;font-weight:650}
      .cgs-ps5-achievement-game-stat small{display:block;margin-top:4px;font-size:12px;font-weight:500;opacity:.84}
      .cgs-ps5-achievement-picker-empty{display:grid;place-items:center;flex:1;min-height:120px;padding:28px;text-align:center;font-size:20px;color:#ffffffd9}
      @media(max-width:1100px){.cgs-ps5-achievement-sort-trigger{left:-34px;width:32px;height:32px}.cgs-ps5-achievement-sort-trigger svg{width:21px;height:21px}}
      @media(max-width:1100px){.cgs-ps5-achievement-picker-content{inset:7% 4% 0;gap:11px}}
      @media(max-width:800px){.cgs-ps5-achievement-picker-content{inset:7% 4% 0}.cgs-ps5-achievement-game-row{grid-template-columns:minmax(0,1fr) minmax(110px,.42fr);gap:10px}}
    `}</style>
    <div className="cgs-ps5-achievement-picker-content">
      <header className="cgs-ps5-achievement-picker-header">
        <div><h1 className="cgs-ps5-achievement-picker-title">{labels.title}</h1><div style={{ marginTop: 5, fontSize: 14, opacity: .8 }}>{labels.count}</div></div>
      </header>
      <div className="cgs-ps5-achievement-list-region" data-sort-open={sortOpen}>
        <button type="button" className="cgs-ps5-achievement-sort-trigger" data-focused={sortFocused} aria-label={locale === "pt-BR" ? "Ordenar jogos" : "Sort games"} aria-expanded={sortOpen} onMouseEnter={() => onSortFocus(true)} onClick={() => { onSortFocus(true); openSortRef.current(); }}>
          {/* Keep the same sort glyph used by the individual achievements screen. */}
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/></svg>
        </button>
        {sortOpen && <div className="cgs-ps5-achievement-sort-menu" role="menu" aria-label={locale === "pt-BR" ? "Ordenar jogos" : "Sort games"}>
          {sortOptions.map((option, index) => <button key={option.id} type="button" role="menuitemradio" aria-checked={option.id === sort} data-selected={sortSelection === index} className="cgs-ps5-achievement-sort-option" onMouseEnter={() => setSortSelection(index)} onClick={() => { onSortChange(option.id); setSortOpen(false); }}><span className="cgs-ps5-achievement-sort-check">{option.id === sort ? "✓" : ""}</span>{option.label}</button>)}
        </div>}
      <div ref={listRef} className="cgs-ps5-achievement-picker-list">
        {games.length ? games.map((game, index) => {
          const value = progress[game.appid];
          const percent = value && value.total ? Math.round(value.unlocked / value.total * 100) : 0;
          const sub = value ? labels.progress(value.unlocked, value.total, percent) : value === null ? labels.unavailable : labels.loading;
          return <button key={game.appid} type="button" data-achievement-game={index} data-selected={safeIndex === index} className="cgs-ps5-achievement-game-row" onMouseEnter={() => { onSortFocus(false); onSelect(index); }} onFocus={() => { onSortFocus(false); onSelect(index); }} onClick={() => onChoose(game)}>
            <span className="cgs-ps5-achievement-game-main"><span className="cgs-ps5-achievement-game-cover"><GameArt g={game} kind="portrait" style={{ width: "100%", height: "100%" }} /></span><span style={{ minWidth: 0 }}><span className="cgs-ps5-achievement-game-name">{game.name}</span><span className="cgs-ps5-achievement-game-sub">{sub}</span></span></span>
            <span className="cgs-ps5-achievement-game-stat">{value ? `${percent}%` : value === null ? "—" : "…"}<small>{value ? `${value.unlocked} / ${value.total}` : game.playtime ? `${Math.floor(game.playtime / 60)} h` : ""}</small></span>
          </button>;
        }) : <div className="cgs-ps5-achievement-picker-empty">{locale === "pt-BR" ? "Nenhum jogo na biblioteca" : "No games in your library"}</div>}
      </div>
      </div>
    </div>
  </main>;
}

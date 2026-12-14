import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GameArt, Icon } from "../common";
import { Game, setSteamGameHidden } from "../library";
import { Btn, Press, pushModalInput, spatial, useStage } from "../input";
import { openWithEnterSound, playSwitchSound, playSound } from "../steam";
import { opensKeyboardOnTap, showSteamKeyboard } from "../steamKeyboard";
import { ps5SelectorSweep } from "../ps5FocusStyle";

import { Ps5GameOption, Ps5GameOptionsMenu } from "./Ps5GameOptionsMenu";

type LibraryFocus = "grid" | "search" | "sort" | "field" | "cancel";

const searchableName = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

type Tab = "installed" | "collection";
export type LibrarySort = "name" | "lastPlayed" | "playtime";

export function librarySortOptions(locale: "pt-BR" | "en"): { id: LibrarySort; label: string }[] {
  return locale === "pt-BR"
    ? [{ id: "name", label: "Nome (A–Z)" }, { id: "lastPlayed", label: "Mais recentes" }, { id: "playtime", label: "Tempo jogado" }]
    : [{ id: "name", label: "Name (A–Z)" }, { id: "lastPlayed", label: "Recently played" }, { id: "playtime", label: "Play time" }];
}

export function sortLibraryGames(games: Game[], sort: LibrarySort, locale: "pt-BR" | "en") {
  return [...games].sort((a, b) => {
    const byName = () => a.name.localeCompare(b.name, locale);
    if (sort === "playtime") return b.playtime - a.playtime || byName();
    if (sort === "lastPlayed") return b.lastPlayed - a.lastPlayed || b.playtime - a.playtime || byName();
    return byName();
  });
}

export function Ps5LibraryPage({ games, locale, sort, startInSearch, onSortChange, onClose, onOpenDetails, showHidden, onShowHiddenChange, onRefresh, gameContextOptions, dialogOpen }: {
  games: Game[];
  locale: "pt-BR" | "en";
  sort: LibrarySort;
  startInSearch: boolean;
  showHidden: boolean;
  onShowHiddenChange: (show: boolean) => void;
  onRefresh: () => void;
  gameContextOptions: (game: Game) => Ps5GameOption[];
  dialogOpen: boolean;
  onSortChange: (sort: LibrarySort) => void;
  onClose: () => void;
  onOpenDetails: (game: Game) => void;
}) {
  const [tab, setTab] = useState<Tab>("installed");
  const [selected, setSelected] = useState(0);
  const [focus, setFocus] = useState<LibraryFocus>(startInSearch ? "field" : "grid");
  const [searchOpen, setSearchOpen] = useState(startInSearch);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const [sortChoice, setSortChoice] = useState(0);
  const lastSortPress = useRef<{ button: Btn; at: number } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLElement>(null);
  const { W, H, scale } = useStage();
  const [context, setContext] = useState<{ game: Game; left: number; top: number } | null>(null);
  const [notice, setNotice] = useState("");
  const hiddenLabel = locale === "pt-BR" ? "Mostrar jogos ocultos" : "Show hidden games";
  const labels = locale === "pt-BR"
    ? { title: "Biblioteca de jogos", installed: "Instalados", collection: "Sua coleção", installedCount: (n: number) => `${n} jogos instalados`, collectionCount: (n: number) => `${n} jogos na coleção`, sort: "Classificar por", uninstalled: "Não instalado", search: "Pesquisar jogos", cancel: "Cancelar", noResults: "Nenhum jogo encontrado" }
    : { title: "Game Library", installed: "Installed", collection: "Your Collection", installedCount: (n: number) => `${n} installed games`, collectionCount: (n: number) => `${n} games in your library`, sort: "Sort by", uninstalled: "Not installed", search: "Search games", cancel: "Cancel", noResults: "No games found" };
  const searchTerms = searchableName(query).trim().split(/\s+/).filter(Boolean);
  const visibleGames = sortLibraryGames(games.filter((game) => {
    if (game.hidden && !showHidden) return false;
    if (tab === "installed" && !game.installed) return false;
    const name = searchableName(game.name);
    return searchTerms.every((term) => name.includes(term));
  }), sort, locale);
  const showResults = !searchOpen || searchTerms.length > 0;
  const openSearch = () => openWithEnterSound(() => {
    setSortOpen(false);
    setSearchOpen(true);
    setSelected(0);
    setFocus("field");
  });
  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
    setSelected(0);
    setFocus("search");
  };
  const focusResults = () => {
    if (!showResults || !visibleGames.length) return;
    searchRef.current?.blur();
    setSelected(0);
    setFocus("grid");
  };
  useLayoutEffect(() => {
    if (searchOpen && focus === "field") searchRef.current?.focus({ preventScroll: true });
  }, [searchOpen, focus]);
  const current = Math.max(0, Math.min(selected, visibleGames.length - 1));
  const sortOptions = librarySortOptions(locale);
  const activate = (index: number) => {
    const game = visibleGames[index];
    if (game) onOpenDetails(game);
  };
  const openSort = () => openWithEnterSound(() => {
    lastSortPress.current = null;
    setSortChoice(Math.max(0, sortOptions.findIndex((option) => option.id === sort)));
    setSortOpen(true);
    setFocus("sort");
  });
  const closeSort = () => setSortOpen(false);
  const toggleHiddenFilter = () => {
    onShowHiddenChange(!showHidden);
    setSelected(0);
    playSwitchSound(!showHidden);
  };
  const openContext = (index: number, card?: HTMLElement | null) => {
    const game = visibleGames[index];
    const surface = surfaceRef.current?.getBoundingClientRect();
    const tile = card?.getBoundingClientRect();
    if (!game || !surface || !tile) return;

    const right = (tile.right - surface.left) / scale + 12;
    const left = (tile.left - surface.left) / scale - 322;
    setContext({ game, left: right + 326 <= W ? right : left, top: (tile.top - surface.top) / scale });
    setNotice("");
    setSelected(index);
    setFocus("grid");
    playSound("menu");
  };
  const toggleGameHidden = (game: Game) => {
    if (setSteamGameHidden(game.appid, !game.hidden)) {
      playSwitchSound(!game.hidden);
      onRefresh();
      return;
    }
    setNotice(locale === "pt-BR" ? "A Steam não conseguiu atualizar a visibilidade do jogo." : "Steam could not change the game's visibility.");
  };
  const onInput = (press: Press): boolean => {
    const button = press.btn;
    if (sortOpen) {
      if (press.repeat) return true;
      const now = performance.now();
      const last = lastSortPress.current;
      // Steam can deliver one keyboard press as both a key event and a logical controller action.
      if (last?.button === button && now - last.at < 80) return true;
      lastSortPress.current = { button, at: now };
      if (button === "up" || button === "down") {
        const count = sortOptions.length + 1;
        setSortChoice((n) => (n + (button === "down" ? 1 : count - 1)) % count);
      } else if (button === "a") {
        if (sortChoice === sortOptions.length) toggleHiddenFilter();
        else {
          onSortChange(sortOptions[sortChoice].id);
          setSelected(0);
          closeSort();
          playSound("select");
        }
      }
      else if (button === "b") { closeSort(); playSound("back"); }
      return true;
    }
    if (button === "b") {
      if (press.repeat) return true;
      playSound("back");
      if (searchOpen) closeSearch();
      else onClose();
      return true;
    }
    if (button === "l1" || button === "r1") {
      setTab(button === "l1" ? "installed" : "collection");
      setSelected(0); setFocus(searchOpen ? "field" : "grid"); playSound("tab"); return true;
    }
    if (button === "select" || button === "menu") {
      if (focus === "grid" && !press.repeat) {
        openContext(current, listRef.current?.querySelector<HTMLElement>(`[data-library-index="${current}"]`));
      }
      return true;
    }
    if (button === "a") {
      if (press.repeat) return true;
      if (focus === "search") openSearch();
      else if (focus === "field") openWithEnterSound(() => showSteamKeyboard(searchRef.current));
      else if (focus === "cancel") closeSearch();
      else if (focus === "sort") openSort();
      else activate(current);
      return true;
    }
    if (button === "left" || button === "right" || button === "up" || button === "down") {
      if (focus === "field" || focus === "cancel") {
        if (button === "down") focusResults();
        else if (button === "right" && focus === "field") {
          searchRef.current?.blur();
          setFocus("cancel");
        } else if (button === "left" && focus === "cancel") setFocus("field");
        return true;
      }
      if (focus === "search" || focus === "sort") {
        if (button === "right") setFocus("grid");
        else if (button === "down" && focus === "search") setFocus("sort");
        else if (button === "up" && focus === "sort") setFocus("search");
        playSound("move");
        return true;
      }
      const items = [...(listRef.current?.querySelectorAll<HTMLElement>("[data-library-index]") ?? [])];
      const points = items.map((item) => { const rect = item.getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; });
      const next = spatial(points, current, button);
      if (next >= 0) { setSelected(next); playSound("move"); }
      else if (button === "left" && !searchOpen) { setFocus("search"); playSound("move"); }
      else if (button === "up") {
        if (searchOpen) setFocus("field");
        else { playSound("back"); onClose(); }
      }
      return true;
    }
    return true;
  };

  const inputState = useRef({ onInput, context, dialogOpen, focusResults });
  inputState.current = { onInput, context, dialogOpen, focusResults };
  useEffect(() => {
    const pop = pushModalInput((press) => inputState.current.onInput(press));
    const view = listRef.current?.ownerDocument.defaultView ?? window;
    const onKeyDown = (event: KeyboardEvent) => {
      const active = inputState.current;
      if (event.defaultPrevented || active.context || active.dialogOpen || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (target === searchRef.current && event.key === "Enter" && !event.isComposing) {
        event.preventDefault();
        event.stopImmediatePropagation();
        active.focusResults();
        return;
      }
      if (event.key !== "Escape" && (target?.isContentEditable || target?.closest?.("input,textarea,select,[contenteditable='true']"))) return;
      const keys: Record<string, Btn> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "a", Escape: "b", ContextMenu: "select", F9: "select" };
      const button = event.shiftKey && event.key === "F10" ? "select" : keys[event.key];
      if (!button) return;
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      active.onInput({ btn: button, repeat: event.repeat });
    };
    view.addEventListener("keydown", onKeyDown, true);
    return () => { pop(); view.removeEventListener("keydown", onKeyDown, true); };
  }, []);
  useLayoutEffect(() => {
    const grid = listRef.current;
    if (!grid || focus !== "grid") return;
    const card = grid.querySelector<HTMLElement>(`[data-library-index="${current}"]`);
    if (!card) {
      grid.scrollTop = 0;
      return;
    }
    const padding = 6;
    const top = card.offsetTop - padding;
    const bottom = card.offsetTop + card.offsetHeight + padding;
    if (top < grid.scrollTop) grid.scrollTop = top;
    else if (bottom > grid.scrollTop + grid.clientHeight) grid.scrollTop = bottom - grid.clientHeight;
  }, [current, focus, tab, sort, query, showHidden, visibleGames.length]);

  const contextOptions: Ps5GameOption[] = context ? [
    ...gameContextOptions(context.game),
    {
      label: locale === "pt-BR" ? "Ocultar jogo" : "Hide game",
      icon: "folder",
      checked: Boolean(context.game.hidden),
      run: () => toggleGameHidden(context.game),
    },
  ] : [];

  return <main ref={surfaceRef} className="cgs-ps5-library-page" aria-label={labels.title}>
    <style>{`
      .cgs-ps5-library-page{position:absolute;inset:0;z-index:4;isolation:isolate;overflow:hidden;color:#f7f8ff;font-family:inherit;animation:cgs-ps5-library-enter 230ms ease-out both}
      @keyframes cgs-ps5-library-enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
      .cgs-ps5-library-content{position:absolute;inset:5.5% 7.2% 2%;display:flex;flex-direction:column;min-height:0}
      .cgs-ps5-library-header{position:relative;text-shadow:0 2px 10px #080b20aa}
      .cgs-ps5-library-mark{position:absolute;top:0;left:-56px;display:grid;place-items:center;width:39px;height:39px;border-radius:10px;background:#ffffff12}
      .cgs-ps5-library-title{display:flex;align-items:center;min-height:39px;margin:0;font-size:24px;font-weight:650}
      .cgs-ps5-library-tabs{display:flex;align-items:center;gap:30px;margin-top:9px}
      .cgs-ps5-library-tab{padding:4px 0 8px;border:0;background:none;color:#f7f8ffbb;font:inherit;font-size:18px;cursor:pointer}
      .cgs-ps5-library-tab[data-active=true]{color:#fff;font-weight:650}
      .cgs-ps5-library-meta{display:flex;justify-content:space-between;align-items:baseline;gap:24px;margin:26px 0 4px;font-size:15px;color:#f7f8ffde}
      .cgs-ps5-library-region{position:relative;display:flex;flex:1;min-height:0;container-type:inline-size}
      .cgs-ps5-library-tools{position:absolute;z-index:5;left:-52px;top:4px;display:grid;gap:10px}
      .cgs-ps5-library-tool{display:grid;place-items:center;width:42px;height:42px;padding:0;border:1px solid transparent;border-radius:50%;background:transparent;color:#fff;cursor:pointer;transition:background .15s,box-shadow .15s}
      .cgs-ps5-library-tool[data-focused=true],.cgs-ps5-library-search-field[data-focused=true],.cgs-ps5-library-search-cancel[data-focused=true]{background:rgba(220,230,255,.12);box-shadow:0 0 0 2px rgba(255,255,255,.86),0 0 12px rgba(206,226,255,.28)}
      .cgs-ps5-library-search-bar{display:flex;gap:12px;margin:20px 0 0}
      .cgs-ps5-library-search-field{display:flex;flex:1;align-items:center;gap:12px;min-width:0;min-height:48px;padding:0 15px;border:1px solid #ffffff40;border-radius:8px;background:#0c1428a6}
      .cgs-ps5-library-search-field input{width:100%;min-width:0;padding:10px 0;border:0;outline:0;background:transparent;color:inherit;font:inherit}
      .cgs-ps5-library-search-field input::placeholder{color:#f7f8ffb8}
      .cgs-ps5-library-search-cancel{min-width:130px;padding:0 22px;border:1px solid #ffffff30;border-radius:24px;background:#819ac740;color:inherit;font:inherit;cursor:pointer}
      .cgs-ps5-library-grid[hidden]{display:none}
      .cgs-ps5-library-sort-menu{position:absolute;z-index:10;left:0;top:0;width:min(340px,82vw);padding:8px;border:1px solid #ffffff55;border-radius:10px;background:linear-gradient(145deg,rgba(153,148,171,.98),rgba(32,48,89,.995));backdrop-filter:blur(24px) saturate(1.3);box-shadow:0 12px 34px #05091c99}
      .cgs-ps5-library-sort-option{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:46px;padding:8px 12px;border:1px solid transparent;border-radius:5px;overflow:hidden;background:transparent;color:#fff;text-align:left;font:inherit;font-size:16px;cursor:pointer}
      .cgs-ps5-library-sort-option[data-selected=true]{border-color:#fff;background:rgba(220,228,255,.15)}
      .cgs-ps5-library-hidden-toggle{justify-content:space-between;margin-top:6px}
      .cgs-ps5-library-switch{display:inline-flex;align-items:center;width:34px;height:19px;padding:2px;box-sizing:border-box;border-radius:12px;border:1px solid #ffffff75;background:#17243c}
      .cgs-ps5-library-switch::before{content:"";width:13px;height:13px;border-radius:50%;background:#fff}
      .cgs-ps5-library-switch[data-on=true]{justify-content:flex-end;background:#3985bd}
      .cgs-ps5-library-notice{margin:8px 0;color:#fff0ce}
      .cgs-ps5-library-sort-check{width:18px;flex:0 0 18px;text-align:center;font-weight:700}
      .cgs-ps5-library-grid{--cover-gap:12px;--grid-padding:6px;--cover-size:calc((100cqw - 4 * var(--cover-gap) - 2 * var(--grid-padding)) / 5);position:relative;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-auto-rows:var(--cover-size);align-content:start;gap:var(--cover-gap);width:100%;min-height:0;overflow-y:auto;overflow-x:hidden;padding:6px var(--grid-padding) 32px;box-sizing:border-box;scrollbar-width:none;scroll-padding:6px;overscroll-behavior:contain}
      .cgs-ps5-library-grid::-webkit-scrollbar{display:none}
      .cgs-ps5-library-card{position:relative;display:block;width:100%;height:100%;min-height:0;min-width:0;box-sizing:border-box;padding:0;border:1px solid rgba(255,255,255,.14);border-radius:5px;overflow:hidden;background:rgba(9,17,32,.78);color:#fff;text-align:left;cursor:pointer;box-shadow:0 5px 16px rgba(0,0,0,.3);transition:transform .16s,box-shadow .16s,border-color .16s}
      .cgs-ps5-library-card[data-selected=true]{z-index:2;outline:2px solid rgba(255,255,255,.96);outline-offset:2px;box-shadow:0 0 0 4px rgba(255,255,255,.12),0 0 22px rgba(194,220,255,.38),0 10px 24px #0008}
      .cgs-ps5-library-card[data-selected=true]:before{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,transparent 35%,rgba(2,6,15,.06) 52%,rgba(2,6,15,.88) 100%)}
      .cgs-ps5-library-card-copy{display:none}.cgs-ps5-library-card[data-selected=true] .cgs-ps5-library-card-copy{position:absolute;z-index:2;left:12px;right:12px;bottom:11px;display:flex;flex-direction:column;gap:5px;text-shadow:0 1px 5px #000}
      .cgs-ps5-library-card-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:clamp(14px,1.1vw,18px);font-weight:650}
      .cgs-ps5-library-card-state{font-size:12px;font-weight:600;letter-spacing:.035em;text-transform:uppercase;opacity:.82}
      .cgs-ps5-library-empty{grid-column:1/-1;display:grid;place-items:center;min-height:220px;color:#ffffffd9;font-size:21px}
      .dht-root[data-motion="false"] .cgs-ps5-library-page{animation:none}
      @media(prefers-reduced-motion:reduce){.cgs-ps5-library-page{animation:none}}
    `}{ps5SelectorSweep(`.dht-root:not([data-motion="false"]) .cgs-ps5-library-page :is(
      .cgs-ps5-library-card[data-selected="true"],
      .cgs-ps5-library-sort-option[data-selected="true"],
      .cgs-ps5-library-tool[data-focused="true"],
      .cgs-ps5-library-search-field[data-focused="true"],
      .cgs-ps5-library-search-cancel[data-focused="true"]
    )`)}</style>
    <div className="cgs-ps5-library-content">
      <header className="cgs-ps5-library-header">
        <span className="cgs-ps5-library-mark" aria-hidden="true"><Icon name="library" size={23} /></span>
        <h1 className="cgs-ps5-library-title">{labels.title}</h1>
          <nav className="cgs-ps5-library-tabs" aria-label={labels.title}>
            {(["installed", "collection"] as Tab[]).map((value) => <button key={value} className="cgs-ps5-library-tab" data-active={tab === value} onClick={() => { setTab(value); setSelected(0); setFocus(searchOpen ? "field" : "grid"); playSound("tab"); }}>{value === "installed" ? labels.installed : labels.collection}</button>)}
          </nav>
      </header>
      {searchOpen && (
        <div className="cgs-ps5-library-search-bar" role="search">
          <label className="cgs-ps5-library-search-field" data-focused={focus === "field"}>
            <Icon name="search" size={21} />
            <input ref={searchRef} type="search" aria-label={labels.search} placeholder={labels.search}
              value={query} onChange={(event) => { setQuery(event.target.value); setSelected(0); }}
              onFocus={() => setFocus("field")} {...opensKeyboardOnTap} />
          </label>
          <button type="button" className="cgs-ps5-library-search-cancel" data-focused={focus === "cancel"}
            onFocus={() => setFocus("cancel")} onMouseEnter={() => setFocus("cancel")} onClick={closeSearch}>{labels.cancel}</button>
        </div>
      )}
      {showResults && <div className="cgs-ps5-library-meta">
        <span>{tab === "installed" ? labels.installedCount(visibleGames.length) : labels.collectionCount(visibleGames.length)}</span>
        <span>{labels.sort}: {sortOptions.find((option) => option.id === sort)?.label}</span>
      </div>}
      {notice && <p className="cgs-ps5-library-notice" role="status">{notice}</p>}
      <div className="cgs-ps5-library-region" data-sort-open={sortOpen}>
        {!searchOpen && <div className="cgs-ps5-library-tools">
          <button type="button" className="cgs-ps5-library-tool" data-focused={focus === "search"}
            aria-label={labels.search} onMouseEnter={() => setFocus("search")} onFocus={() => setFocus("search")} onClick={openSearch}>
            <Icon name="search" size={23} />
          </button>
        <button type="button" className="cgs-ps5-library-tool" data-focused={focus === "sort"} aria-label={`${labels.sort}: ${sortOptions.find((option) => option.id === sort)?.label ?? ""}`} aria-expanded={sortOpen} onMouseEnter={() => setFocus("sort")} onClick={sortOpen ? closeSort : openSort}>
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/></svg>
        </button>
        </div>}
        {sortOpen && <div className="cgs-ps5-library-sort-menu" role="menu" aria-label={labels.sort}>{sortOptions.map((option, index) => <button key={option.id} type="button" role="menuitemradio" aria-checked={sort === option.id} data-selected={sortChoice === index} className="cgs-ps5-library-sort-option" onMouseEnter={() => setSortChoice(index)} onClick={() => { onSortChange(option.id); setSelected(0); setSortOpen(false); }}>{<span className="cgs-ps5-library-sort-check">{sort === option.id ? "✓" : ""}</span>}{option.label}</button>)}
          <button type="button" role="menuitemcheckbox" aria-checked={showHidden}
            data-selected={sortChoice === sortOptions.length}
            className="cgs-ps5-library-sort-option cgs-ps5-library-hidden-toggle"
            onMouseEnter={() => setSortChoice(sortOptions.length)} onClick={toggleHiddenFilter}>
            {hiddenLabel}<span className="cgs-ps5-library-switch" data-on={showHidden} aria-hidden="true" />
          </button>
        </div>}
        <div ref={listRef} hidden={!showResults} className="cgs-ps5-library-grid" aria-label={tab === "installed" ? labels.installed : labels.collection}>
          {showResults && (visibleGames.length ? visibleGames.map((game, index) => <button key={game.appid} type="button" data-library-index={index} data-selected={current === index && focus === "grid"} className="cgs-ps5-library-card" aria-label={game.installed ? game.name : `${game.name}, ${labels.uninstalled}`} onMouseEnter={() => { setSelected(index); setFocus("grid"); }} onClick={() => activate(index)}
            onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); openContext(index, event.currentTarget); }}>
            <GameArt g={game} kind="portrait" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            <span className="cgs-ps5-library-card-copy"><span className="cgs-ps5-library-card-name">{game.name}</span>{!game.installed && <span className="cgs-ps5-library-card-state">{labels.uninstalled}</span>}</span>
          </button>) : <div className="cgs-ps5-library-empty">{labels.noResults}</div>)}
        </div>
      </div>
    </div>
    {context && <Ps5GameOptionsMenu
      options={contextOptions}
      gameName={context.game.name} locale={locale}
      left={context.left} top={context.top} maxLeft={W - 326} maxTop={H - (contextOptions.length * 45 + 18) - 16}
      onClose={() => setContext(null)}
    />}
  </main>;
}

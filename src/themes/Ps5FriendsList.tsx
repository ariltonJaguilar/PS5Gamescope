import { playSound } from "../steam";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Friend } from "../activity";
import { Btn, pushModalInput } from "../input";
import { openSteamFriendProfile, openSteamFriendChat } from "./Ps5FriendsDialog";
import { ControllerGlyph } from "../ControllerGlyph";

export type FriendsSort = "name" | "game" | "lastSeen";
type Props = {
  friends: Friend[];
  selected: number;
  sort: FriendsSort;
  sortFocused: boolean;
  addFriendsFocused: boolean;
  locale: "pt-BR" | "en";
  onSelect: (index: number) => void;
  onSortFocus: (focused: boolean) => void;
  onAddFriendsFocus: (focused: boolean) => void;
  onSortChange: (sort: FriendsSort) => void;
  onRegisterSortOpener: (open: () => void) => void;
  onRegisterChatOpener: (open: () => void) => void;
  onAddFriends: () => void;
};

function presenceLabel(friend: Friend, locale: "pt-BR" | "en") {
  if (!friend.online) return locale === "pt-BR" ? "Offline" : "Offline";
  const labels = locale === "pt-BR"
    ? ["Offline", "Online", "Ocupado", "Ausente", "Não perturbe", "À procura de trocas", "À procura de jogo"]
    : ["Offline", "Online", "Busy", "Away", "Snooze", "Looking to trade", "Looking to play"];
  return labels[friend.personaState ?? 1] ?? (locale === "pt-BR" ? "Online" : "Online");
}

export function Ps5FriendsList({ friends, selected, sort, sortFocused, addFriendsFocused, locale, onSelect, onSortFocus, onAddFriendsFocus, onSortChange, onRegisterSortOpener, onRegisterChatOpener, onAddFriends }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const [sortSelection, setSortSelection] = useState(0);
  const labels = locale === "pt-BR"
    ? { title: "Amigos", online: "Online", offline: "Offline", none: "Nenhum amigo encontrado", playing: "Jogando", sort: "Ordenar amigos" }
    : { title: "Friends", online: "Online", offline: "Offline", none: "No friends found", playing: "Playing", sort: "Sort friends" };
  const options: { id: FriendsSort; label: string }[] = locale === "pt-BR"
    ? [{ id: "name", label: "Nome (A–Z)" }, { id: "game", label: "Quem está jogando primeiro" }, { id: "lastSeen", label: "Atividade mais recente" }]
    : [{ id: "name", label: "Name (A–Z)" }, { id: "game", label: "Currently playing first" }, { id: "lastSeen", label: "Most recently active" }];
  const ordered = useMemo(() => {
    const cmp = (a: Friend, b: Friend) => {
      if (sort === "game") return Number(!!b.game) - Number(!!a.game) || a.name.localeCompare(b.name, locale);
      if (sort === "lastSeen") return (b.lastSeen ?? 0) - (a.lastSeen ?? 0) || a.name.localeCompare(b.name, locale);
      return a.name.localeCompare(b.name, locale);
    };
    return [...friends].sort((a, b) => Number(b.online) - Number(a.online) || cmp(a, b));
  }, [friends, sort, locale]);
  const safeIndex = Math.max(0, Math.min(selected, Math.max(0, ordered.length - 1)));
  const onlineCount = friends.filter(friend => friend.online).length;
  const selectedSort = options.findIndex(option => option.id === sort);
  const openSortRef = useRef<() => void>(() => {});
  openSortRef.current = () => { setSortSelection(Math.max(0, selectedSort)); setSortOpen(true); onSortFocus(true); };
  useEffect(() => { onRegisterSortOpener(() => openSortRef.current()); return () => onRegisterSortOpener(() => {}); }, [onRegisterSortOpener]);
  const openChatRef = useRef<() => void>(() => {});
  openChatRef.current = () => { const friend = ordered[safeIndex]; if (friend) openSteamFriendChat(friend.id); };
  useEffect(() => { onRegisterChatOpener(() => openChatRef.current()); return () => onRegisterChatOpener(() => {}); }, [onRegisterChatOpener]);

  useEffect(() => {
    if (!sortOpen) return;
    const onInput = (press: { btn: Btn }) => {
      if (press.btn === "up" || press.btn === "down") setSortSelection(index => (index + (press.btn === "down" ? 1 : options.length - 1)) % options.length);
      else if (press.btn === "a") { onSortChange(options[sortSelection]?.id ?? "name"); setSortOpen(false); }
      else if (press.btn === "b") { playSound("back"); setSortOpen(false); }
      return true;
    };
    const pop = pushModalInput(onInput);
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.repeat) { event.preventDefault(); playSound("back"); event.stopPropagation(); setSortOpen(false); }
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); event.stopPropagation(); setSortSelection(index => (index + (event.key === "ArrowDown" ? 1 : options.length - 1)) % options.length); }
      else if (event.key === "Enter") { event.preventDefault(); event.stopPropagation(); onSortChange(options[sortSelection]?.id ?? "name"); setSortOpen(false); }
    };
    window.addEventListener("keydown", keydown);
    return () => { pop(); window.removeEventListener("keydown", keydown); };
  }, [sortOpen, sortSelection, locale, onSortChange]);

  useLayoutEffect(() => {
    const list=listRef.current;
    const item=list?.querySelector<HTMLElement>(`[data-friend-index="${safeIndex}"]`);
    if(!list||!item)return;
    const style=getComputedStyle(list);
    const padTop=parseFloat(style.paddingTop)||0;
    const padBottom=parseFloat(style.paddingBottom)||0;
    const itemTop=item.offsetTop;
    const itemBottom=itemTop+item.offsetHeight;
    if(safeIndex===0)list.scrollTop=0;
    else if(itemTop<list.scrollTop+padTop)list.scrollTop=Math.max(0,itemTop-padTop);
    else if(itemBottom>list.scrollTop+list.clientHeight-padBottom)list.scrollTop=itemBottom-list.clientHeight+padBottom;
  }, [safeIndex, ordered.length]);

  const renderFriendTile = (friend: Friend, index: number) => <button key={friend.id} type="button" data-friend-index={index} data-selected={safeIndex === index} className="cgs-ps5-friend-tile" onMouseEnter={() => { onSortFocus(false); onAddFriendsFocus(false); onSelect(index); }} onClick={() => openSteamFriendProfile(friend.id)}>
    <span className="cgs-ps5-friend-tile-avatar"><span>{friend.avatar ? <img src={friend.avatar} alt="" /> : friend.name.trim().slice(0, 2).toUpperCase()}</span><i data-online={friend.online}/></span>
    <span className="cgs-ps5-friend-tile-name">{friend.nickname || friend.name}</span>
    <span className="cgs-ps5-friend-tile-status">{friend.game ? `${labels.playing}: ${friend.game}` : friend.statusText || presenceLabel(friend,locale)}</span>
    {friend.device && <span className="cgs-ps5-friend-tile-device">{friend.device}</span>}
  </button>;

  return <main className="cgs-ps5-achievement-screen cgs-ps5-achievement-game-picker cgs-ps5-friends-full" aria-label={labels.title}>
    <style>{`
      .cgs-ps5-friends-full{position:absolute;inset:0;overflow:hidden;color:#f7f8ff;font-family:inherit;background:linear-gradient(122deg,#68647d 0%,#393958 33%,#202a51 63%,#0b1937 100%)}
      .cgs-ps5-friends-full:before{content:"";position:absolute;inset:-12% -10% -5% -9%;pointer-events:none;background:repeating-conic-gradient(from 96deg at 0% 0%,rgba(255,241,225,.1) 0deg .22deg,transparent .32deg 8deg,rgba(224,232,255,.075) 8.2deg 8.43deg,transparent 8.55deg 15deg,rgba(255,248,235,.08) 15.15deg 15.38deg,transparent 15.5deg 23deg),radial-gradient(ellipse at 0% 0%,rgba(244,221,215,.17),transparent 42%);mask-image:linear-gradient(155deg,#000 0%,#000 28%,transparent 74%);filter:blur(2px);mix-blend-mode:screen;transform-origin:0 0;animation:cgs-ps5-achievement-lights 14s ease-in-out infinite alternate}
      .cgs-ps5-friends-full:after{content:"";position:absolute;inset:-12% 25% 10% -30%;pointer-events:none;opacity:.32;background:repeating-conic-gradient(from 102deg at 0% 0%,transparent 0deg 5deg,rgba(211,225,255,.08) 5.2deg 5.5deg,transparent 5.65deg 12deg);mask-image:linear-gradient(150deg,#000 0%,transparent 76%);filter:blur(5px);mix-blend-mode:screen;transform-origin:0 0;animation:cgs-ps5-achievement-picker-ray 21s ease-in-out infinite alternate}
      .cgs-ps5-friends-full .cgs-ps5-achievement-picker-content{position:absolute;inset:8% 7.2% 0;display:flex;flex-direction:column;gap:15px;min-height:0}
      .cgs-ps5-friends-full .cgs-ps5-achievement-picker-header{min-height:72px;text-shadow:0 2px 10px #080b20aa}
      .cgs-ps5-friends-heading{display:flex;align-items:flex-end;gap:34px;min-height:72px}
      .cgs-ps5-friends-full .cgs-ps5-achievement-picker-title{margin:0;font-size:clamp(25px,2.25vw,38px);font-weight:600;letter-spacing:-.025em}
      .cgs-ps5-friends-full .cgs-ps5-achievement-list-region{position:relative;display:flex;flex:1;min-height:0;overflow:visible;z-index:1}
      .cgs-ps5-friends-full .cgs-ps5-achievement-list-region[data-sort-open=true]{z-index:50}
      .cgs-ps5-friends-full .cgs-ps5-achievement-sort-trigger{position:absolute;z-index:70;left:-50px;top:13px;display:grid;place-items:center;width:40px;height:40px;padding:0;border:1px solid transparent;border-radius:50%;background:transparent;color:#fff;cursor:pointer;transition:background .15s,box-shadow .15s}
      .cgs-ps5-friends-full .cgs-ps5-achievement-sort-trigger[data-focused=true]{background:rgba(220,230,255,.12);box-shadow:0 0 0 2px rgba(255,255,255,.86),0 0 12px rgba(206,226,255,.28)}
      .cgs-ps5-friends-full .cgs-ps5-friends-add-trigger{position:absolute;z-index:70;left:-50px;top:61px;display:grid;place-items:center;width:40px;height:40px;padding:0;border:1px solid transparent;border-radius:50%;background:transparent;color:#fff;cursor:pointer;transition:background .15s,box-shadow .15s}
      .cgs-ps5-friends-full .cgs-ps5-friends-add-trigger[data-focused=true]{background:rgba(220,230,255,.12);box-shadow:0 0 0 2px rgba(255,255,255,.86),0 0 12px rgba(206,226,255,.28)}
      .cgs-ps5-friends-full .cgs-ps5-achievement-sort-menu{position:absolute;z-index:90;left:0;top:8px;width:min(360px,82vw);padding:8px;border:1px solid #ffffff55;border-radius:8px;background:linear-gradient(145deg,rgba(153,148,171,.98),rgba(94,102,139,.99) 43%,rgba(32,48,89,.995));backdrop-filter:blur(24px) saturate(1.3);box-shadow:0 12px 34px #05091c99}
      .cgs-ps5-friends-full .cgs-ps5-achievement-sort-option{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:8px 12px;border:1px solid transparent;border-radius:4px;overflow:hidden;background:transparent;color:#fff;text-align:left;font:inherit;font-size:15px;cursor:pointer}
      .cgs-ps5-friends-full .cgs-ps5-achievement-sort-option[data-selected=true]{border-color:#fff;background:rgba(220,228,255,.15);box-shadow:0 0 12px #fff2}
      .cgs-ps5-friends-full .cgs-ps5-achievement-sort-option>*{position:relative;z-index:1}
      .cgs-ps5-friends-full .cgs-ps5-achievement-sort-check{width:17px;flex:0 0 17px;text-align:center;font-weight:700}
      .cgs-ps5-friends-full .cgs-ps5-achievement-picker-list{position:relative;z-index:0;display:flex;flex:1;flex-direction:column;gap:8px;min-height:0;overflow-y:auto;overflow-x:hidden;padding:24px 22px 76px;scrollbar-width:none;overscroll-behavior:contain}
      .cgs-ps5-friends-full .cgs-ps5-achievement-picker-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(clamp(142px,14vw,220px),1fr));grid-auto-rows:max-content;align-content:start;gap:13px;padding-top:8px}
      .cgs-ps5-friends-full .cgs-ps5-achievement-picker-list::-webkit-scrollbar{display:none}
      @keyframes cgs-ps5-achievement-shine{0%,4%{left:-92%;opacity:0}9%{opacity:.95}36%{left:112%;opacity:.65}42%,100%{left:112%;opacity:0}}
      .cgs-ps5-friends-section{position:relative;z-index:1;grid-column:1/-1;flex:0 0 auto;padding:8px 5px 1px;color:#fff;font-size:15px;font-weight:700;letter-spacing:.02em;text-shadow:0 2px 8px #080b2080}
      .cgs-ps5-friend-tile{position:relative;isolation:isolate;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;aspect-ratio:1;min-width:0;padding:15px 12px;border:1px solid #ffffff16;border-radius:13px;overflow:hidden;background:rgba(8,13,28,.56);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);box-shadow:0 8px 24px #05091930;color:inherit;text-align:center;font:inherit;cursor:pointer;transition:background .16s,border-color .16s,box-shadow .16s}
      .cgs-ps5-friend-tile[data-selected=true]{border:2px solid #ffffffec;padding:14px 11px;background:rgba(114,125,158,.2);box-shadow:0 0 0 1px #ffffff48,0 0 19px #9acbff44}
      .cgs-ps5-friend-tile[data-selected=true]:after{content:"";position:absolute;z-index:0;inset:-30% auto -30% -92%;width:84%;pointer-events:none;transform:skewX(-18deg);background:linear-gradient(90deg,transparent 0%,rgba(255,255,255,.06) 12%,rgba(255,255,255,.22) 30%,rgba(255,255,255,.4) 50%,rgba(255,255,255,.22) 70%,rgba(255,255,255,.06) 88%,transparent 100%);animation:cgs-ps5-achievement-shine 5s ease-in-out infinite}
      .cgs-ps5-friend-tile-avatar{position:relative;z-index:1;display:block;width:clamp(66px,7.4vw,112px);aspect-ratio:1;border-radius:50%;background:rgba(255,255,255,.08);box-shadow:0 5px 18px #0005}
      .cgs-ps5-friend-tile-avatar>span{display:grid;width:100%;height:100%;place-items:center;overflow:hidden;border-radius:50%;font-size:22px;font-weight:700}
      .cgs-ps5-friend-tile-avatar img{width:100%;height:100%;object-fit:cover}
      .cgs-ps5-friend-tile-avatar i{position:absolute;right:2px;bottom:2px;width:13px;height:13px;border:3px solid #182039;border-radius:50%;background:#788399}
      .cgs-ps5-friend-tile-avatar i[data-online=true]{background:#42df95}
      .cgs-ps5-friend-tile-name,.cgs-ps5-friend-tile-status,.cgs-ps5-friend-tile-device{position:relative;z-index:1;display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .cgs-ps5-friend-tile-name{font-size:clamp(13px,1vw,17px);font-weight:650}
      .cgs-ps5-friend-tile-status{font-size:12px;opacity:.82}
      .cgs-ps5-friend-tile-device{margin-top:-5px;font-size:11px;opacity:.62}
      .cgs-ps5-friend-avatar{position:relative;z-index:1;display:grid;place-items:center;flex:0 0 54px;width:54px;height:54px;overflow:visible;border-radius:50%;background:linear-gradient(145deg,#aebbd0,#677a9b);font-size:15px;font-weight:700}
      .cgs-ps5-friend-avatar img{width:100%;height:100%;border-radius:50%;object-fit:cover;box-shadow:inset 0 0 0 1px #fff4}
      .cgs-ps5-friend-avatar i{position:absolute;right:0;bottom:0;width:11px;height:11px;border:2px solid #667697;border-radius:50%;background:#8490a4;box-sizing:content-box}
      .cgs-ps5-friend-avatar i[data-online=true]{background:#42d88b}
      .cgs-ps5-friends-empty{position:relative;z-index:1;display:grid;place-items:center;flex:1;font-size:20px;color:#ffffffd9}
      .cgs-ps5-friends-legend{position:absolute;z-index:100;right:7.2%;bottom:18px;display:flex;align-items:center;gap:16px;max-width:85%;padding:7px 10px;border:1px solid rgba(255,255,255,.1);border-radius:7px;background:rgba(7,13,31,.72);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 4px 14px #05091c55;color:#fff;font-size:13px;font-weight:600;text-shadow:0 1px 3px #000}
      .cgs-ps5-friends-legend span{display:inline-flex;align-items:center;gap:7px;white-space:nowrap;padding:0;border:0;background:transparent;color:inherit;font:inherit}
      @media(prefers-reduced-motion:reduce){.cgs-ps5-friends-full .cgs-ps5-achievement-game-row[data-selected=true]:after,.cgs-ps5-friend-row[data-selected=true]:after,.cgs-ps5-friend-tile[data-selected=true]:after{animation:none}}
      @media(max-width:1100px){.cgs-ps5-friends-full .cgs-ps5-achievement-picker-content{inset:7% 4% 0;gap:11px}.cgs-ps5-friends-full .cgs-ps5-achievement-sort-trigger,.cgs-ps5-friends-full .cgs-ps5-friends-add-trigger{left:-34px;width:32px;height:32px}.cgs-ps5-friends-full .cgs-ps5-friends-add-trigger{top:55px}}
    `}</style>
    <div className="cgs-ps5-achievement-picker-content">
      <header className="cgs-ps5-achievement-picker-header"><div className="cgs-ps5-friends-heading"><h1 className="cgs-ps5-achievement-picker-title">{labels.title}</h1></div></header>
      <div className="cgs-ps5-achievement-list-region" data-sort-open={sortOpen}>
        <button type="button" className="cgs-ps5-achievement-sort-trigger" data-focused={sortFocused} aria-label={labels.sort} aria-expanded={sortOpen} onMouseEnter={() => { onAddFriendsFocus(false);onSortFocus(true); }} onClick={() => { onAddFriendsFocus(false);onSortFocus(true); openSortRef.current(); }}>
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/></svg>
        </button>
        <button type="button" className="cgs-ps5-friends-add-trigger" data-focused={addFriendsFocused} aria-label={locale==="pt-BR"?"Adicionar amigo":"Add friend"} title={locale==="pt-BR"?"Adicionar amigo":"Add friend"} onMouseEnter={()=>{onSortFocus(false);onAddFriendsFocus(true);}} onClick={()=>{onSortFocus(false);onAddFriendsFocus(false);onAddFriends();}}>
          <svg width="25" height="25" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
        </button>
        {sortOpen && <div className="cgs-ps5-achievement-sort-menu" role="menu" aria-label={labels.sort}>{options.map((option, index) => <button key={option.id} type="button" role="menuitemradio" aria-checked={option.id === sort} data-selected={sortSelection === index} className="cgs-ps5-achievement-sort-option" onMouseEnter={() => setSortSelection(index)} onClick={() => { onSortChange(option.id); setSortOpen(false); }}><span className="cgs-ps5-achievement-sort-check">{option.id === sort ? "✓" : ""}</span>{option.label}</button>)}</div>}
        <div ref={listRef} className="cgs-ps5-achievement-picker-list">
          {ordered.length ? <>
            <div className="cgs-ps5-friends-section">{labels.online} · {onlineCount}</div>
            {ordered.filter(friend => friend.online).map(friend => renderFriendTile(friend, ordered.indexOf(friend)))}
            <div className="cgs-ps5-friends-section">{labels.offline} · {ordered.length - onlineCount}</div>
            {ordered.filter(friend => !friend.online).map(friend => renderFriendTile(friend, ordered.indexOf(friend)))}
          </> : <div className="cgs-ps5-friends-empty">{labels.none}</div>}
        </div>
      </div>
    </div>
    <footer className="cgs-ps5-achievement-controls cgs-ps5-friends-legend" aria-label={locale==="pt-BR"?"Controles":"Controls"}>
      <span className="cgs-ps5-achievement-control"><ControllerGlyph button="A" size={22} /> {addFriendsFocused?(locale==="pt-BR"?"Adicionar amigo":"Add friend"):sortFocused?(locale==="pt-BR"?"Selecionar":"Select"):(locale==="pt-BR"?"Abrir perfil":"Open profile")}</span>
      <span className="cgs-ps5-achievement-control"><ControllerGlyph button="X" size={22} /> {locale==="pt-BR"?"Conversar":"Chat"}</span>
      <span className="cgs-ps5-achievement-control"><ControllerGlyph button="B" size={22} /> {locale==="pt-BR"?"Voltar":"Back"}</span>
    </footer>
  </main>;
}

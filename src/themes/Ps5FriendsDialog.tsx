import { playSound } from "../steam";
import { useEffect, useRef, useState } from "react";
import { Friend } from "../activity";
import { Btn, pushModalInput } from "../input";
import { openSteamCommunityWithTheme, openSteamWebWithGlass } from "../steamNewsBack";
import { ControllerGlyph } from "../ControllerGlyph";

export function openSteamAddFriends(): boolean {
  return openSteamCommunityWithTheme("https://steamcommunity.com/my/friends/add/");
}

/** Open the Steam client's native chat window for a friend by their SteamID64. */
export function openSteamFriendChat(steamId64: string): boolean {
  const client = (globalThis as any).SteamClient;
  try {
    if (typeof client?.WebChat?.ShowFriendChatDialog === "function") {
      client.WebChat.ShowFriendChatDialog(steamId64);
      return true;
    }
    // Older clients expose this same command through Steam's message bus.
    if (typeof client?.Messaging?.PostMessage === "function") {
      client.Messaging.PostMessage("LibraryCommands", "ShowFriendChatDialog", JSON.stringify({ steamid: steamId64 }));
      return true;
    }
  } catch { /* Steam's chat bridge may be unavailable while the UI is starting. */ }
  return false;
}

/** Open a friend's Steam Community profile in Steam's built-in web view. */
export function openSteamFriendProfile(steamId64: string): boolean {
  if (!/^\d{17}$/.test(steamId64)) return false;
  try {
    openSteamWebWithGlass(`https://steamcommunity.com/profiles/${steamId64}/`);
    return true;
  } catch { return false; }
}

type Props = {
  friends: Friend[];
  gameName: string;
  locale: "pt-BR" | "en";
  onClose: () => void;
};

export function Ps5FriendsDialog({ friends, gameName, locale, onClose }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(0);
  const count = locale === "pt-BR" ? `Possui o jogo: ${friends.length}` : `Owns the game: ${friends.length}`;
  const openProfile = (friend: Friend | undefined) => {
    if (friend && openSteamFriendProfile(friend.id)) onClose();
  };
  const openChat = (friend: Friend | undefined) => {
    if (friend && openSteamFriendChat(friend.id)) onClose();
  };

  useEffect(() => {
    const input = (press: { btn: Btn }) => {
      if (press.btn === "up" || press.btn === "down") {
        const next = Math.max(0, Math.min(friends.length - 1, selected + (press.btn === "down" ? 1 : -1)));
        setSelected(next);
      } else if (press.btn === "a") {
        openProfile(friends[selected]);
      } else if (press.btn === "x") {
        openChat(friends[selected]);
      } else if (press.btn === "b") { playSound("back"); onClose(); }
      return true;
    };
    const pop = pushModalInput(input);
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.repeat) { event.preventDefault(); playSound("back"); onClose(); }
      else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        openProfile(friends[selected]);
      }
      else if (event.key.toLowerCase() === "x") {
        event.preventDefault();
        event.stopPropagation();
        openChat(friends[selected]);
      }
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setSelected((index) => Math.max(0, Math.min(friends.length - 1, index + (event.key === "ArrowDown" ? 1 : -1))));
      }
    };
    const docs = new Set<Document>([document]);
    try {
      for (const steamWindow of (globalThis as any).SteamUIStore?.WindowStore?.SteamUIWindows ?? []) {
        const doc = steamWindow?.BrowserWindow?.document ?? steamWindow?.m_BrowserWindow?.document;
        if (doc?.addEventListener) docs.add(doc);
      }
    } catch { /* a Steam window may be closing */ }
    docs.forEach((doc) => doc.addEventListener("keydown", keydown, true));
    return () => { pop(); docs.forEach((doc) => doc.removeEventListener("keydown", keydown, true)); };
  }, [friends.length, onClose, selected]);

  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>(`[data-friend-index="${selected}"]`);
    if (!list || !item) return;
    const listRect = list.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    if (itemRect.bottom > listRect.bottom) list.scrollTop += itemRect.bottom - listRect.bottom;
    else if (itemRect.top < listRect.top) list.scrollTop -= listRect.top - itemRect.top;
  }, [selected, friends.length]);

  return <div className="cgs-ps5-friends-scrim" onClick={onClose}>
    <style>{`
      .cgs-ps5-friends-scrim{position:absolute;inset:0;z-index:140;display:grid;place-items:center start;padding:24px 7.2%;background:linear-gradient(rgba(3,6,17,.44),rgba(3,6,17,.44)),radial-gradient(ellipse at 48% 45%,transparent 12%,rgba(1,3,12,.72) 100%);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
      .cgs-ps5-friends-panel{width:min(360px,82vw);max-height:min(76vh,650px);display:flex;flex-direction:column;padding:16px 17px 12px;border:1px solid rgba(255,255,255,.2);border-radius:13px;background:linear-gradient(145deg,rgba(120,132,163,.94),rgba(48,65,104,.94));box-shadow:0 18px 55px #030817aa,inset 0 1px 0 #ffffff25;box-sizing:border-box;color:#fff}
      .cgs-ps5-friends-title{margin:0 0 4px;font-size:15px;font-weight:700}
      .cgs-ps5-friends-count{margin:0 0 9px;font-size:12px;opacity:.9}
      .cgs-ps5-friends-list{min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#ffffff70 transparent}
      .cgs-ps5-friends-item{position:relative;width:100%;min-height:58px;display:flex;align-items:center;gap:10px;padding:7px 8px;border:1px solid transparent;border-radius:7px;background:transparent;color:#fff;text-align:left;font:inherit;cursor:default;box-sizing:border-box;overflow:hidden;isolation:isolate}
      .cgs-ps5-friends-item[data-selected=true]{border-color:rgba(255,255,255,.92);background:rgba(255,255,255,.18);box-shadow:0 0 0 1px rgba(255,255,255,.3),0 0 14px rgba(154,205,255,.18)}
      .cgs-ps5-friends-item>span{position:relative;z-index:2}
      .cgs-ps5-friends-avatar{position:relative;flex:0 0 38px;width:38px;height:38px;display:grid;place-items:center;overflow:visible;border-radius:50%;font-size:14px;font-weight:700}
      .cgs-ps5-friends-avatar-image{width:100%;height:100%;display:grid;place-items:center;overflow:hidden;border-radius:50%;background:linear-gradient(145deg,#859bbb,#35496d)}
      .cgs-ps5-friends-avatar-image img{width:100%;height:100%;object-fit:cover}
      .cgs-ps5-friends-online{position:absolute;z-index:3;right:-2px;bottom:-1px;width:9px;height:9px;border:2px solid #647899;border-radius:50%;background:#40d787;box-sizing:content-box}
      .cgs-ps5-friends-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600}
      .cgs-ps5-friends-sub{display:block;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:400;opacity:.78}
      .cgs-ps5-friends-empty{padding:16px 6px;font-size:13px;opacity:.82}
      .cgs-ps5-friends-legend{position:absolute;z-index:150;right:7.2%;bottom:18px;display:flex;align-items:center;gap:16px;max-width:85%;padding:7px 10px;border:1px solid rgba(255,255,255,.1);border-radius:7px;background:rgba(7,13,31,.72);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 4px 14px #05091c55;color:#fff;font-size:13px;font-weight:600;text-shadow:0 1px 3px #000}
      .cgs-ps5-friends-legend span{display:inline-flex;align-items:center;gap:7px;white-space:nowrap;padding:0;border:0;background:transparent;color:inherit;font:inherit}
      @media(max-width:1100px){.cgs-ps5-friends-scrim{padding:18px 4%}.cgs-ps5-friends-panel{width:min(320px,86vw)}}
    `}</style>
    <section className="cgs-ps5-friends-panel" role="dialog" aria-modal="true" aria-label={locale === "pt-BR" ? "Amigos que jogam" : "Friends who play"} onClick={(event) => event.stopPropagation()}>
      <h2 className="cgs-ps5-friends-title">{locale === "pt-BR" ? "Amigos que jogam" : "Friends who play"} · {gameName}</h2>
      <div className="cgs-ps5-friends-count">{count}</div>
      <div ref={listRef} className="cgs-ps5-friends-list">
        {friends.length ? friends.map((friend, index) => <div key={friend.id} role="button" tabIndex={0} aria-label={`${locale === "pt-BR" ? "Abrir perfil de" : "Open profile for"} ${friend.nickname || friend.name}`} data-friend-index={index} data-selected={selected === index} className="cgs-ps5-friends-item" onMouseEnter={() => setSelected(index)} onClick={() => openProfile(friend)}>
          <span className="cgs-ps5-friends-avatar"><span className="cgs-ps5-friends-avatar-image">{friend.avatar ? <img src={friend.avatar} alt="" /> : friend.name.trim().slice(0, 2).toUpperCase()}</span>{friend.online && <i className="cgs-ps5-friends-online" />}</span>
          <span style={{ minWidth: 0, flex: 1 }}><span className="cgs-ps5-friends-name">{friend.nickname || friend.name}</span><small className="cgs-ps5-friends-sub">{friend.game || (friend.online ? (locale === "pt-BR" ? "Online" : "Online") : (locale === "pt-BR" ? "Offline" : "Offline"))}</small></span>
        </div>) : <div className="cgs-ps5-friends-empty">{locale === "pt-BR" ? "Nenhum amigo encontrado" : "No friends found"}</div>}
      </div>
    </section>
    <footer className="cgs-ps5-achievement-controls cgs-ps5-friends-legend" aria-label={locale === "pt-BR" ? "Controles" : "Controls"}>
      <span className="cgs-ps5-achievement-control"><ControllerGlyph button="A" size={22} /> {locale === "pt-BR" ? "Abrir perfil" : "Open profile"}</span>
      <span className="cgs-ps5-achievement-control"><ControllerGlyph button="X" size={22} /> {locale === "pt-BR" ? "Conversar" : "Chat"}</span>
      <span className="cgs-ps5-achievement-control"><ControllerGlyph button="B" size={22} /> {locale === "pt-BR" ? "Voltar" : "Back"}</span>
    </footer>
  </div>;
}

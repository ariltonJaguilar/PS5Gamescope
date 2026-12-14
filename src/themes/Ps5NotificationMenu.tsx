import { useEffect, useRef, useState } from "react";
import { Icon } from "../common";
import { Btn, pushModalInput } from "../input";
import { readNotices, Notice } from "../activity";
import { activateSteamNotification, getSteamDoNotDisturb, playSound, playSwitchSound, setSteamDoNotDisturb, viewSteamNotifications } from "../steam";
import { Game } from "../library";
import { openSteamWebWithGlass } from "../steamNewsBack";

type Props = { onClose: () => void; games: Game[]; anchor: { left: number; top: number }; stage: { W: number; H: number }; embedded?: boolean };

export function Ps5NotificationMenu({ onClose, games, anchor, stage, embedded = false }: Props) {
  const [notices, setNotices] = useState<Notice[]>(readNotices);
  const [selected, setSelected] = useState(0);
  const [doNotDisturb, setDoNotDisturb] = useState<boolean | null>(getSteamDoNotDisturb);
  const listRef = useRef<HTMLDivElement>(null);
  const current = useRef({ onClose, selected, count: notices.length, notices });
  current.current = { onClose, selected, count: notices.length, notices };
  const toggleDndRef = useRef<() => void>(() => {});
  toggleDndRef.current = () => {
    const value = getSteamDoNotDisturb();
    if (value === null) return;
    const next = !value;
    if (setSteamDoNotDisturb(next)) {
      setDoNotDisturb(next);
      playSwitchSound(next);
    }
  };
  const activateNoticeRef = useRef<(index: number) => void>(() => {});
  activateNoticeRef.current = (index) => {
    const notice = current.current.notices[index];
    if (!notice) return;
    playSound("select");
    if (activateSteamNotification(notice.id, openSteamWebWithGlass)) current.current.onClose();
  };

  useEffect(() => {
    viewSteamNotifications();
    const update = () => { setNotices(readNotices()); setDoNotDisturb(getSteamDoNotDisturb()); };
    const viewedUpdate = window.setTimeout(update, 2200);
    update();
    const timer = window.setInterval(update, 4000);
    return () => { window.clearTimeout(viewedUpdate); window.clearInterval(timer); };
  }, []);

  const move = (delta: number) => {
    setSelected((index) => Math.max(0, Math.min(current.current.count, index + delta)));
    playSound("move");
  };
  useEffect(() => {
    const pop = pushModalInput((press: { btn: Btn }) => {
      if (press.btn === "up") move(-1);
      else if (press.btn === "down") move(1);
      else if (press.btn === "b" || press.btn === "y") { if (press.btn === "b") playSound("back"); current.current.onClose(); }
      else if (press.btn === "a") {
        if (current.current.selected === 0) toggleDndRef.current();
        else activateNoticeRef.current(current.current.selected - 1);
      }
      return true;
    });
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.repeat) { event.preventDefault(); playSound("back"); current.current.onClose(); }
      else if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); move(event.key === "ArrowDown" ? 1 : -1); }
      else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (current.current.selected === 0) toggleDndRef.current();
        else activateNoticeRef.current(current.current.selected - 1);
      }
    };
    document.addEventListener("keydown", keydown, true);
    return () => { pop(); document.removeEventListener("keydown", keydown, true); };
  }, []);

  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>(`[data-notification-index="${selected - 1}"]`);
    if (selected === 0 || !list || !item) return;
    const outer = list.getBoundingClientRect();
    const inner = item.getBoundingClientRect();
    if (inner.bottom > outer.bottom) list.scrollTop += inner.bottom - outer.bottom;
    else if (inner.top < outer.top) list.scrollTop -= outer.top - inner.top;
  }, [selected, notices.length]);

  const selectRow = (index: number) => { setSelected(index); playSound("move"); };
  return <div className="cgs-ps5-notification-scrim" onClick={onClose}>
    <style>{`
      .cgs-ps5-notification-scrim{position:absolute;inset:0;z-index:150;background:${embedded ? "transparent" : "rgba(2,7,18,.17)"};backdrop-filter:${embedded ? "none" : "blur(8px) brightness(.68)"};-webkit-backdrop-filter:${embedded ? "none" : "blur(8px) brightness(.68)"}}
      .cgs-ps5-notification-wrap{position:absolute;width:${Math.min(470, stage.W - 32)}px;height:${Math.min(620, stage.H - 82)}px;display:flex;flex-direction:column;color:#fff}
      .cgs-ps5-notification-panel{min-height:0;flex:1;display:flex;flex-direction:column;padding:17px 17px 13px;border:1px solid rgba(255,255,255,.2);border-radius:13px;background:linear-gradient(145deg,rgba(120,132,163,.94),rgba(48,65,104,.94));box-shadow:0 18px 55px #030817aa,inset 0 1px 0 #ffffff25;backdrop-filter:blur(22px) saturate(1.24);-webkit-backdrop-filter:blur(22px) saturate(1.24);box-sizing:border-box}
      .cgs-ps5-notification-title{margin:0 0 12px;padding:0 4px;font-size:20px;font-weight:500}
      .cgs-ps5-notification-dnd{width:100%;height:52px;display:flex;align-items:center;gap:12px;padding:0 6px;border:1px solid transparent;border-radius:7px;background:transparent;color:#fff;text-align:left;font:inherit;font-size:17px;box-sizing:border-box}
      .cgs-ps5-notification-dnd[data-selected=true]{border-color:rgba(255,255,255,.94);background:rgba(255,255,255,.17);box-shadow:0 0 0 1px rgba(255,255,255,.3),0 0 15px rgba(198,226,255,.25)}
      .cgs-ps5-notification-toggle{position:relative;display:block;flex:0 0 48px;width:48px;height:28px;margin-left:auto;border:1px solid rgba(255,255,255,.65);border-radius:20px;background:rgba(25,48,94,.65);box-sizing:border-box}
      .cgs-ps5-notification-toggle:after{content:"";position:absolute;top:50%;left:3px;width:20px;height:20px;border:1px solid rgba(255,255,255,.82);border-radius:50%;background:transparent;transform:translateY(-50%);transition:transform 140ms,background 140ms;box-sizing:border-box}
      .cgs-ps5-notification-toggle[data-on=true]{background:#48a5ff}.cgs-ps5-notification-toggle[data-on=true]:after{transform:translate(20px,-50%);background:#fff}
      .cgs-ps5-notification-list{min-height:0;flex:1;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.64) transparent}
      .cgs-ps5-notification-row{width:100%;min-height:82px;display:flex;align-items:center;gap:12px;padding:9px 10px;border:1px solid transparent;border-bottom-color:rgba(255,255,255,.25);border-radius:0;background:transparent;color:#fff;text-align:left;font:inherit;box-sizing:border-box}
      .cgs-ps5-notification-row[data-selected=true]{border:1px solid rgba(255,255,255,.97);border-radius:7px;background:rgba(255,255,255,.18);box-shadow:0 0 0 1px rgba(255,255,255,.28),0 0 15px rgba(198,226,255,.22)}
      .cgs-ps5-notification-dnd[data-selected=true],.cgs-ps5-notification-row[data-selected=true]{filter:drop-shadow(0 0 8px rgba(207,228,255,.5));box-shadow:0 0 0 1px rgba(255,255,255,.45),0 0 22px rgba(196,224,255,.4),0 7px 22px rgba(5,12,30,.14)}
      .cgs-ps5-notification-icon{width:46px;height:46px;flex:0 0 46px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.25);border-radius:5px;background:rgba(14,32,74,.45)}
      .cgs-ps5-notification-copy{min-width:0;flex:1}.cgs-ps5-notification-game{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;opacity:.83}.cgs-ps5-notification-message{display:block;margin-top:4px;font-size:16px;line-height:1.34}.cgs-ps5-notification-age{flex:none;align-self:flex-start;margin-left:5px;font-size:12px;opacity:.86;white-space:nowrap}
      .cgs-ps5-notification-empty{padding:18px 8px;font-size:15px;opacity:.86}
      .cgs-ps5-notification-legend{display:flex;justify-content:center;gap:24px;padding:10px 0 0;font-size:14px;font-weight:600;text-shadow:0 1px 3px #000}
      .cgs-ps5-notification-legend span{display:flex;align-items:center;gap:7px}
    `}</style>
    <div className="cgs-ps5-notification-wrap" style={{ left: Math.max(16, Math.min(stage.W - Math.min(470, stage.W - 32) - 16, anchor.left - Math.min(470, stage.W - 32) / 2)), top: Math.max(12, Math.min(stage.H - Math.min(620, stage.H - 82) - 12, anchor.top)) }} onClick={(event) => event.stopPropagation()}>
      <section className="cgs-ps5-notification-panel" role="dialog" aria-modal="true" aria-label="Notificações">
        <h2 className="cgs-ps5-notification-title">Notificações</h2>
        <button type="button" className="cgs-ps5-notification-dnd" data-selected={selected === 0} disabled={doNotDisturb === null} aria-pressed={doNotDisturb === true} title={doNotDisturb === null ? "Status de Não perturbar indisponível nesta sessão Steam" : "Controla os alertas do Steam sem mudar seu status online"} onMouseEnter={() => selectRow(0)} onClick={() => toggleDndRef.current()}>
          <span>Não perturbar</span><i className="cgs-ps5-notification-toggle" data-on={doNotDisturb === true} aria-hidden="true" />
        </button>
        <div className="cgs-ps5-notification-list" ref={listRef}>
          {notices.map((notice, index) => <button key={notice.id} type="button" className="cgs-ps5-notification-row" data-notification-index={index} data-selected={selected === index + 1} onMouseEnter={() => selectRow(index + 1)} onClick={() => {
            selectRow(index + 1);
            activateNoticeRef.current(index);
          }}>
            <span className="cgs-ps5-notification-icon"><Icon name={notice.kind === "achievement" ? "trophy" : notice.kind === "friend" ? "friends" : notice.kind === "download" ? "download" : "bell"} size={26} color="#fff" /></span>
            <span className="cgs-ps5-notification-copy"><span className="cgs-ps5-notification-game">{notice.appid ? games.find((game) => game.appid === notice.appid)?.name ?? notice.title : notice.title}</span><span className="cgs-ps5-notification-message">{notice.body || notice.title}</span></span>
            {notice.time ? <span className="cgs-ps5-notification-age">{new Date(notice.time * 1000).toLocaleDateString("pt-BR")}</span> : null}
            {notice.unread && <i style={{ width: 8, height: 8, flex: "0 0 8px", borderRadius: "50%", background: "#42baff", boxShadow: "0 0 8px #42baff" }} />}
          </button>)}
          {!notices.length && <div className="cgs-ps5-notification-empty">Nenhuma notificação.</div>}
        </div>
      </section>
      <div className="cgs-ps5-notification-legend"><span><b>□</b> Excluir</span><span><b>≡</b> Opções</span></div>
    </div>
  </div>;
}

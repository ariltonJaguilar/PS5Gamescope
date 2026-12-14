import { useEffect, useRef, useState } from "react";
import { GameArt, Icon } from "../common";
import { Btn, pushModalInput } from "../input";
import { activateNativeDownload, useNativeDownloadQueue } from "../downloads";
import { Game } from "../library";
import { playSound } from "../steam";
import { Ps5Locale, usePs5Locale } from "./ps5Locale";

type Props = { onClose: () => void; onOpenFull: () => void; anchor: { left: number; top: number }; stage: { W: number; H: number }; games: Game[] };
const words = (locale: Ps5Locale) => locale === "pt-BR" ? {
  title: "Downloads", full: "Abrir tela completa de downloads", none: "Nenhum download",
  paused: "Pausado", downloading: "Baixando", queued: "Na fila",
  scheduled: "Agendados", unscheduled: "Não agendados", completed: "Concluídos",
} : {
  title: "Downloads", full: "Open full downloads", none: "No downloads",
  paused: "Paused", downloading: "Downloading", queued: "Queued",
  scheduled: "Scheduled", unscheduled: "Unscheduled", completed: "Completed",
};

export function Ps5DownloadsMenu({ onClose, onOpenFull, anchor, stage, games }: Props) {
  const items = useNativeDownloadQueue();
  const locale = usePs5Locale();
  const t = words(locale);
  const [selected, setSelected] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  // Position zero is the full screen shortcut. Download rows start at one.
  const selection = Math.min(selected, items.length);
  const current = useRef({ selected: selection, onClose, onOpenFull, items });
  current.current = { selected: selection, onClose, onOpenFull, items };
  useEffect(() => {
    setSelected(value => Math.min(value, items.length));
  }, [items.length]);
  useEffect(() => {
    const region = list.current;
    if (!region) return;
    if (selection === 0) region.scrollTop = 0;
    else region.querySelector('[data-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [selection]);
  useEffect(() => {
    const move = (delta: number) => {
      const { selected, items } = current.current;
      const next = Math.max(0, Math.min(items.length, selected + delta));
      if (next === selected) return;
      current.current.selected = next;
      setSelected(next);
      playSound("move");
    };
    const open = () => {
      const { selected, items, onOpenFull } = current.current;
      if (selected === 0) {
        onOpenFull();
        return;
      }
      const item = items[selected - 1];
      if (item) activateNativeDownload(item);
    };
    const pop = pushModalInput((press: { btn: Btn }) => {
      if (press.btn === "up") move(-1); else if (press.btn === "down") move(1);
      else if (press.btn === "a" || press.btn === "right") open();
      else if (press.btn === "b" || press.btn === "y" || press.btn === "left") { if (press.btn === "b") playSound("back"); current.current.onClose(); }
      return true;
    });
    return pop;
  }, []);
  const width = Math.min(520, stage.W - 32);
  const height = Math.min(580, stage.H - 72);
  const left = Math.max(16, Math.min(stage.W - width - 16, anchor.left - width / 2));
  const top = Math.max(12, Math.min(stage.H - height - 12, anchor.top));
  return <div className="cgs-ps5-dl-scrim" onClick={onClose}><style>{`
    .cgs-ps5-dl-scrim{position:absolute;inset:0;z-index:154;background:transparent}
    .cgs-ps5-dl-panel{position:absolute;display:flex;flex-direction:column;width:${width}px;height:${height}px;padding:18px;border:1px solid #ffffff48;border-radius:16px;background:linear-gradient(145deg,rgba(119,132,164,.97),rgba(39,57,96,.98));box-shadow:0 22px 64px #0009,inset 0 1px #ffffff30;color:#fff;box-sizing:border-box}
    .cgs-ps5-dl-row{display:flex;width:100%;align-items:center;gap:13px;padding:13px 12px;border:1px solid transparent;border-radius:9px;background:transparent;color:white;text-align:left;font:inherit;box-sizing:border-box;cursor:pointer}
    .cgs-ps5-dl-row[data-selected=true]{border-color:#ffffffed;background:#ffffff26;box-shadow:0 0 0 1px #ffffff55,0 0 20px #c5dcff66}
  `}</style><section className="cgs-ps5-dl-panel" role="dialog" aria-label={t.title} style={{left,top}} onClick={e=>e.stopPropagation()}>
    <h2 style={{margin:"0 5px 12px",fontSize:22,fontWeight:600}}>{t.title}</h2>
    <button className="cgs-ps5-dl-row" data-selected={selection === 0} onMouseEnter={() => setSelected(0)} onClick={onOpenFull}><Icon name="download" size={27}/><span style={{flex:1}}>{t.full}</span><span>›</span></button>
    <div ref={list} style={{overflowY:"auto",minHeight:0,flex:1,padding:4}}>{items.length ? items.map((item,index)=>{
      const game=games.find(g=>g.appid===item.appid);
      const scheduledTime = item.section === "scheduled"
        ? new Date(item.deferred_time * 1000).toLocaleString(locale, { weekday: "short", hour: "numeric", minute: "2-digit" })
        : "";
      const status = scheduledTime || (item.active ? t.downloading : item.paused && item.section === "queued" ? t.paused : "");
      return <div key={`${item.section}-${item.appid}`}>
        {items[index - 1]?.section !== item.section && <h3 style={{margin:"12px 8px 4px",fontSize:14}}>{t[item.section]}</h3>}
        <button className="cgs-ps5-dl-row" data-selected={selection === index + 1} onMouseEnter={() => setSelected(index + 1)} onClick={()=>activateNativeDownload(item)} aria-disabled={item.section === "completed"}>
        {game?<GameArt g={game} kind="portrait" style={{width:42,height:42,objectFit:"cover",borderRadius:6}}/>:<Icon name="download" size={26}/>}
        <span style={{flex:1,minWidth:0}}><b style={{display:"block",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.name??game?.name??`App ${item.appid}`}</b>
          {item.active && item.progress !== undefined && <progress max={100} value={item.progress} style={{width:"100%"}}/>}
        </span>
        {status && <span style={{fontSize:13,opacity:.8}}>{status}</span>}
      </button></div>;
    }) : <p style={{opacity:.82,padding:"12px 8px"}}>{t.none}</p>}</div>
  </section></div>;
}

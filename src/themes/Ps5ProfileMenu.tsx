import { useEffect, useRef, useState } from "react";
import { Icon, IconName } from "../common";
import { Btn, pushModalInput } from "../input";
import { openAchievementLibrary } from "../library";
import { SteamStatus, playLogOutSound, playSound, runSteamAccountAction, setSteamPersonaState, steamPersonaName } from "../steam";
import { openSteamWebWithGlass } from "../steamNewsBack";
import { openSteamTradingCards } from "../steamTradingCards";
import { Ps5ConfirmDialog } from "./Ps5ConfirmDialog";

type Props = {
  onClose: () => void;
  anchor: { left: number; top: number };
  stage: { W: number; H: number };
  status: SteamStatus;
  locale: "pt-BR" | "en";
  embedded?: boolean;
};

const PRESENCE = [
  { value: 1, pt: "Online", en: "Online", color: "#56d17d" },
  { value: 2, pt: "Ocupado", en: "Busy", color: "#ee5963" },
  { value: 3, pt: "Ausente", en: "Away", color: "#f4c65e" },
  { value: 7, pt: "Invisível", en: "Invisible", color: "#9ca3af" },
  { value: 0, pt: "Offline", en: "Offline", color: "#8a93a2" },
];
const OPTIONS: { label: string; icon: IconName }[] = [
  { label: "Status online", icon: "friends" },
  { label: "Perfil", icon: "user" },
  { label: "Conquistas", icon: "trophy" },
  { label: "Cartinhas", icon: "card" },
  { label: "Alternar usuário", icon: "restart" },
  { label: "Fazer logout", icon: "power" },
];

function presenceFor(value: number | undefined) {
  return PRESENCE.find((item) => item.value === value) ?? PRESENCE[0];
}

export function Ps5ProfileMenu({ onClose, anchor, stage, status, locale, embedded = false }: Props) {
  const english = locale !== "pt-BR";
  const [selected, setSelected] = useState(0);
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusSelected, setStatusSelected] = useState(Math.max(0, PRESENCE.findIndex((item) => item.value === status.personaState)));
  const [confirmAction, setConfirmAction] = useState<"switch-user" | "logout" | null>(null);
  const current = useRef({ selected, statusOpen, statusSelected, confirmAction, onClose });
  current.current = { selected, statusOpen, statusSelected, confirmAction, onClose };

  const moveRef = useRef<(delta: number) => void>(() => {});
  moveRef.current = (delta) => {
    if (current.current.statusOpen) {
      setStatusSelected((index) => Math.max(0, Math.min(PRESENCE.length - 1, index + delta)));
    } else {
      setSelected((index) => Math.max(0, Math.min(OPTIONS.length - 1, index + delta)));
    }
    playSound("move");
  };

  const applyStatusRef = useRef(() => {});
  applyStatusRef.current = () => {
    const choice = PRESENCE[current.current.statusSelected];
    if (choice && setSteamPersonaState(choice.value)) current.current.onClose();
  };

  const openOptionRef = useRef<(index: number) => void>(() => {});
  openOptionRef.current = (index) => {
    if (current.current.confirmAction) return;
    if (index < 4) playSound("select");
    if (index === 0) {
      const currentIndex = PRESENCE.findIndex((item) => item.value === status.personaState);
      setStatusSelected(Math.max(0, currentIndex));
      setStatusOpen(true);
    } else if (index === 1) {
      openSteamWebWithGlass("https://steamcommunity.com/my/");
      current.current.onClose();
    } else if (index === 2) {
      openAchievementLibrary();
      current.current.onClose();
    } else if (index === 3) {
      openSteamTradingCards();
      current.current.onClose();
    } else if (index === 4) {
      setConfirmAction("switch-user");
    } else if (index === 5) {
      setConfirmAction("logout");
    }
  };

  useEffect(() => {
    const closeOrBack = (cancel = false) => {
      if (current.current.confirmAction) return;
      if (cancel) playSound("back");
      if (current.current.statusOpen) setStatusOpen(false);
      else current.current.onClose();
    };
    const pop = pushModalInput((press: { btn: Btn }) => {
      if (current.current.confirmAction) return true;
      if (press.btn === "up") moveRef.current(-1);
      else if (press.btn === "down") moveRef.current(1);
      else if (press.btn === "b" || press.btn === "left" || press.btn === "y") closeOrBack(press.btn === "b");
      else if (press.btn === "a" || press.btn === "right") {
        if (current.current.statusOpen) applyStatusRef.current();
        else openOptionRef.current(current.current.selected);
      }
      return true;
    });
    const keydown = (event: KeyboardEvent) => {
      if (current.current.confirmAction) return;
      if ((event.key === "Escape" || event.key === "Backspace") && !event.defaultPrevented && !event.repeat) {
        event.preventDefault();
        closeOrBack(true);
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        moveRef.current(event.key === "ArrowDown" ? 1 : -1);
      } else if (event.key === "ArrowLeft" && current.current.statusOpen) {
        event.preventDefault();
        setStatusOpen(false);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (current.current.statusOpen) applyStatusRef.current();
        else openOptionRef.current(current.current.selected);
      }
    };
    document.addEventListener("keydown", keydown, true);
    return () => { pop(); document.removeEventListener("keydown", keydown, true); };
  }, []);

  const width = Math.min(500, stage.W - 40);
  const left = Math.max(20, Math.min(stage.W - width - 20, anchor.left - width / 2));
  const top = Math.max(14, Math.min(stage.H - 500, anchor.top));
  const state = presenceFor(status.personaState);
  const name = steamPersonaName();

  return <div className="cgs-ps5-profile-scrim" onClick={onClose}>
    <style>{`
      .cgs-ps5-profile-scrim{position:absolute;inset:0;z-index:151;background:${embedded ? "transparent" : "rgba(2,7,18,.28)"};backdrop-filter:${embedded ? "none" : "blur(7px)"};-webkit-backdrop-filter:${embedded ? "none" : "blur(7px)"}}
      .cgs-ps5-profile-wrap{position:absolute;width:${width}px;max-height:min(540px,${Math.max(200, stage.H - top - 18)}px);overflow:auto;padding:16px;border:1px solid rgba(255,255,255,.24);border-radius:16px;background:linear-gradient(145deg,rgba(119,132,164,.97),rgba(39,57,96,.97));backdrop-filter:blur(24px) saturate(1.22);-webkit-backdrop-filter:blur(24px) saturate(1.22);box-shadow:0 24px 70px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.2);color:#fff;box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#ffffff70 transparent}
      .cgs-ps5-profile-heading{height:48px;display:flex;align-items:center;gap:10px;padding:0 13px 10px;font-size:19px;font-weight:600;box-sizing:border-box}
      .cgs-ps5-profile-row{position:relative;width:100%;min-height:64px;display:flex;align-items:center;gap:16px;padding:12px 14px;border:1px solid transparent;border-radius:9px;background:transparent;color:#fff;text-align:left;font:inherit;cursor:pointer;box-sizing:border-box;transition:background 130ms,border-color 130ms,box-shadow 130ms,filter 130ms}
      .cgs-ps5-profile-row[data-selected=true]{border-color:rgba(255,255,255,.98);background:rgba(255,255,255,.19);box-shadow:0 0 0 1px rgba(255,255,255,.42),0 0 22px rgba(196,224,255,.42),0 8px 24px rgba(5,12,30,.17);filter:drop-shadow(0 0 7px rgba(207,228,255,.48))}
      .cgs-ps5-profile-row svg{flex:none}.cgs-ps5-profile-label{min-width:0;flex:1;font-size:17px;font-weight:500}.cgs-ps5-profile-state{display:flex;align-items:center;gap:10px;font-size:16px;white-space:nowrap}.cgs-ps5-profile-state-dot{width:12px;height:12px;flex:0 0 12px;border-radius:50%;box-shadow:0 0 10px currentColor}
      .cgs-ps5-profile-divider{height:1px;margin:0 12px;background:rgba(255,255,255,.25)}
      .cgs-ps5-profile-back{margin:3px 12px 7px;font-size:13px;font-weight:500;opacity:.76}
      .cgs-ps5-profile-status-option{min-height:51px;padding-left:22px}.cgs-ps5-profile-status-option[data-selected=true]{border-color:rgba(255,255,255,.98);background:rgba(255,255,255,.19);box-shadow:0 0 0 1px rgba(255,255,255,.4),0 0 22px rgba(196,224,255,.42);filter:drop-shadow(0 0 7px rgba(207,228,255,.48))}
    `}</style>
    <section className="cgs-ps5-profile-wrap" role="dialog" aria-modal="true" aria-label={english ? "Player menu" : "Menu do jogador"} style={{ left, top }} onClick={(event) => event.stopPropagation()}>
      {!statusOpen ? <>
        <div className="cgs-ps5-profile-heading"><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span></div>
        {OPTIONS.map((option, index) => <div key={option.label}>
          {index > 0 && <div className="cgs-ps5-profile-divider" />}
          <button type="button" className="cgs-ps5-profile-row" data-selected={selected === index} onMouseEnter={() => setSelected(index)} onClick={() => { setSelected(index); openOptionRef.current(index); }}>
            <Icon name={option.icon} size={27} color="#eef5ff" />
            <span className="cgs-ps5-profile-label">{english ? ["Online status", "Profile", "Achievements", "Trading cards", "Switch user", "Sign out"][index] : option.label}</span>
            {index === 0 && <span className="cgs-ps5-profile-state"><i className="cgs-ps5-profile-state-dot" style={{ background: state.color, color: state.color }} />{english ? state.en : state.pt}</span>}
          </button>
        </div>)}
      </> : <>
        <div className="cgs-ps5-profile-heading">{english ? "Online status" : "Status online"}</div>
        <div className="cgs-ps5-profile-back">{english ? "Choose your Steam status" : "Escolha seu status na Steam"}</div>
        {PRESENCE.map((option, index) => <button key={option.value} type="button" className="cgs-ps5-profile-row cgs-ps5-profile-status-option" data-selected={statusSelected === index} onMouseEnter={() => setStatusSelected(index)} onClick={() => { setStatusSelected(index); if (setSteamPersonaState(option.value)) onClose(); }}>
          <i className="cgs-ps5-profile-state-dot" style={{ background: option.color, color: option.color }} />
          <span className="cgs-ps5-profile-label">{english ? option.en : option.pt}</span>
          {status.personaState === option.value && <Icon name="check" size={21} color="#fff" />}
        </button>)}
      </>}
    </section>
    {confirmAction && <Ps5ConfirmDialog
      title={confirmAction === "switch-user"
        ? (english ? "Switch user?" : "Alternar usuário?")
        : (english ? "Sign out?" : "Fazer logout?")}
      description={confirmAction === "switch-user"
        ? (english ? "Steam will restart and let you choose another user." : "A Steam será reiniciada para você escolher outro usuário.")
        : (english ? "You will be signed out of Steam." : "Você será desconectado da Steam.")}
      confirmLabel={english ? "Confirm" : "Confirmar"}
      cancelLabel={english ? "Cancel" : "Cancelar"}
      openSound={confirmAction === "switch-user" ? playLogOutSound : undefined}
      playConfirmSound={confirmAction !== "logout"}
      onConfirm={async () => {
        await runSteamAccountAction(confirmAction);
        setConfirmAction(null);
        current.current.onClose();
      }}
      onClose={() => setConfirmAction(null)}
    />}
  </div>;
}

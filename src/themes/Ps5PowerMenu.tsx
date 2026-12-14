import { useEffect, useRef, useState } from "react";
import { Icon, IconName } from "../common";
import { Btn, pushModalInput } from "../input";
import { playSound, runPowerAction } from "../steam";

type Action = "suspend" | "poweroff" | "reboot" | "desktop";
type Option = { label: string; description: string; icon: IconName; action: Action };

const OPTIONS: Option[] = [
  { label: "Entrar no modo de repouso", description: "Carregue seus controles, baixe atualizações e suspenda seus jogos. Não desconecte o cabo de alimentação enquanto o dispositivo estiver em repouso.", icon: "clock", action: "suspend" },
  { label: "Desligar", description: "Feche todos os jogos e aplicativos e desligue o dispositivo. Selecione esta opção antes de desconectar o cabo de alimentação.", icon: "power", action: "poweroff" },
  { label: "Reiniciar", description: "Feche todos os jogos e aplicativos e reinicie o dispositivo.", icon: "restart", action: "reboot" },
  { label: "Abrir área de trabalho", description: "Saia do Gamescope e inicie a área de trabalho.", icon: "home", action: "desktop" },
];

type Props = { onClose: () => void; anchor?: { left: number; top: number }; stage?: { W: number; H: number } };

export function Ps5PowerMenu({ onClose, anchor, stage }: Props) {
  const anchored = Boolean(anchor && stage);
  const [selected, setSelected] = useState(0);
  const current = useRef({ selected, onClose });
  current.current = { selected, onClose };
  const choose = async () => {
    const option = OPTIONS[current.current.selected];
    playSound("select");
    current.current.onClose();
    await runPowerAction(option.action);
  };
  const chooseRef = useRef(choose);
  chooseRef.current = choose;

  useEffect(() => {
    const move = (delta: number) => {
      setSelected((index) => (index + delta + OPTIONS.length) % OPTIONS.length);
      playSound("move");
    };
    const pop = pushModalInput((press: { btn: Btn }) => {
      if (press.btn === "up") move(-1);
      else if (press.btn === "down") move(1);
      else if (press.btn === "a" || press.btn === "right") void chooseRef.current();
      else if (press.btn === "b" || press.btn === "left" || press.btn === "y") { if (press.btn === "b") playSound("back"); current.current.onClose(); }
      return true;
    });
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.repeat) { event.preventDefault(); playSound("back"); current.current.onClose(); }
      else if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); move(event.key === "ArrowDown" ? 1 : -1); }
      else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); void chooseRef.current(); }
    };
    document.addEventListener("keydown", keydown, true);
    return () => { pop(); document.removeEventListener("keydown", keydown, true); };
  }, []);

  return <div className="cgs-ps5-power-scrim" onClick={onClose} style={anchored ? { display: "block", padding: 0, background: "transparent", backdropFilter: "none", WebkitBackdropFilter: "none" } : undefined}>
    <style>{`
      .cgs-ps5-power-scrim{position:absolute;inset:0;z-index:150;display:flex;align-items:center;justify-content:flex-end;padding:24px 6vw 24px 24px;box-sizing:border-box;background:rgba(2,7,18,.36);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px)}
      .cgs-ps5-power-panel{width:min(560px,92vw);max-height:82vh;overflow:auto;padding:20px;border:1px solid rgba(255,255,255,.26);border-radius:18px;background:linear-gradient(145deg,rgba(119,132,164,.96),rgba(39,57,96,.96));backdrop-filter:blur(24px) saturate(1.22);-webkit-backdrop-filter:blur(24px) saturate(1.22);box-shadow:0 24px 70px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.18);color:#fff;box-sizing:border-box}
      .cgs-ps5-power-row{width:100%;display:flex;align-items:flex-start;gap:16px;padding:16px 17px;border:1px solid transparent;border-radius:11px;background:transparent;color:#fff;text-align:left;font:inherit;cursor:pointer;box-sizing:border-box;transition:background 140ms,border-color 140ms,box-shadow 140ms}
      .cgs-ps5-power-row[data-selected=true]{border-color:rgba(255,255,255,.96);background:rgba(255,255,255,.17);box-shadow:0 0 0 1px rgba(255,255,255,.32),0 0 20px rgba(183,216,255,.25),0 8px 24px rgba(0,0,0,.13)}
      .cgs-ps5-power-row svg{flex:none;margin-top:2px}.cgs-ps5-power-copy{display:block;min-width:0}.cgs-ps5-power-label{display:block;font-size:17px;font-weight:650;line-height:1.3}.cgs-ps5-power-description{display:block;max-width:440px;margin-top:8px;color:rgba(255,255,255,.84);font-size:14px;line-height:1.45}
      .cgs-ps5-power-divider{height:1px;margin:0 14px;background:rgba(255,255,255,.15)}
    `}</style>
    <section className="cgs-ps5-power-panel" role="dialog" aria-modal="true" aria-label="Energia" style={anchored && anchor && stage ? {
      position: "absolute",
      left: Math.max(230, Math.min(stage.W - 230, anchor.left)),
      top: Math.max(16, anchor.top),
      transform: "translate(-50%, -100%)",
      width: Math.min(460, stage.W - 28),
      maxHeight: Math.max(220, anchor.top - 16),
    } : undefined} onClick={(event) => event.stopPropagation()}>
      <h2 style={{ margin: "2px 14px 13px", fontSize: 21, fontWeight: 650 }}>Energia</h2>
      {OPTIONS.map((option, index) => <div key={option.action}>
        {index > 0 && <div className="cgs-ps5-power-divider" />}
        <button type="button" className="cgs-ps5-power-row" data-selected={selected === index} onMouseEnter={() => setSelected(index)} onClick={() => { setSelected(index); void runPowerAction(option.action); onClose(); }}>
          <Icon name={option.icon} size={22} color="#fff" />
          <span className="cgs-ps5-power-copy"><span className="cgs-ps5-power-label">{option.label}</span>{selected === index && <span className="cgs-ps5-power-description">{option.description}</span>}</span>
        </button>
      </div>)}
    </section>
  </div>;
}

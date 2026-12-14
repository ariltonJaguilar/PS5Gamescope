import { useEffect, useRef, useState } from "react";
import { Icon, IconName } from "../common";
import { Btn, pushModalInput } from "../input";
import { openWithEnterSound, playDialogOpenSound, playDialogSound, playSound } from "../steam";
import { ps5SelectorSweep } from "../ps5FocusStyle";

export type Ps5GameOption = {
  label: string;
  icon: IconName;
  run: () => void;
  checked?: boolean;
  dialogOutcome?: "confirm" | "cancel";
  disabled?: boolean;
  opensScreen?: boolean;
};

type Props = {
  options: Ps5GameOption[];
  gameName: string;
  title?: string;
  locale: "pt-BR" | "en";
  left: number;
  top: number;
  maxLeft: number;
  maxTop: number;
  onClose: () => void;
};

export function Ps5GameOptionsMenu({ options, gameName, title, locale, left, top, maxLeft, maxTop, onClose }: Props) {
  const [selected, setSelected] = useState(0);
  const current = useRef({ options, selected, onClose });
  current.current = { options, selected, onClose };
  const settled = useRef(false);
  const panel = useRef<HTMLElement>(null);
  const finish = (choice?: "confirm" | "cancel") => {
    if (settled.current) return false;
    settled.current = true;
    if (choice) playDialogSound(choice);
    else if (current.current.options.some((option) => option.dialogOutcome)) playDialogSound("dismiss");
    else playSound("back");
    current.current.onClose();
    return true;
  };
  const dismiss = () => { finish(); };
  const choose = (index: number) => {
    const option = current.current.options[index];
    if (!option || option.disabled || !finish(option.dialogOutcome)) return;
    const run = () => {
      if (!option.dialogOutcome && option.checked === undefined) playSound("select");
      option.run();
    };
    if (option.opensScreen) openWithEnterSound(run);
    else run();
  };

  useEffect(() => {
    if (current.current.options.some((option) => option.dialogOutcome)) playDialogOpenSound();
    const input = (press: { btn: Btn }) => {
      if (press.btn === "up" || press.btn === "down") {
        setSelected((index) => Math.max(0, Math.min(current.current.options.length - 1, index + (press.btn === "down" ? 1 : -1))));
        playSound("move");
      } else if (press.btn === "a" || press.btn === "right") choose(current.current.selected);
      else if (press.btn === "b" || press.btn === "left" || press.btn === "y") dismiss();
      return true;
    };
    const pop = pushModalInput(input);
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); dismiss(); }
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setSelected((index) => Math.max(0, Math.min(current.current.options.length - 1, index + (event.key === "ArrowDown" ? 1 : -1))));
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopImmediatePropagation();
        choose(current.current.selected);
      }
    };
    const targets = new Set<EventTarget>([panel.current?.ownerDocument.defaultView ?? window]);
    try {
      for (const steamWindow of (globalThis as any).SteamUIStore?.WindowStore?.SteamUIWindows ?? []) {
        const doc = steamWindow?.BrowserWindow?.document ?? steamWindow?.m_BrowserWindow?.document;
        if (doc?.defaultView) targets.add(doc.defaultView);
      }
    } catch { /* a Steam window may be closing */ }
    const onKeyDown = keydown as EventListener;
    targets.forEach((target) => target.addEventListener("keydown", onKeyDown, true));
    return () => { pop(); targets.forEach((target) => target.removeEventListener("keydown", onKeyDown, true)); };
  }, []);

  return <div className="cgs-ps5-game-menu-scrim" onClick={dismiss}>
    <style>{`
      .cgs-ps5-game-menu-scrim{position:absolute;inset:0;z-index:145;pointer-events:auto}
      .cgs-ps5-game-menu{position:absolute;left:${Math.max(16, Math.min(maxLeft, left))}px;top:${Math.max(16, Math.min(maxTop, top))}px;width:min(310px,82vw);max-height:min(72vh,560px);overflow-y:auto;padding:8px;border:1px solid rgba(255,255,255,.2);border-radius:13px;background:linear-gradient(145deg,rgba(120,132,163,.94),rgba(48,65,104,.94));backdrop-filter:blur(22px) saturate(1.24);-webkit-backdrop-filter:blur(22px) saturate(1.24);box-shadow:0 18px 55px #030817aa,inset 0 1px 0 #ffffff25;box-sizing:border-box;color:#fff}
      .cgs-ps5-game-menu-item{position:relative;width:100%;height:45px;display:flex;align-items:center;gap:12px;padding:0 12px;border:1px solid transparent;border-radius:7px;background:transparent;color:#fff;text-align:left;font:inherit;font-size:14px;font-weight:550;cursor:pointer;box-sizing:border-box;overflow:hidden;isolation:isolate}
      .cgs-ps5-game-menu-item[data-selected=true]{border-color:rgba(255,255,255,.92);background:rgba(255,255,255,.18);box-shadow:0 0 0 1px rgba(255,255,255,.3),0 0 14px rgba(154,205,255,.18)}
      .cgs-ps5-game-menu-item>span{position:relative;z-index:2;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .cgs-ps5-game-menu-item>svg{position:relative;z-index:2;flex:none;opacity:.94}
      .cgs-ps5-game-menu-item[data-disabled=true]{opacity:.62;cursor:default}
      .cgs-ps5-game-menu-switch{position:relative;z-index:2;flex:none;width:34px;height:19px;margin-left:auto;border-radius:20px;background:rgba(20,28,46,.75);box-shadow:inset 0 0 0 1px rgba(255,255,255,.46);transition:background 130ms}
      .cgs-ps5-game-menu-switch[data-checked=true]{background:#f5f7ff;box-shadow:inset 0 0 0 1px #ffffff}
      .cgs-ps5-game-menu-switch:after{content:"";position:absolute;top:3px;left:3px;width:13px;height:13px;border-radius:50%;background:#f5f7ff;box-shadow:0 1px 3px #0008;transition:transform 130ms}
      .cgs-ps5-game-menu-switch[data-checked=true]:after{background:#31405f;transform:translateX(15px)}
    `}{ps5SelectorSweep(':root:not(:has(.dht-root[data-motion="false"])) .cgs-ps5-game-menu-item[data-selected="true"]')}</style>
    <section ref={panel} className="cgs-ps5-game-menu" role="menu" aria-label={title ?? `${gameName} · ${locale === "pt-BR" ? "Opções do jogo" : "Game options"}`} onClick={(event) => event.stopPropagation()}>
      {title && <h2 style={{ fontSize: 15, margin: "6px 12px 10px" }}>{title}</h2>}
      {options.map((option, index) => <button key={option.label} type="button" role={option.checked === undefined ? "menuitem" : "menuitemcheckbox"} aria-checked={option.checked} aria-disabled={option.disabled} data-disabled={option.disabled} data-selected={selected === index} className="cgs-ps5-game-menu-item" onMouseEnter={() => setSelected(index)} onClick={() => choose(index)}>
        <Icon name={option.icon} size={19} color="#fff" />
        <span>{option.label}</span>
        {option.checked !== undefined && <i className="cgs-ps5-game-menu-switch" data-checked={option.checked} aria-hidden="true" />}
      </button>)}
    </section>
  </div>;
}

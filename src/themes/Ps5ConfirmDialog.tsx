import { ps5ConfirmStyle } from "./ps5ConfirmStyle";
import { useEffect, useRef, useState } from "react";
import { Btn, pushModalInput } from "../input";

import { DialogOutcome, playDialogOpenSound, playDialogSound } from "../steam";

type Props = {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onClose: () => void;
  onCancelAction?: () => void;
  openSound?: () => void;
  playConfirmSound?: boolean;
};

/** A compact PS5 glass confirmation dialog with controller and keyboard support. */
export function Ps5ConfirmDialog({ title, description, confirmLabel, cancelLabel, onConfirm, onClose, onCancelAction, openSound = playDialogOpenSound, playConfirmSound = true }: Props) {
  const [selected, setSelected] = useState(1);
  const settled = useRef(false);
  useEffect(() => { openSound(); }, [openSound]);
  const finish = (outcome: DialogOutcome) => {
    if (settled.current) return;
    settled.current = true;
    if (outcome !== "confirm" || playConfirmSound) playDialogSound(outcome);
    if (outcome === "confirm") onConfirm();
    else {
      if (outcome === "cancel") onCancelAction?.();
      onClose();
    }
  };
  const choose = (index: number) => finish(index === 0 ? "confirm" : "cancel");

  useEffect(() => {
    const input = (press: { btn: Btn }) => {
      if (press.btn === "left" || press.btn === "right") setSelected((index) => index === 0 ? 1 : 0);
      else if (press.btn === "a") choose(selected);
      else if (press.btn === "b") finish("dismiss");
      return true;
    };
    const pop = pushModalInput(input);
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); finish("dismiss"); }
      else if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "Tab") {
        event.preventDefault();
        setSelected((index) => index === 0 ? 1 : 0);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault(); choose(selected);
      }
    };
    const docs = new Set<Document>([document]);
    try {
      for (const steamWindow of (globalThis as any).SteamUIStore?.WindowStore?.SteamUIWindows ?? []) {
        const doc = steamWindow?.BrowserWindow?.document ?? steamWindow?.m_BrowserWindow?.document;
        if (doc?.addEventListener) docs.add(doc);
      }
    } catch { /* Steam windows may close while the dialog is mounted. */ }
    docs.forEach((doc) => doc.addEventListener("keydown", keydown, true));
    return () => { pop(); docs.forEach((doc) => doc.removeEventListener("keydown", keydown, true)); };
  }, [onClose, onConfirm, onCancelAction, playConfirmSound, selected]);

  return <div className="cgs-ps5-confirm-scrim" onClick={() => finish("dismiss")}>
    <style>{ps5ConfirmStyle}</style>
    <section className="cgs-ps5-confirm-panel" role="alertdialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
      <h2 className="cgs-ps5-confirm-title">{title}</h2>
      <p className="cgs-ps5-confirm-description">{description}</p>
      <div className="cgs-ps5-confirm-actions">
        <button type="button" className="cgs-ps5-confirm-action" data-selected={selected === 0} onMouseEnter={() => setSelected(0)} onClick={() => choose(0)}>{confirmLabel}</button>
        <button type="button" className="cgs-ps5-confirm-action" data-selected={selected === 1} onMouseEnter={() => setSelected(1)} onClick={() => choose(1)}>{cancelLabel}</button>
      </div>
    </section>
  </div>;
}

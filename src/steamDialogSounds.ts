import { steamDocuments } from "./keyboardSkins";
import { DialogOutcome, playDialogOpenSound, playDialogSound, preloadDialogSounds } from "./steam";
import { onSettingsChange } from "./settings";

const nativeDialog = [
  "dialog.newmodal",
  "dialog[open]",
  '[role="alertdialog"]:not([class*="cgs-"], [class*="dht-"])',
  '[role="dialog"]:not([class*="cgs-"], [class*="dht-"])',
  ".DialogContent:has(.DialogFooter .DialogButton)",
].join(",");
const actionScope = '.DialogFooter, .newmodal_buttons, [role="alertdialog"], [role="dialog"]';
const actionButton = 'button, [role="button"], .btn_green_steamui, .btn_grey_steamui, .DialogButton';
function actionOf(button: Element): DialogOutcome | undefined {
  if (button.matches(':disabled, [aria-disabled="true"]')) return;
  if (button.matches('.DialogButton.Primary, .DialogButton.Destructive, .btn_green_steamui, button[type="submit"]')) return "confirm";
  if (button.matches('.DialogButton.Secondary, .btn_grey_steamui')) return "cancel";
  const label = (button.getAttribute("aria-label") || button.textContent || "").trim();
  if (/^(?:no|não|cancel|cancelar|recusar|decline)$/i.test(label)) return "cancel";
  if (/^(?:yes|sim|confirm|confirmar|ok|aceitar|accept|continuar|continue|excluir|delete|remover|remove|uninstall|desinstalar)$/i.test(label)) return "confirm";
  return;
}

function isVisible(dialog: HTMLElement) {
  if (!dialog.isConnected || dialog.closest("[hidden]") || !dialog.getClientRects().length) return false;
  return dialog.ownerDocument.defaultView?.getComputedStyle(dialog).visibility !== "hidden";
}

type TrackedDialog = { node: HTMLElement; choice?: DialogOutcome; chosenAt?: number };

function observeConfirmations(doc: Document) {
  const dialogs = new Map<HTMLElement, TrackedDialog>();
  const visible = () => [...dialogs.values()].filter(({ node }) => isVisible(node));

  const sync = () => {
    for (const [node, tracked] of dialogs) {
      if (isVisible(node)) continue;
      dialogs.delete(node);
      const choice = tracked.choice && Date.now() - (tracked.chosenAt ?? 0) < 2000 ? tracked.choice : "dismiss";
      playDialogSound(choice);
    }
    for (const node of doc.querySelectorAll<HTMLElement>(nativeDialog)) {
      if (dialogs.has(node) || !isVisible(node) || node.closest('[aria-hidden="true"]')) continue;
      // Steam can wrap DialogContent with an outer dialog. Track the inner options once.
      if (node.querySelector(".DialogContent:has(.DialogFooter .DialogButton)")) continue;
      const options = Array.from(node.querySelectorAll(actionButton)).filter((button) =>
        !!button.closest(actionScope) || node.matches('dialog'));
      if (!options.some((button) => actionOf(button) === "confirm") ||
          !options.some((button) => actionOf(button) === "cancel")) continue;
      dialogs.set(node, { node });
      playDialogOpenSound();
    }
  };

  const choose = (event: Event) => {
    sync();
    const target = event.target as Element | null;
    const active = visible();
    const tracked = active.reverse().find(({ node }) => target && node.contains(target)) ?? active[0];
    if (!tracked) return;
    let choice: DialogOutcome | undefined;
    const button = target?.closest?.(actionButton);
    if (button && tracked.node.contains(button)) choice = actionOf(button);
    const isKey = event.type === "keydown";
    const key = isKey ? (event as KeyboardEvent).key : undefined;
    const accept = event.type === "vgp_onok" || key === "Enter" || key === " ";
    if (event.type === "vgp_oncancel" || key === "Escape") choice = "dismiss";
    else if (accept && !choice) {
      const focused = tracked.node.querySelector(`.gpfocus:is(${actionButton})`);
      choice = focused ? actionOf(focused) : key === "Enter" && target?.matches?.("input") ? "confirm" : undefined;
    } else if (event.type === "click" && !choice && !tracked.node.contains(target)) choice = "dismiss";
    else if (isKey && !accept) return;
    if (choice) {
      tracked.choice = choice;
      tracked.chosenAt = Date.now();
    }
  };

  let queued = false;
  const observer = new MutationObserver((mutations) => {
    if (queued || (!dialogs.size && !mutations.some(({ target, addedNodes }) =>
      (target as Element).closest?.(nativeDialog) ||
      Array.from(addedNodes).some((node) => (node as Element).matches?.(nativeDialog) || (node as Element).querySelector?.(nativeDialog))))) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (active) sync();
    });
  });
  let active = true;
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "aria-hidden", "open"] });
  const events = ["click", "keydown", "vgp_onok", "vgp_oncancel"];
  for (const event of events) doc.addEventListener(event, choose, true);
  return {
    sync,
    close() {
      active = false;
      observer.disconnect();
      for (const event of events) doc.removeEventListener(event, choose, true);
    },
  };
}

export function startSteamDialogSounds() {
  const watched = new Map<Document, ReturnType<typeof observeConfirmations>>();
  const update = () => {
    const docs = new Set(steamDocuments());
    for (const doc of docs) {
      if (!doc.body) continue;
      if (!watched.has(doc)) watched.set(doc, observeConfirmations(doc));
      watched.get(doc)?.sync();
    }
    for (const [doc, watcher] of watched) if (!docs.has(doc)) {
      watcher.close();
      watched.delete(doc);
    }
  };
  const off = onSettingsChange(preloadDialogSounds);
  const timer = window.setInterval(update, 400);
  preloadDialogSounds();
  update();
  return () => {
    off();
    window.clearInterval(timer);
    for (const watcher of watched.values()) watcher.close();
    watched.clear();
  };
}

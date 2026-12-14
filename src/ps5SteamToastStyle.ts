import { steamDocuments } from "./keyboardSkins";
import { getSettings, onSettingsChange } from "./settings";
import { ps5CardBlur, ps5CardGlass } from "./themes/ps5Styles";

// Steam renders Gamepad UI toasts in a BrowserView or directly in the host.
const placeholder = "._3sjShm2vhP7aWXeim3vaHq";
const embedded = "._39n3uHCyyTbUj5s9L1wa61";
const alert = '._3YTh805w3-xgPkHE_22XcA[role="alert"]:not(.qDNfS7Vs3yxkqHxXzVpnR)';
const toast = `${alert} > :not([hidden])`;
const actionMark = "data-cgs-ps5-toast-action";
const styleId = "cgs-ps5-steam-toast-style";
const motionOff = "data-cgs-ps5-toast-no-motion";
const activeToast = `${toast}[${actionMark}]`;
const content = "._2axKS7MCnzMBRXRcYLn2Is";
const title = "._18PwvOcpWfW3M8j2-bEPPJ";
const smallToast = ":is(._2vNFgErBVESaj0BuP-bq9g, ._2pBjZIHbynrKUgaNjrG9GE)";
const exit = ".OuT5haPbvXgNIn3ap0pgg";

const toastStyle = `
  ${placeholder}, ${embedded} {
    box-sizing: border-box !important;
    width: min(432px, 100vw) !important;
    height: 100px !important;
    top: clamp(12px, 4vh, 38px) !important;
    bottom: auto !important;
    left: auto !important;
    right: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
  }
  ${placeholder}${smallToast} {
    width: min(246px, 100vw) !important;
    height: 78px !important;
  }
  ${alert} {
    inset: 0 12px 0 10px !important;
    align-items: center !important;
    justify-content: flex-end !important;
  }
  ${toast} {
    position: relative !important;
    display: flex;
    box-sizing: border-box !important;
    width: 100% !important;
    min-width: 0 !important;
    height: auto !important;
    min-height: min(70px, 100%) !important;
    max-height: 100% !important;
    padding: 9px 12px !important;
    border: 1px solid rgba(230,239,255,.23) !important;
    border-radius: 14px !important;
    background: linear-gradient(110deg, rgba(10,15,23,.58), rgba(10,15,23,.74)), ${ps5CardGlass} !important;
    backdrop-filter: ${ps5CardBlur};
    box-shadow: 0 8px 22px rgba(0,0,0,.31) !important;
    color: #f7f8ff !important;
    animation-name: cgs-ps5-toast-in, cgs-ps5-toast-out !important;
  }
  ${toast}._1GxPxWKuAUyiMsPoBySwDE { animation-name: cgs-ps5-toast-in !important; }
  ${toast}${exit} { animation-name: cgs-ps5-toast-out !important; }
  @keyframes cgs-ps5-toast-in {
    from { translate: 100% 0; opacity: 0; }
    to { translate: 0 0; opacity: 1; }
  }
  @keyframes cgs-ps5-toast-out {
    from { translate: 0 0; opacity: 1; }
    to { translate: 100% 0; opacity: 0; }
  }
  html[${motionOff}] ${toast} { animation-duration: 1ms !important; }
  @media (prefers-reduced-motion: reduce) {
    ${toast} { animation-duration: 1ms !important; }
  }
  ${toast} :is(._1-CP3jNFd252Y0uV_Ua0VE, ._1KIwOtwkYQUtRoPyxlh3G-) {
    width: 44px !important;
    height: 44px !important;
    border-radius: 8px;
    overflow: hidden;
  }
  ${toast} ${content} { flex: 1; min-width: 0; margin: 0 0 0 10px !important; }
  ${toast} ._1WuK_iZ6ARkIiptCX5qd7G { height: auto !important; line-height: 1.25 !important; align-items: center; }
  ${toast} ${title} { color: #f7f8ff !important; font-size: 14px !important; font-weight: 650 !important; }
  ${toast} :is(._2jpxEWvo06efD6-NR1cplA, ._35FNy1MhQxGVCALPuR6FH3, ._3fUrGm-WHq3qxIpSqRZDgc, ._2yUEtF_eCucoxdu85zlOCp) {
    color: #dce4f3 !important;
    font-size: 13px !important;
    line-height: 1.28 !important;
  }
  ${toast} ._35FNy1MhQxGVCALPuR6FH3 {
    display: -webkit-box !important;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    white-space: normal !important;
    overflow: hidden;
  }
  ${activeToast} { cursor: pointer; padding-right: 53px !important; }
  ${activeToast}::before, ${activeToast}::after {
    content: "";
    position: absolute;
    pointer-events: none;
    top: 50%;
  }
  ${activeToast}::before {
    right: 12px;
    width: 30px;
    height: 30px;
    transform: translateY(-50%);
    border: 1px solid rgba(232,242,255,.38);
    border-radius: 50%;
    background: rgba(232,242,255,.15);
  }
  ${activeToast}::after {
    right: 25px;
    width: 7px;
    height: 7px;
    border-top: 2px solid #f7f8ff;
    border-right: 2px solid #f7f8ff;
    transform: translateY(-50%) rotate(45deg);
  }
  ${activeToast}:is(:hover, :focus-visible, .gpfocus)::before { background: rgba(232,242,255,.30); }
`;

type ToastBrowser = { GetViewWindow?: () => Window | undefined };
type Fiber = {
  return?: Fiber;
  memoizedState?: { memoizedState?: ToastBrowser; next?: Fiber["memoizedState"] };
  memoizedProps?: { onActivate?: unknown; group?: { notifications?: unknown[] } };
};

function elementFiber(element: Element) {
  const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
  return key ? (element as unknown as Record<string, Fiber>)[key] : undefined;
}

function findToastDocument(anchor: Element) {
  let fiber = elementFiber(anchor);
  for (let depth = 0; fiber && depth < 10; depth++, fiber = fiber.return) {
    for (let hook = fiber.memoizedState, count = 0; hook && count < 32; hook = hook.next, count++) {
      const view = hook.memoizedState?.GetViewWindow?.();
      if (view?.name?.startsWith("notificationtoasts_uid") && view.document.head) return view.document;
    }
  }
  return undefined;
}

function toastHasAction(item: Element, notification?: object): boolean | undefined {
  // The host and its first wrappers also handle clicks that just dismiss the toast.
  let fiber = elementFiber(item)?.return;
  let actionable = false;
  for (let depth = 0; fiber && depth < 8; depth++, fiber = fiber.return) {
    const props = fiber.memoizedProps;
    if (depth >= 2 && typeof props?.onActivate === "function") actionable = true;
    if (props?.group?.notifications) {
      if (notification === undefined || props.group.notifications.includes(notification)) return actionable;
    }
  }
  return notification === undefined ? actionable : undefined;
}

function markActions(root: ParentNode) {
  for (const item of root.querySelectorAll(`${toast}[role="button"]`)) {
    item.toggleAttribute(actionMark, toastHasAction(item) === true);
  }
}

export function findSteamToastAction(notification: object): boolean | undefined {
  const docs = new Set(steamDocuments());
  for (const doc of docs) {
    for (const anchor of doc.querySelectorAll(placeholder)) {
      const toastDoc = findToastDocument(anchor);
      if (toastDoc) docs.add(toastDoc);
    }
    for (const item of doc.querySelectorAll(`${toast}:not(${exit})`)) {
      const actionable = toastHasAction(item, notification);
      if (actionable !== undefined) return actionable;
    }
  }
  return undefined;
}

export function startPs5SteamToastStyle() {
  const active = new Map<Document, { style: HTMLStyleElement; observer?: MutationObserver }>();
  const clear = (doc: Document) => {
    const entry = active.get(doc);
    entry?.observer?.disconnect();
    entry?.style.remove();
    doc.documentElement.removeAttribute(motionOff);
    for (const item of doc.querySelectorAll(`[${actionMark}]`)) item.removeAttribute(actionMark);
    active.delete(doc);
  };
  const update = () => {
    const settings = getSettings();
    const next = new Set<Document>();
    if (settings.enabled && settings.theme === "ps5") {
      for (const doc of steamDocuments()) {
        const anchors = doc.querySelectorAll(placeholder);
        const inlineToasts = doc.querySelector(embedded);
        if (!anchors.length && !inlineToasts) continue;
        next.add(doc);
        if (inlineToasts) markActions(inlineToasts);
        for (const anchor of anchors) {
          const toastDoc = findToastDocument(anchor);
          if (toastDoc) next.add(toastDoc);
        }
      }
    }
    for (const doc of next) {
      doc.documentElement.toggleAttribute(motionOff, !settings.animations);
      if (active.get(doc)?.style.isConnected) continue;
      const style = doc.createElement("style");
      style.id = styleId;
      style.textContent = toastStyle;
      doc.head.append(style);
      const browserRoot = doc.querySelector(`#browserview_target > ${alert}`)?.parentElement;
      const observer = browserRoot ? new MutationObserver(() => markActions(browserRoot)) : undefined;
      if (browserRoot) {
        observer?.observe(browserRoot, { childList: true, subtree: true });
        markActions(browserRoot);
      }
      active.set(doc, { style, observer });
    }
    for (const doc of active.keys()) if (!next.has(doc)) clear(doc);
  };
  const off = onSettingsChange(update);
  const timer = window.setInterval(update, 250);
  update();
  return () => {
    off();
    window.clearInterval(timer);
    for (const doc of active.keys()) clear(doc);
  };
}

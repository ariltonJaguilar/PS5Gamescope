import { ps5NativeSettingsStyle } from "./ps5SettingsStyle";
import { getSettings } from "./settings";
import { ps5RunningGameSubpageStyle } from "./ps5RunningGameSubpageStyle";

const scope = "html[data-cgs-ps5-system-settings]";
const styleText = `
  ${ps5NativeSettingsStyle(scope)}
  ${scope} #Main .PageListColumn [role="tab"] {
    color: rgba(247,248,255,.73) !important;
    border-left-color: transparent !important;
  }
  ${scope} #Main .PageListColumn [role="tab"]:is([aria-selected="true"],.gpfocus) {
    color: #f7f8ff !important;
  }
  ${scope} #Main .PageListColumn > .Panel {
    padding: 3px 3px 14px;
    scrollbar-width: none !important;
  }
  ${scope} #Main .PageListColumn > .Panel::-webkit-scrollbar {
    display: none !important;
  }
  ${scope} #Main .DialogContent .DialogContent:has(> .DialogHeader, > .DialogBody) {
    padding-top: 22px !important;
  }
  ${scope}:has(.cgs-ps5-steam-menu-bar[data-open]) #Footer {
    visibility: hidden !important;
  }
`;

export function startSteamSystemSettingsStyle() {
  let style: HTMLStyleElement | undefined;
  let history: any;
  let unlisten: (() => void) | undefined;
  const clear = () => {
    style?.ownerDocument.documentElement.removeAttribute("data-cgs-ps5-system-settings");
    style?.ownerDocument.documentElement.removeAttribute("data-cgs-game-recording-settings");
    style?.remove();
    style = undefined;
  };
  const update = () => {
    const instance = (window.SteamUIStore as any)?.WindowStore?.GamepadUIMainWindowInstance;
    if (instance?.m_history !== history) {
      unlisten?.();
      history = instance?.m_history;
      unlisten = history?.listen?.(update);
    }
    const doc: Document | undefined = instance?.BrowserWindow?.document;
    const settings = getSettings();
    const path = history?.location?.pathname ?? "";
    if (!doc?.head || !settings.enabled || settings.theme !== "ps5" ||
        !/^\/(?:routes\/)?settings(?:\/|$)/i.test(path)) {
      clear();
      return;
    }
    const recording = /\/settings\/gamerecording(?:\/|$)/i.test(path);
    if (style?.isConnected && style.ownerDocument === doc) {
      doc.documentElement.toggleAttribute("data-cgs-game-recording-settings", recording);
      return;
    }
    clear();
    doc.documentElement.toggleAttribute("data-cgs-game-recording-settings", recording);
    style = doc.createElement("style");
    style.id = "cgs-ps5-steam-system-settings";
    style.textContent = styleText + ps5RunningGameSubpageStyle(
      "html[data-cgs-game-recording-settings]",
      'html[data-cgs-game-recording-settings]:not(:has(.dht-root[data-motion="false"]))',
    );
    doc.head.append(style);
    doc.documentElement.setAttribute("data-cgs-ps5-system-settings", "");
  };
  update();
  const timer = window.setInterval(update, 250);
  return () => {
    window.clearInterval(timer);
    unlisten?.();
    clear();
  };
}

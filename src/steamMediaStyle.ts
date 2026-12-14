import { getSettings } from "./settings";
import { ps5SettingsGradient, ps5SettingsLights } from "./ps5SettingsStyle";
import { ps5RecordingPlaybackStyle, ps5RunningGameSubpageStyle } from "./ps5RunningGameSubpageStyle";

const STYLE_ID = "cgs-ps5-steam-media-and-game-style";
const mediaStyle = `
  html, body { background-color:#182849!important; color:#f7f8ff!important; }
  html body {
    position:relative!important; isolation:isolate!important;
    background-image:${ps5SettingsGradient}!important; background-attachment:fixed!important;
  }
  ${ps5SettingsLights("html body")}
  .BasicUI { --basicui-header-height:0px!important; background:transparent!important; color:#f7f8ff!important; }
  #GamepadUI_Full_Root { position:relative!important; z-index:1!important; background:transparent!important; color:#f7f8ff!important; }
`;

const pageChrome = `
  .BasicUI { --basicui-header-height:0px!important; }
  #GamepadUI_Full_Root { position:relative!important; z-index:1!important; }
  #header { display:none!important; }
  #Footer { position:relative!important; z-index:3!important; background:transparent!important; border:0!important; box-shadow:none!important; }
  #GamepadUI_Full_Root::after {
    content:""!important; position:fixed!important; z-index:2!important; inset:auto 0 0!important;
    height:30vh!important; pointer-events:none!important; background:rgba(4,9,24,.22)!important;
    backdrop-filter:blur(18px)!important; -webkit-backdrop-filter:blur(18px)!important;
    mask-image:linear-gradient(to top,#000 0%,transparent 100%)!important;
  }
`;

const gameFooter = `
  #GamepadUI_Full_Root::after { content:none!important; }
  #Footer {
    position:absolute!important; inset:auto 0 0!important; isolation:isolate!important;
    backdrop-filter:none!important; -webkit-backdrop-filter:none!important;
  }
  #Footer::before {
    content:""!important; position:absolute!important; z-index:-1!important; inset:auto 0 0!important;
    height:30vh!important; pointer-events:none!important; background:rgba(4,9,24,.32)!important;
    backdrop-filter:blur(18px)!important; -webkit-backdrop-filter:blur(18px)!important;
    mask-image:linear-gradient(to top,#000,transparent)!important;
  }
  #Main ._TabContentsScroll { scroll-padding-bottom:8vh; padding-bottom:8vh; }
`;

const controllerStyle = `
  #Main, #Main > .Panel, .WideWindow { background: transparent !important; }
  #Main .DialogButton, #Main [role="combobox"], #Main [role="tab"][aria-selected="true"] {
    color: #f7f8ff !important;
    background: rgba(230,239,255,.15) !important;
    border-radius: 8px !important;
  }
  #Main :is(.gpfocus, :focus-visible):not(:has(.gpfocus)) {
    outline: 2px solid #f7f8ff !important;
    outline-offset: -2px !important;
    border-radius: 8px !important;
  }
`;
const subpageStyle = ps5RunningGameSubpageStyle("html", "html[data-cgs-game-subpage-motion]");

function currentPath(instance: any): string {
  return String(instance?.m_history?.location?.pathname ?? instance?.m_locationPathname ?? "");
}

export function startSteamMediaAndGameStyle() {
  const styles = new Map<Document, HTMLStyleElement>();
  let history: any;
  let unlisten: (() => void) | undefined;
  const clear = (doc: Document, style: HTMLStyleElement) => {
    style.remove();
    doc.documentElement.removeAttribute("data-cgs-game-subpage-motion");
    styles.delete(doc);
  };
  const update = () => {
    const settings = getSettings();
    const store = (globalThis as any).SteamUIStore?.WindowStore;
    const current = store?.GamepadUIMainWindowInstance;
    if (history !== current?.m_history) {
      unlisten?.();
      history = current?.m_history;
      unlisten = history?.listen?.(update);
    }
    const active = new Set<Document>();
    for (const instance of [current, ...(store?.SteamUIWindows ?? []), ...(store?.OverlayWindows ?? [])].filter(Boolean)) {
      const path = currentPath(instance);
      const media = /^\/(?:routes\/)?(?:media|screenshots)(?:\/|$)/i.test(path);
      const game = /^\/(?:routes\/)?library\/app\/\d+\/?$/i.test(path);
      const doc: Document | undefined = instance.BrowserWindow?.document ?? instance.m_BrowserWindow?.document;
      const controller = /^\/(?:routes\/)?(?:app\/\d+\/controllerconfigurator|standalonecontrollerconfigurator)(?:\/|$)/i.test(path);
      if (!doc?.head || !settings.enabled || settings.theme !== "ps5" || (!media && !game && !controller)) continue;
      active.add(doc);
      let style = styles.get(doc);
      if (!style || !style.isConnected) {
        style = doc.createElement("style");
        style.id = STYLE_ID;
        doc.head.append(style);
        styles.set(doc, style);
      }
      doc.documentElement.toggleAttribute("data-cgs-game-subpage-motion", (media || controller) && settings.animations);
      const css = controller ? mediaStyle + pageChrome + controllerStyle + subpageStyle
        : media ? mediaStyle + pageChrome + ps5RecordingPlaybackStyle + subpageStyle : pageChrome + gameFooter;
      if (style.textContent !== css) style.textContent = css;
    }
    for (const [doc, style] of styles) if (!active.has(doc)) clear(doc, style);
  };
  update();
  const timer = window.setInterval(update, 250);
  return () => {
    window.clearInterval(timer);
    unlisten?.();
    for (const [doc, style] of styles) clear(doc, style);
  };
}

import { ps5SelectorSweep } from "./ps5FocusStyle";
import { getSettings } from "./settings";
import { ps5SettingsStyle } from "./ps5SettingsStyle";
import { holdPs5ReturnSize } from "./ps5SteamReturn";

const STYLE_ID = "cgs-ps5-steam-downloads-style";

// These are Steam's current Downloads page CSS-module class names. The route
// guard keeps the overrides away from the rest of the client. Semantic class
// fragments are included where the Steam build exposes them in plain text.
const styleText = `
  ${ps5SettingsStyle("html", "html body")}
  html body { isolation:isolate!important; }
  #GamepadUI_Full_Root, .BasicUI { background:transparent!important; color:#f7f8ff!important; }
  .BasicUI { --basicui-header-height:0px!important; }
  #header { display:none!important; }
  ._1bq4x9pa4-9RLY-dXWUZTp {
    position:relative!important; z-index:1!important; box-sizing:border-box!important;
    width:100%!important; height:100%!important; padding:5vh 6vw!important;
    color:#f7f8ff!important; background:transparent!important;
  }
  ._1bq4x9pa4-9RLY-dXWUZTp::before {
    content:"Downloads"!important; position:absolute!important; z-index:2!important;
    top:5.5vh!important; left:6vw!important; pointer-events:none!important;
    color:#f7f8ff!important; font-size:clamp(28px,3vw,46px)!important;
    line-height:1.15!important; font-weight:700!important; letter-spacing:-.025em!important;
    text-shadow:0 2px 14px rgba(5,10,24,.48)!important;
  }
  ._1bq4x9pa4-9RLY-dXWUZTp ._373v1eWNyaPKhgnea9FZSt,
  ._1bq4x9pa4-9RLY-dXWUZTp ._1l0LmmqDUXH19SjfELddn7,
  ._1bq4x9pa4-9RLY-dXWUZTp .Z6wLCsR5it0hjFblgrb6,
  ._1bq4x9pa4-9RLY-dXWUZTp ._1ugNiylO2vKXhirsGocAxa,
  ._1bq4x9pa4-9RLY-dXWUZTp ._373v1eWNyaPKhgnea9FZSt > div {
    background:transparent!important; box-shadow:none!important;
  }
  ._1bq4x9pa4-9RLY-dXWUZTp ._1l0LmmqDUXH19SjfELddn7 { min-height:0!important; }
  ._1bq4x9pa4-9RLY-dXWUZTp .Z6wLCsR5it0hjFblgrb6 {
    box-sizing:border-box!important; padding-bottom:92px!important;
    scroll-padding-bottom:92px!important;
  }
  ._1bq4x9pa4-9RLY-dXWUZTp .OINnOU8K5HzPe2nzczpZi {
    margin:0 0 12px!important; overflow:hidden!important; border:1px solid rgba(231,237,255,.17)!important;
    border-radius:10px!important; background:rgba(225,234,255,.07)!important;
  }
  ._1bq4x9pa4-9RLY-dXWUZTp .qq2xItSXjpCsNrcxyPJtO {
    padding:12px 18px!important; color:#f7f8ff!important; border-bottom:1px solid rgba(230,236,255,.16)!important;
  }
  ._1bq4x9pa4-9RLY-dXWUZTp ._21P7c4MWmsU2QSZeL-uyZo,
  ._1bq4x9pa4-9RLY-dXWUZTp ._1VNuYHM6BPBOJspC6zPf5r {
    color:#f7f8ff!important; background:rgba(20,31,52,.32)!important;
    border-radius:8px!important; transition:background .16s ease,box-shadow .16s ease!important;
  }
  ._1bq4x9pa4-9RLY-dXWUZTp ._21P7c4MWmsU2QSZeL-uyZo:is(.gpfocus,:focus-visible),
  ._1bq4x9pa4-9RLY-dXWUZTp ._1VNuYHM6BPBOJspC6zPf5r:is(.gpfocus,:focus-visible),
  ._1bq4x9pa4-9RLY-dXWUZTp ._21P7c4MWmsU2QSZeL-uyZo:has(.gpfocus),
  ._1bq4x9pa4-9RLY-dXWUZTp ._1VNuYHM6BPBOJspC6zPf5r:has(.gpfocus) {
    outline:2px solid rgba(255,255,255,.98)!important; outline-offset:-2px!important;
    background:linear-gradient(105deg,rgba(255,255,255,.25),rgba(255,255,255,.08))!important;
    box-shadow:0 0 0 1px rgba(255,255,255,.42),0 0 23px rgba(174,204,255,.55)!important;
  }
  ._1bq4x9pa4-9RLY-dXWUZTp :is(.gpfocus,:focus-visible)::after {
    animation:none!important; background-image:none!important;
  }
  ${ps5SelectorSweep(
    "html[data-cgs-download-motion] ._1bq4x9pa4-9RLY-dXWUZTp ._21P7c4MWmsU2QSZeL-uyZo:is(.gpfocuswithin,.gpfocus,:focus-visible)",
  )}
  ._1bq4x9pa4-9RLY-dXWUZTp .sv3ZHPWbrD7yjwx5Mi3u5,
  ._1bq4x9pa4-9RLY-dXWUZTp ._24D3LpyHe8-HbiQftVVsna { color:rgba(247,248,255,.78)!important; }
  ._1bq4x9pa4-9RLY-dXWUZTp button,
  ._1bq4x9pa4-9RLY-dXWUZTp [role="button"] {
    color:#f7f8ff!important; border-color:rgba(230,236,255,.2)!important;
    background-color:rgba(225,234,255,.12)!important;
  }
  ._1bq4x9pa4-9RLY-dXWUZTp ._1bq4x9pa4-9RLY-dXWUZTp button:is(.gpfocus,:focus-visible),
  ._1bq4x9pa4-9RLY-dXWUZTp button:is(.gpfocus,:focus-visible) {
    outline:2px solid rgba(255,255,255,.98)!important; outline-offset:-2px!important;
    box-shadow:0 0 20px rgba(174,204,255,.52)!important;
  }
  ._1bq4x9pa4-9RLY-dXWUZTp :is(.SectionTitle,.Title,.Count,.Name,.Label) { color:#f7f8ff!important; }
  ._3T1iFy2maYycwqgFuzERyf {
    isolation:isolate!important;
    background:transparent!important; border:0!important; box-shadow:none!important;
  }
  html:has(.cgs-ps5-steam-menu-bar[data-open]) ._3T1iFy2maYycwqgFuzERyf {
    visibility:hidden!important;
  }
  ._3T1iFy2maYycwqgFuzERyf::before {
    content:""!important; position:absolute!important; z-index:-1!important;
    inset:auto 0 0!important; height:30vh!important; pointer-events:none!important;
    background:rgba(4,9,24,.32)!important;
    backdrop-filter:blur(18px)!important; -webkit-backdrop-filter:blur(18px)!important;
    mask-image:linear-gradient(to top,#000,transparent)!important;
  }
  @media (prefers-reduced-motion:no-preference) {
    html[data-cgs-download-motion] ._1bq4x9pa4-9RLY-dXWUZTp {
      animation:cgs-download-enter 240ms ease-out both!important;
    }
    @keyframes cgs-download-enter { from{opacity:.55} to{opacity:1} }
  }
`;

function currentPath(instance: any): string {
  return String(instance?.m_history?.location?.pathname ?? instance?.m_locationPathname ?? "");
}

export function startSteamDownloadsStyle() {
  const styles = new Map<Document, HTMLStyleElement>();
  const returnSizes = new Map<Document, () => void>();
  let history: any;
  let unlisten: (() => void) | undefined;
  const clearStyle = (doc: Document, style: HTMLStyleElement, returningHome = false) => {
    style.remove();
    doc.documentElement.removeAttribute("data-cgs-download-motion");
    const release = returnSizes.get(doc);
    release?.();
    if (release && returningHome) {
      const win = doc.defaultView;
      win?.requestAnimationFrame(() => win.requestAnimationFrame(() => {
        doc.querySelector('[data-dht-root][data-dht-theme="ps5"]')
          ?.animate([{ opacity: .72 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
      }));
    }
    returnSizes.delete(doc);
    styles.delete(doc);
  };
  const update = () => {
    let settings;
    try { settings = getSettings(); } catch { return; }
    const enabled = settings.enabled && settings.theme === "ps5";
    const windowStore = (globalThis as any).SteamUIStore?.WindowStore;
    const currentHistory = windowStore?.GamepadUIMainWindowInstance?.m_history;
    if (history !== currentHistory) {
      unlisten?.();
      history = currentHistory;
      unlisten = history?.listen?.(update);
    }
    const instances = [windowStore?.GamepadUIMainWindowInstance, ...(windowStore?.SteamUIWindows ?? []), ...(windowStore?.OverlayWindows ?? [])].filter(Boolean);
    const active = new Set<Document>();
    const home = new Set<Document>();
    for (const instance of instances) {
      const doc: Document | undefined = instance.BrowserWindow?.document ?? instance.m_BrowserWindow?.document;
      if (!doc) continue;
      const path = currentPath(instance);
      if (enabled && /^\/(?:routes\/)?library\/home\/?$/i.test(path)) home.add(doc);
      if (enabled && /^\/(?:routes\/)?library\/downloads\/?$/i.test(path)) {
        active.add(doc);
        const motion = settings.animations && !doc.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches;
        doc.documentElement.toggleAttribute("data-cgs-download-motion", motion);
        if (motion && !returnSizes.has(doc)) returnSizes.set(doc, holdPs5ReturnSize(doc));
        let style = styles.get(doc);
        if (!style || !style.isConnected) {
          style = doc.createElement("style");
          style.id = STYLE_ID;
          doc.head?.append(style);
          styles.set(doc, style);
        }
        if (style.textContent !== styleText) style.textContent = styleText;
      }
    }
    for (const [doc, style] of styles) {
      if (!active.has(doc)) clearStyle(doc, style, home.has(doc));
    }
  };
  update();
  const timer = window.setInterval(update, 250);
  return () => {
    window.clearInterval(timer);
    unlisten?.();
    for (const [doc, style] of styles) clearStyle(doc, style);
  };
}

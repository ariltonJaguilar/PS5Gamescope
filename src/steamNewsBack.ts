import { holdPs5ReturnSize } from "./ps5SteamReturn";
import { isSteamCommunityPage, steamCommunityLoadingStyle, steamCommunityStyleFor } from "./steamCommunityStyle";
import { fetchNoCors } from "@decky/api";
import { mainBrowserClasses, Navigation } from "@decky/ui";
import type { BrowserViewPopup } from "@decky/ui/dist/globals/steam-client/browser-view/BrowserViewPopup";

const STYLE_ID = "cgs-ps5-steam-news-chrome";
const WEB_HEADER = "#GamepadUI_Full_Root #header.FlexGrowWebBrowserURLBar";

interface NewsWindow {
  BrowserWindow: Window;
  GetStoreBrowser(): { URL: string; BIsLoadingURL(): boolean; GetBrowser(): BrowserViewPopup };
}

interface PageTarget {
  type: string;
  url: string;
  webSocketDebuggerUrl?: string;
}

let closeNewsStyle: (() => void) | undefined;
let closeCustomSteamPage: (() => void) | undefined;

const withoutFragment = (url: string) => url.split("#", 1)[0];
const normalizeBrowserUrl = (url: string) => {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    if (parsed.pathname.length > 1) parsed.pathname = parsed.pathname.replace(/\/+$/, "");
    return parsed.href;
  } catch {
    return withoutFragment(url).replace(/\/+$/, "");
  }
};

async function findArticleTarget(url: string) {
  for (const port of [8080, 8081]) {
    try {
      const response = await fetchNoCors(`http://127.0.0.1:${port}/json/list`);
      const targets = (await response.json() as PageTarget[]).filter(
        target => target.type === "page" && normalizeBrowserUrl(target.url) === normalizeBrowserUrl(url) && target.webSocketDebuggerUrl,
      );
      if (targets.length !== 1) continue;
      const address = new URL(targets[0].webSocketDebuggerUrl!);
      if (!/^\/devtools\/page\/[\da-f]+$/i.test(address.pathname)) continue;
      return `ws://127.0.0.1:${port}${address.pathname}`;
    } catch {
      // Steam uses different loopback debugging ports across installations.
    }
  }
  return undefined;
}

async function connectArticle(address: string, onNavigation: () => void) {
  const socket = new WebSocket(address);
  let nextId = 0;
  const pending = new Map<number, (result: any) => void>();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method === "Page.frameNavigated" && !message.params?.frame?.parentId) onNavigation();
    pending.get(message.id)?.(message);
  };
  const ready = await new Promise<boolean>(resolve => {
    const timer = window.setTimeout(() => resolve(false), 1500);
    socket.onopen = () => { clearTimeout(timer); resolve(true); };
    socket.onerror = () => { clearTimeout(timer); resolve(false); };
  });
  if (!ready) {
    socket.close();
    throw new Error("Steam article debugger unavailable");
  }
  const send = (method: string, params = {}) => new Promise<any>((resolve, reject) => {
    if (socket.readyState !== WebSocket.OPEN) {
      reject(new Error("Steam article closed"));
      return;
    }
    const id = ++nextId;
    const timeout = window.setTimeout(() => {
      pending.delete(id);
      reject(new Error(method));
    }, 1500);
    pending.set(id, response => {
      pending.delete(id);
      window.clearTimeout(timeout);
      if (response.error) reject(new Error(response.error.message));
      else resolve(response.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
  try {
    await send("Page.enable");
    await send("DOM.enable");
    await send("CSS.enable");
    const { frameTree } = await send("Page.getFrameTree");
    const { styleSheetId } = await send("CSS.createStyleSheet", { frameId: frameTree.frame.id });
    return {
      frameUrl: frameTree.frame.url as string,
      isOpen: () => socket.readyState === WebSocket.OPEN,
      setStyle: (text: string) => send("CSS.setStyleSheetText", { styleSheetId, text }),
      close: () => socket.close(),
    };
  } catch (error) {
    socket.close();
    throw error;
  }
}

/** Draw a pointer-transparent copy of Steam's current legends in the article surface. */
async function footerArt(footer: HTMLElement) {
  const doc = footer.ownerDocument;
  const bounds = footer.getBoundingClientRect();
  const xml = (text: string) => text.replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
  })[char]!);
  const glyphs = [...footer.querySelectorAll("svg, img")];
  const captions = [...footer.querySelectorAll<HTMLElement>("div")].filter(el => !el.children.length && el.textContent?.trim());
  const pieces = await Promise.all([...glyphs, ...captions].map(async el => {
    const rect = el.getBoundingClientRect();
    const style = doc.defaultView!.getComputedStyle(el);
    if (!rect.width || !rect.height || style.visibility !== "visible") return "";
    const x = rect.left - bounds.left;
    const y = rect.top - bounds.top;
    const w = rect.width;
    const h = rect.height;
    if (el instanceof doc.defaultView!.HTMLImageElement) {
      // Steam's glyph assets are local to the Steam UI. Embed them for use on other sites.
      const src = new URL(el.currentSrc || el.src, doc.baseURI);
      if (src.origin !== doc.location.origin) return "";
      try {
        const response = await fetch(src.href);
        if (!response.ok) return "";
        const data = encodeURIComponent(await response.text());
        return `<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/svg+xml,${xml(data)}"/>`;
      } catch { return ""; }
    }
    if (el.tagName.toLowerCase() === "svg") {
      const svg = el.cloneNode(true) as SVGElement;
      svg.setAttribute("x", String(x));
      svg.setAttribute("y", String(y));
      svg.setAttribute("width", String(w));
      svg.setAttribute("height", String(h));
      const shapes = el.querySelectorAll("path, circle, rect, polygon");
      svg.querySelectorAll("path, circle, rect, polygon").forEach((shape, index) => {
        const computed = doc.defaultView!.getComputedStyle(shapes[index]);
        shape.setAttribute("fill", computed.fill);
        shape.setAttribute("stroke", computed.stroke);
      });
      return svg.outerHTML;
    }
    const label = style.textTransform === "uppercase" ? el.textContent!.trim().toUpperCase() : el.textContent!.trim();
    const key = el.parentElement;
    const keyStyle = key && doc.defaultView!.getComputedStyle(key);
    const keyRect = key?.getBoundingClientRect();
    const keyBackground = keyStyle && keyRect && keyStyle.backgroundColor === "rgb(255, 255, 255)"
      ? `<rect x="${keyRect.left - bounds.left}" y="${keyRect.top - bounds.top}" width="${keyRect.width}" height="${keyRect.height}" rx="3" fill="white"/>`
      : "";
    return keyBackground + `<text x="${x}" y="${y + h / 2}" dominant-baseline="central" fill="${keyBackground ? "black" : "white"}" font-size="${parseFloat(style.fontSize)}" font-weight="700">${xml(label)}</text>`;
  }));
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${bounds.width}" height="${bounds.height}" viewBox="0 0 ${bounds.width} ${bounds.height}" font-family="sans-serif">${pieces.join("")}</svg>`)}`;
}

function articleStyle(height: number, art: string) {
  return `
    html::after, html::before {
      all: initial !important;
      content: "" !important;
      display: block !important;
      position: fixed !important;
      inset: auto 0 0 !important;
      pointer-events: none !important;
    }
    html::after {
      height: ${height * 1.55}px !important;
      background: rgba(0,0,0,.5) !important;
      backdrop-filter: blur(18px) !important;
      mask-image: linear-gradient(to top, black, transparent) !important;
      z-index: 2147483646 !important;
    }
    html::before {
      height: ${height}px !important;
      background: url("${art.replace(/"/g, "%22")}") center bottom / 100% 100% no-repeat !important;
      z-index: 2147483647 !important;
    }
  `;
}

/** Apply the theme to the loaded web view before hiding Steam's browser chrome. */
export function openSteamCommunityWithTheme(url: string) {
  closeCustomSteamPage?.();
  closeNewsStyle?.();
  const steamUI = window.SteamUIStore as typeof window.SteamUIStore & {
    WindowStore?: { GamepadUIMainWindowInstance?: NewsWindow };
  };
  const steamWindow = (steamUI?.WindowStore?.GamepadUIMainWindowInstance
    ?? steamUI?.GetFocusedWindowInstance?.()) as unknown as NewsWindow | undefined;
  const doc = steamWindow?.BrowserWindow?.document;
  if (!doc?.head || !steamWindow) {
    Navigation.NavigateToSteamWeb(url);
    return false;
  }

  const marker = "data-cgs-ps5-steam-community-active";
  const curtainMarker = "data-cgs-ps5-steam-community-loading";
  const curtainScope = `[${curtainMarker}]`;
  const curtain = doc.body ? doc.createElement("div") : undefined;
  const style = doc.createElement("style");
  style.textContent = `
    html[${marker}] ${WEB_HEADER} { display: none !important; }
    html[${marker}] [data-cgs-themed-web-view] {
      position: fixed !important; inset: 0 !important; width: auto !important; height: auto !important;
    }
    html[${marker}="full"] #Footer { opacity: 0 !important; }
    ${curtain ? `
      ${curtainScope} {
        position: fixed; inset: 0; z-index: 2147483646;
        isolation: isolate; pointer-events: none; opacity: 1;
      }
      ${curtainScope}[data-ready] { opacity: 0; transition: opacity 240ms ease-out; }
      @media (prefers-reduced-motion: reduce) {
        ${curtainScope} { transition: none; }
      }
      ${steamCommunityLoadingStyle(curtainScope)}
    ` : ""}
  `;
  doc.head.append(style);
  if (curtain) {
    curtain.setAttribute(curtainMarker, "");
    curtain.setAttribute("aria-hidden", "true");
    doc.body.append(curtain);
  }
  const releaseReturnSize = holdPs5ReturnSize(doc, Boolean(curtain));
  const viewClass = mainBrowserClasses?.Browser?.split(" ")[0];

  let connection: Awaited<ReturnType<typeof connectArticle>> | undefined;
  let view: Element | undefined;
  let stamp = "";
  let active = true;
  let entered = false;
  let routeOpened = false;
  let busy = false;
  let nextLoad = Date.now() + 750;
  let loads = 0;
  let deadline = Date.now() + 15000;
  let themedUrl = "";
  let paintVersion = 0;
  let browser: BrowserViewPopup | undefined;
  let covered = true;

  const setBrowserVisible = (visible: boolean) => {
    try { browser?.SetVisible(visible); } catch { /* Steam may be replacing the browser view. */ }
  };

  const cover = () => {
    paintVersion++;
    covered = true;
    curtain?.removeAttribute("data-ready");
    if (curtain) setBrowserVisible(false);
  };

  const onStartLoading = (nextUrl: string) => {
    if (!active || !isSteamCommunityPage(nextUrl)) return;
    deadline = Date.now() + 15000;
    cover();
  };

  const bindBrowser = (next: BrowserViewPopup | undefined) => {
    if (browser === next) return;
    browser?.off?.("start-loading", onStartLoading);
    browser = next;
    browser?.on?.("start-loading", onStartLoading);
    if (covered && curtain) setBrowserVisible(false);
  };

  const reveal = () => {
    if (!covered) return;
    const version = paintVersion;
    const browserWindow = doc.defaultView;
    browserWindow?.requestAnimationFrame(() => {
      browserWindow.requestAnimationFrame(() => {
        if (!active || version !== paintVersion || !covered) return;
        covered = false;
        curtain?.setAttribute("data-ready", "");
        setBrowserVisible(true);
      });
    });
  };

  const restore = () => {
    view?.removeAttribute("data-cgs-themed-web-view");
    doc.documentElement.removeAttribute(marker);
    const old = connection;
    connection = undefined;
    stamp = "";
    if (old) void old.setStyle("").catch(() => {}).finally(old.close);
  };

  const close = () => {
    active = false;
    window.clearInterval(timer);
    if (covered && doc.querySelector(WEB_HEADER)) setBrowserVisible(true);
    bindBrowser(undefined);
    restore();
    curtain?.remove();
    style.remove();
    releaseReturnSize();
    if (closeCustomSteamPage === close) closeCustomSteamPage = undefined;
  };

  const update = async () => {
    // Reveal the native page if its custom style cannot be attached in time.
    if (!doc.querySelector(WEB_HEADER)) {
      if (routeOpened || Date.now() > deadline) close();
      return;
    }
    routeOpened = true;
    const store = steamWindow.GetStoreBrowser();
    bindBrowser(store.GetBrowser());
    const currentUrl = store.URL;
    if (!isSteamCommunityPage(currentUrl)) {
      if (entered) {
        if (themedUrl) {
          themedUrl = "";
          restore();
          reveal();
        }
        return;
      }
      if (Date.now() > deadline) { close(); return; }
      // Steam may initialize a blank browser on its first visit, replacing the requested URL.
      if (!store.BIsLoadingURL() && /^(?:$|about:blank|data:text\/html)/.test(currentUrl)
        && Date.now() >= nextLoad && loads < 2) {
        const browser = store.GetBrowser();
        if (browser) {
          loads++;
          nextLoad = Date.now() + 2500;
          browser.LoadURL(url);
        }
      }
      return;
    }
    if (themedUrl !== normalizeBrowserUrl(currentUrl)) {
      themedUrl = normalizeBrowserUrl(currentUrl);
      deadline = Date.now() + 15000;
      cover();
    }
    if (Date.now() > deadline) reveal();
    entered = true;

    if (connection && (!connection.isOpen() || normalizeBrowserUrl(connection.frameUrl) !== normalizeBrowserUrl(currentUrl))) restore();
    if (!connection) {
      const address = await findArticleTarget(currentUrl);
      if (!active || !address) return;
      const next = await connectArticle(address, () => {
        if (!active || connection !== next) return;
        deadline = Date.now() + 15000;
        cover();
        restore();
      });
      if (!active || normalizeBrowserUrl(next.frameUrl) !== normalizeBrowserUrl(store.URL)) { next.close(); return; }
      connection = next;
    }

    const footer = doc.querySelector<HTMLElement>("#Footer");
    const nextView = viewClass ? doc.getElementsByClassName(viewClass)[0] : undefined;
    const rect = footer?.getBoundingClientRect();
    const nextStamp = `${Boolean(nextView)}:${rect?.width}:${rect?.height}:${footer?.innerHTML}`;
    if (nextStamp === stamp) return;

    const current = connection;
    const art = footer && rect?.height && nextView ? articleStyle(rect.height, await footerArt(footer)) : "";
    if (!active || current !== connection) return;
    await current.setStyle(steamCommunityStyleFor(currentUrl) + art);
    if (!active || current !== connection) return;
    stamp = nextStamp;
    if (art && nextView) {
      view = nextView;
      view.setAttribute("data-cgs-themed-web-view", "");
    }
    doc.documentElement.setAttribute(marker, art ? "full" : "page");
    if (curtain && !curtain.hasAttribute("data-ready")) {
      reveal();
    }
  };

  const refresh = () => {
    if (busy) return;
    busy = true;
    void update().catch(error => console.warn("[PS5Gamescope] Steam page style", error)).finally(() => { busy = false; });
  };
  const timer = window.setInterval(refresh, 100);
  closeCustomSteamPage = close;
  try {
    Navigation.NavigateToSteamWeb(url);
    refresh();
  } catch (error) {
    close();
    throw error;
  }
  return true;
}

/** The native web view owns input. The plugin only changes its geometry and painting. */
export function openSteamWebWithGlass(url: string) {
  if (isSteamCommunityPage(url)) {
    openSteamCommunityWithTheme(url);
    return;
  }
  closeCustomSteamPage?.();
  closeNewsStyle?.();
  const steamUI = window.SteamUIStore as typeof window.SteamUIStore & {
    WindowStore?: { GamepadUIMainWindowInstance?: NewsWindow };
  };
  const steamWindow = (steamUI?.WindowStore?.GamepadUIMainWindowInstance
    ?? steamUI?.GetFocusedWindowInstance?.()) as unknown as NewsWindow | undefined;
  const doc = steamWindow?.BrowserWindow?.document;
  Navigation.NavigateToSteamWeb(url);
  if (!steamWindow || !doc) return;

  const style = doc.createElement("style");
  style.id = STYLE_ID;
  doc.getElementById(STYLE_ID)?.remove();
  style.textContent = `${WEB_HEADER} { display: none !important; }`;
  doc.head.append(style);

  const browserClass = mainBrowserClasses;
  let article: Awaited<ReturnType<typeof connectArticle>> | undefined;
  let placeholder: Element | null = null;
  let lastStamp = "";
  let entered = false;
  let active = true;
  let busy = false;
  let needsStyle = true;
  let retryAt = 0;
  let nextInitialLoad = Date.now() + 750;
  let initialLoads = 0;
  const openedAt = Date.now();

  const restore = () => {
    placeholder?.removeAttribute("data-cgs-news-expanded");
    doc.documentElement.removeAttribute("data-cgs-news-glass");
    lastStamp = "";
  };
  const disconnect = () => {
    restore();
    const previous = article;
    article = undefined;
    if (previous) void previous.setStyle("").catch(() => {}).finally(previous.close);
  };
  const close = () => {
    active = false;
    window.clearInterval(timer);
    disconnect();
    style.remove();
    if (closeNewsStyle === close) closeNewsStyle = undefined;
  };

  style.textContent += `
    [data-cgs-news-expanded] { position: fixed !important; inset: 0 !important; width: auto !important; height: auto !important; }
    [data-cgs-news-glass] #Footer { opacity: 0 !important; }
  `;

  const update = async () => {
    if (!doc.querySelector(WEB_HEADER)) {
      if (entered || Date.now() - openedAt > 12000) close();
      return;
    }
    entered = true;
    const footer = doc.querySelector<HTMLElement>("#Footer");
    const viewClass = browserClass?.Browser?.split(" ")[0];
    const view = viewClass && doc.getElementsByClassName(viewClass)[0];
    if (!footer || !view) return;

    const store = steamWindow.GetStoreBrowser();
    const articleUrl = store.URL;
    if (store.BIsLoadingURL() || !/^https?:\/\//.test(articleUrl)) {
      restore();
      // Steam sometimes opens its web route with an empty data URL and never
      // starts the requested navigation. Load it into the native browser view
      // once that blank view has finished initializing.
      if (!store.BIsLoadingURL()
        && /^(?:$|about:blank|data:text\/html)/.test(articleUrl)
        && Date.now() >= nextInitialLoad
        && initialLoads < 2) {
        const browser = store.GetBrowser();
        if (browser) {
          initialLoads++;
          nextInitialLoad = Date.now() + 2500;
          browser.LoadURL(url);
        }
      } else if (Date.now() - openedAt > 12000) {
        close();
      }
      return;
    }
    if (article && (needsStyle || withoutFragment(article.frameUrl) !== withoutFragment(articleUrl) || !article.isOpen())) disconnect();
    if (!article) {
      if (Date.now() < retryAt) return;
      retryAt = Date.now() + 2000;
      const address = await findArticleTarget(articleUrl);
      if (!active || !address) return;
      const connection = await connectArticle(address, () => {
        needsStyle = true;
        restore();
      });
      if (!active || withoutFragment(connection.frameUrl) !== withoutFragment(store.URL)) {
        connection.close();
        return;
      }
      article = connection;
      needsStyle = false;
    }

    const rect = footer.getBoundingClientRect();
    const stamp = `${rect.width}:${rect.height}:${footer.innerHTML}`;
    if (!rect.height || stamp === lastStamp) return;
    // Read the original glyph styles before hiding the native legend.
    const art = await footerArt(footer);
    if (!active || needsStyle || withoutFragment(article.frameUrl) !== withoutFragment(store.URL)) return;
    await article.setStyle(articleStyle(rect.height, art));
    if (!active || needsStyle) return;
    placeholder = view;
    placeholder.setAttribute("data-cgs-news-expanded", "");
    doc.documentElement.setAttribute("data-cgs-news-glass", "");
    lastStamp = stamp;
  };

  const timer = window.setInterval(() => {
    if (busy) return;
    busy = true;
    void update().catch(disconnect).finally(() => { busy = false; });
  }, 250);
  closeNewsStyle = close;
}

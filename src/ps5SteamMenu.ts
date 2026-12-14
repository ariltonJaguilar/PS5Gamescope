import { GamepadButton, gamepadUIClasses, mainBrowserClasses } from "@decky/ui";
import { Btn, dispatchModalInput } from "./input";
import { requestPs5Library } from "./ps5LibraryShortcut";
import { readRunningGameCardActions, runningCardStyle } from "./ps5RunningGameCards";
import { ps5RunningGamePageStyle } from "./ps5RunningGamePageStyle";
import { findRunningMenuGame, runningGameMenuStyle, showRunningGameMenu } from "./ps5RunningGameMenu";
import { ps5SelectorSweep } from "./ps5FocusStyle";
import { getSettings } from "./settings";
import { openNativeMediaGallery, openWithEnterSound, playSound, readSteamCurrentUserAvatar, readSteamStatusSnapshot } from "./steam";
import { registerSteamUiDocument } from "./keyboardSkins";
import { openSteamWebWithGlass } from "./steamNewsBack";

const anchorMarker = "data-cgs-ps5-steam-menu-anchor";
const menu = '#MainNavMenuContainer > [role="menu"]';
const nativeEntries = `${menu} > div > [role="menuitem"]`;
const bar = ".cgs-ps5-steam-menu-bar";
const entries = `${bar} > div > [role="menuitem"]`;
const browserEdge = "--cgs-ps5-menu-browser-edge";
const browserAnchor = "data-cgs-ps5-menu-browser";
const nativeGameContentColumn = 2;

const hostStyle = `
  ${runningGameMenuStyle}
  ${runningCardStyle}
  html:has(${bar}[data-open]) #Footer { visibility: hidden !important; }
  html:has(${bar}[data-open]) [${browserAnchor}] {
    bottom: auto !important;
    height: var(${browserEdge}) !important;
  }
  #MainNavMenu-Rest > div:has(> [${anchorMarker}]) {
    background: radial-gradient(ellipse at 50% 44%, rgba(0,0,0,.28), rgba(0,0,0,.66)),
      linear-gradient(to top, rgba(0,0,0,.94), rgba(0,0,0,.38) 31%, transparent 68%) !important;
  }
  @media (prefers-reduced-motion: reduce) {
    #MainNavMenu-Rest > div:has(> [${anchorMarker}]) { transition: none !important; }
  }
  ${bar} {
    display: flex !important;
    flex-flow: row nowrap !important;
    align-items: flex-end !important;
    justify-content: center !important;
    gap: clamp(3px, 1.7vw, 32px) !important;
    position: absolute !important;
    inset: auto 0 0 !important;
    pointer-events: none !important;
    width: auto !important;
    height: auto !important;
    box-sizing: border-box !important;
    padding: 0 2vw clamp(10px, 1.2vw, 20px) !important;
    margin: 0 !important;
    overflow: visible !important;
    background: transparent !important;
    transform: none !important;
    animation: none !important;
    transition: none !important;
  }
  ${bar}[hidden] { display: none !important; }
  ${bar} > div:has(> [role="menuitem"]) {
    flex: 0 1 auto !important;
    min-width: 0 !important;
    width: auto !important;
    padding: 0 !important;
    margin: 0 !important;
    overflow: visible !important;
    background: transparent !important;
  }
  ${entries} {
    position: relative !important;
    display: block !important;
    --cgs-menu-icon-size: clamp(32px, 7.6vw, 60px);
    width: var(--cgs-menu-icon-size) !important;
    height: var(--cgs-menu-icon-size) !important;
    min-height: var(--cgs-menu-icon-size) !important;
    max-height: none !important;
    box-sizing: border-box !important;
    padding: 0 !important;
    margin: 0 !important;
    border: 0 !important;
    border-radius: 50% !important;
    background: transparent !important;
    color: #fff !important;
    box-shadow: none !important;
    outline: none !important;
    transform: none !important;
    animation: none !important;
    transition: none !important;
    overflow: visible !important;
    cursor: pointer !important;
  }
  ${bar}[data-open] [role="menuitem"] { pointer-events: auto; }
  ${entries}::before { content: none !important; }
  ${ps5SelectorSweep(
    `:root:not(:has(.dht-root[data-motion="false"])) ${entries}[data-selected]:not([data-running-game])`,
    "::before",
    "transparent 15%, rgba(106,159,250,.54) 50%, transparent 85%",
  )}
  ${entries} > :not(:has(> svg)):not(.cgs-ps5-steam-avatar):not(.cgs-ps5-steam-game-icon) { display: none !important; }
  ${entries} > .cgs-ps5-steam-game-icon {
    position: absolute; inset: 50% auto auto 50%; transform: translate(-50%, -50%);
    width: 70%; aspect-ratio: 1; overflow: hidden; border-radius: 8px;
  }
  ${entries}[data-running-game] > span { transition: transform 140ms ease; }
  ${entries}[data-running-game][data-selected] > span { transform: translate(-50%, -50%) scale(1.12) !important; }
  :root:has(.dht-root[data-motion="false"]) ${entries}[data-running-game] > span { transition: none; }
  @media (prefers-reduced-motion: reduce) {
    ${entries}[data-running-game] > span { transition: none; }
  }
  ${entries} .cgs-ps5-steam-game-icon img { display: block; width: 100%; height: 100%; object-fit: cover; }
  ${entries} > .cgs-ps5-steam-avatar { position: absolute !important; inset: 50% auto auto 50% !important; transform: translate(-50%, -50%) !important; display: block !important; width: 38px !important; height: 38px !important; }
  ${entries} .cgs-ps5-steam-avatar { position: relative; border-radius: 50%; overflow: visible; }
  ${entries} .cgs-ps5-steam-avatar img { display: block; width: 100%; height: 100%; object-fit: cover; border: 2px solid rgba(255,255,255,.82); border-radius: 50%; box-sizing: border-box; }
  ${entries} .cgs-ps5-steam-avatar > svg { display: block; width: 100% !important; height: 100% !important; padding: 5px; border: 2px solid rgba(255,255,255,.82); border-radius: 50%; box-sizing: border-box; }
  ${entries} .cgs-ps5-steam-avatar i { position: absolute; right: -1px; bottom: -1px; width: 11px; height: 11px; border: 2px solid #151a25; border-radius: 50%; background: var(--cgs-presence); box-sizing: content-box; }
  ${entries} .cgs-ps5-steam-notification-dot { display: none; position: absolute; right: -2px; top: -1px; width: 9px; height: 9px; border: 2px solid #151a25; border-radius: 50%; background: #ff476f; box-sizing: content-box; }
  ${entries} .cgs-ps5-steam-notification-dot[data-visible] { display: block; }
  ${entries} > :has(> svg) {
    position: absolute !important;
    inset: 50% auto auto 50% !important;
    transform: translate(-50%, -50%) !important;
    width: clamp(19px, 3.2vw, 32px) !important;
    height: auto !important;
    padding: 0 !important;
    margin: 0 !important;
    color: inherit !important;
  }
  ${entries} svg {
    display: block;
    width: 100% !important;
    height: auto !important;
    color: inherit !important;
  }
  ${entries} svg [fill]:not([fill="none"]) { fill: currentColor !important; }
  ${entries}[data-selected]:not([data-running-game]) {
    background: #f8f9fc !important;
    color: #12151b !important;
    box-shadow: 0 0 0 2px #15171c, 0 0 0 3px #ffffffb3 !important;
  }
  ${entries}[data-selected]::after {
    content: attr(aria-label) !important;
    display: block !important;
    position: absolute !important;
    inset: auto auto calc(100% + 13px) 50% !important;
    transform: translateX(-50%) !important;
    background: transparent !important;
    color: #fff !important;
    opacity: 1 !important;
    width: max-content !important;
    max-width: 24vw !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    white-space: nowrap !important;
    font-size: clamp(12px, 1.35vw, 20px) !important;
    line-height: 1.3 !important;
    pointer-events: none !important;
  }
`;

type BrowserView = {
  SetBounds: (x: number, y: number, width: number, height: number) => void;
  GetBounds: () => { x: number; y: number; width: number; height: number };
};

type Fiber = {
  key?: string;
  return?: Fiber;
  memoizedState?: {
    memoizedState?: { m_viewWindow?: Window; GetBrowserView?: () => BrowserView };
    next?: Fiber["memoizedState"];
  };
};

// Steam renders this menu into a separate BrowserView. Its owner carries the
// popup document, while the anchor in the main window controls its bounds.
function getNativeMenu(anchor: Element) {
  const key = Object.keys(anchor).find((name) => name.startsWith("__reactFiber$"));
  if (!key) return undefined;
  let fiber = (anchor as unknown as Record<string, Fiber>)[key];
  for (let depth = 0; fiber && depth < 10; depth++, fiber = fiber.return!) {
    for (let hook = fiber.memoizedState, count = 0; hook && count < 32; hook = hook.next, count++) {
      const owner = hook.memoizedState;
      const doc = owner?.m_viewWindow?.document;
      const view = owner?.GetBrowserView?.();
      if (doc?.querySelector(menu) && view) return { doc, view };
    }
  }
  return undefined;
}

function hasNativeMenuKey(source: Element, entryKey: string) {
  const key = Object.keys(source).find((name) => name.startsWith("__reactFiber$"));
  if (!key) return false;
  let fiber = (source as unknown as Record<string, Fiber>)[key];
  for (let depth = 0; fiber && depth < 12; depth++, fiber = fiber.return!) {
    if (fiber.key === entryKey) return true;
  }
  return false;
}

function moveNativeMenuOffscreen(view: BrowserView, anchor: Element) {
  const setBounds = view.SetBounds;
  let bounds = view.GetBounds();
  if (!bounds.width || !bounds.height) {
    const { x, y, width, height } = anchor.getBoundingClientRect();
    bounds = { x, y, width, height };
  }
  let visible = false;
  const relocate = (x: number, y: number, width: number, height: number) => {
    bounds = { x, y, width, height };
    setBounds.call(view, visible ? x : -Math.max(1, width) - 1, y, Math.max(1, width), Math.max(1, height));
  };
  view.SetBounds = relocate;
  relocate(bounds.x, bounds.y, bounds.width, bounds.height);
  return {
    setVisible(next: boolean) {
      visible = next;
      relocate(bounds.x, bounds.y, bounds.width, bounds.height);
    },
    restore() {
      if (view.SetBounds !== relocate) return;
      view.SetBounds = setBounds;
      setBounds.call(view, bounds.x, bounds.y, bounds.width, bounds.height);
    },
  };
}

function renderBar(popup: Document, backdrop: HTMLElement, menuStore: {
  GetOpenSideMenu(): number;
  CloseSideMenus(): void;
  OnMenuDeactivated?(menu: number): void;
  MainMenuStore?: {
    GetFocusedApp(): { appid: number } | undefined;
    SetFocusedApp(app: NonNullable<ReturnType<typeof findRunningMenuGame>>): void;
    GetFocusedColumn(): number;
  };
}, setNativeContentVisible: (visible: boolean) => void, openLibrary: () => void) {
  const host = backdrop.ownerDocument;
  const appWindow = window;
  const isOpen = () => menuStore.GetOpenSideMenu() === 1;
  const submenuSelector = ":scope > [data-cgs-ps5-steam-submenu]";
  const submenuOpen = () => !!backdrop.querySelector(submenuSelector);
  let closeRunningMenu: (() => void) | undefined;
  let submenuBackUntil = 0;
  let submenuOpening = false;
  let submenuOpeningTimer: ReturnType<typeof setTimeout> | undefined;
  const deactivate = menuStore.OnMenuDeactivated;
  const onDeactivate = function (this: typeof menuStore, menu: number) {
    // Escape can also deactivate Steam's navigation tree. During submenu Back,
    // retain the bar while Steam settles that focus change.
    if (menu === 1 && isOpen() && (submenuOpen() || performance.now() < submenuBackUntil)) return;
    deactivate?.call(this, menu);
  };
  if (deactivate) menuStore.OnMenuDeactivated = onDeactivate;
  const row = host.createElement("div");
  row.className = "cgs-ps5-steam-menu-bar";
  row.setAttribute("role", "menu");
  row.setAttribute("aria-label", popup.querySelector(menu)?.getAttribute("aria-label") ?? "Steam");
  const cards = host.createElement("section");
  cards.className = "cgs-ps5-running-cards";
  cards.hidden = true;
  const cardsList = host.createElement("div");
  cards.append(cardsList);
  backdrop.append(row, cards);

  const browserClass = mainBrowserClasses?.Browser?.split(" ")[0];
  let browserAnchorElement: Element | undefined;
  const releaseBrowser = () => {
    browserAnchorElement?.removeAttribute(browserAnchor);
    browserAnchorElement = undefined;
    host.documentElement.style.removeProperty(browserEdge);
  };
  const updateBrowserRoom = () => {
    if (!isOpen() || showingNativeContent || !browserClass) {
      if (browserAnchorElement) releaseBrowser();
      return;
    }
    const next = Array.from(host.getElementsByClassName(browserClass)).find(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    if (!next) {
      if (browserAnchorElement) releaseBrowser();
      return;
    }
    if (browserAnchorElement !== next) {
      releaseBrowser();
      browserAnchorElement = next;
      next.setAttribute(browserAnchor, "");
    }
    // Steam paints the embedded browser on a separate surface above this DOM.
    // Keep its actual viewport clear of the menu, including labels and panels.
    const panel = backdrop.querySelector(`${submenuSelector} [role="dialog"]`);
    const menuTop = row.getBoundingClientRect().top - 44;
    const panelTop = panel?.getBoundingClientRect().top ?? (cards.hidden ? menuTop : cards.getBoundingClientRect().top - 8);
    const browserTop = next.getBoundingClientRect().top;
    const height = Math.max(1, Math.floor(Math.min(menuTop, panelTop) - browserTop));
    host.documentElement.style.setProperty(browserEdge, `${height}px`);
  };

  type Item = { button: HTMLButtonElement; source?: HTMLElement; action?: "notifications" | "profile" | "power" | "downloads" | "media" | "store" | "library" };
  let sources: HTMLElement[] = [];
  let sourceImages: string[] = [];
  let items: Item[] = [];
  let buttons: HTMLButtonElement[] = [];
  let selected = 0;
  let activeCard = -1;
  let cardActions: ReturnType<typeof readRunningGameCardActions> = [];
  let cardButtons: HTMLButtonElement[] = [];
  let showingNativeContent = false;
  const nativeMenu = menuStore.MainMenuStore;
  let lastCardInput: { btn: Btn; time: number } | undefined;

  const focusCard = (index: number) => {
    activeCard = index < 0 ? -1 : Math.max(0, Math.min(index, cardButtons.length - 1));
    cardButtons.forEach((button, i) => {
      button.toggleAttribute("data-selected", i === activeCard);
      button.tabIndex = i === activeCard ? 0 : -1;
    });
  };

  const syncCards = () => {
    const item = items[selected];
    const source = item?.source;
    const gameIcon = source?.querySelector("img");
    const game = item?.button.hasAttribute("data-running-game") && gameIcon
      ? findRunningMenuGame(item.button.getAttribute("aria-label") ?? "", gameIcon.src)
      : undefined;
    const available = isOpen() && !submenuOpen() && !showingNativeContent && game && nativeMenu;
    if (available && nativeMenu.GetFocusedApp()?.appid !== game.appid) nativeMenu.SetFocusedApp(game);
    const actions = available ? readRunningGameCardActions(popup, game.appid) : [];
    cards.hidden = actions.length === 0;
    if (actions.length === cardActions.length &&
        actions.every((action, index) => action.source === cardActions[index].source && action.title === cardActions[index].title)) return;
    cardActions = actions;
    cards.setAttribute("aria-label", game?.display_name ?? "");
    cardButtons = actions.map((action, index) => {
      const button = host.createElement("button");
      button.type = "button";
      const symbol = host.createElement("b");
      symbol.setAttribute("aria-hidden", "true");
      symbol.textContent = action.symbol;
      const title = host.createElement("span");
      title.textContent = action.title;
      button.append(symbol, title);
      button.addEventListener("pointerenter", () => focusCard(index));
      button.addEventListener("focus", () => focusCard(index));
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        if (!isOpen() || submenuOpen() || !nativeMenu || !action.source.isConnected ||
            nativeMenu.GetFocusedApp()?.appid !== game?.appid) return;
        openWithEnterSound(() => action.source.click());
        if (isOpen() && nativeMenu.GetFocusedColumn() === nativeGameContentColumn) {
          showingNativeContent = true;
          setNativeContentVisible(true);
          sync();
        }
      });
      return button;
    });
    cardsList.replaceChildren(...cardButtons);
    focusCard(activeCard);
  };

  const select = (index: number) => {
    selected = Math.max(0, Math.min(index, buttons.length - 1));
    buttons.forEach((button, i) => {
      button.tabIndex = i === selected && row.hasAttribute("data-open") ? 0 : -1;
      button.toggleAttribute("data-selected", i === selected);
    });
    focusCard(-1);
    syncCards();
  };

  const sync = () => {
    const open = isOpen();
    const wasOpen = row.hasAttribute("data-open");
    if (showingNativeContent && (!open || nativeMenu?.GetFocusedColumn() !== nativeGameContentColumn)) {
      showingNativeContent = false;
      setNativeContentVisible(false);
    }
    if (!open) closeRunningMenu?.();
    const showBar = open && !showingNativeContent;
    row.toggleAttribute("data-open", showBar);
    row.hidden = showingNativeContent;
    const submenu = submenuOpen();
    if (!open || submenu) {
      clearTimeout(submenuOpeningTimer);
      submenuOpening = false;
    }
    row.inert = !showBar || submenu;
    if (!open && wasOpen) appWindow.dispatchEvent(new Event("cgs-ps5-steam-side-menu-close"));
    if (showBar && !wasOpen) {
      const initial = items.findIndex((item) => item.source === popup.activeElement);
      select(initial < 0 ? selected : initial);
    }
    syncCards();
    updateBrowserRoom();
  };

  const openSideMenu = (kind: "notifications" | "profile" | "power" | "downloads", button: HTMLButtonElement) => {
    if (!isOpen() || submenuOpening || submenuOpen()) return;
    submenuOpening = true;
    // Release the guard when React mounts the submenu, or if no panel is available.
    submenuOpeningTimer = setTimeout(() => { submenuOpening = false; }, 500);
    select(buttons.indexOf(button));
    const rect = button.getBoundingClientRect();
    appWindow.dispatchEvent(new CustomEvent("cgs-ps5-steam-side-menu", {
      detail: { kind, container: backdrop, rect },
    }));
  };
  const activate = (item: Item | undefined) => {
    if (!item) return;
    const { action, button, source } = item;
    if (button.hasAttribute("data-running-game")) {
      const game = findRunningMenuGame(button.getAttribute("aria-label") ?? "", source?.querySelector("img")?.src ?? "");
      if (game) {
        select(buttons.indexOf(button));
        openWithEnterSound(() => {
          closeRunningMenu = showRunningGameMenu(game, button, backdrop, () => menuStore.CloseSideMenus(), () => {
            closeRunningMenu = undefined;
          });
        });
        sync();
        return;
      }
    }
    if (action === "media" || action === "store" || action === "library") {
      openWithEnterSound(() => {
        menuStore.CloseSideMenus();
        if (action === "library") openLibrary();
        else if (action === "media") openNativeMediaGallery();
        else openSteamWebWithGlass("https://store.steampowered.com/");
      });
    } else if (action) openWithEnterSound(() => openSideMenu(action, button));
    else if (source) openWithEnterSound(() => source.click());
  };

  const makeButton = (label: string, action: Item["action"], source?: HTMLElement): Item => {
    const wrapper = host.createElement("div");
    const button = host.createElement("button");
    button.type = "button";
    button.setAttribute("role", "menuitem");
    button.setAttribute("aria-label", label);
    if (action === "notifications") {
      button.innerHTML = '<span aria-hidden="true"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 22a2.25 2.25 0 0 0 2.23-2h-4.46A2.25 2.25 0 0 0 12 22Zm7-5-1.7-2.05V10a5.3 5.3 0 0 0-4.3-5.2V4a1 1 0 1 0-2 0v.8A5.3 5.3 0 0 0 6.7 10v4.95L5 17v1h14v-1Z"/></svg><i class="cgs-ps5-steam-notification-dot"></i></span>';
    } else if (action === "downloads" && source) {
      const svg = source.querySelector("svg");
      if (svg) { const icon = host.createElement("span"); icon.append(host.importNode(svg, true)); button.append(icon); }
    } else if (action === "profile") {
      const snapshot = readSteamStatusSnapshot();
      const avatar = snapshot.avatar ? `<img alt="" src="${snapshot.avatar.replace(/"/g, "&quot;")}">` : '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4Zm0 2c-4 0-7.2 2.1-7.2 4.7V21h14.4v-2.3C19.2 16.1 16 14 12 14Z"/></svg>';
      const state = snapshot.personaState;
      const color = state === 0 ? "#8a93a2" : state === 2 ? "#ee5963" : state === 3 ? "#f4c65e" : state === 7 ? "#9ca3af" : "#56d17d";
      button.innerHTML = `<span class="cgs-ps5-steam-avatar">${avatar}<i style="--cgs-presence:${color}"></i></span>`;
    } else if (action === "power") {
      const sourceSvg = source?.querySelector("svg");
      if (sourceSvg) {
        const icon = host.createElement("span");
        icon.append(host.importNode(sourceSvg, true));
        button.append(icon);
      }
    } else if (source) {
      const svg = source.querySelector("svg");
      const imageUrl = source.querySelector("img")?.src;
      const icon = host.createElement("span");
      if (imageUrl) {
        button.setAttribute("data-running-game", "");
        const image = host.createElement("img");
        image.alt = "";
        image.draggable = false;
        image.addEventListener("error", () => {
          icon.classList.remove("cgs-ps5-steam-game-icon");
          icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="4"/><path d="M9 9v6m-3-3h6m4-1h2m-1 3h2"/></svg>';
        }, { once: true });
        image.src = imageUrl;
        icon.className = "cgs-ps5-steam-game-icon";
        icon.append(image);
        button.append(icon);
      } else if (svg) {
        icon.append(host.importNode(svg, true));
        button.append(icon);
      }
    }
    const index = items.length;
    const item = { button, source, action };
    button.addEventListener("pointerenter", () => select(index));
    button.addEventListener("focus", () => select(index));
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      if (!isOpen() || submenuOpen()) return;
      activate(item);
    });
    wrapper.append(button);
    return item;
  };

  const rebuild = () => {
    const next = Array.from(popup.querySelectorAll<HTMLElement>(nativeEntries));
    const images = next.map((source) => source.querySelector("img")?.src ?? "");
    if (next.length && sources.length === next.length &&
        next.every((source, i) => sources[i] === source && sourceImages[i] === images[i] &&
          items.some((entry) => entry.source === source))) return;
    const previousItem = items[selected];
    sources = next;
    sourceImages = images;
    items = [];
    const powerIndex = sources.findIndex((source, index) => !sourceImages[index] && /power|energia|ligar|desligar|shutdown/i.test(`${source.getAttribute("aria-label")} ${source.textContent}`));
    const nativeOrder = sources.map((_, index) => index);
    const running = nativeOrder.filter((index) => sourceImages[index]);
    const ordered = nativeOrder.filter((index) => !sourceImages[index]);
    const home = ordered.findIndex((index) => /^(?:home|in[ií]cio)$/i.test(sources[index].getAttribute("aria-label")?.trim() ?? ""));
    if (running.length) ordered.splice(home < 0 ? Math.min(1, ordered.length) : home + 1, 0, ...running);

    ordered.forEach((index) => {
      const source = sources[index];
      if (sourceImages[index]) {
        items.push(makeButton(source.getAttribute("aria-label") ?? source.textContent?.trim() ?? "", undefined, source));
        return;
      }
      const label = `${source.getAttribute("aria-label")} ${source.textContent}`;
      const isMedia = /media|screenshots?|captur|m[ií]dias/i.test(label);
      if (/download|transferências|downloads/i.test(label)) items.push(makeButton(source.getAttribute("aria-label") ?? "Downloads", "downloads", source));
      if (index === powerIndex) {
        items.push(makeButton("Notificações", "notifications"));
        items.push(makeButton("Perfil", "profile"));
        items.push(makeButton("Energia", "power", source));
      }
      if (index !== powerIndex && !/download|transferências|downloads/i.test(label) && isMedia) {
        items.push(makeButton(source.getAttribute("aria-label") ?? source.textContent?.trim() ?? "Mídias", "media", source));
      } else if (index !== powerIndex && !/download|transferências|downloads/i.test(label)) {
        const itemLabel = source.getAttribute("aria-label") ?? source.textContent?.trim() ?? "";
        const action = hasNativeMenuKey(source, "library") ? "library" : /\b(?:loja|store)\b/i.test(label) ? "store" : undefined;
        items.push(makeButton(itemLabel, action, source));
      }
    });
    buttons = items.map((item) => item.button);
    row.replaceChildren(...buttons.map((button) => button.parentElement!));
    const previousIndex = previousItem
      ? items.findIndex((item) => previousItem.source ? item.source === previousItem.source : item.action === previousItem.action)
      : -1;
    select(previousIndex < 0 ? selected : previousIndex);
  };

  const stopPointerBubble = (event: Event) => event.stopPropagation();
  for (const type of ["mousedown", "touchstart", "pointerdown"]) {
    row.addEventListener(type, stopPointerBubble);
    cards.addEventListener(type, stopPointerBubble);
  }

  const keys: Record<string, Btn> = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    Enter: "a", " ": "a", Escape: "b", Backspace: "b",
  };
  const directions: Record<number, Btn> = {
    [GamepadButton.DIR_UP]: "up", [GamepadButton.DIR_DOWN]: "down",
    [GamepadButton.DIR_LEFT]: "left", [GamepadButton.DIR_RIGHT]: "right",
  };
  const actions: Record<string, Btn> = {
    vgp_onok: "a", vgp_oncancel: "b",
    vgp_onsecondaryaction: "x", vgp_onoptions: "y",
  };
  const handle = (event: Event, btn?: Btn) => {
    if (!btn || !isOpen() || !buttons.length) return;
    const now = performance.now();
    const duplicateCardInput = lastCardInput?.btn === btn && now - lastCardInput.time < 80;
    if (showingNativeContent && !duplicateCardInput) return;
    const submenu = submenuOpen();
    const cardsActive = !submenu && !cards.hidden && activeCard >= 0;
    const enterCards = !submenu && !cards.hidden && btn === "up";
    if (!submenu && !cardsActive && !enterCards && !duplicateCardInput &&
        (btn === "up" || btn === "down" || btn === "x" || btn === "y")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const pad = event as CustomEvent<{ is_repeat?: boolean }>;
    const keyboard = event.type === "keydown";
    const repeat = keyboard ? (event as KeyboardEvent).repeat : !!pad.detail?.is_repeat;
    if (submenuOpening && !submenu) return;
    if (repeat && (btn === "a" || btn === "b")) return;
    if (submenu) {
      if (btn === "b") submenuBackUntil = performance.now() + 250;
      dispatchModalInput({ btn, repeat });
      return;
    }
    if (duplicateCardInput) return;
    if (cardsActive || enterCards) {
      lastCardInput = { btn, time: now };
      if (btn === "left" || btn === "right") focusCard(Math.max(0, activeCard + (btn === "left" ? -1 : 1)));
      else if (btn === "up") focusCard(Math.max(0, activeCard));
      else if (btn === "down" || btn === "b") {
        if (btn === "b") { submenuBackUntil = now + 250; playSound("back"); }
        focusCard(-1);
        buttons[selected]?.focus({ preventScroll: true });
      } else if (btn === "a") cardButtons[activeCard]?.click();
      if (activeCard >= 0) cardButtons[activeCard]?.focus({ preventScroll: true });
      return;
    }
    if (btn === "b") menuStore.CloseSideMenus();
    else if (btn === "a") activate(items[selected]);
    else {
      select(selected + (btn === "right" ? 1 : -1));
      if (row.contains(host.activeElement)) buttons[selected]?.focus({ preventScroll: true });
    }
  };
  const keydown = (event: KeyboardEvent) => {
    // Steam marks keys it has already translated to logical gamepad events.
    if (event.defaultPrevented) return;
    if (!event.altKey && !event.ctrlKey && !event.metaKey) handle(event, keys[event.key]);
  };
  const gamepadAction = (event: Event) => {
    const btn = event.type === "vgp_ondirection"
      ? directions[(event as CustomEvent<{ button: number }>).detail?.button]
      : actions[event.type];
    handle(event, btn);
  };
  const gamepadEvents = ["vgp_ondirection", ...Object.keys(actions)];
  const docs = [...new Set([host, popup])];
  const keyTargets = docs.map(doc => doc.defaultView ?? doc);
  for (const target of keyTargets) target.addEventListener("keydown", keydown as EventListener, true);
  for (const doc of docs) {
    for (const type of gamepadEvents) doc.addEventListener(type, gamepadAction, true);
  }

  const backdropObserver = new MutationObserver(sync);
  backdropObserver.observe(backdrop, { childList: true, attributes: true, attributeFilter: ["class", "style"] });
  const browserRoomTimer = host.defaultView?.setInterval(() => {
    if (showingNativeContent) sync();
    else updateBrowserRoom();
  }, 125);
  const menuObserver = new MutationObserver(() => { rebuild(); sync(); });
  menuObserver.observe(popup.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-label", "src"] });
  rebuild();
  sync();
  const refreshProfileButton = async () => {
    const snapshot = readSteamStatusSnapshot();
    const notificationDot = items.find((item) => item.action === "notifications")?.button.querySelector<HTMLElement>(".cgs-ps5-steam-notification-dot");
    notificationDot?.toggleAttribute("data-visible", (snapshot.notifications ?? 0) > 0);
    const profileButton = items.find((item) => item.action === "profile")?.button;
    if (!profileButton) return;
    const state = snapshot.personaState;
    const color = state === 0 ? "#8a93a2" : state === 2 ? "#ee5963" : state === 3 ? "#f4c65e" : state === 7 ? "#9ca3af" : "#56d17d";
    const dot = profileButton.querySelector<HTMLElement>(".cgs-ps5-steam-avatar i");
    if (dot) dot.style.setProperty("--cgs-presence", color);
    const avatar = snapshot.avatar ?? await readSteamCurrentUserAvatar();
    const img = profileButton.querySelector("img");
    if (avatar && img?.src !== avatar) {
      const next = host.createElement("img");
      next.alt = "";
      next.src = avatar;
      const avatarWrap = profileButton.querySelector(".cgs-ps5-steam-avatar");
      const dot = avatarWrap?.querySelector("i");
      if (avatarWrap) avatarWrap.replaceChildren(next, ...(dot ? [dot] : []));
    }
  };
  void refreshProfileButton();
  const avatarRefresh = host.defaultView?.setInterval(() => { void refreshProfileButton(); }, 5000);
  return () => {
    closeRunningMenu?.();
    clearTimeout(submenuOpeningTimer);
    if (browserRoomTimer !== undefined) host.defaultView?.clearInterval(browserRoomTimer);
    releaseBrowser();
    if (menuStore.OnMenuDeactivated === onDeactivate) menuStore.OnMenuDeactivated = deactivate;
    backdropObserver.disconnect();
    menuObserver.disconnect();
    for (const target of keyTargets) target.removeEventListener("keydown", keydown as EventListener, true);
    for (const doc of docs) {
      for (const type of gamepadEvents) doc.removeEventListener(type, gamepadAction, true);
    }
    if (avatarRefresh) host.defaultView?.clearInterval(avatarRefresh);
    row.remove();
    cards.remove();
  };
}

export function startPs5SteamMenu(showThemedHome: () => void) {
  let host: Document | undefined;
  let popup: Document | undefined;
  let anchor: Element | undefined;
  let style: HTMLStyleElement | undefined;
  let popupStyle: HTMLStyleElement | undefined;
  let restoreBounds: (() => void) | undefined;
  let unbind: (() => void) | undefined;
  const reset = () => {
    anchor?.removeAttribute(anchorMarker);
    unbind?.();
    style?.remove();
    popupStyle?.remove();
    restoreBounds?.();
    anchor = host = popup = style = popupStyle = unbind = restoreBounds = undefined;
  };

  const update = () => {
    const settings = getSettings();
    if (!settings.enabled || settings.theme !== "ps5") {
      if (host) reset();
      return;
    }
    const instance = (globalThis as any).SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance;
    const doc: Document | undefined = instance?.BrowserWindow?.document ?? instance?.m_BrowserWindow?.document;
    const anchorClass = gamepadUIClasses?.MainNavMenuAnchor?.split(" ")[0];
    const rest = doc?.getElementById("MainNavMenu-Rest");
    const nextAnchor = (anchorClass && rest?.getElementsByClassName(anchorClass)[0]) || rest?.firstElementChild?.firstElementChild;
    if (nextAnchor !== anchor || host !== doc || (popup && !popup.querySelector(menu))) reset();
    if (!doc || !nextAnchor) return;
    if (!popup) {
      const native = getNativeMenu(nextAnchor);
      const nextPopup = native?.doc;
      const backdrop = nextAnchor.parentElement;
      if (!native || !nextPopup?.querySelector(nativeEntries) || !backdrop) return;
      host = doc;
      anchor = nextAnchor;
      popup = nextPopup;
      style = doc.createElement("style");
      style.textContent = hostStyle;
      doc.head.append(style);
      // The native menu lives in its own BrowserView. Keep its entries available
      // for navigation and activation while the custom bar owns the visuals.
      popupStyle = nextPopup.createElement("style");
      popupStyle.textContent = `
        html { background: transparent !important; }
        body { background: transparent !important; }
        body:not([data-cgs-native-game-content]) { opacity: 0 !important; }
        ${ps5RunningGamePageStyle}
      `;
      nextPopup.head.append(popupStyle);
      const placement = moveNativeMenuOffscreen(native.view, nextAnchor);
      const unregisterSteamDocument = registerSteamUiDocument(nextPopup);
      unbind = renderBar(nextPopup, backdrop, instance.MenuStore, (visible) => {
        nextPopup.body.toggleAttribute("data-cgs-native-game-content", visible);
        placement.setVisible(visible);
      }, () => {
        showThemedHome();
        const path = instance.m_history?.location?.pathname;
        if (path !== "/library/home" && path !== "/") instance.m_Navigator.Home();
        requestPs5Library();
      });
      restoreBounds = () => {
        nextPopup.body.removeAttribute("data-cgs-native-game-content");
        nextPopup.body.removeAttribute("data-cgs-native-game-motion");
        unregisterSteamDocument();
        placement.restore();
      };
      anchor.setAttribute(anchorMarker, "");
    }
    popup.body.toggleAttribute("data-cgs-native-game-motion", settings.animations);
  };

  const timer = window.setInterval(update, 125);
  update();
  return () => { window.clearInterval(timer); reset(); };
}

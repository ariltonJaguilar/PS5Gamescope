import { pushModalInput } from "./input";
import { openNativeGamePage } from "./library";
import { ps5SelectorSweep } from "./ps5FocusStyle";
import { openWithEnterSound, playDialogOpenSound, playDialogSound, playSound, resumeSteamGame } from "./steam";

type RunningGame = { appid: number; gameid: string; display_name: string };
type Option = { label: string; run: () => void; opensConfirmation?: boolean };

function runningGames(): RunningGame[] {
  return (window.SteamUIStore as any)?.RunningApps ?? [];
}

export function findRunningMenuGame(label: string, imageUrl: string): RunningGame | undefined {
  const appid = Number(imageUrl.match(/\/assets\/(\d+)\//)?.[1]);
  const games = runningGames();
  if (appid) {
    const game = games.find((app) => app.appid === appid);
    if (game) return game;
  }
  const named = games.filter((app) => app.display_name === label);
  return named.length === 1 ? named[0] : undefined;
}

const surface = ".cgs-ps5-running-game-panel";
export const runningGameMenuStyle = `
  [data-cgs-ps5-steam-submenu="running-game"] {
    position:absolute; inset:0; z-index:2147483000; pointer-events:auto;
  }
  ${surface} {
    position:absolute; box-sizing:border-box; width:min(320px,calc(100vw - 24px));
    padding:12px; border:1px solid #ffffff44; border-radius:16px;
    background:linear-gradient(145deg,rgba(119,132,164,.97),rgba(39,57,96,.98));
    backdrop-filter:blur(24px) saturate(1.22); box-shadow:0 18px 45px #030817aa;
    color:#fff; transform:translate(-50%,-100%);
  }
  ${surface} h2 { margin:3px 10px 9px; font-size:18px; font-weight:650; }
  ${surface} p { margin:4px 10px 12px; font-size:14px; line-height:1.4; }
  ${surface} button {
    display:block; width:100%; min-height:42px; box-sizing:border-box;
    border:1px solid transparent; border-radius:8px; background:transparent;
    color:inherit; padding:8px 12px; text-align:left; font:inherit; cursor:pointer;
  }
  ${surface} button[data-selected="true"] {
    border-color:#fff; background:#ffffff28; box-shadow:0 0 12px #b7d8ff44;
  }
  ${ps5SelectorSweep(`:root:not(:has(.dht-root[data-motion="false"])) ${surface} button[data-selected="true"]`)}
`;

export function showRunningGameMenu(
  game: RunningGame,
  anchor: HTMLButtonElement,
  backdrop: HTMLElement,
  closeMainMenu: () => void,
  onClose: () => void,
) {
  const doc = backdrop.ownerDocument;
  const locale = doc.documentElement.lang.toLowerCase();
  const pt = locale.startsWith("pt") || (!locale && navigator.language.toLowerCase().startsWith("pt"));
  const store = window.SteamUIStore as any;
  const instance = store?.WindowStore?.GamepadUIMainWindowInstance;
  const route = instance?.m_history?.location?.pathname ?? "";
  const currentGame = /^(?:\/routes)?\/apprunning\/?$/.test(route) && store.MainRunningAppID === game.appid;
  const layer = doc.createElement("div");
  layer.dataset.cgsPs5SteamSubmenu = "running-game";
  const panel = doc.createElement("section");
  panel.className = "cgs-ps5-running-game-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", game.display_name);
  panel.setAttribute("aria-modal", "true");
  layer.append(panel);

  const rect = anchor.getBoundingClientRect();
  const base = backdrop.getBoundingClientRect();
  const halfWidth = Math.min(160, (base.width - 24) / 2);
  panel.style.left = `${Math.max(halfWidth + 12, Math.min(base.width - halfWidth - 12, rect.left - base.left + rect.width / 2))}px`;
  panel.style.top = `${rect.top - base.top - 42}px`;

  let selected = 0;
  let confirming = false;
  let closed = false;
  let choices: Option[] = [];
  let buttons: HTMLButtonElement[] = [];
  // Opening with Confirm can also produce a second logical Confirm event.
  let lastPress = { btn: "a", time: performance.now() };

  const finish = (action: () => void) => {
    confirming = false;
    close();
    closeMainMenu();
    action();
  };

  const menuOptions: Option[] = [
    ...(!currentGame ? [{ label: pt ? "Voltar para o jogo" : "Return to game", run: () => finish(() => { resumeSteamGame(game.appid, game.gameid); }) }] : []),
    { label: pt ? "Ver detalhes" : "View details", run: () => finish(() => openNativeGamePage(game)) },
    { label: pt ? "Fechar jogo" : "Close game", opensConfirmation: true, run: () => render(true) },
  ];

  function select(index: number) {
    selected = (index + choices.length) % choices.length;
    buttons.forEach((button, i) => { button.dataset.selected = String(i === selected); });
  }

  function choose(index: number) {
    if (!choices[index]) return;
    if (confirming) playDialogSound(index === 0 ? "cancel" : "confirm");
    else if (!choices[index].opensConfirmation) {
      openWithEnterSound(choices[index].run);
      return;
    }
    choices[index].run();
  }

  function render(confirm: boolean) {
    confirming = confirm;
    panel.replaceChildren();
    const title = doc.createElement("h2");
    title.textContent = confirm ? (pt ? "Fechar jogo?" : "Close game?") : game.display_name;
    panel.append(title);
    if (confirm) {
      playDialogOpenSound();
      const warning = doc.createElement("p");
      warning.textContent = pt ? "O progresso não salvo será perdido." : "Unsaved progress will be lost.";
      panel.append(warning);
    }
    choices = confirm ? [
      { label: pt ? "Cancelar" : "Cancel", run: () => render(false) },
      { label: pt ? "Fechar jogo" : "Close game", run: () => finish(() => {
        if (runningGames().some((app) => app.appid === game.appid && app.gameid === game.gameid)) {
          (globalThis as any).SteamClient.Apps.TerminateApp(game.gameid, false);
        }
      }) },
    ] : menuOptions;
    buttons = choices.map((option, index) => {
      const button = doc.createElement("button");
      button.type = "button";
      button.textContent = option.label;
      button.addEventListener("pointerenter", () => select(index));
      button.addEventListener("focus", () => select(index));
      button.addEventListener("click", () => choose(index));
      panel.append(button);
      return button;
    });
    select(0);
  }

  const pop = pushModalInput(({ btn, repeat }) => {
    if (repeat) return true;
    const now = performance.now();
    if (lastPress.btn === btn && now - lastPress.time < 80) return true;
    lastPress = { btn, time: now };
    if (btn === "up" || btn === "down") select(selected + (btn === "down" ? 1 : -1));
    else if (btn === "a") choose(selected);
    else if (btn === "b" || btn === "left") {
      if (confirming) {
        playDialogSound("dismiss");
        render(false);
      }
      else { playSound("back"); close(); }
    }
    return true;
  });

  function close() {
    if (closed) return;
    closed = true;
    if (confirming) playDialogSound("dismiss");
    pop();
    layer.remove();
    onClose();
  }

  layer.addEventListener("click", (event) => { if (event.target === layer) close(); });
  render(false);
  backdrop.append(layer);
  playSound("menu");
  return close;
}

import { ps5SelectorSweep } from "./ps5FocusStyle";
import { ps5CardBlur, ps5CardGlass, ps5CardGlassFocused } from "./themes/ps5Styles";

const presentations = {
  "controller-settings": { symbol: "✛" },
  achievements: { symbol: "★" },
  guides: { symbol: "☰" },
  notes: { symbol: "✎" },
  recording: { symbol: "▶" },
};

type Action = { source: HTMLElement; title: string; symbol: string };
type ActionFiber = {
  return?: ActionFiber;
  key?: string;
  memoizedProps?: { app?: { appid: number }; disabled?: boolean };
};

export function readRunningGameCardActions(popup: Document, appid: number) {
  const actions: Action[] = [];
  for (const source of popup.querySelectorAll<HTMLElement>('#MainNavMenuContainer [role="button"]')) {
    const key = Object.keys(source).find((name) => name.startsWith("__reactFiber$"));
    if (!key) continue;
    let fiber = (source as unknown as Record<string, ActionFiber>)[key];
    let presentation: (typeof presentations)[keyof typeof presentations] | undefined;
    for (let depth = 0; fiber && depth < 24; depth++, fiber = fiber.return!) {
      if (fiber.key && Object.prototype.hasOwnProperty.call(presentations, fiber.key)) {
        if (fiber.memoizedProps?.disabled) break;
        presentation = presentations[fiber.key as keyof typeof presentations];
      }
      if (fiber.memoizedProps?.app) {
        const title = source.textContent?.trim();
        if (presentation && title && fiber.memoizedProps.app.appid === appid) {
          actions.push({ source, title, ...presentation });
        }
        break;
      }
    }
  }
  return actions;
}

const cards = ".cgs-ps5-running-cards";
export const runningCardStyle = `
  ${cards} {
    position:absolute; z-index:2; inset:auto 5% clamp(120px, 18vh, 186px);
    color:#fff; pointer-events:none;
  }
  ${cards}[hidden] { display:none !important; }
  ${cards} > div { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); gap:clamp(7px, 1.15vw, 18px); }
  ${cards} button {
    display:flex; flex-direction:column; align-items:flex-start; justify-content:space-between;
    height:clamp(86px, 26vh, 260px); padding:clamp(8px, 1.2vw, 20px);
    border:1px solid #ffffff36; border-radius:12px;
    background:${ps5CardGlass}; backdrop-filter:${ps5CardBlur};
    color:inherit; text-align:left; font:inherit; font-weight:600; overflow:hidden;
    pointer-events:auto; cursor:pointer;
  }
  ${cards} button > span { overflow-wrap:anywhere; }
  ${cards} button > b {
    align-self:center; margin:auto; font-size:clamp(23px, 6vh, 68px); line-height:1;
    color:#edf5ff; text-shadow:0 0 22px #bfd8ff7f;
  }
  ${cards} button[data-selected] { background:${ps5CardGlassFocused}; outline:2px solid #fff; outline-offset:2px; box-shadow:0 0 18px #b8d9ff68; }
  ${ps5SelectorSweep(`:root:not(:has(.dht-root[data-motion="false"])) ${cards} button[data-selected]`)}
`;

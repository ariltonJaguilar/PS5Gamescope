import { holdPs5ReturnSize } from "./ps5SteamReturn";
import { ps5NativeSettingsStyle } from "./ps5SettingsStyle";
import { Navigation } from "@decky/ui";

const STYLE_ID = "cgs-ps5-game-properties";
type SteamPropertiesWindow = { BrowserWindow?: Window };
let stopCurrent: (() => void) | undefined;

/** Open Steam's native properties route and skin its browser window while it is active. */
export function openSteamGameProperties(appid: number) {
  stopCurrent?.();
  const steamUI = window.SteamUIStore as typeof window.SteamUIStore & {
    WindowStore?: { GamepadUIMainWindowInstance?: SteamPropertiesWindow };
  };
  const doc = steamUI?.WindowStore?.GamepadUIMainWindowInstance?.BrowserWindow?.document;
  const navigate = () => (Navigation.NavigateToAppProperties as any)(appid);
  if (!doc?.head || !doc.body) { navigate(); return; }

  doc.getElementById(STYLE_ID)?.remove();
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = ps5NativeSettingsStyle('html[data-cgs-ps5-properties="true"]');
  doc.head.append(style);
  const releaseReturnSize = holdPs5ReturnSize(doc);
  let ticks = 0;
  let entered = false;
  let active = true;
  const hasPropertiesPage = () => {
    const url = `${doc.location?.href ?? ""} ${window.location?.href ?? ""}`;
    if (/\/properties(?:\/|$)/i.test(url)) return true;
    const text = doc.body?.innerText ?? "";
    return /Installed Files|Arquivos instalados/i.test(text) && /Compatibility|Compatibilidade/i.test(text);
  };
  const stop = () => {
    if (!active) return;
    active = false;
    window.clearInterval(timer);
    doc.documentElement.removeAttribute("data-cgs-ps5-properties");
    style.remove();
    releaseReturnSize();
    if (stopCurrent === stop) stopCurrent = undefined;
  };
  const update = () => {
    if (!active) return;
    ticks++;
    if (hasPropertiesPage()) {
      entered = true;
      doc.documentElement.setAttribute("data-cgs-ps5-properties", "true");
      return;
    }
    if (entered || ticks > 120) stop();
  };
  const timer = window.setInterval(update, 250);
  stopCurrent = stop;
  update();
  setTimeout(() => { if (active) update(); }, 100);
  navigate();
}

import { quickAccessMenuClasses } from "@decky/ui";
import { steamDocuments } from "./keyboardSkins";
import { ps5SelectorSweep } from "./ps5FocusStyle";
import { getSettings, onSettingsChange } from "./settings";

const panel = "#QuickAccess-Menu";
const rail = '[role="tablist"]:has(> [id^="quickaccess_tab_"])';
const tab = `${panel} ${rail} > [role="tab"]`;
const activeClass = quickAccessMenuClasses?.ActiveTab?.split(" ")[0];
const titleClass = quickAccessMenuClasses?.Title?.split(" ")[0] || "_34nl5vUoFCDYYnmHNL7axB";
// Steam's notification CSS module: description, timestamp and secondary text.
const noticeDescription = "._26v9mHAi56x63OwY-jxett";
const noticeDetails = ":is(._3q7nNrnxIUlXvIZkxi5mom, ._3hEeummFKRey8l5VXxZwxz)";
const focus = `${panel} :is([role="tab"], [role="button"], button, .DialogButton, .Focusable):is(.gpfocus, :focus-visible):not(:has(.gpfocus))`;
const styleText = `
  ${panel} {
    border-radius: 16px !important;
    background: linear-gradient(145deg, rgba(106,121,153,.97), rgba(32,47,78,.98)) !important;
    box-shadow: inset 0 0 0 1px rgba(232,240,255,.26), inset 0 1px rgba(255,255,255,.18) !important;
    overflow: hidden !important;
    color: #f7f8ff;
  }
  ${panel} .${titleClass} {
    background: transparent !important;
    box-shadow: none !important;
    color: #fff !important;
  }
  ${panel} [id="quickaccess_content_0"] ${noticeDescription} {
    color: #f0f3fc !important;
  }
  ${panel} [id="quickaccess_content_0"] ${noticeDetails},
  ${panel} .friend.offline .no-drag,
  ${panel} .offlineFriends .groupCount,
  ${panel} .emptyChatDialogs {
    color: #e1e7f5 !important;
  }
  ${panel} :is(.friendlist, .SteamDeckChats, .multiChatDialog, .chatDialogs) {
    background: transparent !important;
  }
  ${panel} .friendlist {
    box-shadow: none !important;
    border-color: rgba(236,242,255,.16) !important;
    background-color: rgba(8,16,34,.12) !important;
  }
  ${panel} :has(> ${rail}) {
    background: rgba(10,19,40,.3) !important;
  }
  ${tab} {
    color: rgba(240,245,255,.75) !important;
    border-radius: 10px !important;
  }
  ${tab}[aria-selected="true"]${activeClass ? `, ${tab}.${activeClass}` : ""} {
    color: #fff !important;
    background: rgba(237,244,255,.16) !important;
  }
  ${panel} :is(.friend.quickAccessFriend, .FriendsListTab) {
    border-radius: 8px;
  }
  ${focus} {
    color: #fff !important;
    border-radius: 8px !important;
    outline: 2px solid rgba(255,255,255,.94) !important;
    outline-offset: -2px !important;
    background: rgba(238,244,255,.19) !important;
    box-shadow: 0 0 16px rgba(176,204,255,.36) !important;
    animation: none !important;
  }
  ${ps5SelectorSweep(`html[data-cgs-quick-access-motion] ${focus}`)}
`;

export function startSteamQuickAccessStyle() {
  const styles = new Map<Document, HTMLStyleElement>();
  const clear = (doc: Document, style: HTMLStyleElement) => {
    style.remove();
    doc.documentElement.removeAttribute("data-cgs-quick-access-motion");
    styles.delete(doc);
  };
  const update = () => {
    const settings = getSettings();
    const active = new Set<Document>();
    if (settings.enabled && settings.theme === "ps5") {
      for (const doc of steamDocuments()) {
        if (!doc.querySelector(panel)) continue;
        active.add(doc);
        doc.documentElement.toggleAttribute("data-cgs-quick-access-motion", settings.animations);
        if (styles.get(doc)?.isConnected) continue;
        const style = doc.createElement("style");
        style.id = "cgs-ps5-quick-access-style";
        style.textContent = styleText;
        doc.head.append(style);
        styles.set(doc, style);
      }
    }
    for (const [doc, style] of styles) if (!active.has(doc)) clear(doc, style);
  };
  const off = onSettingsChange(update);
  const timer = window.setInterval(update, 250);
  update();
  return () => {
    off();
    window.clearInterval(timer);
    for (const [doc, style] of styles) clear(doc, style);
  };
}

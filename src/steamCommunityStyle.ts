import { ps5SettingsGradient, ps5SettingsLights, ps5SettingsStyle } from "./ps5SettingsStyle";
import { steamAddFriendsStyle } from "./steamAddFriendsStyle";
import { steamTradingCardsStyle } from "./steamTradingCardsStyle";

export function isSteamCommunityPage(url: string) {
  return /^https:\/\/steamcommunity\.com\//i.test(url);
}

export const steamCommunityLoadingStyle = (scope: string) => `
  ${scope} { background: ${ps5SettingsGradient}; }
  ${ps5SettingsLights(scope)}
`;

const communityStyle = `
  ${ps5SettingsStyle("html", "html .responsive_page_frame").replace(
    /\.gpfocus|:focus-visible/g,
    (selector) => `${selector}:not(.newmodal *):not(.DialogFooter *)`,
  )}
  html { background: ${ps5SettingsGradient} fixed !important; }
  html body { isolation: isolate; background: transparent !important; }
  html :is(.responsive_page_frame, .responsive_page_content, #responsive_page_template_content,
    .pagecontent, .maincontent, .profile_page, .profile_content, .profile_header_bg) {
    background: transparent !important;
  }
  html :is(.profile_background_holder_content, .profile_background_holder, .profile_animated_background) {
    display: none !important;
  }
  html .responsive_page_content { position: relative; z-index: 1; }
`;

export function steamCommunityStyleFor(url: string) {
  const path = new URL(url).pathname;
  if (/^\/(?:my|id\/[^/]+|profiles\/\d+)\/(?:badges(?:\/\d+)?|gamecards\/\d+)\/?$|^\/tradingcards\/(?:boostercreator|faq)\/?$/i.test(path)) {
    return communityStyle + steamTradingCardsStyle;
  }
  if (/^\/(?:(?:my|id\/[^/]+|profiles\/\d+)\/)?friends\/add\/?$|^\/search\/?$/i.test(path)) {
    return communityStyle + steamAddFriendsStyle;
  }
  return communityStyle;
}

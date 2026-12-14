import { currentSteamId } from "./steam";
import { openSteamCommunityWithTheme } from "./steamNewsBack";

export function openSteamTradingCards(appid?: number) {
  const steamId = currentSteamId();
  const profile = steamId ? `profiles/${steamId}` : "my";
  const path = appid === undefined ? "badges" : `gamecards/${appid}`;
  return openSteamCommunityWithTheme(`https://steamcommunity.com/${profile}/${path}/`);
}

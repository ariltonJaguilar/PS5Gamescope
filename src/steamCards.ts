export interface SteamGameTradingCard {
  name: string;
  title: string;
  image: string;
  art: string;
  owned: number;
}

export interface SteamGameTradingCardSet {
  appid: number;
  level: number;
  maxLevel: number;
  cards: SteamGameTradingCard[];
}

const cache = new Map<number, { at: number; value: SteamGameTradingCardSet | null }>();

/** The authenticated Community badge endpoint includes the set and owned count for each card. */
export async function loadSteamGameTradingCards(appid: number): Promise<SteamGameTradingCardSet | null> {
  const cached = cache.get(appid);
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.value;
  try {
    // This endpoint is account scoped and relies on Steam Community cookies.
    // Use the Steam client browser's authenticated session so the card `owned`
    // counts match the signed-in inventory.
    const response = await fetch(`https://steamcommunity.com/my/ajaxgetbadgeinfo/${appid}`, {
      method: "GET",
      credentials: "include",
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const badge = payload?.eresult === 1 ? payload.badgedata : null;
    if (!badge || !Array.isArray(badge.rgCards)) return null;
    const value: SteamGameTradingCardSet = {
      appid,
      level: Number(badge.level) || 0,
      maxLevel: Number(badge.maxlevel) || 0,
      cards: badge.rgCards.map((card: any): SteamGameTradingCard => ({
        name: String(card.name ?? ""),
        title: String(card.title ?? card.name ?? ""),
        image: String(card.imgurl ?? ""),
        art: String(card.arturl ?? ""),
        owned: Math.max(0, Number(card.owned) || 0),
      })).filter((card: SteamGameTradingCard) => !!(card.image || card.art)),
    };
    cache.set(appid, { at: Date.now(), value });
    return value;
  } catch {
    return null;
  }
}

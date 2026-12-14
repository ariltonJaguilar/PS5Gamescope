import { fetchNoCors } from "@decky/api";
import { Game } from "./library";

export interface GameNewsItem {
  id: string;
  appid: number;
  gameName: string;
  title: string;
  summary: string;
  image: string;
  fallbackImage: string;
  url: string;
  date: number;
}

const cache = new Map<string, { at: number; items: GameNewsItem[] }>();

function plainText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\{STEAM_CLAN_IMAGE\}\/\S+/g, "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
}

function contentImage(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const source = doc.querySelector<HTMLImageElement>("img[src]")?.getAttribute("src") ?? "";
  if (source.startsWith("{STEAM_CLAN_IMAGE}/")) return source.replace("{STEAM_CLAN_IMAGE}/", "https://clan.akamai.steamstatic.com/images/");
  if (source.startsWith("//")) return `https:${source}`;
  if (source.startsWith("/")) return `https://store.steampowered.com${source}`;
  return source;
}

export async function loadGameNews(games: Game[], locale: string): Promise<GameNewsItem[]> {
  const lang = locale === "pt-BR" ? "brazilian" : "english";
  const recent = [...games]
    .filter((game) => game.kind === "game" && game.appid > 0 && !game.shortcut)
    .sort((a, b) => b.lastPlayed - a.lastPlayed || b.playtime - a.playtime)
    .slice(0, 18);
  const batches = await Promise.all(recent.map(async (game) => {
    const key = `${lang}:${game.appid}`;
    const saved = cache.get(key);
    if (saved && Date.now() - saved.at < 10 * 60_000) return saved.items;
    try {
      const response = await fetchNoCors(`https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${game.appid}&count=5&maxlength=420&l=${lang}`, { method: "GET" });
      if (!response.ok) return [];
      const json = await response.json();
      const items: GameNewsItem[] = (json?.appnews?.newsitems ?? []).map((entry: any) => ({
        id: String(entry.gid ?? `${game.appid}-${entry.date}`),
        appid: game.appid,
        gameName: game.name,
        title: plainText(String(entry.title ?? "")),
        summary: plainText(String(entry.contents ?? "")),
        image: contentImage(String(entry.contents ?? "")) || game.art.landscape[0] || "",
        fallbackImage: game.art.landscape[0] || "",
        url: String(entry.url ?? `https://store.steampowered.com/news/app/${game.appid}`),
        date: Number(entry.date) || 0,
      })).filter((entry: GameNewsItem) => entry.title && entry.url);
      cache.set(key, { at: Date.now(), items });
      return items;
    } catch {
      return [];
    }
  }));

  const seen = new Set<string>();
  return batches.flat().sort((a, b) => b.date - a.date).filter((item) => !seen.has(item.id) && (seen.add(item.id), true)).slice(0, 16);
}

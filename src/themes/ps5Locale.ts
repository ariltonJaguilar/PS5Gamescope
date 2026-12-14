import { useEffect, useState } from "react";

export type Ps5Locale = "en" | "pt-BR";

/** Steam's Big Picture document language follows the user's Steam UI language. */
export function getPs5Locale(): Ps5Locale {
  const lang = String(
    (globalThis as any).document?.documentElement?.lang ??
    (globalThis as any).navigator?.language ??
    "en",
  ).toLowerCase();
  return lang.startsWith("pt") ? "pt-BR" : "en";
}

export function usePs5Locale(): Ps5Locale {
  const [locale, setLocale] = useState(getPs5Locale);
  useEffect(() => {
    let alive = true;
    const update = () => setLocale(getPs5Locale());
    const steamLanguage = (globalThis as any).SteamClient?.Settings?.GetCurrentLanguage;
    if (typeof steamLanguage === "function") {
      Promise.resolve(steamLanguage.call((globalThis as any).SteamClient.Settings)).then((value) => {
        if (!alive || typeof value !== "string") return;
        const language = value.toLowerCase().replace(/[_-]/g, "");
        setLocale(language.startsWith("brazilian") || language.startsWith("portuguese") || language.startsWith("pt") ? "pt-BR" : "en");
      }).catch(() => {});
    }
    const observer = typeof MutationObserver !== "undefined" && document.documentElement
      ? new MutationObserver(update)
      : undefined;
    observer?.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    window.addEventListener("languagechange", update);
    return () => {
      alive = false;
      observer?.disconnect();
      window.removeEventListener("languagechange", update);
    };
  }, []);
  return locale;
}

const text = {
  en: {
    games: "Games", media: "Media", welcome: "Welcome", steamStore: "Steam Store",
    storeExplore: "Explore the Steam Store", storeFeatured: "Featured on Steam", storeLoading: "Loading Steam Store…",
    mediaGallery: "Media Gallery", webBrowser: "Web Browser", downloads: "Downloads", friends: "Friends", gameLibrary: "Game Library",
    presets: "Presets", homeSettings: "Home Screen Settings", home: "Home", play: "Play", open: "Open",
    watchTrailer: "Watch Trailer", gameDetails: "Game Details", gameOptions: "Game Options", playTime: "Play Time", lastPlayed: "Last Played",
    achievementsNewsProperties: "Achievements, news, properties", activity: "Activity", select: "Select", options: "Options",
    continuePlaying: "Continue playing", yourLibrary: "Your Steam library", pickUp: "Pick up where you left off", chooseGame: "Choose a game from your library",
    achievements: "achievements", whatsNew: "What's new", exploreReleases: "Explore new releases", newOnSteam: "New on Steam",
    friendsWithGame: "Friends who play", gameScreenshots: "Game screenshots", gameNews: "Game news",
    noGameAchievements: "Achievement progress is unavailable", noFriendsWithGame: "No friends found", noGameScreenshots: "No screenshots for this game yet", noGameNews: "No recent news for this game",
    trophies: "Achievements", gameAchievements: "Game achievements", consoleStorage: "Console Storage", steamStorage: "Steam storage", storageUnavailable: "Storage information is not available",
    free: "free", used: "used", of: "of", mainLibrary: "Main library", noScreenshots: "No local screenshots yet · Capture a moment in game",
    loadingScreenshots: "Loading your screenshots…", capture: "capture", captures: "captures", recentlyCaptured: "Recently captured", communityCaptures: "Recent screenshots from your Steam Community profile",
    onlineFriends: "Online Friends", friend: "friend", friendsPlural: "friends", online: "online", steamActivity: "Steam Activity",
    achievementsShowcase: "Achievements", unlocked: "Unlocked", perfectGames: "Perfect games", avgCompletion: "Avg. completion", noRecentAchievements: "Recent achievements will appear here",
    download: "download", downloadsPlural: "downloads", inProgress: "in progress", unreadNotification: "unread notification", unreadNotifications: "unread notifications",
    recentNotifications: "Your recent Steam notifications will appear here", downloadComplete: "Download complete", downloadPaused: "Download paused", downloading: "Downloading", queued: "Queued",
    wishlist: "Wishlist", wishlistDescription: "Open your saved games and follow their prices", neverPlayed: "Never played", playtimeUnrecorded: "Playtime not recorded",
    minPlayed: "min played", hrsPlayed: "hrs played", today: "Today", yesterday: "Yesterday", daysAgo: "days ago",
  },
  "pt-BR": {
    games: "Jogos", media: "Mídia", welcome: "Bem-vindo", steamStore: "Loja Steam",
    storeExplore: "Explore a Loja Steam", storeFeatured: "Destaque na Steam", storeLoading: "Carregando a Loja Steam…",
    mediaGallery: "Galeria de mídia", webBrowser: "Navegador", downloads: "Downloads", friends: "Amigos", gameLibrary: "Biblioteca de jogos",
    presets: "Predefinições", homeSettings: "Configurações da tela inicial", home: "Início", play: "Jogar", open: "Abrir",
    watchTrailer: "Assistir ao trailer", gameDetails: "Detalhes do jogo", gameOptions: "Opções do jogo", playTime: "Tempo de jogo", lastPlayed: "Jogado por último",
    achievementsNewsProperties: "Conquistas, novidades e propriedades", activity: "Atividade", select: "Selecionar", options: "Opções",
    continuePlaying: "Continuar jogando", yourLibrary: "Sua biblioteca Steam", pickUp: "Continue de onde parou", chooseGame: "Escolha um jogo da sua biblioteca",
    achievements: "de conquistas", whatsNew: "Novidades", exploreReleases: "Explore os lançamentos", newOnSteam: "Novo na Steam",
    friendsWithGame: "Amigos que jogam", gameScreenshots: "Capturas do jogo", gameNews: "Novidades do jogo",
    noGameAchievements: "Progresso das conquistas indisponível", noFriendsWithGame: "Nenhum amigo encontrado", noGameScreenshots: "Ainda não há capturas deste jogo", noGameNews: "Não há novidades recentes deste jogo",
    trophies: "Conquistas", gameAchievements: "Conquistas do jogo", consoleStorage: "Armazenamento do console", steamStorage: "Armazenamento Steam", storageUnavailable: "Informações de armazenamento indisponíveis",
    free: "livres", used: "usados", of: "de", mainLibrary: "Biblioteca principal", noScreenshots: "Nenhuma captura local · Registre um momento no jogo",
    loadingScreenshots: "Carregando suas capturas…", capture: "captura", captures: "capturas", recentlyCaptured: "Captura recente", communityCaptures: "Capturas recentes publicadas na Comunidade Steam",
    onlineFriends: "Amigos online", friend: "amigo", friendsPlural: "amigos", online: "online", steamActivity: "Atividade da Steam",
    achievementsShowcase: "Conquistas", unlocked: "Desbloqueadas", perfectGames: "Jogos 100%", avgCompletion: "Média concluída", noRecentAchievements: "As conquistas recentes aparecerão aqui",
    download: "download", downloadsPlural: "downloads", inProgress: "em andamento", unreadNotification: "notificação não lida", unreadNotifications: "notificações não lidas",
    recentNotifications: "Suas notificações recentes da Steam aparecerão aqui", downloadComplete: "Download concluído", downloadPaused: "Download pausado", downloading: "Baixando", queued: "Na fila",
    wishlist: "Lista de desejos", wishlistDescription: "Veja seus jogos salvos e acompanhe os preços", neverPlayed: "Nunca jogado", playtimeUnrecorded: "Tempo de jogo não registrado",
    minPlayed: "min jogados", hrsPlayed: "h jogadas", today: "Hoje", yesterday: "Ontem", daysAgo: "dias atrás",
  },
} as const;

export type Ps5TextKey = keyof typeof text.en;
export const ps5Text = (locale: Ps5Locale, key: Ps5TextKey): string => text[locale][key];

export function ps5Playtime(minutes: number, lastPlayed: number, locale: Ps5Locale, lastShownElsewhere = false): string {
  const t = text[locale];
  if (!minutes) {
    if (!lastPlayed) return t.neverPlayed;
    if (lastShownElsewhere) return t.playtimeUnrecorded;
    return `${locale === "pt-BR" ? "Jogado por último" : "Last played"} ${ps5LastPlayed(lastPlayed, locale)}`;
  }
  if (minutes < 60) return `${minutes} ${t.minPlayed}`;
  const hours = minutes / 60;
  const value = hours < 10 ? hours.toFixed(1) : Math.round(hours);
  return `${value} ${t.hrsPlayed}`;
}

/** Compact duration used in small status pills, without the longer "played" wording. */
export function ps5CompactPlaytime(minutes: number, lastPlayed: number, locale: Ps5Locale): string {
  if (!minutes) return ps5Playtime(minutes, lastPlayed, locale, true);
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  const value = hours < 10 ? hours.toFixed(1) : Math.round(hours);
  return `${value} ${locale === "pt-BR" ? "h" : "hrs"}`;
}

export function ps5LastPlayed(timestamp: number, locale: Ps5Locale): string {
  if (!timestamp) return "—";
  const date = new Date(timestamp * 1000);
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days <= 0) return text[locale].today;
  if (days === 1) return text[locale].yesterday;
  if (days < 30) return `${days} ${text[locale].daysAgo}`;
  return date.toLocaleDateString(locale);
}

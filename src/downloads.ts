// Steam's download queue, followed live (SteamClient.Downloads): what each theme shows as progress
// bars, the PSP's info bar and busy icon. One subscription is shared by every theme.
import { useEffect, useState } from "react";

export interface DownloadState {
  appid: number;
  progress: number; // 0…1, -1 when unknown
  paused: boolean;
  completed: boolean;
  active: boolean; // the one Steam is working on now
  queue: number;
  bytes: number;
  total: number;
  rate: number; // bytes per second (active item)
  secondsLeft: number; // active item, 0 when unknown
}
export interface Downloads {
  items: DownloadState[];
  byApp: Map<number, DownloadState>;
  running: boolean; // something is downloading right now
}

const EMPTY: Downloads = { items: [], byApp: new Map(), running: false };
let state: Downloads = EMPTY;
let rawItems: any[] = [];
let overview: any = null;
const listeners = new Set<(d: Downloads) => void>();
let unreg: (() => void)[] = [];

function rebuild() {
  const ov = overview ?? {};
  const items: DownloadState[] = rawItems
    .filter((i) => i && typeof i.appid === "number")
    .map((i) => {
      const active = !!i.active || (ov.update_appid === i.appid && ov.update_state === "Updating");
      let bytes = Number(i.downloaded_bytes) || 0, total = Number(i.total_bytes) || 0;
      if (active && Number(ov.update_bytes_to_download) > 0) {
        bytes = Number(ov.update_bytes_downloaded) || bytes;
        total = Number(ov.update_bytes_to_download) || total;
      }
      return {
        appid: i.appid,
        progress: i.completed ? 1 : total > 0 ? Math.max(0, Math.min(1, bytes / total)) : -1,
        paused: !!i.paused || (active && !!ov.paused),
        completed: !!i.completed,
        active,
        queue: Number(i.queue_index) || 0,
        bytes,
        total,
        rate: active ? Number(ov.update_network_bytes_per_second) || 0 : 0,
        secondsLeft: active ? Number(ov.update_seconds_remaining) || 0 : 0,
      };
    })
    .sort((a, b) => Number(a.completed) - Number(b.completed) || Number(b.active) - Number(a.active) || a.queue - b.queue);
  state = { items, byApp: new Map(items.map((d) => [d.appid, d])), running: items.some((d) => d.active && !d.paused && !d.completed) };
  listeners.forEach((l) => l(state));
}

function subscribe() {
  const dl = (globalThis as any).SteamClient?.Downloads;
  if (!dl || unreg.length) return;
  try {
    const a = dl.RegisterForDownloadItems?.((_busy: boolean, items: any[]) => {
      rawItems = Array.isArray(items) ? items : [];
      rebuild();
    });
    const b = dl.RegisterForDownloadOverview?.((ov: any) => {
      overview = ov;
      rebuild();
    });
    unreg = [a, b].filter(Boolean).map((r: any) => () => r?.unregister?.());
  } catch {
    unreg = [];
  }
  // a store that already has the list (the callbacks only fire on changes)
  const ds = (globalThis as any).downloadsStore;
  const items = ds?.m_DownloadItems ?? ds?.downloadItems;
  if (Array.isArray(items) && !rawItems.length) {
    rawItems = items;
    overview = ds?.m_DownloadOverview ?? ds?.downloadOverview ?? overview;
    rebuild();
  }
}

export function useDownloads(): Downloads {
  const [d, setD] = useState<Downloads>(state);
  useEffect(() => {
    subscribe();
    listeners.add(setD);
    setD(state);
    return () => {
      listeners.delete(setD);
      if (!listeners.size) {
        unreg.forEach((u) => u());
        unreg = [];
      }
    };
  }, []);
  return d;
}

type DownloadSection = "queued" | "scheduled" | "unscheduled" | "completed";
type SteamDownloadRow = {
  appid: number;
  active: boolean;
  paused: boolean;
  deferred_time: number;
  update_type_info?: { has_update: boolean; overall_percent_complete: number }[];
};
export type NativeDownloadRow = SteamDownloadRow & {
  name?: string;
  section: DownloadSection;
  progress: number | undefined;
};

/** Use the same section getters and order as Steam's full Downloads page. */
export function useNativeDownloadQueue() {
  const fallback = useDownloads();
  const [rows, setRows] = useState<NativeDownloadRow[]>();
  useEffect(() => {
    const read = () => {
      const steam = globalThis as any;
      const store = steam.downloadsStore;
      if (!store?.AllTransfers) { setRows(undefined); return; }
      try {
        const sections: [DownloadSection, SteamDownloadRow[]][] = [
          ["queued", store.QueuedTransfers],
          ["scheduled", store.ScheduledTransfers],
          ["unscheduled", store.UnqueuedTransfers],
          ["completed", store.CompletedTransfers],
        ];
        const next = sections.flatMap(([section, items]) => items.map(item => ({
          appid: item.appid,
          active: item.active,
          paused: item.paused,
          deferred_time: item.deferred_time,
          name: steam.appStore?.GetAppOverviewByAppID?.(item.appid)?.display_name,
          section,
          progress: item.update_type_info?.find(update => update.has_update)?.overall_percent_complete,
        })));
        setRows(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
      } catch { setRows(undefined); }
    };
    read();
    const timer = window.setInterval(read, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return rows ?? fallback.items.map((item): NativeDownloadRow => ({
    ...item,
    deferred_time: 0,
    section: item.completed ? "completed" : item.queue < 0 ? "unscheduled" : "queued",
    progress: item.progress < 0 ? undefined : item.progress * 100,
  }));
}

export function activateNativeDownload(item: NativeDownloadRow) {
  const steam = globalThis as any;
  const downloads = steam.SteamClient?.Downloads;
  const client = steam.downloadsStore?.CurrentViewingRemoteClientID;
  try {
    if (item.section === "completed") return;
    if (item.active && !item.paused) downloads?.PauseAppUpdate(item.appid, client);
    else if (item.section === "queued") downloads?.ResumeAppUpdate(item.appid, client);
    else downloads?.QueueAppUpdate(item.appid, client);
  } catch { /* Steam may have changed the queue since rendering the row. */ }
}

/** Steam's own controls for one queued app. */
export function pauseDownload(appid: number) {
  try { (globalThis as any).SteamClient?.Downloads?.PauseAppUpdate?.(appid); } catch { /* not available */ }
}
export function resumeDownload(appid: number) {
  try { (globalThis as any).SteamClient?.Downloads?.ResumeAppUpdate?.(appid); } catch { /* not available */ }
}
export function removeDownload(appid: number) {
  try { (globalThis as any).SteamClient?.Downloads?.RemoveFromDownloadList?.(appid); } catch { /* not available */ }
}

const units = ["B", "KB", "MB", "GB", "TB"];
export function fmtBytes(n: number): string {
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}
export function fmtLeft(sec: number, locale: "pt-BR" | "en" = "en"): string {
  if (!sec || sec < 0) return "";
  if (sec < 60) return locale === "pt-BR" ? "menos de um minuto" : "less than a minute left";
  const m = Math.round(sec / 60);
  return m < 60 ? locale === "pt-BR" ? `${m} min restantes` : `${m} min left` : locale === "pt-BR" ? `${Math.floor(m / 60)} h ${m % 60} min restantes` : `${Math.floor(m / 60)} h ${m % 60} min left`;
}
/** "Downloading… 45% · 12.3 MB/s · 5 min left" and the like. */
export function downloadLine(d: DownloadState, locale: "pt-BR" | "en" = "en"): string {
  if (d.completed) return locale === "pt-BR" ? "Download concluído" : "Download complete";
  const pct = d.progress >= 0 ? `${Math.floor(d.progress * 100)}%` : "";
  if (d.paused) return [locale === "pt-BR" ? "Pausado" : "Paused", pct].filter(Boolean).join(" · ");
  if (!d.active) return [locale === "pt-BR" ? "Aguardando download" : "Waiting to download", pct].filter(Boolean).join(" · ");
  return [(locale === "pt-BR" ? "Baixando… " : "Downloading… ") + pct, d.rate ? `${fmtBytes(d.rate)}/s` : "", fmtLeft(d.secondsLeft, locale)].filter(Boolean).join(" · ");
}

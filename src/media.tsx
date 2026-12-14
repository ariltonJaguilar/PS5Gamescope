// Screenshots (from Steam's own screenshot store) and game trailers (from the
// Steam store, streamed as DASH and played with Media Source Extensions — no
// external player library).
import { fetchNoCors } from "@decky/api";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { duckMusic } from "./steam";

declare const SteamClient: any;

// ───────────── screenshots ─────────────
export interface Shot {
  appid: number;
  url: string;
  created: number;
  caption: string;
  w: number;
  h: number;
  handle?: number;
  privacy?: number;
  uploaded?: boolean;
  ugcHandle?: string;
  gameId?: string;
}
let previewShots: Shot[] | null = null;
export function setPreviewShots(s: Shot[]) {
  previewShots = s;
}
let shotCache: { at: number; list: Shot[] } | null = null;
export async function loadScreenshots(): Promise<Shot[]> {
  if (previewShots) return previewShots;
  if (shotCache && Date.now() - shotCache.at < 20000) return shotCache.list;
  let raw: any[] = [];
  try {
    const S = SteamClient?.Screenshots;
    raw = (await (S?.GetAllLocalScreenshots?.() ?? S?.GetAllAppsLocalScreenshots?.())) ?? [];
  } catch {
    raw = [];
  }
  const list: Shot[] = raw
    .filter((s: any) => s?.strUrl)
    .map((s: any) => ({ appid: Number(s.nAppID) || 0, url: s.strUrl, created: Number(s.nCreated) || 0, caption: s.strCaption || "", w: s.nWidth, h: s.nHeight, handle: Number(s.hHandle) || 0, privacy: Number(s.ePrivacy) || 0, uploaded: !!s.bUploaded, ugcHandle: String(s.ugcHandle ?? ""), gameId: String(s.strGameID ?? "") }))
    .sort((a, b) => b.created - a.created);
  shotCache = { at: Date.now(), list };
  return list;
}
export function invalidateScreenshotCache() { shotCache = null; }
export function useScreenshots(): Shot[] | null {
  const [s, setS] = useState<Shot[] | null>(shotCache?.list ?? previewShots);
  useEffect(() => {
    let alive = true;
    loadScreenshots().then((l) => alive && setS(l));
    return () => {
      alive = false;
    };
  }, []);
  return s;
}

export interface CommunityShot {
  id: string;
  appid: number;
  url: string;
  href: string;
}

const communityShotCache = new Map<string, { at: number; list: CommunityShot[] }>();

/** Recent screenshots published on the current user's Steam Community profile. */
export async function loadCommunityScreenshots(appid?: number, page = 1): Promise<CommunityShot[]> {
  const steamId = String((globalThis as any).App?.m_CurrentUser?.strSteamID ?? "");
  if (!/^\d{17}$/.test(steamId)) return [];
  const cacheKey = `${steamId}:${appid ?? "all"}:page${page}`;
  const cached = communityShotCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.list;
  try {
    // Steam has no client API for the cloud gallery. Its own public profile page
    // exposes published screenshots. Additional image-wall pages use Steam's
    // own POST endpoint and return another batch of 12 items.
    const base = `https://steamcommunity.com/profiles/${steamId}/screenshots/`;
    const params = new URLSearchParams({ browsefilter: "myfiles", sort: "newestfirst", view: "imagewall" });
    if (appid) params.set("appid", String(appid));
    const response = page === 1
      ? await fetchNoCors(`${base}?${params}`, { method: "GET" })
      : await fetchNoCors(`${base}screenshots`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ ...Object.fromEntries(params.entries()), p: String(page), privacy: "30", content: "1" }).toString(),
        });
    if (!response.ok) return [];
    const html = await response.text();
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const list = Array.from(parsed.querySelectorAll<HTMLAnchorElement>("a.profile_media_item[data-publishedfileid]"))
      .map((link): CommunityShot | null => {
        const id = link.dataset.publishedfileid ?? "";
        const gameAppid = Number(link.dataset.appid) || appid || 0;
        const background = link.querySelector<HTMLElement>(".imgWallItem")?.style.backgroundImage ?? "";
        const url = background.match(/url\([\"']?(.*?)[\"']?\)/)?.[1] ?? "";
        if (!id || !url) return null;
        return { id, appid: gameAppid, url, href: link.href || `https://steamcommunity.com/sharedfiles/filedetails/?id=${id}` };
      })
      .filter((shot): shot is CommunityShot => !!shot);
    communityShotCache.set(cacheKey, { at: Date.now(), list });
    return list;
  } catch {
    return [];
  }
}

export function useCommunityScreenshots(): CommunityShot[] | null {
  const [shots, setShots] = useState<CommunityShot[] | null>(() => {
    const steamId = String((globalThis as any).App?.m_CurrentUser?.strSteamID ?? "");
    return communityShotCache.get(`${steamId}:all:page1`)?.list ?? null;
  });
  useEffect(() => {
    let alive = true;
    loadCommunityScreenshots().then((items) => alive && setShots(items));
    return () => { alive = false; };
  }, []);
  return shots;
}

export interface GameCommunityMedia {
  id: string;
  appid: number;
  kind: "screenshot" | "video" | "artwork";
  title: string;
  author: string;
  url: string;
  href: string;
}

const gameCommunityMediaCache = new Map<number, { at: number; items: GameCommunityMedia[] }>();
/** Recent user-published screenshots, videos and artwork from this game's Steam Community hub. */
export async function loadGameCommunityMedia(appid: number): Promise<GameCommunityMedia[]> {
  const cached = gameCommunityMediaCache.get(appid);
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.items;
  const pages = await Promise.all(["screenshots", "videos"].map(async (section) => {
    try {
      // The /app/ route is the canonical hub path; /games/ only works for
      // some titles and returns "No group could be retrieved" for others. Steam
      // also gates mature hubs behind this per-app confirmation cookie; send it
      // only for this explicitly opened game's feed, without changing preferences.
      const collected: GameCommunityMedia[] = [];
      for (let page = 1; page <= 5; page++) {
        const response = await fetchNoCors(`https://steamcommunity.com/app/${appid}/${section}/?browsefilter=mostrecent&p=${page}`, {
          method: "GET",
          headers: { Cookie: `wants_mature_content_apps=${appid}` },
        });
        if (!response.ok) break;
        const html = await response.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        const batch = Array.from(doc.querySelectorAll<HTMLElement>(`.apphub_Card[data-publishedfileid][data-appid="${appid}"]`)).map((card): GameCommunityMedia | null => {
          const id = card.dataset.publishedfileid ?? "";
          const type = (card.querySelector(".apphub_CardContentType")?.textContent ?? section).trim().toLowerCase();
          const kind: GameCommunityMedia["kind"] = /video/.test(type) || section === "videos" ? "video" : /artwork/.test(type) ? "artwork" : "screenshot";
          const image = card.querySelector<HTMLImageElement>("img.apphub_CardContentPreviewImage");
          const url = image?.currentSrc || image?.src || "";
          const title = (card.querySelector(".apphub_CardContentTitle")?.textContent ?? "").replace(/\s+/g, " ").trim();
          const author = (card.querySelector(".apphub_CardContentAuthorName")?.textContent ?? "").replace(/\s+/g, " ").trim();
          const href = card.dataset.modalContentUrl || `https://steamcommunity.com/sharedfiles/filedetails/?id=${id}`;
          if (!id || !url || !href) return null;
          return { id, appid, kind, title, author, url, href };
        }).filter((item): item is GameCommunityMedia => !!item);
        collected.push(...batch);
        if (batch.length < 10) break;
      }
      return collected;
    } catch {
      return [] as GameCommunityMedia[];
    }
  }));
  const items = [...pages[0], ...pages[1]].filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index);
  gameCommunityMediaCache.set(appid, { at: Date.now(), items });
  return items;
}

// ───────────── trailers ─────────────
export interface Trailer {
  name: string;
  thumb: string;
  mpd: string;
  alternateMpds: string[];
}
const trailerCache = new Map<number, Trailer | null>();
let previewTrailer: ((appid: number) => Trailer | null) | null = null;
export function setPreviewTrailer(f: typeof previewTrailer) {
  previewTrailer = f;
}

async function getText(url: string): Promise<string> {
  const r = await fetchNoCors(url, { method: "GET" } as any);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return await r.text();
}
async function getBytes(url: string): Promise<ArrayBuffer> {
  const r = await fetchNoCors(url, { method: "GET" } as any);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return await r.arrayBuffer();
}

export async function getTrailer(appid: number): Promise<Trailer | null> {
  if (previewTrailer) return previewTrailer(appid);
  if (trailerCache.has(appid)) return trailerCache.get(appid)!;
  let t: Trailer | null = null;
  let confirmed = false;
  try {
    const j = JSON.parse(await getText(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=movies`));
    const data = j?.[appid]?.data;
    if (!data) return null;
    confirmed = true;
    const movies: any[] = data.movies ?? [];
    const ordered = [...movies].sort((a, b) => Number(!!b?.highlight) - Number(!!a?.highlight));
    const m = ordered.find((x) => Object.entries(x ?? {}).some(([key, url]) => key.startsWith("dash_") && typeof url === "string" && !!url));
    const mpds = [...new Set(ordered.flatMap((x) => Object.entries(x ?? {})
      .filter(([key, url]) => key.startsWith("dash_") && typeof url === "string" && !!url)
      .sort(([a], [b]) => (a === "dash_av1" ? -1 : b === "dash_av1" ? 1 : a === "dash_h264" ? -1 : b === "dash_h264" ? 1 : a.localeCompare(b)))
      .map(([, url]) => url as string)))];
    if (m && mpds.length) t = { name: m.name ?? "Trailer", thumb: m.thumbnail ?? "", mpd: m.dash_av1 || m.dash_h264, alternateMpds: mpds };
  } catch {
    t = null;
  }
  // Cache confirmed availability only; transient network failures must be retried.
  if (confirmed) trailerCache.set(appid, t);
  return t;
}

interface Rep {
  id: string;
  height: number;
  codecs: string;
  mime: string;
}
interface Mpd {
  video: Rep[];
  audio: Rep | null;
  init: string; // template with $RepresentationID$
  media: string; // template with $RepresentationID$ and $Number%05d$
  start: number;
  segSeconds: number;
  total: number; // seconds
}
function parseDuration(iso: string): number {
  const m = /PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?/.exec(iso || "");
  return m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + +(m[3] || 0) : 0;
}
function parseMpd(xml: string): Mpd | null {
  const total = parseDuration(/mediaPresentationDuration="([^"]+)"/.exec(xml)?.[1] ?? "");
  const st = /<SegmentTemplate([^>]*)>/.exec(xml)?.[1] ?? "";
  const attr = (s: string, a: string) => new RegExp(`${a}="([^"]*)"`).exec(s)?.[1] ?? "";
  const timescale = +attr(st, "timescale") || 1;
  const duration = +attr(st, "duration") || 0;
  const sets = xml.split(/<AdaptationSet/).slice(1);
  const video: Rep[] = [];
  let audio: Rep | null = null;
  for (const set of sets) {
    const head = set.slice(0, set.indexOf(">"));
    const setMime = attr(head, "mimeType") || attr(head, "contentType");
    for (const m of set.matchAll(/<Representation([^>]*)>/g)) {
      const a = m[1];
      const mimeValue = attr(a, "mimeType") || setMime;
      const mime = mimeValue.includes("/") ? mimeValue : mimeValue === "video" ? "video/mp4" : mimeValue === "audio" ? "audio/mp4" : mimeValue;
      const rep = { id: attr(a, "id"), height: +attr(a, "height") || 0, codecs: attr(a, "codecs") || attr(head, "codecs"), mime };
      if (/video/.test(mime)) video.push(rep);
      else if (/audio/.test(mime) && !audio) audio = rep;
    }
  }
  if (!video.length || !duration) return null;
  return {
    video: video.sort((a, b) => a.height - b.height),
    audio,
    init: attr(st, "initialization"),
    media: attr(st, "media"),
    start: +attr(st, "startNumber") || 1,
    segSeconds: duration / timescale,
    total,
  };
}
const fill = (tpl: string, id: string, n?: number) =>
  tpl.replace("$RepresentationID$", id).replace(/\$Number(?:%0(\d+)d)?\$/, (_, w) => (n === undefined ? "" : String(n).padStart(+(w || 1), "0")));

// ───────────── segment player (Media Source Extensions) ─────────────
/** One elementary stream: urls[0] is the init segment; later init segments may appear between chunks (multi-part recordings). */
export interface PlanStream {
  kind: "video" | "audio";
  mime: string;
  codecs: string;
  urls: string[];
  inits?: Set<number>; // indexes in `urls` that are init segments (besides 0)
}
export interface Plan {
  streams: PlanStream[];
  fetch: (url: string) => Promise<ArrayBuffer>;
  sequence?: boolean; // ignore the segments' own timestamps (Steam recordings start mid-timeline)
}

async function trailerPlans(appid: number, sound: boolean, seconds: number | undefined, quality: "low" | "high"): Promise<Plan[] | null> {
  const t = await getTrailer(appid);
  if (!t) return null;
  const W: any = globalThis;
  const MS = W.MediaSource;
  const plans: Plan[] = [];
  for (const manifest of t.alternateMpds?.length ? t.alternateMpds : [t.mpd]) {
    let mpd: Mpd | null = null;
    try { mpd = parseMpd(await getText(manifest)); } catch { continue; }
    if (!mpd) continue;
    const base = manifest.slice(0, manifest.lastIndexOf("/") + 1);
    const q = manifest.includes("?") ? manifest.slice(manifest.indexOf("?")) : "";
    const candidates = quality === "high" ? [...mpd.video].reverse() : [...mpd.video].sort((a, b) => Math.abs(a.height - 480) - Math.abs(b.height - 480));
    const count = Math.max(1, Math.ceil(Math.min(seconds ?? mpd.total, mpd.total || 9999) / mpd.segSeconds));
    const urls = (rep: Rep) => [base + fill(mpd!.init, rep.id) + q, ...Array.from({ length: count }, (_, i) => base + fill(mpd!.media, rep.id, mpd!.start + i) + q)];
    const supported = (rep: Rep) => !MS || MS.isTypeSupported(`${rep.mime || "video/mp4"}; codecs="${rep.codecs}"`);
    const videoCandidates = [...candidates.filter(supported), ...candidates.filter((r) => !supported(r))];
    for (const vrep of videoCandidates) {
      if (sound && mpd.audio && MS && !MS.isTypeSupported(`audio/mp4; codecs="${mpd.audio.codecs}"`)) {
        plans.push({ streams: [{ kind: "video", mime: vrep.mime || "video/mp4", codecs: vrep.codecs, urls: urls(vrep) }], fetch: getBytes });
        continue;
      }
      const streams: PlanStream[] = [{ kind: "video", mime: vrep.mime || "video/mp4", codecs: vrep.codecs, urls: urls(vrep) }];
      if (sound && mpd.audio) streams.push({ kind: "audio", mime: mpd.audio.mime || "audio/mp4", codecs: mpd.audio.codecs, urls: urls(mpd.audio) });
      plans.push({ streams, fetch: getBytes });
    }
  }
  return plans;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * <video> fed segment by segment. Loads ahead of the playhead (not the whole
 * file at once) and drops what was watched long ago, so long recordings don't
 * fill memory.
 */
export function SegmentVideo({
  plan,
  deps,
  muted,
  loop = false,
  style,
  autoPlay = true,
  videoRef,
  onReady,
  onEnded,
  onNone,
  onError,
}: {
  plan: () => Promise<Plan | null>;
  deps: any[];
  muted: boolean;
  loop?: boolean;
  style?: CSSProperties;
  autoPlay?: boolean;
  videoRef?: (v: HTMLVideoElement | null) => void;
  onReady?: () => void;
  onEnded?: () => void;
  onNone?: () => void;
  onError?: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  // a trailer playing with sound fades the theme music out while it plays
  useEffect(() => {
    if (!ready || muted) return;
    duckMusic(true);
    return () => duckMusic(false);
  }, [ready, muted]);
  const cb = useRef({ onReady, onNone, onError });
  cb.current = { onReady, onNone, onError };
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let dead = false;
    let url = "";
    setReady(false);
    const none = () => !dead && cb.current.onNone?.();
    (async () => {
      let p: Plan | null = null;
      try {
        p = await plan();
      } catch {
        cb.current.onError?.();
        return;
      }
      if (dead) return;
      if (!p || !p.streams.some((s) => s.kind === "video")) return none();
      const W: any = video.ownerDocument?.defaultView ?? window; // MediaSource must come from the video's own window
      const MS = W.MediaSource;
      const type = (s: PlanStream) => `${s.mime}; codecs="${s.codecs}"`;
      if (!MS || !p.streams.every((s) => MS.isTypeSupported(type(s)))) {
        cb.current.onError?.();
        return;
      }
      const ms = new MS();
      url = W.URL.createObjectURL(ms);
      video.src = url;
      await new Promise((res) => ms.addEventListener("sourceopen", res, { once: true }));
      if (dead) return;
      const AHEAD = 40; // seconds buffered ahead of the playhead
      const KEEP = 60; // seconds kept behind it
      const feed = async (st: PlanStream) => {
        const sb = ms.addSourceBuffer(type(st));
        if (p!.sequence) sb.mode = "sequence";
        const wait = () =>
          new Promise<void>((res, rej) => {
            const done = () => {
              sb.removeEventListener("updateend", done);
              sb.removeEventListener("error", err);
              res();
            };
            const err = () => {
              sb.removeEventListener("updateend", done);
              sb.removeEventListener("error", err);
              rej(new Error("append failed"));
            };
            sb.addEventListener("updateend", done);
            sb.addEventListener("error", err);
          });
        const append = async (buf: ArrayBuffer) => {
          const w = wait();
          sb.appendBuffer(buf);
          await w;
        };
        const ahead = () => {
          const b = sb.buffered;
          return b.length ? b.end(b.length - 1) - video.currentTime : 0;
        };
        for (let i = 0; i < st.urls.length && !dead; i++) {
          while (!dead && i > 1 && ahead() > AHEAD) await sleep(400);
          if (dead) return;
          if (sb.buffered.length && video.currentTime - sb.buffered.start(0) > KEEP + 20) {
            const w = wait();
            sb.remove(0, video.currentTime - KEEP);
            await w;
          }
          let buf: ArrayBuffer;
          try {
            buf = await p!.fetch(st.urls[i]);
          } catch (e) {
            if (i <= 1) throw e;
            break; // ran past the end
          }
          if (dead) return;
          await append(buf);
          if (st.kind === "video" && i === 1 && !dead) {
            // recordings can start mid-timeline: jump to the first frame
            if (sb.buffered.length && sb.buffered.start(0) > video.currentTime + 0.1) video.currentTime = sb.buffered.start(0);
            setReady(true);
            cb.current.onReady?.();
            if (autoPlay)
              video.play?.().catch(() => {
                // the browser refused to start with sound: play muted rather than not at all
                video.muted = true;
                video.play?.().catch(() => {});
              });
          }
        }
      };
      try {
        await Promise.all(p.streams.map(feed));
        if (!dead && ms.readyState === "open") ms.endOfStream();
      } catch {
        if (!dead) cb.current.onError?.();
      }
    })();
    return () => {
      dead = true;
      try {
        video.pause();
        video.removeAttribute("src");
        video.load();
      } catch {
        /* ignore */
      }
      if (url) {
        try {
          ((video.ownerDocument?.defaultView as any) ?? window).URL.revokeObjectURL(url);
        } catch {
          /* ignore */
        }
      }
    };
  }, deps);
  return (
    <video
      ref={(v) => {
        (ref as any).current = v;
        videoRef?.(v);
      }}
      muted={muted}
      loop={loop}
      playsInline
      onEnded={onEnded}
      onError={() => cb.current.onError?.()}
      style={{ objectFit: "cover", opacity: ready ? 1 : 0, transition: "opacity 400ms", ...style }}
    />
  );
}

/**
 * <video> playing a game's store trailer. `seconds` caps how much is loaded
 * (icon previews), `sound` adds the audio track.
 */
export function TrailerVideo({
  appid,
  sound = false,
  seconds,
  loop = true,
  quality = "low",
  style,
  onReady,
  onEnded,
  onNone,
  onError,
}: {
  appid: number;
  sound?: boolean;
  seconds?: number;
  loop?: boolean;
  quality?: "low" | "high";
  style?: CSSProperties;
  onReady?: () => void;
  onEnded?: () => void;
  onNone?: () => void;
  onError?: () => void;
}) {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let alive = true;
    setPlans(null);
    setAttempt(0);
    setFailed(false);
    setMissing(false);
    trailerPlans(appid, sound, seconds, quality).then((next) => {
      if (alive) { setMissing(next === null); setPlans(next ?? []); }
    }).catch(() => {
      if (alive) { setMissing(false); setPlans([]); }
    });
    return () => { alive = false; };
  }, [appid, sound, seconds, quality]);
  useEffect(() => {
    if (plans && plans.length === 0 && !failed) {
      setFailed(true);
      if (missing) onNone?.();
      else onError?.();
    }
    if (plans && plans.length > 0 && attempt >= plans.length && !failed) {
      setFailed(true);
      onError?.();
    }
  }, [plans, attempt, failed, missing, onNone, onError]);
  if (plans === null) return null;
  if (failed || plans.length === 0 || attempt >= plans.length) return null;
  return (
    <SegmentVideo
      key={`${appid}:${attempt}`}
      plan={async () => plans[attempt] ?? null}
      deps={[appid, attempt]}
      muted={!sound}
      loop={loop}
      style={style}
      onReady={onReady}
      onEnded={onEnded}
      onNone={() => { setAttempt((current) => current + 1); }}
      onError={() => { setAttempt((current) => current + 1); }}
    />
  );
}

// ───────────── videos stored on the Deck ─────────────

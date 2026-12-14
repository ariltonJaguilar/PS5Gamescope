"""PS5Gamescope backend for settings, sound packs and local media."""


try:
    import base64

    def _b64(raw: bytes) -> str:
        return base64.b64encode(raw).decode("ascii")
except Exception:  # pragma: no cover
    import binascii

    def _b64(raw: bytes) -> str:
        return binascii.b2a_base64(raw, newline=False).decode("ascii")


import json


import os


import shutil


import zlib


import re


import asyncio


import time


try:
    import secrets
except Exception:  # pragma: no cover
    secrets = None


import decky


IMAGE_EXT = (".png", ".jpg", ".jpeg", ".webp", ".gif")


def _settings_path() -> str:
    return os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "settings.json")


def _wallpaper_dirs():
    current = os.path.join(decky.DECKY_PLUGIN_RUNTIME_DIR, "wallpapers")
    legacy = os.path.join(os.path.dirname(decky.DECKY_PLUGIN_RUNTIME_DIR), "DeckHomeThemes", "wallpapers")
    return current, legacy


def _sounds_dir() -> str:
    return os.path.join(decky.DECKY_HOME, "sounds")


def _mime(name: str) -> str:
    n = name.lower()
    if n.endswith(".png"):
        return "image/png"
    if n.endswith(".webp"):
        return "image/webp"
    if n.endswith(".gif"):
        return "image/gif"
    return "image/jpeg"


def _data_url(raw: bytes, mime: str) -> str:
    return f"data:{mime};base64," + _b64(raw)


def _safe_name(name: str) -> str:
    # Only plain file names inside our folders.
    return os.path.basename(name or "")






class _VideoIndex:
    def __init__(self):
        self.token = secrets.token_hex(12) if secrets is not None else os.urandom(12).hex()
        self.port = 0
        self.server = None

    def url(self, path: str) -> str:
        return f"http://127.0.0.1:{self.port}/{self.token}/{path}"


_vi = _VideoIndex()


def _vid(path: str) -> str:
    return f"{zlib.crc32(path.encode('utf-8', 'surrogateescape')) & 0xFFFFFFFF:08x}{len(path):03x}"


AUDIO_EXT = {".wav": "audio/wav", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".oga": "audio/ogg", ".flac": "audio/flac", ".m4a": "audio/mp4", ".opus": "audio/ogg"}
_music_files = {}  # id -> absolute path (tracks, covers)
_MUSIC_EXT = {".mp3", ".flac", ".ogg", ".oga", ".opus", ".m4a", ".wav"}
_COVER_NAMES = ("cover", "folder", "front", "album", "albumart")

def _media_roots():
    home = decky.DECKY_USER_HOME
    roots = [os.path.join(home, n) for n in ("Videos", "Downloads", "Desktop", "Movies")]
    for media in ("/run/media", "/run/media/" + os.path.basename(home), "/media"):
        try:
            for n in os.listdir(media):
                p = os.path.join(media, n)
                if os.path.isdir(p) and p not in roots and n != os.path.basename(home):
                    roots.append(p)
        except Exception:
            pass
    return [r for r in roots if os.path.isdir(r)]


def _steam_libraries():
    home = decky.DECKY_USER_HOME
    out = []
    for steam in (os.path.join(home, ".local/share/Steam"), os.path.join(home, ".steam/steam")):
        vdf = os.path.join(steam, "steamapps", "libraryfolders.vdf")
        cands = [steam]
        try:
            with open(vdf, encoding="utf-8", errors="replace") as f:
                cands += re.findall(r'"path"\s+"([^"]+)"', f.read())
        except Exception:
            pass
        for c in cands:
            c = c.replace("\\\\", "/")
            sa = os.path.join(c, "steamapps")
            if os.path.isdir(sa) and os.path.realpath(sa) not in [os.path.realpath(x) for x in out]:
                out.append(sa)
    return out


def _soundtrack_ids(steamapps: str):
    """{install folder name: appid} from the library's app manifests."""
    ids = {}
    try:
        for n in os.listdir(steamapps):
            if n.startswith("appmanifest_") and n.endswith(".acf"):
                try:
                    with open(os.path.join(steamapps, n), encoding="utf-8", errors="replace") as f:
                        m = re.search(r'"installdir"\s+"([^"]+)"', f.read())
                    if m:
                        ids[m.group(1).lower()] = int(n[12:-4])
                except Exception:
                    pass
    except Exception:
        pass
    return ids


def _track_title(name: str):
    t = os.path.splitext(name)[0].replace("_", " ")
    t = re.sub(r"^\s*(?:\d{1,2}[-.]\s*)?\d{1,3}\s*[-._)]?\s+", "", t)  # "01 - ", "1-02. "
    return t.strip() or os.path.splitext(name)[0]


_MUSIC_PREFER = (".flac", ".mp3", ".m4a", ".ogg", ".opus", ".oga", ".wav")


def _drop_format_copies(tracks):
    by_title = {}
    for t in tracks:
        by_title.setdefault(t["title"].casefold(), []).append(t)
    keep = set()
    for group in by_title.values():
        exts = {os.path.splitext(t["file"])[1].lower() for t in group}
        if len(exts) > 1:
            best = min(exts, key=lambda e: _MUSIC_PREFER.index(e) if e in _MUSIC_PREFER else 99)
            group = [t for t in group if os.path.splitext(t["file"])[1].lower() == best]
        keep.update(id(t) for t in group)
    return [t for t in tracks if id(t) in keep]


def _music_album(folder: str, name: str, source: str, appid: int = 0, budget=None, files_out=None, top_only=False):
    """One album: the music files in `folder` and its subfolders (up to three levels; a subfolder's name is the
    track's "disc"). Track ids are registered in `files_out` (default: the served table)."""
    files_out = _music_files if files_out is None else files_out
    tracks, covers = [], []
    for root, dirs, files in os.walk(folder):
        if budget is not None and budget[0] <= 0:
            break
        dirs[:] = sorted(d for d in dirs if not d.startswith("."))
        if top_only or root[len(folder):].count(os.sep) > 2:
            dirs[:] = []
        for n in sorted(files):
            if budget is not None:
                budget[0] -= 1
                if budget[0] <= 0:
                    break
            ext = os.path.splitext(n)[1].lower()
            p = os.path.join(root, n)
            if ext in _MUSIC_EXT:
                try:
                    size = os.path.getsize(p)
                except Exception:
                    continue
                if size < 16 * 1024:
                    continue
                tid = _vid(p)
                files_out[tid] = p
                tracks.append({"id": tid, "title": _track_title(n), "file": n, "url": _vi.url(f"m/{tid}"), "size": size,
                               "disc": os.path.relpath(root, folder) if root != folder else ""})
            elif ext in (".jpg", ".jpeg", ".png", ".webp"):
                covers.append(p)
    tracks = _drop_format_copies(tracks)
    if not tracks:
        return None
    cover = ""
    if covers:
        best = sorted(covers, key=lambda c: (not os.path.splitext(os.path.basename(c))[0].lower().startswith(_COVER_NAMES), len(c)))[0]
        cid = _vid(best)
        files_out[cid] = best
        cover = _vi.url(f"m/{cid}")
    return {"id": _vid(folder), "name": name, "source": source, "appid": appid, "cover": cover, "tracks": tracks[:400]}


def _list_music():
    # The scan runs in a worker thread while the media server keeps serving: the served table is replaced in one
    # step at the end (ids are stable, they come from the path), never emptied first. Emptying it at the start made
    # every track URL a 404 for the length of a scan, so a track that ended (or Chromium's next range request)
    # during one failed, and the player skipped through the rest of the album to its end.
    global _music_files
    found = {}
    albums = _scan_music(found)
    _music_files = {**_music_files, **found} if len(_music_files) < 50000 else found
    return albums


def _scan_music(found):
    albums, seen = [], set()
    budget = [20000]
    for sa in _steam_libraries():
        mdir = os.path.join(sa, "music")
        try:
            names = sorted(os.listdir(mdir))
        except Exception:
            continue
        ids = _soundtrack_ids(sa)
        for n in names:
            p = os.path.join(mdir, n)
            if os.path.isdir(p) and os.path.realpath(p) not in seen:
                seen.add(os.path.realpath(p))
                a = _music_album(p, n, "steam", ids.get(n.lower(), 0), budget, found)
                if a:
                    albums.append(a)
    home = decky.DECKY_USER_HOME
    roots = [os.path.join(home, "Music")]
    for r in _media_roots():
        if r.startswith(("/run/media", "/media")):
            roots += [os.path.join(r, "Music"), os.path.join(r, "MUSIC"), os.path.join(r, "PSP", "MUSIC")]
    for r in roots:
        if not os.path.isdir(r) or os.path.realpath(r) in seen:
            continue
        seen.add(os.path.realpath(r))
        loose = _music_album(r, os.path.basename(r), "local", 0, [400], found, top_only=True) if any(
            os.path.splitext(n)[1].lower() in _MUSIC_EXT for n in os.listdir(r)) else None
        try:
            subs = sorted(n for n in os.listdir(r) if not n.startswith(".") and os.path.isdir(os.path.join(r, n)))
        except Exception:
            subs = []
        if loose:  # files right in the folder: one album named after it (without its subfolders)
            albums.append(loose)
        for n in subs:
            a = _music_album(os.path.join(r, n), n, "local", 0, budget, found)
            if a:
                albums.append(a)
    return albums[:300]


def _bundled_sounds_dir():
    return os.path.join(decky.DECKY_PLUGIN_DIR, "defaults", "sounds")


def _sound_file(folder, name):
    """Resolve only audio files from a local or bundled sound pack."""
    from urllib.parse import unquote

    folder, name = unquote(folder), unquote(name)
    if not folder or _safe_name(folder) != folder or not name or _safe_name(name) != name:
        return None
    if os.path.splitext(name)[1].lower() not in AUDIO_EXT:
        return None
    for directory in (_sounds_dir(), _bundled_sounds_dir()):
        root = os.path.realpath(directory)
        path = os.path.realpath(os.path.join(root, folder, name))
        if path.startswith(root + os.sep) and os.path.isfile(path):
            return path
    return None


async def _send(writer, status: str, headers: dict, body: bytes = b""):
    head = f"HTTP/1.1 {status}\r\n" + "".join(f"{k}: {v}\r\n" for k, v in headers.items()) + "\r\n"
    writer.write(head.encode("latin-1") + body)
    await writer.drain()


async def _serve(reader, writer):
    try:
        line = (await asyncio.wait_for(reader.readline(), 15)).decode("latin-1").strip()
        req_headers = {}
        while True:
            h = (await asyncio.wait_for(reader.readline(), 15)).decode("latin-1")
            if h in ("\r\n", "\n", ""):
                break
            k, _, v = h.partition(":")
            req_headers[k.strip().lower()] = v.strip()
        parts = line.split(" ")
        method = parts[0] if parts else ""
        path = parts[1].split("?", 1)[0] if len(parts) > 1 else "/"
        base = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Range", "Access-Control-Expose-Headers": "Content-Length, Content-Range", "Connection": "close", "Cache-Control": "no-store"}
        if method == "OPTIONS":
            await _send(writer, "204 No Content", base)
            return
        seg = path.strip("/").split("/")
        fpath = None
        if len(seg) >= 3 and seg[0] == _vi.token:
            if seg[1] == "s" and len(seg) == 4:
                fpath = _sound_file(seg[2], seg[3])
            elif seg[1] == "m" and len(seg) == 3:
                fpath = _music_files.get(seg[2])
        if method not in ("GET", "HEAD") or not fpath or not os.path.isfile(fpath):
            await _send(writer, "404 Not Found", {**base, "Content-Length": "0"})
            return
        size = os.path.getsize(fpath)
        ext = os.path.splitext(fpath)[1].lower()
        ctype = AUDIO_EXT.get(ext) or _mime(fpath)
        start, end = 0, size - 1
        status = "200 OK"
        rng = re.match(r"bytes=(\d*)-(\d*)", req_headers.get("range", ""))
        if rng and size:
            if rng.group(1):
                start = int(rng.group(1))
                if rng.group(2):
                    end = min(int(rng.group(2)), size - 1)
            elif rng.group(2):
                start = max(0, size - int(rng.group(2)))
            if start > end:
                await _send(writer, "416 Range Not Satisfiable", {**base, "Content-Range": f"bytes */{size}", "Content-Length": "0"})
                return
            status = "206 Partial Content"
        hdr = {**base, "Content-Type": ctype, "Accept-Ranges": "bytes", "Content-Length": str(end - start + 1)}
        if status.startswith("206"):
            hdr["Content-Range"] = f"bytes {start}-{end}/{size}"
        await _send(writer, status, hdr)
        if method == "HEAD":
            return
        with open(fpath, "rb") as f:
            f.seek(start)
            left = end - start + 1
            while left > 0:
                buf = f.read(min(262144, left))
                if not buf:
                    break
                writer.write(buf)
                await writer.drain()
                left -= len(buf)
    except Exception:
        pass
    finally:
        try:
            writer.close()
        except Exception:
            pass


async def _ensure_server():
    if _vi.server is not None:
        return True
    try:
        _vi.server = await asyncio.start_server(_serve, "127.0.0.1", 0)
        _vi.port = _vi.server.sockets[0].getsockname()[1]
        return True
    except Exception as e:
        decky.logger.error(f"video server failed: {e}")
        _vi.server = None
        return False


class Plugin:
    async def power_action(self, action: str):
        """Run a requested device power/session action from the PS5 home menu."""
        commands = {
            "suspend": ["systemctl", "suspend"],
            "poweroff": ["systemctl", "poweroff"],
            "reboot": ["systemctl", "reboot"],
            "desktop": ["steamosctl", "switch-to-desktop-mode"],
        }
        command = commands.get(str(action or ""))
        if not command or not shutil.which(command[0]):
            return False
        try:
            process = await asyncio.create_subprocess_exec(
                *command,
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL,
            )
            # Session actions intentionally replace/suspend this process. Don't
            # wait for completion, which can hang while the session is exiting.
            await asyncio.sleep(0.25)
            return True
        except Exception as e:
            decky.logger.error(f"power action failed ({action}): {e}")
            return False

    async def steam_profile_summary(self, steamid: str):
        """Read the signed-in user's public Steam level, game count, and badge icons."""
        import re
        import html
        steamid = str(steamid or "").strip()
        if not re.fullmatch(r"\d{17}", steamid):
            return None
        cached = getattr(self, "_steam_profile_summary_cache", {}).get(steamid)
        if cached and time.monotonic() - cached[0] < 1800:
            return cached[1]

        def fetch():
            from urllib.request import Request
            from theme_network import urlopen

            def read(url):
                with urlopen(Request(url, headers={"User-Agent": "PS5Gamescope/1.10", "Accept": "text/html"}), timeout=8) as response:
                    return response.read(2 * 1024 * 1024).decode("utf-8", "replace")

            base = "https://steamcommunity.com/profiles/" + steamid + "/"
            profile = read(base)
            badges_page = read(base + "badges/")
            level_match = re.search(r'class="friendPlayerLevelNum"[^>]*>\s*(\d+)', profile)
            if not level_match:
                level_match = re.search(r'class="friendPlayerLevelNum"[^>]*>\s*(\d+)', badges_page)
            games_match = re.search(
                r'class="count_link_label"[^>]*>\s*Games\s*</span>\s*(?:&nbsp;|\s)*<span class="profile_count_link_total"[^>]*>\s*(\d+)',
                profile,
                re.IGNORECASE,
            )
            icons = []
            for tag in re.findall(r'<img\b[^>]*>', badges_page, re.IGNORECASE):
                if not re.search(r'class="[^"]*\bbadge_icon\b', tag, re.IGNORECASE):
                    continue
                src = re.search(r'\bdata-delayed-image="(https://[^\"]+)"', tag, re.IGNORECASE)
                if not src:
                    src = re.search(r'\bsrc="(https://[^\"]+)"', tag, re.IGNORECASE)
                if not src:
                    continue
                url = html.unescape(src.group(1))
                if not any(path in url for path in ("steamstatic.com/community_assets/images/items/", "steamstatic.com/public/images/badges/")) or url in icons:
                    continue
                icons.append(url)
                if len(icons) >= 8:
                    break
            return {
                "level": int(level_match.group(1)) if level_match else None,
                "games": int(games_match.group(1)) if games_match else None,
                "badges": icons,
            }

        try:
            data = await asyncio.to_thread(fetch)
        except Exception as e:
            decky.logger.info(f"Steam profile summary unavailable: {e}")
            data = {"level": None, "games": None, "badges": []}
        cache = getattr(self, "_steam_profile_summary_cache", {})
        cache[steamid] = (time.monotonic(), data)
        self._steam_profile_summary_cache = cache
        return data

    async def get_settings(self):
        path = _settings_path()
        legacy = os.path.join(os.path.dirname(decky.DECKY_PLUGIN_SETTINGS_DIR), "DeckHomeThemes", "settings.json")
        for candidate in dict.fromkeys((path, legacy)):
            try:
                with open(candidate, encoding="utf-8") as file:
                    data = json.load(file)
                return data if isinstance(data, dict) else None
            except FileNotFoundError:
                continue
            except (OSError, ValueError) as error:
                decky.logger.error(f"failed to read settings: {error}")
                return None
        return {}

    async def set_settings(self, settings: dict) -> bool:
        if not isinstance(settings, dict):
            return False
        path = _settings_path()
        tmp = path + ".tmp"
        try:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(settings, f, ensure_ascii=False, indent=2)
            os.replace(tmp, path)
            return True
        except Exception as e:
            decky.logger.error(f"failed to write settings: {e}")
            return False

    async def log_frontend(self, level: str, msg: str):
        (decky.logger.error if level == "error" else decky.logger.info)(f"[frontend] {msg}")

    async def list_sound_packs(self):
        packs = {}
        for directory in (_bundled_sounds_dir(), _sounds_dir()):
            if not os.path.isdir(directory):
                continue
            for entry in os.listdir(directory):
                # Fresh installs use the renamed bundled copies. Existing folders are left untouched.
                if entry in ("CustomGameScope PS5 Focus", "CustomGameScope PS5 Home"):
                    continue
                folder = os.path.join(directory, entry)
                try:
                    with open(os.path.join(folder, "pack.json"), encoding="utf-8") as file:
                        meta = json.load(file)
                    packs[entry] = {
                        "name": meta.get("name") or entry,
                        "folder": entry,
                        "files": sorted(name for name in os.listdir(folder)
                                        if os.path.splitext(name)[1].lower() in AUDIO_EXT),
                        "mappings": meta.get("mappings") or {},
                        "ignore": meta.get("ignore") or [],
                        "music": bool(meta.get("music")),
                        "author": meta.get("author") or "",
                    }
                except (FileNotFoundError, NotADirectoryError):
                    continue
                except (AttributeError, OSError, ValueError) as error:
                    decky.logger.warning(f"bad pack {entry}: {error}")
        return [packs[key] for key in sorted(packs)]

    async def list_wallpapers(self):
        directory, legacy = _wallpaper_dirs()
        os.makedirs(directory, exist_ok=True)
        files = {name for folder in (directory, legacy) if os.path.isdir(folder)
                 for name in os.listdir(folder) if name.lower().endswith(IMAGE_EXT)}
        return {"dir": directory, "files": sorted(files)}

    async def get_wallpaper(self, name: str):
        if not name or _safe_name(name) != name or not name.lower().endswith(IMAGE_EXT):
            return None
        for folder in _wallpaper_dirs():
            root = os.path.realpath(folder)
            path = os.path.realpath(os.path.join(root, name))
            if path.startswith(root + os.sep) and os.path.isfile(path):
                with open(path, "rb") as file:
                    return _data_url(file.read(), _mime(path))
        return None

    async def media_server(self):
        if not await _ensure_server():
            return None
        return {"base": f"http://127.0.0.1:{_vi.port}/{_vi.token}"}

    async def list_music(self):
        if not await _ensure_server():
            return {"ok": False, "albums": []}
        try:
            albums = await asyncio.get_event_loop().run_in_executor(None, _list_music)
            return {"ok": True, "albums": albums}
        except Exception as e:
            decky.logger.error(f"music scan failed: {e}")
            return {"ok": False, "albums": []}

    async def _main(self):
        os.makedirs(_wallpaper_dirs()[0], exist_ok=True)

    async def _unload(self):
        try:
            if _vi.server is not None:
                _vi.server.close()
                _vi.server = None
        except Exception:
            pass

    async def _uninstall(self):
        # Decky also invokes this for manual ZIP reinstalls. User preferences and
        # installed theme resources deliberately outlive the plugin directory.
        await self._unload()

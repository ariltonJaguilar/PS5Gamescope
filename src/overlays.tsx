import { useEffect, useRef, useState } from "react";
import { ControllerGlyph } from "./ControllerGlyph";
import { Press, setModalInput } from "./input";
import type { Game } from "./library";
import { TrailerVideo } from "./media";
import { mediaVars, MEDIA_CSS, useMediaSettings } from "./mediaCenter";
import { musicPlayer } from "./musicPlayer";
import { playSound } from "./steam";
import { usePs5Locale } from "./themes/ps5Locale";

export type Overlay = { kind: "trailer"; game: Game } | { kind: "music" } | null;

function useModal(handler: (p: Press) => boolean) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    setModalInput((p) => ref.current(p));
    return () => setModalInput(null);
  }, []);
}

/** A video with sound is playing: hold the shared music player until it closes. */
function useMusicHold() {
  useEffect(() => musicPlayer.hold(), []);
}

export function TrailerPlayer({ game, onClose }: { game: Game; onClose: () => void }) {
  const s = useMediaSettings();
  const locale = usePs5Locale();
  const pt = locale === "pt-BR";
  const [state, setState] = useState<"loading" | "playing" | "none" | "error">("loading");
  const [showInfo, setShowInfo] = useState(true);
  useMusicHold();
  useEffect(() => {
    if (state !== "playing") return;
    const t = setTimeout(() => setShowInfo(false), 3500);
    return () => clearTimeout(t);
  }, [state]);
  useModal((p) => {
    if (p.btn === "b" || p.btn === "a") {
      onClose();
      playSound("back");
    } else setShowInfo(true);
    return true;
  });
  return (
    <div className="dht-media" data-theme={s.theme} style={{ ...mediaVars(s), background: "#000" }} onClick={onClose}>
      <style>{MEDIA_CSS}</style>
      <TrailerVideo appid={game.appid} sound quality="high" loop={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} onReady={() => setState("playing")} onNone={() => setState("none")} onError={() => setState("error")} onEnded={onClose} />
      <div className="dht-media-info" style={{ opacity: showInfo || state !== "playing" ? 1 : 0 }}>
        <div style={{ fontSize: 22 }}>{game.name} · {state === "loading" ? (pt ? "Carregando trailer…" : "Loading trailer…") : state === "none" ? (pt ? "Trailer indisponível" : "Trailer unavailable") : state === "error" ? (pt ? "Erro de codec ou falha ao reproduzir o vídeo" : "Codec error or video playback failed") : "Trailer"}</div>
        <div style={{ fontSize: 14, color: "var(--m-sub)", marginTop: 6 }}><ControllerGlyph button="B" /> {pt ? "Fechar" : "Close"}</div>
      </div>
    </div>
  );
}

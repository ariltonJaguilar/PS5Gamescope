import { useLayoutEffect, useRef, useState } from "react";
import { getSteamControllerGlyph } from "./steam";

// These are Steam's action IDs, not the button IDs in navigation events.
const ACTIONS = { A: 0, B: 1, X: 2, Y: 3, LEFT: 4, RIGHT: 5, UP: 6, DOWN: 7, SELECT: 10, MENU: 11, L1: 12, R1: 13, L2: 14, R2: 15 } as const;
export type ControllerButton = keyof typeof ACTIONS | "STEAM";

type GlyphInfo = { nControllerType: number; nControllerStyle: number };
type GlyphSource = {
  GetValue(): GlyphInfo;
  Subscribe(listener: () => void): { Unsubscribe(): void };
};
type SteamNavigationWindow = { FocusNavController?: { NavigationSourceGlyphInfo?: GlyphSource } };

export function ControllerGlyph({ button, fallback, size = "1.4em" }: {
  button: ControllerButton;
  fallback?: string;
  size?: number | string;
}) {
  const root = useRef<HTMLSpanElement>(null);
  const [info, setInfo] = useState<GlyphInfo>();
  const [failedPath, setFailedPath] = useState<string>();
  useLayoutEffect(() => {
    const host = root.current?.ownerDocument.defaultView as SteamNavigationWindow | null;
    const source = host?.FocusNavController?.NavigationSourceGlyphInfo
      ?? (globalThis as SteamNavigationWindow).FocusNavController?.NavigationSourceGlyphInfo;
    if (!source) return;
    const refresh = () => setInfo(source.GetValue());
    const subscription = source.Subscribe(refresh);
    refresh();
    return () => subscription.Unsubscribe();
  }, []);

  const path = button === "STEAM"
    ? "https://steamloopback.host/steaminputglyphs/sc_button_steam.svg"
    : getSteamControllerGlyph(ACTIONS[button], info?.nControllerType, info?.nControllerStyle);
  return <span ref={root} className="dht-controller-glyph" style={{ display: "inline-flex", alignItems: "center", verticalAlign: "middle", flex: "none", height: size }} aria-hidden="true">
    {path && path !== failedPath
      ? <img src={path} alt="" draggable={false} onError={() => setFailedPath(path)} style={{ display: "block", width: "auto", height: "100%", maxWidth: "3em", objectFit: "contain" }} />
      : <span style={{ display: "inline-grid", placeItems: "center", minWidth: "1.5em", height: "100%", padding: "0 .3em", boxSizing: "border-box", border: "1px solid currentColor", borderRadius: 4, font: "600 .83em/1 system-ui", whiteSpace: "nowrap" }}>{fallback ?? button}</span>}
  </span>;
}

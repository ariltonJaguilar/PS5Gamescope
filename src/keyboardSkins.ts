// Skins for Steam's on-screen (virtual) keyboard, one per console look.
//
// How Steam draws the keyboard (read from Steam's own client code, SteamDatabase/SteamTracking
// ClientExtracted/steamui/sp.js + css/sp.css, and the CSS Loader keyboard themes on deckthemes.com):
//  * Every Steam UI window (Big Picture "SP", the Quick Access and Steam menu overlays, a standalone
//    keyboard window) has its own VirtualKeyboardManager and renders the keyboard into its OWN document.
//    That is why CSS Loader keyboard themes inject into "bigpicture", "QuickAccess" and "MainMenu".
//  * DOM: div.VirtualKeyboardContainer (+ Positioner / backdrop) > div.Keyboard.Layout_<name>.<theme>
//    > div.KeyboardRow.Row_N > div[display:contents] > div.KeyboardKeyHitArea.<size class>
//    > div.KeyboardKey.<type class>.Col_N.KeyTheme_<key>[.Focused|.Touched|.ToggleOn] > span(s).
//    <theme> is "DefaultTheme" or the Points Shop keyboard the user equipped (Pumpkin, Grape, ...).
//  * Colours come from CSS variables on .Keyboard.<theme> (--background-color, --key-background-color,
//    --key-focused-background-color, --key-enter-..., --key-touched-...), shape from plain rules.
//  * Class names are webpack hashes. We look them up in Steam's class module (findClassModule, the
//    same map CSS Loader uses to translate its legacy "virtualkeyboard_KeyboardKey_2KhPX" names) and
//    fall back to the hashes of the build read on 2026-10-12.
//
// What we inject: one <style id="dht-kb-skin"> per Steam window document. Every selector starts at
// the keyboard's own element (.Keyboard.DefaultTheme) and only styles it and the keys inside it, never
// the container / Positioner (another fix handles the keyboard sliding with "Hide the whole bar").
// Precedence: a Points Shop keyboard wins (we only match .DefaultTheme), a CSS Loader keyboard theme
// wins (we remove ours from a document that has a css-loader-style touching the keyboard), and the
// "Keyboard skin" setting turns ours off. Nothing here has run on a Deck yet.
import { findClassModule } from "@decky/ui";
import { getSettings, onSettingsChange, type Settings } from "./settings";
import { getUiDocument } from "./cssvars";
import { recordKeyboardEvent } from "./keyboardLifecycle";

// ───────────── Steam's keyboard class names ─────────────
const NAMES = ["Keyboard", "KeyboardKey", "Touched", "Focused", "ToggleOn", "ToggleOneShot", "ShiftedLabel", "KeyboardKeyHitArea", "KeyboardRow",
  "KeyboardMetaKey", "KeyboardTabKey", "KeyboardCapsKey", "KeyboardLeftShift", "KeyboardRightShift", "KeyboardEnter", "KeyboardBackspace",
  "KeyboardSpacebar", "KeyboardExtendedKey", "KeyboardExtendedRow", "ActionButtonGlyph", "KeyboardEmojiKey", "EmojiKeyboard", "VirtualKeyboardContainer"] as const;
export type KbClasses = Record<(typeof NAMES)[number], string>;
/** Hashes of the Steam client build read on 2026-10-12 (module 27752 in steamui/sp.js). Used only when the lookup fails. */
export const FALLBACK_CLASSES: KbClasses = {
  Keyboard: "_45rH7-kY4P2uVEb3TxZhm", KeyboardKey: "_2KhPXikozxMpbIRo_6jPxW", Touched: "_3UFQq1GinEyksceos-TETi", Focused: "_21EoN2ZlmHNY3fjho_HMae",
  ToggleOn: "_3Qrs-joZ6-thivj7i8Yz7V", ToggleOneShot: "_2Vf7IHwlXeL8PLf5efjraF", ShiftedLabel: "_3FZukK3yuHnaZ_X3yujMNS", KeyboardKeyHitArea: "_1YqjVUO3KYLRq_mer-HsUX",
  KeyboardRow: "d-_DJF8LavBgxrCblp2Kb", KeyboardMetaKey: "_1WbIjnypHqw8t8_NFQHPJr", KeyboardTabKey: "_3GfcsK1T47BLa5UQ3e4Xh3", KeyboardCapsKey: "NGv5FNsp6c4OnD0_KOiDl",
  KeyboardLeftShift: "_2ye7YjL-n6ql_6UPyf5ptv", KeyboardRightShift: "iMZ3TXDTLXYVzU8Q7A9yP", KeyboardEnter: "IunX6VHNYj-i8dv5WJzpM", KeyboardBackspace: "_3LsB3VZBjMjAp0RCa_3MGS",
  KeyboardSpacebar: "ia41Q17gwzFVtCRdemWuj", KeyboardExtendedKey: "_394j7ePdMBWfyCIZbfS0Ju", KeyboardExtendedRow: "_21EW_imp2Bl3g32V1Fycsp", ActionButtonGlyph: "_3VtXfHDGV1q2LCVruVnHed",
  KeyboardEmojiKey: "_1whNsra3e-PuFW0jR1OI-l", EmojiKeyboard: "icETE9iCHGboSBErr54gt", VirtualKeyboardContainer: "_33MO29eFMotoHmrmT1-6sw",
};
let resolved: { classes: KbClasses; from: "steam" | "fallback" } | null = null;
export function keyboardClasses(): { classes: KbClasses; from: "steam" | "fallback" } {
  if (resolved) return resolved;
  let m: any;
  try {
    m = findClassModule((x: any) => typeof x?.KeyboardKey === "string" && typeof x?.Touched === "string" && typeof x?.VirtualKeyboardContainer === "string" && typeof x?.Keyboard === "string");
  } catch {
    m = undefined;
  }
  if (m) {
    const classes = { ...FALLBACK_CLASSES };
    for (const n of NAMES) if (typeof m[n] === "string" && /^[\w-]+$/.test(m[n])) classes[n] = m[n];
    resolved = { classes, from: "steam" };
  } else resolved = { classes: FALLBACK_CLASSES, from: "fallback" };
  return resolved;
}

// ───────────── the skins ─────────────
export type KbLook = "ps5";
interface Skin {
  name: string;
  /** What the skin is based on (shown in the handoff notes / preview sheet). */
  ref: string;
  font: string;
  panel: string; // keyboard background, any CSS background
  panelEdge?: string; // box-shadow of the keyboard (an inset top edge; a border would change its height)
  /** Extra space around each key in px [vertical, horizontal], taken from the key itself so the hit areas and rows keep Steam's sizes. */
  gap?: [number, number];
  radius: string;
  key: string; keyImg?: string; keyText: string; keyShift?: string; keyBorder?: string; keyShadow?: string;
  fn: string; fnImg?: string; fnText: string;
  enter?: string; enterImg?: string; enterText?: string;
  back?: string; backImg?: string; backText?: string;
  space?: string; spaceImg?: string; spaceText?: string;
  arrows?: string; arrowsImg?: string; arrowsText?: string; // the other meta keys: emoji, layout, arrows, paste, hide
  focus: string; focusImg?: string; focusText: string; focusShadow?: string; focusBorder?: string; focusScale?: number;
  press: string; pressText: string;
  toggle: string; toggleText: string;
  /** Controller glyph pictures on keys are white; "dark" darkens them on light keys. */
  glyphs?: "light" | "dark"; focusGlyphs?: "light" | "dark";
  weight?: number; textShadow?: string; size?: string; align?: "right";
  extra?: (S: string, c: KbClasses) => string;
}
const SONY = `"SST", "SST Roman", "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
export const SKINS: Record<KbLook, Skin> = {
  ps5: {
    name: "PS5", ref: "PS5 on-screen keyboard: near-black panel, borderless letters, darker function row, white rounded focus frame",
    font: SONY, panel: "#16171a", radius: "6px", gap: [1, 1],
    key: "#1d1e21", keyText: "#f2f2f2", keyShift: "#8c8d91",
    fn: "#26282c", fnText: "#f2f2f2", enter: "#26282c", enterText: "#ffffff",
    focus: "#34363b", focusText: "#ffffff", focusShadow: "inset 0 0 0 2px #f4f4f4, 0 0 12px #ffffff40",
    press: "#f4f4f4", pressText: "#111", toggle: "#3b3d42", toggleText: "#fff", glyphs: "light", focusGlyphs: "light", weight: 500,
    extra: (S, c) => `${S} .${c.KeyboardMetaKey},${S} .${c.KeyboardEnter},${S} .${c.KeyboardBackspace},${S} .${c.KeyboardLeftShift},${S} .${c.KeyboardRightShift},${S} .${c.KeyboardTabKey},${S} .${c.KeyboardCapsKey},${S} .${c.KeyboardSpacebar}{box-shadow:inset 0 0 0 1px #3a3c40}`,
  },
};

export function keyboardLookFor(s: Pick<Settings, "enabled" | "keyboardSkin">): KbLook | null {
  return s.enabled && s.keyboardSkin === true ? "ps5" : null;
}

// ───────────── room for the keyboard ─────────────
/** How far Steam's on-screen keyboard reaches up from the bottom of `doc`'s window (0 when it is closed or in another
 *  window). Steam lays the keyboard out at the bottom of the page with no z-index of its own, so our full-screen themed
 *  home (position: fixed) would paint over it: Home.tsx ends the home this far above the bottom while it is open. */
export function keyboardInset(doc: Document | null): number {
  const view = doc?.defaultView;
  if (!doc || !view) return 0;
  const { classes } = keyboardClasses();
  let top = view.innerHeight;
  for (const el of Array.from(doc.querySelectorAll(`.${classes.Keyboard}, .${classes.VirtualKeyboardContainer}`))) {
    if (el.closest("[data-dht-root]")) continue;
    const r = el.getBoundingClientRect();
    if (r.height > 40 && r.width > 100 && r.top > 0 && r.top < view.innerHeight) top = Math.min(top, r.top);
  }
  return Math.round(Math.min(view.innerHeight - top, view.innerHeight * 0.75));
}

// ───────────── CSS ─────────────
const v = (hook: string, value: string | undefined, fallback?: string) => `var(--dht-kb-${hook}, ${value ?? fallback ?? "transparent"})`;
const glyph = (g: "light" | "dark" | undefined) => (g === "dark" ? "invert(1) opacity(0.75)" : "none");

/** The style sheet for one look. Every selector starts at the keyboard element itself (.Keyboard.DefaultTheme). */
export function buildKeyboardCss(look: KbLook, c: KbClasses = keyboardClasses().classes): string {
  const k = SKINS[look];
  const S = `:root .${c.Keyboard}.DefaultTheme`;
  const K = `${S} .${c.KeyboardKey}`;
  const key = v("key", k.key), keyText = v("key-text", k.keyText), fn = v("fn", k.fn), fnText = v("fn-text", k.fnText);
  const focus = v("focus", k.focus), focusText = v("focus-text", k.focusText), press = v("press", k.press), pressText = v("press-text", k.pressText);
  const enter = v("enter", k.enter, k.fn), enterText = v("enter-text", k.enterText, k.fnText), accent = v("accent", k.toggle), accentText = v("accent-text", k.toggleText);
  const metaKeys = [c.KeyboardTabKey, c.KeyboardCapsKey, c.KeyboardLeftShift, c.KeyboardRightShift].map((x) => `${S} .${x}`).join(",");
  const out: string[] = [];
  out.push(`${S}{--background-color:${v("panel", k.panel)};--foreground-color:${keyText};
--key-background-color:${key};--key-color:${keyText};--key-shift-label-color:${v("key-shift", k.keyShift, k.keyText)};
--key-focused-background-color:${focus};--key-focused-color:${focusText};--key-focused-shift-label-color:${focusText};
--key-meta-background-color:${v("arrows", k.arrows, k.fn)};--key-meta-color:${v("arrows-text", k.arrowsText, k.fnText)};
--key-tab-background-color:${fn};--key-tab-color:${fnText};--key-caps-background-color:${fn};--key-caps-color:${fnText};
--key-shift-background-color:${fn};--key-shift-color:${fnText};--key-enter-background-color:${enter};--key-enter-color:${enterText};
--key-enter-action-button-glyph-color:${enterText};--key-backspace-background-color:${v("back", k.back, k.fn)};--key-backspace-color:${v("back-text", k.backText, k.fnText)};
--key-spacebar-background-color:${v("space", k.space, k.key)};--key-spacebar-color:${v("space-text", k.spaceText, k.keyText)};--key-spacer-background-color:transparent;
--key-action-button-glyph-color:${fnText};--key-focused-action-button-left-color:${focusText};--key-focused-action-button-right-color:${focusText};
--key-extendedkey-background-color:${key};--key-extendedkey-color:${keyText};--key-extendedkey-focused-background-color:${focus};--key-extendedkey-focused-color:${focusText};
--key-extendedkey-hover-background-color:${focus};--key-extendedkey-hover-color:${focusText};
--key-toggleon-background-color:${accent};--key-toggleon-color:${accentText};--key-toggleoneshot-background-color:transparent;--key-toggleoneshot-color:${accent};
--key-emoji-color:${keyText};--key-emoji-focused-color:${focusText};--key-emoji-focused-background-color:${focus};--key-emoji-category-highlight-background-color:${fn};
--key-touched-background-color:${press};--key-touched-color:${pressText};--key-pointer-background-color:${accent};--key-pointer-stroke-color:${pressText};
--key-deadkey-background-color:${fn};--key-deadkeyinactive-color:${keyText};--key-deadkeyactive-color:${accent};
font-family:${v("font", k.font)};${k.panelEdge ? `box-shadow:${k.panelEdge};` : ""}}`);
  if (k.gap && (k.gap[0] || k.gap[1])) out.push(`${K}{margin:${k.gap[0]}px ${k.gap[1]}px;min-height:${44 - 2 * k.gap[0]}px;max-height:${44 - 2 * k.gap[0]}px}`);
  out.push(`${K},${S} .${c.KeyboardExtendedKey}{border-radius:${v("radius", k.radius)};box-sizing:border-box;${k.keyBorder ? `border:${k.keyBorder};` : ""}box-shadow:${k.keyShadow ?? "none"};background-image:${v("key-image", k.keyImg, "none")};transition:transform .08s ease-out,box-shadow .12s ease-out}`);
  out.push(`${K},${K} span,${S} .${c.KeyboardExtendedKey}{font-family:inherit;${k.weight ? `font-weight:${k.weight};` : ""}${k.textShadow ? `text-shadow:${k.textShadow};` : ""}}`);
  const fnImg = k.fnImg ?? "none";
  out.push(`${metaKeys}{background-image:${v("fn-image", fnImg, "none")}}`);
  out.push(`${S} .${c.KeyboardMetaKey}{background-image:${v("arrows-image", k.arrowsImg ?? fnImg, "none")}}`);
  out.push(`${S} .${c.KeyboardEnter}{background-image:${v("enter-image", k.enterImg ?? (k.enter ? "none" : fnImg), "none")}}`);
  out.push(`${S} .${c.KeyboardBackspace}{background-image:${v("back-image", k.backImg ?? (k.back ? "none" : fnImg), "none")}}`);
  out.push(`${S} .${c.KeyboardSpacebar}{background-image:${v("space-image", k.spaceImg ?? (k.space ? "none" : k.keyImg ?? "none"), "none")}}`);
  out.push(`${K} img{filter:${glyph(k.glyphs)}}`);
  // Backspace / Enter carry Steam's button glyph at the left edge (Ⓧ on Backspace) and the label bottom-right: a skin's
  // font (bold, or a wider fallback on the Deck) must not run the label into the glyph, so the label keeps clear of it
  // and ends in an ellipsis on a key too narrow for it
  out.push(`${S} .${c.KeyboardBackspace} span,${S} .${c.KeyboardEnter} span{display:block;margin-left:auto;max-width:calc(100% - 48px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`);
  out.push(`${K}.${c.ToggleOn},${K}.${c.ToggleOneShot}{background-image:none}`);
  out.push(`${K}.${c.Focused},${S} .${c.KeyboardExtendedKey}.${c.Focused}{background-image:${v("focus-image", k.focusImg, "none")};box-shadow:${k.focusShadow ?? "none"};${k.focusBorder ? `border-color:${k.focusBorder};` : ""}${k.focusScale ? `transform:scale(${k.focusScale});` : ""}z-index:4}`);
  out.push(`${K}.${c.Focused} img{filter:${glyph(k.focusGlyphs)}}`);
  out.push(`${K}.${c.Touched}{background-color:${press};background-image:none;color:${pressText}}`);
  out.push(`${K}.${c.Touched}::after{border-radius:${v("radius", k.radius)}}`);
  if (k.align === "right") {
    // character keys only: the function keys keep Steam's own label and glyph places
    const chars = `${K}${[c.KeyboardSpacebar, c.KeyboardMetaKey, c.KeyboardTabKey, c.KeyboardCapsKey, c.KeyboardLeftShift, c.KeyboardRightShift, c.KeyboardEnter, c.KeyboardBackspace].map((x) => `:not(.${x})`).join("")}`;
    out.push(`${chars}{align-items:flex-end;text-align:right}${chars}>span{margin-right:10px}`);
  }
  if (k.extra) out.push(k.extra(S, c));
  return `/* PS5Gamescope: ${k.name} keyboard skin */\n` + out.join("\n");
}

// ───────────── injection ─────────────
const STYLE_ID = "dht-kb-skin";
const auxiliarySteamDocuments = new Set<Document>();

export function registerSteamUiDocument(doc: Document) {
  auxiliarySteamDocuments.add(doc);
  return () => auxiliarySteamDocuments.delete(doc);
}
/** Every Steam UI document we can reach: the windows of SteamUIStore and the documents of the gamepad navigation trees. */
export function steamDocuments(): Document[] {
  const docs = new Set<Document>();
  const add = (d: any) => {
    try {
      if (d && d.documentElement && d.head && typeof d.createElement === "function") docs.add(d);
    } catch {
      /* a closed window */
    }
  };
  const g: any = globalThis as any;
  try {
    for (const w of g.SteamUIStore?.WindowStore?.SteamUIWindows ?? []) add(w?.BrowserWindow?.document ?? w?.m_BrowserWindow?.document);
  } catch {
    /* ignore */
  }
  try {
    const nav = g.GamepadNavTree?.m_context?.m_controller ?? g.FocusNavController;
    const contexts: any[] = [...(nav?.m_rgAllContexts ?? []), nav?.m_ActiveContext, nav?.m_LastActiveContext];
    for (const ctx of contexts) for (const t of ctx?.m_rgGamepadNavigationTrees ?? []) add(t?.Root?.Element?.ownerDocument);
  } catch {
    /* ignore */
  }
  for (const doc of auxiliarySteamDocuments) add(doc);
  add(getUiDocument());
  if (g.__isThemePreview || g.__dhtKeyboardPreview) add(document);
  return [...docs];
}

const loaderSeen = new WeakMap<Element, { len: number; hit: boolean }>();
/** True when CSS Loader has a theme in this document that styles the keyboard: ours steps aside. */
export function cssLoaderStylesKeyboard(doc: Document, c: KbClasses): boolean {
  for (const st of Array.from(doc.querySelectorAll("style.css-loader-style"))) {
    const t = st.textContent ?? "";
    const seen = loaderSeen.get(st);
    if (seen && seen.len === t.length) {
      if (seen.hit) return true;
      continue;
    }
    const hit = t.includes(c.KeyboardKey) || t.includes(c.Keyboard) || /KeyTheme_|virtualkeyboard_|--key-[a-z-]*(background-)?color\s*:/.test(t);
    loaderSeen.set(st, { len: t.length, hit });
    if (hit) return true;
  }
  return false;
}

function apply(doc: Document, css: string | null, look: KbLook | null, c: KbClasses) {
  const html = doc.documentElement;
  let el = doc.getElementById(STYLE_ID) as HTMLStyleElement | null;
  const yieldTo = css && cssLoaderStylesKeyboard(doc, c) ? "css-loader" : "";
  if (!css || yieldTo) {
    if (el) recordKeyboardEvent({ event: "skin-removed" });
    el?.remove();
    html.removeAttribute("data-dht-kb");
    if (yieldTo) html.setAttribute("data-dht-kb-yield", yieldTo);
    else html.removeAttribute("data-dht-kb-yield");
    return;
  }
  html.removeAttribute("data-dht-kb-yield");
  if (look && html.getAttribute("data-dht-kb") !== look) html.setAttribute("data-dht-kb", look);
  if (!el) {
    el = doc.createElement("style");
    el.id = STYLE_ID;
  }
  if (el.textContent !== css) el.textContent = css;
  // stay after Steam's (and CSS Loader's) sheets; the selectors win on specificity anyway
  if (el.parentNode !== doc.head || el !== doc.head.lastElementChild) doc.head.appendChild(el);
}

let state: { look: KbLook | null; css: string | null } = { look: null, css: null };
const touched = new Set<Document>();
function refresh() {
  const { classes } = keyboardClasses();
  const look = keyboardLookFor(getSettings() as any);
  if (look !== state.look) state = { look, css: look ? buildKeyboardCss(look, classes) : null };
  for (const doc of steamDocuments()) {
    try {
      apply(doc, state.css, state.look, classes);
      touched.add(doc);
    } catch {
      /* a window that is closing */
    }
  }
}

/** Starts the keyboard skin; returns the function that removes it from every window again. */
export function startKeyboardSkins(): () => void {
  const run = () => {
    try {
      refresh();
    } catch {
      /* never break the plugin over a keyboard skin */
    }
  };
  run();
  const off = onSettingsChange(run);
  const iv = setInterval(run, 2000); // new windows (Quick Access, Steam menu) and CSS Loader changes
  return () => {
    recordKeyboardEvent({ event: "skin-service-unload" });
    off();
    clearInterval(iv);
    for (const doc of [...touched, ...steamDocuments()]) {
      try {
        doc.getElementById(STYLE_ID)?.remove();
        doc.documentElement.removeAttribute("data-dht-kb");
        doc.documentElement.removeAttribute("data-dht-kb-yield");
      } catch {
        /* ignore */
      }
    }
    touched.clear();
    state = { look: null, css: null };
  };
}

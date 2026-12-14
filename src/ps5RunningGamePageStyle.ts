import { ps5FocusShine, ps5SelectorSweep } from "./ps5FocusStyle";
import { ps5RunningGameSubpageStyle } from "./ps5RunningGameSubpageStyle";
import { ps5SettingsGradient, ps5SettingsLights } from "./ps5SettingsStyle";

const scope = "body[data-cgs-native-game-content]";
const menuContainer = "#MainNavMenuContainer";
const contentPath = `${menuContainer} > div:has(> div > .FocusedColumn)`;
const panel = `${scope} ${menuContainer}`;
const contentFrame = `${scope} ${contentPath}`;
const columnPath = `${contentPath} > div > .FocusedColumn`;
const column = `${scope} ${columnPath}`;
const controls = ':is(button, [role="button"], [role="tab"], [role="combobox"], [role="switch"], [role="option"], .DialogInput)';
const focusedControl = `:is(.Focusable, ${controls}):is(.gpfocus, :focus-visible):not(:has(.gpfocus))`;
const focus = `${column} ${focusedControl}`;

// These surfaces belong to Steam's in-game achievements, guides and notes modules.
const achievementHeader = "._1NBFz9qQu7S4tSVNyypXBZ";
const achievementRow = "._1i6AhxSEgz1FAUyiEt1Xsk";
const achievementBanner = "._22S4Af9ZUjd6IavgboVcEC";
const achievementSetIcon = "._1u7tlq5OcUVR8p7-ic_ZVw";
const achievementMetadata = ".f6hU22EA7Z8peFWZVBJU";
const progressTrack = "._3szjUMH5QeRwtXAsLRcWt9";
const searchField = '._1GQDAOi2OOMjJ6Nj-opqk8:has(input:is([type="text"], [type="search"]))';
const guideShelf = "._3p2SRI_6Rzc0L-pOB8YxtU";
const guides = "._3PT17XBYzLmc69ZIRZL1JX";
const guidePanels = ':is(._1etIudziHyGlyIvr-p4RKq, ._2_Ivx0UgoA78OytC0Peabq, .CwN4ge_GiZJPJmXuIn2SJ, ._1CymHDIfufQA6XMT_pYlza)';
const recording = "._1rBjwru6vKnQD7tfRGRa5c";
const noteLayout = "._33vqr13-jdnjTkKKTh414f";
const guidePageButton = "._5M5Lie39nD-dFXuQVd96I";
const noteEditor = "._1Ve4VFO2EEkeNZdel_Asky";
const buttons = ':is(.DialogButton, [role="combobox"], input[type="text"], input[type="search"], .DialogInput)';
const enabledButtons = `${buttons}:not([aria-disabled="true"], :disabled)`;

export const ps5RunningGamePageStyle = `
  ${ps5RunningGameSubpageStyle(scope, `${scope}[data-cgs-native-game-motion]`)}
  ${scope} {
    --ps5-overlay-text: #f7f8ff;
    --ps5-overlay-secondary: #dce4f3;
    --ps5-overlay-control: rgba(230,239,255,.16);
    --ps5-overlay-edge: rgba(230,239,255,.24);
    --ps5-overlay-active: rgba(217,232,255,.26);
  }
  ${panel} {
    background: ${ps5SettingsGradient} !important;
    color: #f7f8ff !important;
    isolation: isolate;
  }
  ${ps5SettingsLights(panel)}
  ${scope}:not([data-cgs-native-game-motion]) #MainNavMenuContainer::before,
  ${scope}:not([data-cgs-native-game-motion]) #MainNavMenuContainer::after { animation: none !important; }

  ${panel} > [role="menu"],
  ${contentFrame} > div:has(> .FocusedColumn) > :not(.FocusedColumn) {
    position: absolute !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }
  ${contentFrame}, ${contentFrame} > div, ${column} {
    min-width: 0 !important;
    width: 100% !important;
    margin: 0 !important;
    border: 0 !important;
    background: transparent !important;
    box-shadow: none !important;
  }
  ${contentFrame} {
    position: relative !important;
    z-index: 1 !important;
    height: 100% !important;
    flex: 1 1 auto !important;
  }
  ${contentFrame} > div {
    overflow: auto !important;
    scrollbar-width: none !important;
  }
  ${column} {
    box-sizing: border-box !important;
    padding: clamp(16px, 4vh, 42px) clamp(18px, 4vw, 64px) clamp(26px, 6vh, 60px) !important;
    color: inherit !important;
  }
  ${scope} #browserview_target::after {
    content: "";
    position: fixed;
    z-index: 2;
    inset: auto 0 0;
    height: 9vh;
    pointer-events: none;
    background: rgba(4,9,24,.28);
    backdrop-filter: blur(18px);
    mask-image: linear-gradient(to top, #000, transparent);
  }

  ${column} :is(${achievementHeader}, ${guideShelf}, ${noteEditor}) {
    border-radius: 10px !important;
    background: rgba(12,22,42,.27) !important;
    box-shadow: none !important;
    color: #f7f8ff !important;
  }
  ${column} :is(${achievementRow}, ${noteLayout}, .PageListColumn, .DialogContentTransition) {
    background: transparent !important;
  }
  ${column} ${achievementBanner},
  ${column} .PageListColumn [role="tab"][aria-selected="true"] {
    border-radius: 8px !important;
    background: rgba(230,239,255,.12) !important;
    border-color: transparent !important;
  }
  ${column} ${noteEditor} {
    box-shadow: inset 0 0 0 1px var(--ps5-overlay-edge) !important;
    caret-color: var(--ps5-overlay-text);
  }
  ${column} ${noteEditor} [contenteditable] {
    color: var(--ps5-overlay-text);
    caret-color: var(--ps5-overlay-text);
  }
  ${column} :is(${noteEditor}, ${guides}) a { color: #b6d9ff !important; }

  ${column} ${guides} :is(._1AjMEPh2D2uh0WtSWZSAmm, ._3CGnF6y_teAn4fWWAULdpz) {
    background: transparent !important;
  }
  ${column} ${guides} ${guidePanels},
  ${column} ${recording} ._3Nk4mQiCOMM9mjSHL6gh-O {
    color: var(--ps5-overlay-text) !important;
    background: rgba(12,22,42,.27) !important;
    border: 1px solid rgba(230,239,255,.16) !important;
    border-radius: 10px !important;
  }
  ${column} ${guides} :is(._28tAdL2osfx1-8lF8056EY, .DpdGp7heQSDPBVNbxY3di, ._1wBkhCdENmqPO3srTfk8wb, ._3qm_09S3dCwbYD4p3IhsF2),
  ${column} ${recording} :is(._3ESlaOMKmQxjHr9E7NDNq2, .ycoQARuG7ZYfR3zDUKkLm) {
    color: var(--ps5-overlay-secondary) !important;
  }
  ${column} .PageListColumn [role="tab"]._1ELdDY5kb5jxjXe-FpWBo5 {
    background: var(--ps5-overlay-control) !important;
    border-radius: 8px !important;
    border-color: transparent !important;
    color: var(--ps5-overlay-text) !important;
  }
  ${column} [data-tableindex]:focus-visible {
    outline: ${ps5FocusShine.outline} !important;
    outline-offset: -2px !important;
    border-radius: 8px !important;
  }

  ${column} ${enabledButtons},
  ${column} ${searchField} {
    border-radius: 8px !important;
    background: var(--ps5-overlay-control) !important;
    color: var(--ps5-overlay-text) !important;
    box-shadow: inset 0 0 0 1px var(--ps5-overlay-edge) !important;
  }
  ${column} ${searchField} input {
    background: transparent !important;
    box-shadow: none !important;
    color: inherit !important;
  }
  ${column} ${searchField}:focus-within {
    outline: ${ps5FocusShine.outline} !important;
    outline-offset: -2px !important;
  }
  ${column} :is(input, textarea)::placeholder {
    color: var(--ps5-overlay-secondary) !important;
    opacity: 1 !important;
  }

  ${column} :is(${achievementMetadata}, ${achievementRow} svg) {
    color: var(--ps5-overlay-secondary) !important;
  }
  ${column} :is(${achievementSetIcon} svg, ${searchField} svg, [role="combobox"] svg) {
    color: var(--ps5-overlay-text) !important;
  }
  ${column} ${progressTrack} {
    --color-progress-bar-background: rgba(211,227,255,.25) !important;
    --color-progress-bar-foreground: #94caff !important;
    --progress-bar-radius: 999px;
  }

  ${column} [role="switch"] {
    --color-dull-8: rgba(214,229,255,.29);
    --color-accent-8: #4679be;
    border-radius: 999px !important;
  }

  ${column} [popover]:has(> [role="listbox"]) {
    background: rgba(9,17,33,.42) !important;
  }
  ${column} [popover] > [role="listbox"] {
    border-radius: 10px !important;
    background: #344768 !important;
    color: var(--ps5-overlay-text) !important;
  }
  ${column} [role="listbox"] [role="option"] { color: var(--ps5-overlay-text) !important; }
  ${column} [role="listbox"] [role="option"]:is([data-selected="true"], :hover, :focus-visible) {
    border-radius: 8px !important;
    background: var(--ps5-overlay-active) !important;
  }

  ${column} :is(:disabled, [aria-disabled="true"], ${guidePageButton}) {
    color: var(--ps5-overlay-secondary);
  }
  ${column} ${guidePageButton}:is(:disabled, [aria-disabled="true"], .Disabled) { opacity: .68 !important; }
  ${focus} {
    border-radius: 8px !important;
    outline: ${ps5FocusShine.outline} !important;
    outline-offset: -2px !important;
    color: #fff !important;
    box-shadow: 0 0 16px rgba(176,204,255,.34) !important;
    animation: none !important;
  }
  ${column} [role="switch"]:is(.gpfocus, :focus-visible) { border-radius: 999px !important; }
  ${ps5SelectorSweep(`${scope}[data-cgs-native-game-motion] ${columnPath} ${focusedControl}:not(input,textarea,select,[contenteditable])`)}
`;

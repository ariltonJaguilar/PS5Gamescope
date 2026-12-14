import { ps5FocusShine, ps5SelectorSweep } from "./ps5FocusStyle";

const dialog = ':is(.DialogContent, [role="dialog"]):has(> :is(.DialogHeader, .DialogBody, .DialogFooter))';
const context = ":is(.ContextMenuPopupBody, .ContextMenuPopup, [role='tooltip'])";
const menuRow = ':is(.contextMenuItem, [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"])';
const toolbar = ':is([role="toolbar"], .gdKTXjvFuMeVN2qa6o8EL)';
const toolbarButton = ':is(button, [role="button"], [role="combobox"])';
const subpageFocus = `:is(${dialog} .DialogButton, ${context} ${menuRow}, ${toolbar} ${toolbarButton}):is(.gpfocus, :focus-visible)`;

export const ps5RunningGameSubpageStyle = (scope: string, animatedScope: string) => `
  ${scope} ${dialog} {
    color: #f7f8ff !important;
    background: linear-gradient(145deg, #536382, #263655) !important;
    border: 1px solid #e8f1ff45 !important;
    border-radius: 16px !important;
    box-shadow: 0 18px 52px #0a11278c !important;
  }
  ${scope} ${dialog} :is(.DialogHeader, .DialogBody, .DialogLabel, .DialogBodyText, .DialogFooter) {
    color: #f7f8ff !important;
  }
  ${scope} ${dialog} :is(input:not([type="checkbox"], [type="radio"], [type="range"]), textarea, .DialogInput),
  ${scope} ${dialog} .DialogButton,
  ${scope} ${toolbar} ${toolbarButton} {
    border-radius: 8px !important;
    color: #f7f8ff !important;
    background: #e7efff26 !important;
    box-shadow: inset 0 0 0 1px #e6efff30 !important;
  }
  ${scope} ${dialog} .DialogButton.Destructive {
    background: #ad637352 !important;
  }
  ${scope} ${context} {
    color: #f7f8ff !important;
    background: #344768 !important;
    border: 1px solid #e8f1ff45 !important;
    border-radius: 9px !important;
    box-shadow: 0 10px 28px #0b132a80 !important;
  }
  ${scope} ${context} ${menuRow} {
    color: #f7f8ff !important;
    border-radius: 7px !important;
  }
  ${scope} ${toolbar} ${toolbarButton}[aria-pressed="true"],
  ${scope} ${context} ${menuRow}:is(:hover, [aria-checked="true"]),
  ${scope} ${subpageFocus} {
    color: #fff !important;
    background: #e7efff40 !important;
  }
  ${scope} ${subpageFocus} {
    outline: ${ps5FocusShine.outline} !important;
    outline-offset: -2px !important;
  }
  ${ps5SelectorSweep(`${animatedScope} ${subpageFocus}`)}
`;

// Playback controls are separate from the actual video and thumbnail surfaces.
export const ps5RecordingPlaybackStyle = `
  :is(.joIu_SA6H0Uf3jTvi_GBL, .U5rUz_v__RNtvgBIfzYPx, ._3HMMNaShMT1M773fCgCd) {
    color: #f7f8ff !important;
  }
  :is(.U5rUz_v__RNtvgBIfzYPx, ._18sxaBKg910kJmmJS3zaaE) {
    background: rgba(30,47,76,.86) !important;
  }
  :is(.U5rUz_v__RNtvgBIfzYPx, ._3HMMNaShMT1M773fCgCd) :is(.DialogButton, [role="combobox"]) {
    color: #f7f8ff !important;
    background: #e6efff26 !important;
    border-radius: 8px !important;
  }
  ._36FQk5T4kMLr1axT-z3jAq { color: #dce4f3 !important; }
`;

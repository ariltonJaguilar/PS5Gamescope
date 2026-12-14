import { ps5SettingsLayout } from "./ps5SettingsStyle";
import { ps5ConfirmStyle } from "./themes/ps5ConfirmStyle";

// Map Steam's legacy and React dialogs to the same styles used by Ps5ConfirmDialog.
const dialog = "html :is(dialog.newmodal, .DialogContent:has(.DialogButton.Primary):has(.DialogButton.Secondary):has(.DialogFooter))";
const modalStyle = ps5ConfirmStyle
  .replace(/\.cgs-ps5-confirm-scrim/g, "html .newmodal_background")
  .replace(/\.cgs-ps5-confirm-panel/g, dialog)
  .replace(/\.cgs-ps5-confirm-title/g, `${dialog} :is(.newmodal_header .title_text, .DialogHeader)`)
  .replace(/\.cgs-ps5-confirm-description/g, `${dialog} :is(.newmodal_content, .DialogBody)`)
  .replace(/\.cgs-ps5-confirm-actions/g, `${dialog} :is(.newmodal_buttons, .DialogFooter)`)
  .replace(/\.cgs-ps5-confirm-action\[data-selected=true\]/g, `${dialog} :is(.newmodal_buttons > div, .DialogFooter .DialogButton):is(.gpfocus, :focus-visible)`)
  .replace(/\.cgs-ps5-confirm-action/g, `${dialog} :is(.newmodal_buttons > div, .DialogFooter .DialogButton)`);

export const steamAddFriendsStyle = `
  html :is(.friends_container, .friends_content, #deck_friends_nav_ctn, #responsive_page_local_menu) {
    background: transparent !important;
    color: #f7f8ff;
  }
  html #responsive_page_template_content {
    display: flex; align-items: flex-start; box-sizing: border-box;
    padding: ${ps5SettingsLayout.top} ${ps5SettingsLayout.side} 8vh;
  }
  html #deck_friends_nav_ctn {
    position: static !important; box-sizing: border-box;
    flex: 0 0 ${ps5SettingsLayout.column}; width: ${ps5SettingsLayout.column};
    padding: 0 10px 20px; overflow: visible !important;
  }
  html #responsive_page_template_content > .pagecontent {
    flex: 1 1 0; min-width: 0; width: auto !important; margin: 0 !important;
  }
  html #subpage_container {
    box-sizing: border-box; width: 100%; max-width: none; margin: 0;
    padding: clamp(12px, 3vh, 28px) clamp(16px, 3vw, 48px) 0;
  }
  html #subpage_container h1 { font-size: clamp(21px, 1.65vw, 28px); line-height: 1.22; }
  html #subpage_container h2 { font-size: clamp(16px, 1.25vw, 22px); }
  html .friends_nav .icon_item, html .friends_header_bg {
    border-radius: 8px; background: transparent; color: #f7f8ff;
  }
  /* The Community view draws its own rectangular ring above the focused item. */
  html:has(:is(#deck_friends_nav_ctn, #responsive_page_local_menu, #subpage_container) .gpfocus):not(:has(dialog[open], .FullModalOverlay .DialogContent))
    [data-focusring="true"] {
    outline: none !important;
    box-shadow: none !important;
  }
  html :is(.friends_header_bg, .friends_nav .icon_item):is(.gpfocus, :focus-visible) {
    background: transparent !important;
  }
  html #subpage_container :is(input, textarea, button.DialogButton) {
    border: 0; border-radius: 3px; background: rgba(229,236,255,.14); color: #f7f8ff;
  }
  html #subpage_container :is(input, textarea)::placeholder { color: rgba(247,248,255,.65); }
  ${modalStyle}
  html dialog.newmodal[open] {
    position: fixed !important; inset: 0 !important; margin: auto !important;
    height: fit-content; max-height: 90vh; overflow: auto;
  }
  html dialog.newmodal:not([open]) { display: none; }
  ${dialog} .title_text { padding: 0; }
  ${dialog} :is(.newmodal_header_border, .newmodal_content_border, .newmodal_content, .newmodal_header) {
    border: 0; background: transparent; padding: 0;
  }
  ${dialog} :is(.newmodal_close, .modal_top_bar) { display: none; }
  ${dialog} .newmodal_buttons > div > span { background: transparent; color: inherit; }
  ${dialog} :is(.newmodal_buttons > div, .DialogFooter .DialogButton) { justify-content: center; align-content: center; }
`;

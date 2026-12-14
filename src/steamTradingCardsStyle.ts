import { ps5SettingsLayout } from "./ps5SettingsStyle";

// The browser only injects this sheet on Steam badge and trading card routes.
const page = "html";

export const steamTradingCardsStyle = `
  ${page} :is(.profile_small_header_bg, .profile_small_header_texture) { display: none !important; }
  ${page} :is(.badges_sheet, .badge_row, .badge_row_inner, .badge_detail_tasks,
    .badge_cards_to_collect, .badge_card_to_collect) {
    background: transparent !important;
    border-color: transparent !important;
    box-shadow: none !important;
  }
  ${page} .pagecontent > .maincontent {
    box-sizing: border-box;
    width: 100% !important;
    max-width: none !important;
    margin: 0 auto !important;
    padding: ${ps5SettingsLayout.top} ${ps5SettingsLayout.side} 10vh !important;
  }
  ${page} .badge_gamecard_page .badge_row_inner,
  ${page} .badge_gamecard_page { padding: 0 !important; }
  ${page} :is(.badges_sheet, .badge_row) {
    width: auto !important;
    max-width: none !important;
  }
  ${page} .badge_row:not(.badge_gamecard_page) {
    border-bottom: 1px solid rgba(230,236,255,.16) !important;
    border-radius: 8px;
  }
  ${page} .badge_row_overlay { border-radius: 8px; background: transparent !important; }
  ${page} .badge_row:has(> .badge_row_overlay:is(.gpfocus, :focus-visible)),
  ${page} .badge_row:is(.gpfocus, :focus-visible) {
    background: rgba(231,237,255,.09) !important;
    box-shadow: 0 0 22px rgba(161,200,255,.48) !important;
  }
  ${page} :is(.profile_xp_block, .badge_pages, .badge_paging) {
    border-radius: 8px;
    border-color: rgba(230,236,255,.16) !important;
    background: rgba(225,234,255,.09) !important;
  }
  ${page} .badge_details_set_favorite { margin: 0 0 16px; }
  ${page} .badge_title_row {
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline;
    gap: 8px 24px; margin-bottom: 16px;
  }
  ${page} .badge_title {
    order: -1; width: auto; color: #f7f8ff;
    font-size: clamp(22px, 2vw, 32px); font-weight: 600; line-height: 1.2;
  }
  ${page} .badge_title_row .badge_title_rule { display: none; }
  ${page} :is(.badge_title_stats, .gamecard_badge_progress) {
    position: static !important; width: auto !important; height: auto !important;
    max-width: 100% !important;
  }
  ${page} .gamecard_details {
    display: flex; flex-wrap: wrap; justify-content: space-between;
    align-items: flex-start; gap: 16px 24px; min-height: 0 !important; height: auto !important;
  }
  ${page} .gamecard_badge_progress { flex: 0 1 34em; }
  ${page} .gamecard_badge_progress_label { margin-bottom: 8px; }
  ${page} :is(.badge_info, .gamecard_badge_progress .badge_empty) {
    border-radius: 8px; border-color: rgba(230,236,255,.16);
    background: rgba(225,234,255,.09);
  }
  ${page} :is(.badge_title_stats, .badge_info_description, .badge_info_unlocked,
    .gamecard_badge_progress_label, .badge_card_set_text, .badge_card_collect_text) {
    color: rgba(247,248,255,.83);
  }
  ${page} .maincontent :is(a, button)[class*="btn_"] {
    color: #f7f8ff !important; background: rgba(231,237,255,.14) !important; border-radius: 8px !important;
  }
  ${page} .badge_row_overlay:is(.gpfocus, :focus-visible) { position: absolute !important; inset: 0; }
  ${page} .maincontent :is(a, button)[class*="btn_"] > span { background: transparent !important; }
  ${page} .badge_gamecard_page .badge_card_set_cards {
    display: grid !important;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, clamp(124px, 14vw, 200px)), 1fr)) !important;
    gap: 18px; margin: 18px 0; padding: 0;
  }
  ${page} .badge_gamecard_page .badge_card_set_card {
    width: auto !important; min-width: 0; max-width: 250px;
    margin: 0 !important; padding: 0 !important; border: 0 !important; background: transparent !important;
  }
  ${page} .badge_gamecard_page .game_card_ctn {
    box-sizing: border-box; width: 100% !important; height: auto !important; border-radius: 8px;
  }
  ${page} .badge_gamecard_page .game_card_ctn img.gamecard {
    display: block; width: 100% !important; height: auto !important; border-radius: inherit;
  }
  ${page} .badge_gamecard_page .game_card_hover { background: transparent !important; }
  ${page}:has(.maincontent .gpfocus):not(:has(dialog[open], .newmodal[style*="display: block"]))
    [data-focusring="true"] {
    outline: none !important; box-shadow: none !important;
  }
`;

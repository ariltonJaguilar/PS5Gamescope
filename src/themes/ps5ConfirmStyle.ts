import { ps5SelectorSweep } from "../ps5FocusStyle";

export const ps5ConfirmStyle = `
      .cgs-ps5-confirm-scrim{position:absolute;inset:0;z-index:180;display:grid;place-items:center;padding:24px;background:rgba(0,0,0,.66);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);box-sizing:border-box}
      .cgs-ps5-confirm-panel{width:min(690px,88vw);min-height:320px;display:flex;flex-direction:column;padding:36px 42px 38px;border:1px solid rgba(255,255,255,.08);border-radius:0;background:rgba(24,29,36,.97);box-shadow:0 18px 55px #0009;color:#f5f6f8;box-sizing:border-box}
      .cgs-ps5-confirm-title{margin:0 0 18px;font-size:28px;line-height:1.22;font-weight:350;letter-spacing:-.35px}
      .cgs-ps5-confirm-description{margin:0;font-size:18px;line-height:1.42;font-weight:400;color:rgba(245,246,248,.88)}
      .cgs-ps5-confirm-actions{display:flex;gap:12px;margin-top:auto;padding-top:32px}
      .cgs-ps5-confirm-action{min-width:0;min-height:48px;flex:1;padding:0 16px;border:1px solid transparent;border-radius:28px;background:#30353c;color:#f4f5f7;font-family:inherit;font-size:15px;font-weight:600;line-height:1.2;cursor:pointer;transition:background .12s,box-shadow .12s,transform .12s}
      .cgs-ps5-confirm-action[data-selected=true]{border:1px solid rgba(255,255,255,.98);outline:1px solid rgba(220,226,237,.86);outline-offset:3px;background:#f5f6f8;color:#20252c;box-shadow:0 0 0 5px rgba(15,19,25,.92),0 0 15px rgba(205,222,255,.24);transform:scale(1.015)}
      @media(max-width:650px){.cgs-ps5-confirm-panel{min-height:280px;padding:28px 24px}.cgs-ps5-confirm-title{font-size:24px}.cgs-ps5-confirm-description{font-size:16px}.cgs-ps5-confirm-actions{gap:8px}.cgs-ps5-confirm-action{padding:0 10px;font-size:13px}}
      ${ps5SelectorSweep(
        ':root:not(:has(.dht-root[data-motion="false"])) .cgs-ps5-confirm-action[data-selected="true"]',
        "::after",
        "transparent 0%, rgba(99, 153, 238, .16) 32%, rgba(99, 153, 238, .32) 50%, rgba(99, 153, 238, .16) 68%, transparent 100%",
      )}
    `;

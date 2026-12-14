const D = (theme: string) => `.dht-destination[data-theme=${theme}]`;
const list = (theme: string, place: string) => `${D(theme)} .dht-page-list[data-place=${place}]`;
const grid = (sel: string, cols: number, h: number) =>
  `${sel}{display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:16px;align-content:start}` +
  `${sel} .dht-destination-row{flex-direction:column;justify-content:center;text-align:center!important;min-height:${h}px!important;margin:0!important;gap:12px!important}` +
  `${sel} .dht-row-sub{font-size:15px!important}`;
const avatar = (sel: string, ring: string, bg: string) =>
  `${sel} .dht-row-icon{display:grid;place-items:center;width:84px;height:84px;border-radius:50%;background:${bg};box-shadow:0 0 0 3px ${ring}}` +
  `${sel} .dht-destination-row[data-state=on] .dht-row-icon{box-shadow:0 0 0 3px ${ring},inset 0 0 0 4px #4bd16a}`;
/** Trophy / achievement rows: earned ones in the console's colour, locked ones dimmed. */
const earned = (theme: string, on: string, off = "0.45") =>
  `${list(theme, "achievements")} .dht-destination-row[data-state=on] .dht-row-icon{color:${on};filter:drop-shadow(0 0 6px ${on}88)}` +
  `${list(theme, "achievements")} .dht-destination-row[data-state=off]{opacity:${off}}`;
export const PAGE_LOOKS = [
  `.dht-page-main,.dht-page-content{display:contents}`,
  `${D("ps5")} .dht-page-back{display:none!important}`,
  `${D("ps5")} .dht-page-tabs button{border-radius:20px!important;border:0!important;background:transparent!important;box-shadow:none!important}`,
  `${D("ps5")} .dht-page-tabs button[aria-current=page]{background:#fff!important;color:#000!important;outline:none!important}`,
  grid(list("ps5", "friends"), 4, 220),
  avatar(list("ps5", "friends"), "#ffffff30", "#2b3446"),
  `${D("ps5")} .dht-page-list .dht-destination-row{border-radius:16px!important;background:rgba(30,34,42,.75)!important}`,
  `${D("ps5")} .dht-page-list .dht-destination-row[data-selected=true]{background:rgba(60,66,80,.95)!important;box-shadow:0 0 0 3px #fff!important;color:#fff!important;outline:none!important}`,
  earned("ps5", "#e0c06a"),
].join("\n");

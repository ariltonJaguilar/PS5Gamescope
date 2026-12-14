import { playSound } from "../steam";
import { ControllerGlyph } from "../ControllerGlyph";
import { useEffect, useRef } from "react";
import { Ach } from "../activity";
import { Btn, pushModalInput } from "../input";
import { Game } from "../library";

type AchievementInfo = Ach & { bHidden?: boolean; strImageGray?: string; strIconGray?: string; strDescriptionUnlocked?: string; strDescription?: string; rarity?: string };

type Props = {
  game: Game;
  achievement: AchievementInfo;
  hidden: boolean;
  locale: "pt-BR" | "en";
  revealGlyph: string;
  openAll?: { glyph: string; label: string; run: () => void };
  onReveal: () => void;
  onClose: () => void;
};

function iconUrl(game: Game, achievement: AchievementInfo): string | undefined {
  const direct = achievement.achieved
    ? achievement.image ?? (achievement as any).strImage ?? (achievement as any).strIconURL
    : achievement.strImageGray ?? achievement.strIconGray ?? achievement.image ?? (achievement as any).strImage;
  if (typeof direct !== "string" || !direct) return undefined;
  if (/^(https?:|data:|blob:)/.test(direct)) return direct;
  if (/^[0-9a-f]{40}$/i.test(direct)) return `https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${game.appid}/${direct}.jpg`;
  return undefined;
}

export function Ps5AchievementInfoDialog({ game, achievement, hidden, locale, revealGlyph, openAll, onReveal, onClose }: Props) {
  const scrollRef = useRef<HTMLElement>(null);
  const percentage = Number(achievement.percent ?? (achievement as any).flAchieved ?? NaN);
  const hasPercentage = Number.isFinite(percentage) && percentage > 0;
  const rarityLabels = locale === "pt-BR" ? ["Comum", "Incomum", "Rara", "Muito rara", "Ultrarrara"] : ["Common", "Uncommon", "Rare", "Very rare", "Ultra rare"];
  const rarityTier = percentage >= 50 ? 0 : percentage >= 25 ? 1 : percentage >= 10 ? 2 : percentage >= 5 ? 3 : 4;
  const rarity = hidden ? "" : hasPercentage ? achievement.rarity ?? rarityLabels[rarityTier] : achievement.rarity ?? "";
  const levels = percentage >= 50 ? [.42, .58, .76] : percentage >= 25 ? [.55, .7, .86] : percentage >= 10 ? [.68, .82, .94] : percentage >= 5 ? [.8, .92, 1] : [.9, 1, 1];
  const title = hidden ? (locale === "pt-BR" ? "Conquista oculta" : "Hidden achievement") : achievement.name;
  const description = hidden ? "" : String(achievement.strDescriptionUnlocked ?? achievement.strDescription ?? achievement.desc ?? (achievement as any).description ?? "");
  const image = iconUrl(game, achievement);
  const revealLabel = locale === "pt-BR" ? "Exibir informações ocultas" : "Reveal hidden information";

  useEffect(() => {
    const input = (press: { btn: Btn }) => {
      if (press.btn === "up" || press.btn === "down") {
        scrollRef.current?.scrollBy({ top: press.btn === "down" ? 112 : -112, behavior: "smooth" });
      } else if (press.btn === "x") {
        if (hidden) onReveal();
      } else if (press.btn === "a") {
        if (openAll) openAll.run(); else onClose();
      } else if (press.btn === "b") { playSound("back"); onClose(); }
      return true;
    };
    const pop = pushModalInput(input);
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.repeat) { event.preventDefault(); playSound("back"); onClose(); }
      else if (hidden && (event.key.toLowerCase() === "r" || event.code === "KeyR")) { event.preventDefault(); onReveal(); }
      else if (openAll && event.key === "Enter") { event.preventDefault(); openAll.run(); }
    };
    const docs = new Set<Document>([document]);
    try {
      for (const steamWindow of (globalThis as any).SteamUIStore?.WindowStore?.SteamUIWindows ?? []) {
        const doc = steamWindow?.BrowserWindow?.document ?? steamWindow?.m_BrowserWindow?.document;
        if (doc?.addEventListener) docs.add(doc);
      }
    } catch { /* a Steam window may be closing */ }
    docs.forEach((doc) => doc.addEventListener("keydown", keydown, true));
    return () => { pop(); docs.forEach((doc) => doc.removeEventListener("keydown", keydown, true)); };
  }, [hidden, onReveal, onClose, openAll]);

  return <div className="cgs-ps5-achievement-details-scrim" onClick={onClose}>
    <style>{`
      .cgs-ps5-achievement-details-scrim{position:absolute;inset:0;z-index:140;display:grid;place-items:center start;padding:24px 7.2%;background:linear-gradient(rgba(3,6,17,.44),rgba(3,6,17,.44)),radial-gradient(ellipse at 48% 45%,transparent 12%,rgba(1,3,12,.72) 100%);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
      .cgs-ps5-achievement-details-stack{width:min(300px,80vw);margin-left:0}
      .cgs-ps5-achievement-details{width:100%;max-height:min(78vh,680px);overflow-y:auto;overscroll-behavior:contain;padding:16px 17px 13px;border:1px solid rgba(255,255,255,.2);border-radius:13px;background:linear-gradient(145deg,rgba(120,132,163,.94),rgba(48,65,104,.94));box-shadow:0 18px 55px #030817aa,inset 0 1px 0 #ffffff25;scrollbar-width:thin;scrollbar-color:#ffffff70 transparent;box-sizing:border-box}
      .cgs-ps5-achievement-details-title{margin:0 0 14px;font-size:15px;font-weight:700}
      .cgs-ps5-achievement-details-hero{display:grid;justify-items:center;gap:8px;margin-bottom:13px;text-align:center}
      .cgs-ps5-achievement-details-image{position:relative;display:grid;place-items:center;width:72px;height:72px;overflow:hidden;border-radius:3px;background:#8fa2c5}
      .cgs-ps5-achievement-details-image img{width:100%;height:100%;object-fit:cover}
      .cgs-ps5-achievement-details-image[data-locked=true] img{filter:grayscale(1) brightness(.62)}
      .cgs-ps5-achievement-details-image .cgs-ps5-achievement-lock{background:rgba(4,9,19,.12)}
      .cgs-ps5-achievement-details-name{font-size:16px;font-weight:650;line-height:1.25}
      .cgs-ps5-achievement-detail-row{display:grid;grid-template-columns:23px minmax(0,1fr);gap:8px;align-items:start;padding:9px 0;border-top:1px solid rgba(255,255,255,.25)}
      .cgs-ps5-achievement-detail-symbol{display:flex;justify-content:center;padding-top:2px;color:#fff}
      .cgs-ps5-achievement-detail-value{font-size:14px;line-height:1.32;overflow-wrap:anywhere}
      .cgs-ps5-achievement-detail-label{display:block;margin-top:3px;font-size:11px;color:rgba(255,255,255,.8)}
      .cgs-ps5-achievement-dialog-controls{display:flex;flex-direction:column;align-items:flex-end;gap:8px;margin:9px 2px 0}
      .cgs-ps5-achievement-dialog-control{display:inline-flex;align-items:center;gap:7px;padding:0;border:0;background:transparent;color:#fff;font:inherit;font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer;text-shadow:0 1px 3px #000}
      .cgs-ps5-achievement-dialog-key{display:flex;align-items:center;justify-content:center;width:25px;height:25px;box-sizing:border-box;border:1px solid rgba(255,255,255,.82);border-radius:50%;background:rgba(255,255,255,.13);font:700 13px/1 Arial,sans-serif;text-align:center;transform:translateY(-.25px)}
      .cgs-ps5-achievement-open-all{position:absolute;right:7.2%;bottom:18px;z-index:150;display:flex;align-items:center;gap:8px;padding:8px 11px;border:1px solid rgba(255,255,255,.13);border-radius:7px;background:rgba(7,13,31,.76);color:#fff;font:inherit;font-size:13px;font-weight:600;text-shadow:0 1px 3px #000;cursor:pointer}
      @media(max-width:1100px){.cgs-ps5-achievement-details-scrim{padding:18px 4%}.cgs-ps5-achievement-details-stack{width:min(280px,84vw)}.cgs-ps5-achievement-open-all{right:4%;bottom:10px;font-size:11px}}
    `}</style>
    <div className="cgs-ps5-achievement-details-stack" onClick={(event) => event.stopPropagation()}>
      <section ref={scrollRef} className="cgs-ps5-achievement-details" role="dialog" aria-modal="true" aria-label={locale === "pt-BR" ? "Informações da conquista" : "Achievement details"}>
        <h2 className="cgs-ps5-achievement-details-title">{locale === "pt-BR" ? "Informações" : "Information"}</h2>
        <div className="cgs-ps5-achievement-details-hero">
          <span className="cgs-ps5-achievement-details-image" data-locked={!achievement.achieved}>
            {image ? <img src={image} alt="" /> : <span style={{ fontSize: 42 }}>🏆</span>}
            {!achievement.achieved && <span className="cgs-ps5-achievement-lock" aria-hidden="true"><svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>}
          </span>
          <strong className="cgs-ps5-achievement-details-name">{title}</strong>
        </div>
        <div className="cgs-ps5-achievement-detail-row">
          <span className="cgs-ps5-achievement-detail-symbol">{achievement.achieved ? "✓" : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-label="Bloqueada"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>}</span>
          <span className="cgs-ps5-achievement-detail-value">{achievement.achieved ? (locale === "pt-BR" ? "Conquistado" : "Unlocked") : (locale === "pt-BR" ? "Não conquistado" : "Not unlocked")}<small className="cgs-ps5-achievement-detail-label">{locale === "pt-BR" ? "Status" : "Status"}</small></span>
        </div>
        <div className="cgs-ps5-achievement-detail-row">
          <span className="cgs-ps5-achievement-detail-symbol"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5a1.5 1.5 0 0 1 1-1.5Z"/><path d="M14 3.8V8h4M9 12h6M9 15.5h6"/></svg></span>
          <span className="cgs-ps5-achievement-detail-value">{description || (hidden ? "" : (locale === "pt-BR" ? "Sem descrição" : "No description"))}<small className="cgs-ps5-achievement-detail-label">{locale === "pt-BR" ? "Descrição" : "Description"}</small></span>
        </div>
        {!hidden && (rarity || hasPercentage) && <div className="cgs-ps5-achievement-detail-row">
          <span className="cgs-ps5-achievement-detail-symbol"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 15.1 8.2H8.9Z" fill="currentColor" opacity={levels[0]}/><path d="M8.2 9.2h7.6l3.1 6.1H5.1Z" fill="currentColor" opacity={levels[1]}/><path d="M4.5 16.2h15l2.4 4.8H2.1Z" fill="currentColor" opacity={levels[2]}/></svg></span>
          <span className="cgs-ps5-achievement-detail-value">{rarity}{hasPercentage ? ` · ${percentage < .1 ? percentage.toFixed(2) : percentage.toFixed(1)}% ${locale === "pt-BR" ? "dos jogadores conquistaram" : "of players earned"}` : ""}<small className="cgs-ps5-achievement-detail-label">{locale === "pt-BR" ? "Raridade" : "Rarity"}</small></span>
        </div>}
      </section>
      {hidden && <div className="cgs-ps5-achievement-dialog-controls">
        {hidden && <button type="button" className="cgs-ps5-achievement-dialog-control" aria-keyshortcuts="R" onClick={onReveal}>{revealGlyph === "X" ? <ControllerGlyph button="X" size={25} /> : <span className="cgs-ps5-achievement-dialog-key">{revealGlyph}</span>}{revealLabel}</button>}
      </div>}
    </div>
    {openAll && <button type="button" className="cgs-ps5-achievement-open-all" aria-keyshortcuts="Enter" onClick={openAll.run}><span className="cgs-ps5-achievement-dialog-key">{openAll.glyph}</span>{openAll.label}</button>}
  </div>;
}

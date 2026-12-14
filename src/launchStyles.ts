/** Shared launch lifecycle, distinct visual language for every preset. */
export const LAUNCH_CSS = String.raw`
.dht-launch{--launch-color:#d5eaff;--launch-glass:#080c18dc;font-family:Arial,sans-serif;overflow:hidden}
.dht-launch-panel{border:1px solid #ffffff26;background:var(--launch-glass);box-shadow:0 20px 80px #0008;max-width:900px;box-sizing:border-box}
.dht-launch h1{margin:12px 0;color:var(--launch-color)}
.dht-launch button{font-family:inherit;border-color:var(--launch-color)!important;background:#080c18bb!important;color:var(--launch-color)!important}
.dht-launch-loader{position:relative;width:62px;height:62px;margin:24px auto;box-sizing:border-box;border:3px solid #ffffff20;border-top-color:var(--launch-color);border-radius:50%;animation:launchSpin 1.3s linear infinite}
.dht-launch[data-console=ps5]{--launch-color:#fff;--launch-glass:#17191dd9}.dht-launch[data-console=ps5] .dht-launch-panel{border-radius:22px;border-color:#ffffff60}.dht-launch[data-console=ps5] .dht-launch-loader{border-width:2px;border-top-color:#fff;border-bottom-color:#a99665}
.dht-launch[data-motion=false] *{animation:none!important}@media(prefers-reduced-motion:reduce){.dht-launch *{animation:none!important}}
@keyframes launchSpin{to{transform:rotate(360deg)}}@keyframes launchBar{to{transform:translateX(190%)}}@keyframes launchBreathe{to{transform:scale(.92);filter:brightness(1.3)}}
`;

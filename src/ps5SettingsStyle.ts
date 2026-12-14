import { ps5FocusShine } from "./ps5FocusStyle";

export const ps5SettingsLayout = { top: "6vh", side: "6vw", column: "22vw" };
export const ps5SettingsGradient = "linear-gradient(122deg,#68647d 0%,#393958 33%,#202a51 63%,#0b1937 100%)";

export const ps5SettingsLights = (layer: string) => `
    @keyframes cgs-props-lights{from{transform:rotate(-1.5deg) scale(1);opacity:.72}to{transform:rotate(2deg) scale(1.04);opacity:1}}
    @keyframes cgs-props-rays{from{transform:rotate(-1deg);opacity:.2}to{transform:rotate(2deg);opacity:.4}}
    ${layer}::before,${layer}::after{content:""!important;display:block!important;position:fixed!important;inset:-12% -10% -5% -9%!important;pointer-events:none!important}
    ${layer}::before{z-index:0!important;background:repeating-conic-gradient(from 96deg at 0% 0%,rgba(255,241,225,.1) 0deg .22deg,transparent .32deg 8deg,rgba(224,232,255,.075) 8.2deg 8.43deg,transparent 8.55deg 15deg,rgba(255,248,235,.08) 15.15deg 15.38deg,transparent 15.5deg 23deg),radial-gradient(ellipse at 0% 0%,rgba(244,221,215,.17),transparent 42%)!important;mask-image:linear-gradient(155deg,#000 0%,#000 28%,transparent 74%)!important;filter:blur(2px)!important;mix-blend-mode:screen!important;transform-origin:0 0!important;animation:cgs-props-lights 14s linear -3s infinite alternate!important}
    ${layer}::after{z-index:0!important;inset:-12% 25% 10% -30%!important;background:repeating-conic-gradient(from 102deg at 0% 0%,transparent 0deg 5deg,rgba(211,225,255,.08) 5.2deg 5.5deg,transparent 5.65deg 12deg)!important;mask-image:linear-gradient(150deg,#000 0%,transparent 76%)!important;filter:blur(5px)!important;mix-blend-mode:screen!important;transform-origin:0 0!important;animation:cgs-props-rays 21s linear -7s infinite alternate!important}
    @media (prefers-reduced-motion: reduce) {
      ${layer}::before, ${layer}::after { animation: none !important; }
    }
`;

export const ps5SettingsStyle = (scope: string, lightsLayer = `${scope} body`) => `
    ${scope},${scope} body{background:#182849!important;color:#f7f8ff!important}
    ${scope} body{position:relative!important;background-image:${ps5SettingsGradient}!important;background-size:cover!important;background-position:center!important;background-attachment:fixed!important}
    ${ps5SettingsLights(lightsLayer)}
    ${scope} :is(.gpfocus, :focus-visible) {
      outline: ${ps5FocusShine.outline} !important;
      outline-offset: -1px !important;
      box-shadow: 0 0 22px rgba(161,200,255,.48) !important;
    }
    ${scope} :is(.gpfocus, :focus-visible):not(input, textarea, select, img) {
      position: relative;
    }
    /* Paint above the native panel background, which can override backgrounds on the control. */
    ${scope} :is(.gpfocus, :focus-visible):not(input, textarea, select, img)::after {
      content: "" !important;
      position: absolute !important;
      inset: 0 !important;
      z-index: 1 !important;
      border-radius: inherit !important;
      pointer-events: none !important;
      background-image: linear-gradient(72deg, ${ps5FocusShine.stops}) !important;
      background-repeat: no-repeat !important;
      background-size: 58% 100% !important;
      animation: cgs-ps5-settings-shine 3.2s linear infinite !important;
    }
    ${scope} :is(input, textarea, select):is(.gpfocus, :focus-visible) {
      background-image: linear-gradient(72deg, ${ps5FocusShine.stops}) !important;
      background-repeat: no-repeat !important;
      background-size: 58% 100% !important;
      animation: cgs-ps5-settings-shine 3.2s linear infinite !important;
    }
    @keyframes cgs-ps5-settings-shine {
      0% { background-position: -50% 0; }
      48%, 100% { background-position: 245% 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      ${scope} :is(.gpfocus, :focus-visible), ${scope} :is(.gpfocus, :focus-visible)::after {
        animation: none !important;
      }
      ${scope} :is(.gpfocus, :focus-visible)::after { opacity: 0; }
    }
`;

/** Shared layout for Steam’s native settings and game properties. */
export const ps5NativeSettingsStyle = (scope: string) => `
    ${ps5SettingsStyle(scope)}
    ${scope} #popup_target,${scope} #popup_target>.noOpinionatedGlobalStyles,${scope} .BasicUI,${scope} .WideWindow,${scope} #MainNavMenu-Rest,${scope} #MainNavMenu-Rest>div{background:transparent!important;background-color:transparent!important}
    ${scope} .BasicUI{--basicui-header-height:0px!important}
    ${scope} #GamepadUI_Full_Root{position:relative!important;z-index:1!important;background:transparent!important;background-color:transparent!important;color:#f7f8ff!important}
    ${scope} #header{display:none!important}
    ${scope} #Main{box-sizing:border-box!important;padding:${ps5SettingsLayout.top} ${ps5SettingsLayout.side} 8vh!important;background:transparent!important;background-color:transparent!important}
    ${scope} #Main .PageListColumn{flex:0 0 ${ps5SettingsLayout.column}!important;width:${ps5SettingsLayout.column}!important;max-width:${ps5SettingsLayout.column}!important;overflow:visible!important;padding:0 10px 20px!important;box-sizing:border-box!important}
    ${scope} #Main .PageListColumn [role="tab"]{border-radius:8px!important}
    ${scope} #GamepadUI_Full_Root .Panel:not(#Footer){background:transparent!important;background-color:transparent!important;border-color:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
    ${scope} #Main,${scope} #Main>div,${scope} #Main .DialogContent,${scope} #Main .DialogContent_InnerWidth{background:transparent!important;background-color:transparent!important}
    ${scope} #Main .DialogHeader{color:#f7f8ff!important}
    ${scope} #Main .DialogBody,${scope} #Main .DialogSetting,${scope} #Main .DialogControlsSection{color:rgba(247,248,255,.92)!important}
    ${scope} #Footer{position:relative!important;z-index:3!important;background:transparent!important;border:0!important;box-shadow:none!important}
    ${scope} #GamepadUI_Full_Root:after{content:""!important;position:fixed!important;z-index:2!important;inset:auto 0 0!important;height:30vh!important;pointer-events:none!important;background:rgba(4,9,24,.22)!important;backdrop-filter:blur(18px)!important;-webkit-backdrop-filter:blur(18px)!important;mask-image:linear-gradient(to top,#000 0%,transparent 100%)!important}
  `;

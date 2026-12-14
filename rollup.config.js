import deckyPlugin from "@decky/rollup";
import replace from "@rollup/plugin-replace";
import { readFileSync } from "node:fs";

const flac = (file) => JSON.stringify(`data:audio/flac;base64,${readFileSync(new URL(`./assets/audio/${file}`, import.meta.url)).toString("base64")}`);

export default deckyPlugin({
  plugins: [replace({
    preventAssignment: true,
    __DHT_VERSION__: JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version,
    __DHT_CANCEL__: flac("05. Cancel Psfx Cancel.flac"),
    __DHT_ERROR__: flac("13. Error Psfx Error.flac"),
    __DHT_ENTER__: flac("11. Enter Psfx Enter.flac"),
    __DHT_CHANGE_SPACE__: flac("08. Change Space Psfx Change Spac.flac"),
    __DHT_OPEN_HOME__: flac("28. Open Home Psfx Open Home.flac"),
    __DHT_OPEN_SIDE_MENU__: flac("29. Open Option Menu Psfx Open Option.flac"),
    __DHT_OPEN_CONTROL_CENTER__: flac("25. Open Control Center Psfx Open Contro.flac"),
    __DHT_CLOSE_SIDE_MENU__: flac("10. Close Option Menu Psfx Close Optio.flac"),
    __DHT_CLOSE_CONTROL_CENTER__: flac("09. Close Control Center Psfx Close Contr.flac"),
    __DHT_SWITCH_ON__: flac("36. Switch on Psfx Switch On.flac"),
    __DHT_SWITCH_OFF__: flac("35. Switch Off Psfx Switch Off.flac"),
    __DHT_SCREENSHOT_SOUND__: flac("37. Take Screenshot Psfx Take Screen.flac"),
    __DHT_VIRTUAL_KEYBOARD_KEY__: flac("38. Text Input Psfx Text Input.flac"),
    __DHT_INTERACTIVE_TOAST__: flac("19. Interactive Toasts Something to Do Psfx Interactive.flac"),
    __DHT_INFORMATIVE_TOAST__: flac("18. Informative Toasts Something to Read Psfx Informative.flac"),
    __DHT_ACHIEVEMENT_TOAST__: flac("39. Trophy Toast Psfx Trophy Toas.flac"),
    __DHT_LOG_OUT__: flac("22. Log Out Psfx Log Out.flac"),
    __DHT_DIALOG_OPEN__: flac("26. Open Dialog Psfx Open Dialog.flac"),
    __DHT_DIALOG_CONFIRM__: flac("45. Yes in Dialog Psfx Yes in Dial.flac"),
    __DHT_DIALOG_CANCEL__: flac("24. No in Dialog Psfx No in Dialo.flac"),
    __DHT_DIALOG_DISMISS__: flac("23. Neutral in Dialog Psfx Neutral In.flac"),
  })],
})

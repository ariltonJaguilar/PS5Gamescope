import { onSettingsChange } from "./settings";
import { getSteamNotificationStore, playToastSound, preloadToastSounds } from "./steam";
import { findSteamToastAction } from "./ps5SteamToastStyle";

type Toast = {
  eType: number;
  data?: { achievement_id?: () => string; achieved?: () => boolean };
};

type NotificationStore = {
  PlayNotificationSound(toast: Toast): void;
  GetNotificationTargets(): Record<number, unknown>;
  ChooseSound(target: unknown, toast: Toast): number | undefined;
};

function toastSoundType(toast: Toast) {
  if (typeof toast.data?.achievement_id === "function" && toast.data.achieved?.() === true) return "achievement";
  try {
    const action = findSteamToastAction(toast);
    if (action !== undefined) return action ? "interactive" : "informative";
  } catch { /* The toast's view can close while Steam is rendering it. */ }
  return undefined;
}

export function startSteamToastSounds() {
  let store: NotificationStore | null = null;
  let unpatch: (() => void) | undefined;
  const update = () => {
    const next: NotificationStore | null = getSteamNotificationStore();
    if (store === next) return;
    unpatch?.();
    unpatch = undefined;
    store = next;
    if (!next || typeof next.PlayNotificationSound !== "function" || typeof next.ChooseSound !== "function") return;

    const original = next.PlayNotificationSound;
    const handled = new WeakSet<Toast>();
    const play = function (this: NotificationStore, toast: Toast) {
      if (!toast || handled.has(toast)) return;
      const target = this.GetNotificationTargets?.()?.[toast.eType];
      // Keep Steam's per-notification sound rules and substitute only the cue.
      if (target && this.ChooseSound(target, toast)) {
        const type = toastSoundType(toast);
        if (type && playToastSound(type, () => original.call(this, toast))) {
          handled.add(toast);
          return;
        }
      }
      original.call(this, toast);
    };

    next.PlayNotificationSound = play;
    unpatch = () => {
      if (next.PlayNotificationSound === play) next.PlayNotificationSound = original;
    };
  };

  const off = onSettingsChange(preloadToastSounds);
  const timer = window.setInterval(update, 500);
  preloadToastSounds();
  update();
  return () => {
    off();
    window.clearInterval(timer);
    unpatch?.();
  };
}

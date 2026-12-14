// Each theme's own options: a short list per theme (src/themes/options/<theme>.ts)
// describing choices that stay true to that console. The values are saved per
// theme in settings.styles, so they follow the theme wherever it draws: the home,
// any page a preset gives it, Mix and match and saved presets.
import type { Settings, StyleValue, ThemeId } from "../settings";
import { getSettings, updateSettings } from "../settings";
import { OPTIONS as ps5 } from "../themes/options/ps5";

export type StyleOption = {
  key: string;
  label: string;
  /** Sub-menu the option sits in, e.g. "Background". */
  group?: string;
  choices: { id: StyleValue; name: string }[];
  def: StyleValue;
};

export const THEME_STYLES: Partial<Record<ThemeId, StyleOption[]>> = { ps5 };

/** A theme's own option, or its default. */
export function style<T extends StyleValue>(s: Settings, theme: ThemeId, key: string): T {
  const own = s.styles?.[theme]?.[key];
  const opt = THEME_STYLES[theme]?.find((o) => o.key === key);
  if (own !== undefined && (!opt || opt.choices.some((c) => c.id === own))) return own as T;
  return (opt?.def ?? own) as T;
}
/** Shorthand for a theme's component: `const st = styleOf(s, "ps5"); st("background")`. */
export const styleOf = (s: Settings, theme: ThemeId) => <T extends StyleValue>(key: string) => style<T>(s, theme, key);

export function setStyle(theme: ThemeId, key: string, value: StyleValue | undefined) {
  updateSettings((p) => {
    const mine = { ...(p.styles?.[theme] ?? {}) };
    if (value === undefined) delete mine[key];
    else mine[key] = value;
    return { styles: { ...p.styles, [theme]: mine } };
  });
}
export const currentStyle = (theme: ThemeId, key: string) => style(getSettings(), theme, key);

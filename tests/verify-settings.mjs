import assert from "node:assert/strict";
import { build } from "esbuild";

const { outputFiles } = await build({
  stdin: {
    contents: 'export { cleanSettings } from "./src/settings";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
  plugins: [{
    name: "stub-decky",
    setup(builder) {
      builder.onResolve({ filter: /^@decky\/api$/ }, () => ({ path: "decky", namespace: "test" }));
      builder.onLoad({ filter: /^decky$/, namespace: "test" }, () => ({ contents: "export const callable = () => async () => ({});" }));
    },
  }],
});
const { cleanSettings } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);

const migrated = cleanSettings({
  theme: "xbox",
  activeTheme: "community",
  styles: { ps5: { pinnedGames: "[42]" }, xbox: { style: "classic" } },
  wallpapers: { ps5: "wall.png", xbox: "old.png" },
  themeCollections: { ps5: { source: "collections", ids: ["42", 7] } },
  themeOptions: { ps5: { sfxVolume: 37 }, xbox: { animations: false } },
});
assert.equal(migrated.theme, "ps5");
assert.equal(migrated.sfxVolume, 37);
assert.equal(migrated.animations, true);
assert.deepEqual(migrated.styles, { ps5: { pinnedGames: "[42]" } });
assert.deepEqual(migrated.wallpapers, { ps5: "wall.png" });
assert.deepEqual(migrated.themeCollections, { ps5: { source: "collections", ids: ["42"] } });
assert.equal("activeTheme" in migrated, false);
assert.equal(cleanSettings({ enabled: "false", aAction: "old" }).enabled, true);
assert.equal(cleanSettings({ aAction: "old" }).aAction, "theme");
console.log("PS5 settings migration passed.");

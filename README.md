# PS5Gamescope

PS5Gamescope is a PlayStation 5-inspired theme for Steam Gaming Mode. The Decky Loader plugin customizes Steam's Home, library, menus, notifications, and sounds.

## Requirements

- **To use the theme**, you need Steam Gaming Mode with **Decky Loader** installed. If you need to install Decky, run its installer in Desktop Mode, then return to Gaming Mode. [Official Decky Loader installation guide](https://github.com/SteamDeckHomebrew/decky-loader#-installation)
- **To build and package the plugin**, use Node.js 22 with npm and Python 3.12 available as `python`. These are the versions used in CI. The `npm ci` command installs the JavaScript dependencies from `package-lock.json`. Packaging uses the Python standard library.

## Build and package

Run these commands from the repository root, where `package.json` and `plugin.json` are located.

```sh
npm ci
npm run build
npm run package
```

The build produces `dist/index.js`. Packaging creates `out/PS5Gamescope-v<version>.zip`, ready to install through Decky. To check the code, run `npm run typecheck` and `npm test`.

## Install the theme through Decky

1. Download `PS5Gamescope-v<version>.zip` from **Assets** on the [Releases page](https://github.com/ariltonJaguilar/PS5Gamescope/releases), or use the ZIP you built locally. Save it somewhere accessible on your device, such as **Downloads**, and leave it zipped.
2. In Gaming Mode, open the Quick Access menu (the **⋯** button on Steam Deck), select **Decky** using the plug icon, and open settings using the gear icon.
3. Under **General**, turn on **Developer Mode**.
4. Open the **Developer** tab, select **Install Plugin from ZIP File**, and choose the PS5Gamescope ZIP.
5. Confirm the installation and return to Steam Home. The theme is enabled by default. To change this, open **PS5Gamescope** in the Decky plugin list and use the **Themed home screen** toggle.

GitHub Actions publishes a release with the installable ZIP after each push to `main` that passes the checks. The release tag identifies the commit used for the build.

## Compatibility with other interface plugins

PS5Gamescope is likely to conflict with ThemeHub, CSS Loader themes, and other plugins that modify the Steam Gaming Mode interface. Overlapping changes can affect the layout, styling, or navigation. Disable ThemeHub and any overlapping CSS Loader themes or interface plugins before enabling PS5Gamescope.

## Update PS5Gamescope

1. Download the ZIP under **Assets** on the [latest release](https://github.com/ariltonJaguilar/PS5Gamescope/releases/latest). Each release has a commit-specific tag, so the ZIP filename and plugin version may look the same across builds.
2. In Gaming Mode, open **Decky → Settings → Developer → Install Plugin from ZIP File** and select the new ZIP. If **Developer** is missing, enable **Developer Mode** under **General** first.
3. Confirm **Update** or **Reinstall** when prompted. Decky replaces the existing PS5Gamescope plugin files. You can leave the theme enabled and keep your existing PS5Gamescope preferences.

## Recover from a broken interface

If the Decky menu is accessible and only the Home screen is affected, open **PS5Gamescope** and turn off **Themed home screen**.

### Disable the Home theme from Desktop Mode

1. Switch to Desktop Mode and fully exit Steam. Open `~/homebrew/settings/PS5Gamescope/settings.json` in a text editor.
2. Set the top-level `"enabled"` property to `false`. Keep the other settings. If the file is missing, create it with `{"enabled": false}`.
3. Save the file and return to Gaming Mode. Steam Home will use its default layout. PS5Gamescope's other interface changes can still load.

### Disable the entire plugin from Desktop Mode

If menus, overlays, or other screens still break, exit Steam from Desktop Mode and open Konsole. For a standard Decky installation, move the PS5Gamescope plugin directory outside Decky's `plugins` directory, then restart the Decky service.

```sh
sudo mv -T --no-clobber -- "$HOME/homebrew/plugins/PS5Gamescope" "$HOME/homebrew/PS5Gamescope.disabled"
test ! -e "$HOME/homebrew/plugins/PS5Gamescope" && sudo systemctl restart plugin_loader.service
```

Return to Gaming Mode once the plugin directory has been moved. Decky will leave PS5Gamescope unloaded and keep your settings. If `PS5Gamescope.disabled` already exists, choose a different destination outside `plugins`. To restore the theme, install a working ZIP through Decky. If you disabled the Home theme in `settings.json`, turn **Themed home screen** back on in the plugin panel after reinstalling.

## Project origins

PS5Gamescope is derived from [ThemeHub / Bender Themes](https://github.com/Kaal31/benderthemes). Third-party notices are available in `third-party/`.

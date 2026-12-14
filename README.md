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

Install the new ZIP over the existing PS5Gamescope installation through **Install Plugin from ZIP File**, then confirm the update or reinstall. You can leave the theme enabled. PS5Gamescope keeps its preferences in its own Decky settings directory and starts with its own defaults on a fresh install.

## Project origins

PS5Gamescope is derived from [ThemeHub / Bender Themes](https://github.com/Kaal31/benderthemes). Third-party notices are available in `third-party/`.

# Scene Expansion & Forking Guide

This repository was intentionally structured so that adding new seasonal scenes (**Winter**, **Spring**, **Summer**, **Autumn**) — or creating standalone forks — requires **zero changes to the core engine, HUD shell, or Windows screensaver host**.

---

## 1. Engine vs. Scene Boundary

| Folder | Role | Change When Adding a Scene? |
|---|---|---|
| `src/engine/` | Pixel grid, `SceneCache`, `O(1)` heightmap & fill ratio, sprite baking, 60 Hz fixed-timestep loop, `DynamicGustController` weather engine, `DisplayLayout` heterogeneous multi-monitor & bezel awareness, `SceneSweepTransition`, `PixelSpeech`, `BroadcastChannel` sync, `localStorage` settings store, DevTools contract, math helpers | **Shared as-is** (extend only for genuinely shared engine features) |
| `src/ui/` | Offline CSS-variable-themed `HudShell` (sliders, toggles, segmented controls, presets, click-outside dismissal), collapsible `DevPanelController`, auto-hide inactivity manager, miniature preview suppression | **Shared as-is** — driven declaratively by each scene's HUD schema |
| `windows/` | Native 64-bit WebView2 `.scr` host (`PerMonitorV2` DPI, `/s`, `/p`, `/c`, dark Settings dialog) & parameterized Inno Setup `.exe` installer | **Shared as-is** — driven by `windows/screensaver.config.json` |
| `src/scene/` (expanding to `src/scenes/<season>/`) | Sprites, color palettes, sky effects, ground structures, seasonal characters, particle physics, and declarative HUD config | **Add or customize per season!** |

---

## 2. Planned Multi-Scene Architecture (`v2.0+`)

Upcoming releases will organize scenes inside `src/scenes/` within this unified repository:

- **`src/scenes/christmas/`** — Complete retro Christmas village (Santa, presents, twinkling trees, cabin, snowmen, Yeti + speech bubbles, 10 peeking animals, distant mountains + Dwarven door).
- **`src/scenes/winter/`** — Generic non-Christmas winter scene (aurora, moon, distant mountains, 3D snowdrifts, cabin, snowmen, bare/evergreen pines without baubles, winter wildlife).
- **`src/scenes/autumn/`** — Formal refactor of `archive/pixel-autumn-reference.html` (autumn trees, haunted house + door peek, storm clouds + rain + lightning, flying skeleton + jack-o'-lanterns, Boo ghost, British hedgehog, UK Fireworks Night).
- **`src/scenes/spring/`** — Cherry blossom & petal drift, April showers + pixel rainbows, blooming trees, butterflies/songbirds, twilight sky.
- **`src/scenes/summer/`** — Warm starry night, glowing fireflies, summer showers/heat lightning, shooting stars, nocturnal wildlife.

All scenes ship together inside one **`PixelScenes-Setup.exe`** installer with a built-in **Scene Selector** and **Seasonal / Timed Rotation** controls.

---

## 3. Creating an Independent Standalone Fork (Optional)

If you ever want to fork a completely standalone single-scene repository:

1. Clone this repository into a new folder:
   ```powershell
   git clone https://github.com/Snordlac/pixel-scenes-screensaver.git my-pixel-scene
   cd my-pixel-scene
   ```
2. Update project identity so it installs cleanly side-by-side without colliding:
   - `package.json` (`name`, `description`)
   - `index.html` (`<title>`)
   - `src/scene/config.ts` (`SETTINGS_STORAGE_KEY`, `MULTISCREEN_CHANNEL_NAME`)
   - `windows/screensaver.config.json` (`appName`, `scrBaseName` with no spaces, a fresh `appId` GUID, `registryKey`, `virtualHost`, `description`, `iconPreset`)
3. Run verification:
   ```powershell
   npm install
   npm run typecheck
   npm test
   npm run build
   npm run build:installer
   ```

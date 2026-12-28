# Scene Expansion & Forking Guide

This repository was intentionally structured so that adding new seasonal scenes (**Winter**, **Spring**, **Summer**, **Autumn**) — or creating standalone forks — requires **zero changes to the core engine, HUD shell, or Windows screensaver host**.

---

## 1. Engine vs. Scene Boundary

| Folder | Role | Change When Adding a Scene? |
|---|---|---|
| `src/engine/` | Pixel grid, `SceneCache`, `O(1)` heightmap & fill ratio, sprite baking, 60 Hz fixed-timestep loop, `DynamicGustController` weather engine, `DisplayLayout` heterogeneous multi-monitor & bezel awareness, `SceneSweepTransition`, `PixelSpeech`, `MultiScreenManager`, `SceneRegistry`, `SceneController`, `MultiSceneSettingsStore`, `fallingParticles`, `hostBridge`, DevTools contract, math helpers | **Shared as-is** (extend only for genuinely shared engine features) |
| `src/ui/` | Offline CSS-variable-themed `HudShell` (with live Scene Selector & Rotation, schema hot-swap, sliders, toggles, segmented controls, presets, click-outside dismissal), collapsible `DevPanelController`, auto-hide inactivity manager, miniature preview suppression | **Shared as-is** — driven declaratively by each scene's HUD schema |
| `windows/` | Native 64-bit WebView2 `.scr` host (`PerMonitorV2` DPI, `/s`, `/p`, `/c`, dark Settings dialog with Scene & Rotation + two-way Registry sync) & parameterized Inno Setup `.exe` installer | **Shared as-is** — driven by `windows/screensaver.config.json` |
| `src/scenes/shared/winter/` | Shared snowy biome modules (`sky`, `mountains`, `snowDrifts`, `snow`, `structures`, `driftAnimals`) | **Shared by winter scenes** |
| `src/scenes/<season>/` | Scene-specific sprites, color palettes, ambient characters/wildlife, declarative `hudConfig`, and `SceneDefinition` registered in `src/scenes/index.ts` | **Add or customize per season!** |

---

## 2. Multi-Scene Architecture (`src/scenes/`)

Scenes live side-by-side inside `src/scenes/` and register a `SceneDefinition` in `src/scenes/index.ts`:

- **`src/scenes/christmas/`** *(Shipped)* — Retro Christmas village (Santa, presents, twinkling trees, cabin, red-scarf snowmen, SkiFree Yeti + 100-line speech bubbles, 10 peeking animals, distant mountains + Dwarven door). Auto-selected Dec 1 – Jan 6.
- **`src/scenes/winter/`** *(Shipped)* — Non-Christmas winter scene (icy-cyan/violet aurora, moon, distant mountains, 3D snowdrifts, cabin, blue-scarf snowmen, frosted evergreens + bare winter birches/oaks, gliding Snowy Owl, trotting Red Fox, noble Woodland Stag, 7 non-holiday peeking critters). Auto-selected rest of year.
- **`src/scenes/autumn/`** *(Planned)* — Formal refactor of `archive/pixel-autumn-reference.html` (autumn trees, haunted house + peeking door, storm clouds + rain + lightning, flying skeleton + jack-o'-lanterns, Boo ghost, British hedgehog, UK Fireworks Night).
- **`src/scenes/spring/`** *(Planned)* — Cherry blossom & petal drift, April showers + pixel rainbows, blooming trees, butterflies/songbirds, twilight sky.
- **`src/scenes/summer/`** *(Planned)* — Warm starry night, glowing fireflies, summer showers/heat lightning, shooting stars, nocturnal wildlife.

All scenes ship together inside one **`PixelScenes-Setup.exe`** installer with a built-in **Scene Selector & Rotation** control synchronized between Controls and Windows Settings (`/c`).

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
   - `src/engine/multiSceneStore.ts` / `src/scenes/christmas/config.ts` (`MULTI_SCENE_STORAGE_KEY`, `MULTISCREEN_CHANNEL_NAME`)
   - `windows/screensaver.config.json` (`appName`, `scrBaseName` with no spaces, a fresh `appId` GUID, `registryKey`, `virtualHost`, `description`, `iconPreset`)
3. Run verification:
   ```powershell
   npm install
   npm run typecheck
   npm test
   npm run build
   npm run build:installer
   ```

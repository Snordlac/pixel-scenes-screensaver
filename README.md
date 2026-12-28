# Pixel Scenes Screensaver

A nostalgic early-to-mid 90s (Windows 3.1 / 95 / 98 era) pixel-art HTML5 Canvas & Microsoft Edge WebView2 screensaver — engineered for **Windows 10/11 multi-monitor setups** (dual 1080p, mixed resolutions, portrait + landscape) and living-room **4K TVs**, running **100% offline** with zero CDN dependencies.

> **Transparency Note:** This application is **fully AI-generated** — designed and directed by a creator with **no coding experience whatsoever**.
>
> **Current Status:** Ships with **Pixel Christmas** and the new non-Christmas **Pixel Winter** scene, unified under a multi-scene `SceneRegistry` with **Scene Selector & Rotation** (Auto by Date, Fixed Scene, Rotate on 85% Snow Reset, or Timed Rotation) synchronized between in-canvas **Controls** and native **Windows Settings**. Additional seasonal scenes (**Spring**, **Summer**, and **Autumn / Halloween / Fireworks**) are planned next!

---

## Install on Windows

1. Download **`PixelScenes-Setup-v1.6.0.exe`** from the [Releases](https://github.com/Snordlac/pixel-scenes-screensaver/releases) page.
2. Double-click the installer *(if Windows Defender SmartScreen shows a warning for an unsigned indie app, click **More info → Run anyway**)*.
3. Follow the wizard — it installs native 64-bit **`PixelScenes.scr`** into Windows *Screen Saver Settings*, automatically handles the Microsoft Edge WebView2 Runtime if not already present, and sets it ready to run (5-minute idle timer, adjustable anytime in Windows *Screen Saver Settings*).
4. While the screensaver is running, **move your mouse** to adjust *Controls* (Weather Moods, Snowfall, Wind & Gusts, Retro Pixel Scale) or click **Dev** to preview rare events, click the open sky to dismiss panels, and **press any key to exit**.

---

## Features

### Unified Multi-Scene & Rotation
- **Scene Selector & Rotation (Controls + Windows Settings):** Switch live between **Pixel Christmas** and **Pixel Winter** with a billowing 1:1 pixel-art **Blizzard Sweep** transition, or choose **Auto by Date** (default: Christmas Dec 1 – Jan 6, Winter rest of year), **Fixed Scene**, **Rotate on Snow Reset**, or **Timed Rotation** (`5 / 10 / 15 / 30` min) — with two-way sync between the in-canvas Controls drawer and the native Windows `.scr` Settings dialog.
- **Multi-Monitor & 4K Performance:** Heterogeneous `DisplayLayout` bezel safety, 60 Hz fixed-timestep loop, off-screen `SceneCache`, pre-baked sprites, precomputed 3D snowdrift lookup tables, and color-batched zero-GC rendering.

### Pixel Christmas Scene (`src/scenes/christmas/`)
- **Layered Night Sky:** Subtle pinprick starfield, emerald-to-violet Aurora Borealis curtains, 5-pixel twinkling cross stars, colored shooting stars with terminal bursts, multi-screen synchronized drifting Pixel Moon, and distant snow-capped mountains (including a rare 10% micro Dwarven door & Alpine Switchbacks path).
- **Cozy Christmas Village:** Procedural Christmas trees (12 silhouettes, twinkling baubles, star toppers), cozy log cabin with deep-hearth glow, rising chimney smoke & recurring cracked cabin door hearth light, and winking snowmen with fluttering red scarves.
- **Retro Events & Easter Eggs:** Grand storybook 4-frame Santa, Victorian sleigh & Rudolph dropping clearance-checked presents (plus the Shooting Star sleigh-shake easter egg), SkiFree Yeti walking across live snowdrifts with a 100-line Midnight RPG pixel speech bubble, 10 snow-drift peeking animals (including the Santa Crocodile), and a soft 1:1 pixel-art **Blizzard Sweep** reset transition at 85% snow fill.

### Pixel Winter Scene (`src/scenes/winter/`)
- **Arctic Twilight Atmosphere:** Cooler icy-cyan, arctic-blue & violet Aurora Borealis curtains, distant snow-capped mountains (+ rare Dwarven door), cozy log cabin with hearth glow & cracked door, winking snowmen with glacier-blue knitted scarves, and a balanced 1/3 mix of 15 winter trees (5 full bare winter trees, 5 frosted broadleaf evergreens, and 5 natural green conifer evergreens — zero baubles/stars, strictly `<= 25%` viewport height).
- **Winter Wildlife:** An 11-frame **Great Horned White Owl** soaring across the moonlit sky with dramatic swoop-dives, wide pull-up flares (stirring falling snow in its wing wake), and fluid 8-frame climbing flaps; a **Winter Red Fox** and noble **Woodland Stag** walking across the live snowdrifts with frosty breath puffs; plus 7 non-holiday snow-drift peeking winter animals (including an icy-scarf Polar Bear Cub).

---

## Developer Quick Start

```powershell
# 1. Install dependencies
npm install

# 2. Run live development server with hot reload
npm run dev

# 3. Typecheck + run automated unit & regression tests
npm run typecheck
npm test

# 4. Build the 100% offline single-file HTML bundle (`dist/index.html`)
npm run build

# 5. Build the Windows .scr host & standalone .exe installer (`release/PixelScenes-Setup-v1.6.0.exe`)
#    Requires Inno Setup 6 (`winget install JRSoftware.InnoSetup --scope user`) + WebView2 vendor binaries
npm run build:installer

# 6. Create a local timestamped backup snapshot inside backups/
npm run backup
```

---

## Project Layout

```text
pixel-scenes-screensaver/
├── src/
│   ├── engine/                  # Season-agnostic engine (SceneRegistry, SceneController, MultiSceneSettingsStore, HostBridge, FallingParticles, SceneGrid, DisplayLayout, Weather, Sweep, PixelSpeech, MultiScreen)
│   ├── scenes/
│   │   ├── shared/winter/       # Reusable winter biome modules (sky, mountains, snowDrifts, snow, structures, driftAnimals)
│   │   ├── christmas/           # Pixel Christmas scene (Santa, presents, SkiFree Yeti, 10 holiday critters)
│   │   └── winter/              # Pixel Winter scene (frosted & bare winter trees, Snowy Owl, Red Fox, Woodland Stag, 7 winter critters)
│   ├── ui/                      # Themeable offline HudShell (with Scene Selector & Rotation), DevPanel, inline SVG icons & styles
│   └── main.ts                  # Application bootstrap & lifecycle
├── windows/                     # Native 64-bit .NET Framework + WebView2 .scr host & parameterized Inno Setup installer
├── tests/                       # Vitest unit, regression & soak test suite
├── scripts/                     # Local timestamped backup script (`npm run backup`)
├── archive/                     # Original untouched HTML5 prototype references
├── SPEC.md                      # Technical specification & rendering architecture
├── FEATURES.md                  # Living feature tracker & multi-scene roadmap
├── FORKING_GUIDE.md             # Guide for adding seasonal scenes or standalone forks
├── SETUP_GUIDE.md               # Workspace & build setup guide
└── CHANGELOG.md                 # Semantic version history
```

---

## License

Released under the [MIT License](LICENSE).

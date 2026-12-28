# Changelog

All notable changes to **Pixel Scenes Screensaver** are documented here.

**Versioning Policy:**
- **Patch (`v1.6.1`, `v1.6.2`, …):** Iterations, polish, and bug fixes within existing scenes.
- **Minor (`v1.7.0`, `v1.8.0`, …):** Adding a new seasonal scene (e.g., Spring / Easter), followed by patch iterations (`v1.7.1`, `v1.7.2`, …).
- **Major (`v2.0.0`):** Full multi-scene milestone once all planned seasonal scenes are complete and polished, followed by patch iterations (`v2.0.1`, `v2.0.2`, …).

## [1.6.1] - 2026-12-28

### Added
- **Redesigned Larger Log Cabins — 50/50 Classic Frontier & Steep Nordic A-Frame (`src/scenes/shared/winter/sprites.ts`, `src/scenes/shared/winter/structures.ts`):** Scaled the cozy village cabin to ~21–23% of a 16:9 screen across both **Pixel Winter** and **Pixel Christmas**, generating a 50/50 mix of the **Classic Frontier Log Cabin** (`46×29`, alternating hand-hewn logs, notched corners, 4-pane attic & 6-pane hearth windows, brick chimney, iron porch sconce, stacked firewood & stone base) and the **Steep Nordic A-Frame Lodge** (`44×31`, sweeping diagonal shingle slopes, triangular apex loft windows, elevated wooden deck & 5-row front staircase, and riverstone chimney). Preserves rising chimney smoke and gentle deep-hearth window flicker, and upgrades the cracked-door Easter egg to tailored 3-stage opening animations (wood-stoop light spill for Frontier; elevated deck + cascading staircase light spill for A-Frame).
- **Woodland Classic Red Fox Overhaul — 23 Animations, Snowdrift Pathing & Ecosystem Reactivity (`src/scenes/winter/foxSprites.ts`, `src/scenes/winter/foxController.ts`, `src/scenes/winter/winterCharacters.ts`, `src/scenes/winter/winterScene.ts`, `src/scenes/shared/winter/driftAnimals.ts`):** Upgraded Pixel Winter's Red Fox to 346 smooth 10–14 FPS pixel frames across 23 behaviors (trot, sprint, hunting, sleep/rest, playful zoomies, and 7 Easter Eggs: Gentleman Chair & Cigar, Snow-Dive Mousing Faceplant, Dizzy Tail Chase, Cocoa Stash, Sneeze, Mini Snow-Fox Sculptor with lingering sculpture, and Robin Hood) plus Dev Preview action & Easter-egg cycling. Added dynamic top-snowline, 3D snowdrift ridge-line, and bottom-edge pathing, owl-swoop sprint escapes, and startled drift-animal snow-dive interactions.
- **Foreground Structure Occlusion for Ground Wildlife (`src/engine/sceneGrid.ts`, `src/scenes/winter/foxController.ts`, `src/scenes/winter/winterCharacters.ts`):** Added `SceneGrid.drawStructuresOverRect` so the Red Fox, Woodland Stag, frosty breath puffs, and mini snow-fox pass naturally behind village structures and exposed 1-pixel roof dustings while remaining fully visible over open snowdrifts.
- **Windows Installer v1.6.1 (`release/PixelScenes-Setup-v1.6.1.exe`):** Rebuilt native 64-bit `PixelScenes.scr` host and Inno Setup installer bundling all v1.6.1 updates (73 automated unit tests passing).

### Changed
- **Full Village Object Visibility Above Snow (`src/engine/sceneGrid.ts`, `src/scenes/shared/winter/structures.ts`, `src/scenes/christmas/characters.ts`):** Defaulted `SceneGrid.stampSprite` `snowyBaseRows` to `0` and removed buried base rows across both **Pixel Winter** and **Pixel Christmas** so snow piles up around village objects as normal while leaving all pixel art — including full tree trunks/roots, cabin foundations/porch steps, open cabin doors, snowmen bases, and landed presents — completely visible.

### Fixed
- **Fox Extended Paw Occlusion (`src/scenes/winter/foxController.ts`):** Included the full 30-row fox canvas height (`topRow + FOX_CANVAS_HEIGHT - 1`) in `drawStructuresOverRect` bounds so row-29 extended trot/sprint paws never clip in front of trees, snowmen, or cabins.
- **Narrow-Viewport Snowman Placement (`src/scenes/shared/winter/structures.ts`):** Prevented snowmen from falling back onto overlapping cabin footprints on narrow viewports.

## [1.6.0] - 2026-12-28

### Added
- **Unified Multi-Scene Engine & `SceneRegistry` (`src/engine/sceneRegistry.ts`, `src/engine/sceneController.ts`, `src/engine/multiSceneStore.ts`, `src/engine/fallingParticles.ts`, `src/engine/hostBridge.ts`):** Refactored the single-scene architecture into reusable seasonal biomes (`src/scenes/shared/winter/`, `src/scenes/christmas/`, `src/scenes/winter/`), extracted shared falling-particle & slipstream wake physics, added unified v2 settings persistence with automatic v1.5.0 `pixel_christmas_settings_v1` migration, and enabled billowing 1:1 pixel-art **Blizzard Sweep** cross-scene transitions.
- **Scene Selector & Rotation (`src/ui/hudShell.ts`, `src/ui/devPanel.ts`, `windows/host/HostConfig.cs`, `windows/host/SettingsForm.cs`, `windows/host/ScreensaverForm.cs`, `windows/installer/setup.iss`):** Added live Scene Selector & Rotation supporting **Auto by Date** (default: Christmas Dec 1 – Jan 6, Winter rest of year), **Fixed Scene**, **Rotate on 85% Snow Reset**, and **Timed Rotation** (`5 / 10 / 15 / 30` min) with two-way sync between the in-canvas Controls drawer and the native Windows `.scr` Settings dialog.
- **Pixel Winter Scene (`src/scenes/winter/`):** Complete non-Christmas arctic twilight scene featuring icy-cyan/indigo/violet Aurora Borealis curtains, distant snow-capped mountains (+ rare Dwarven door), warm log cabin with cracked-door hearth glow, glacier-blue scarf snowmen, a balanced 15-tree winter forest (5 bare winter trees, 5 frosted broadleaf evergreens, and 5 natural green conifer evergreens — zero ornaments/stars, capped at `<= 25%` viewport height), a trotting **Winter Red Fox** and noble **Woodland Stag** with rising frosty breath puffs, and 7 non-holiday snow-drift peeking critters (including an icy-scarf Polar Bear Cub).
- **11-Frame Swooping Great Horned White Owl (`src/scenes/winter/sprites.ts`, `src/scenes/winter/winterCharacters.ts`, `src/scenes/winter/config.ts`):** Hand-crafted `32×26` 11-frame Great Horned White Owl with dynamic swept white ear tufts, 16-bit layered feather barring, and a multi-phase aerodynamic flight controller (`soaring` serene glide → `swoop_tuck` → accelerating curved `swooping` dive safely above rising snowdrifts → wide-wing `flaring` air-brake pull-up with boosted snowflake wake → fluid 8-frame `climbing` wingbeats with coupled upward lift).
- **Windows Installer v1.6.0 (`release/PixelScenes-Setup-v1.6.0.exe`):** Updated native 64-bit `PixelScenes.scr` host and Inno Setup installer with multi-scene rotation defaults and Registry persistence.
- **Multi-Scene & Winter Test Suite (`tests/multiSceneAndWinter.test.ts`):** Added automated tests covering date-range scene resolution, v1.5.0 settings migration, timed & on-reset scene rotation, 15-tree balanced height-capped forest generation, non-Christmas purity, and the 11-frame Great Horned White Owl's swoop-flare-climb flight phases (66 total tests passing).

## [1.5.0] - 2026-12-25

### Added
- **Soft Blizzard Snow-Reset Sweep (`src/engine/sweepTransition.ts`, `src/scene/christmasScene.ts`, `src/main.ts`):** Reusable, season-agnostic 1:1 pixel-art sweeping squall transition that captures the outgoing scene, sweeps a billowing diagonal pixel snow cloud + kinetic streaks across the screen, and unveils a freshly regenerated village behind the departing gust (auto-triggers at 85% full snow, on **Clear Accumulated Snow**, and via a 1-click **Blizzard Sweep** button in Event Preview).
- **Click-Outside Dismissal & Quick Welcome Prompt Hide (`src/ui/hudShell.ts`, `src/ui/styles.css`, `src/main.ts`):** Clicking anywhere on the open canvas closes the Controls drawer and/or Dev panel (whichever are open, while safely ignoring slider drags released outside) and immediately fades out the `"Move your mouse to view snow controls."` prompt (~0.18s) even when no drawers are open.
- **Native Windows `.scr` & `.exe` Installer Pipeline (`windows/`, `npm run build:installer`):** Reusable, multi-scene-ready 64-bit `.NET Framework 4.8` + Microsoft Edge WebView2 native screensaver host (**Pixel Scenes Screensaver** — `PixelScenes.scr`, PerMonitorV2 DPI-aware, virtual-host offline serving, `/s`/`/p`/`/c` support, exit on key press only by default, native dark Settings dialog) packaged with Inno Setup 6 and Microsoft's official WebView2 Evergreen Bootstrapper into a standalone ready-to-share installer (`release/PixelScenes-Setup-v1.5.0.exe`).
- **Upper-Half Starry Sky & Mountain Occlusion (`src/scene/sky.ts`, `src/scene/mountains.ts`):** Capped all cross and pinprick stars strictly to the upper 50% of the screen, generated distant mountains before star placement with a monotonic continuing-slope occlusion mask, and closed the bottom mountain silhouette occlusion pass.
- **Micro Dwarven Mountain Door & Alpine Switchbacks (`src/scene/mountains.ts`, `src/scene/sky.ts`):** Rare (10% chance per refresh, max 1 mountain) `5×5` muted slate-grey Dwarven door placed dynamically inside dark rock faces with a 2-turn widening Alpine Switchbacks trail fading into `#000000` (plus Event Preview toggle).
- **Yeti Midnight RPG Speech Bubble (`src/engine/pixelSpeech.ts`, `src/scene/yetiSpeech.ts`, `src/scene/characters.ts`):** Reusable 1:1 scene-pixel-scale `4×6` bitmap pixel speech bubble cycling non-repeatingly through 100 curated lines (40 Christmas jokes, 20 SkiFree quips with ~1.25s comic beat, and 40 warm-gold Christmas lyrics), pre-baked offscreen per line and bezel-safe across multi-screen arrays.
- **3D Non-Crossing Snowdrift Hills (`src/scene/snowDrifts.ts`):** Wind-independent front-to-back painter's-occluded stack of overlapping snowdrift hills angled in both directions (~65% / ~35%), rendered with slim 2–3px feathered contours, a 5-step frost ramp (`SNOW_DRIFT_SHADES`), powdery snow grain, and `O(1)` bright top-crust burial reveal.
- **10 Snow Drift Peeking Animals (`src/scene/driftAnimals.ts`):** Snow Bunny, Red Fox, Winter Squirrel, Christmas Robin, Baby Reindeer, Snowy Owlet, Polar Bear Cub, Baby Penguin, Woodland Mouse, and the `19×14` Santa Crocodile, each with 5 expressive poses popping up from behind visible snow-covered drift crests (~30s cadence, max 2 active, bezel-safe & structure-clear).
- **Grand Storybook Santa, Victorian Sleigh & Slim Rudolph (`src/scene/sprites.ts`):** Completely redrawn `78×26` 4-frame galloping animation with Victorian crimson/gold sleigh, toy sack, bouncing pom-pom Santa, elevated golden reins, ruby nose, and twinkling antler baubles.

### Fixed
- **Blizzard Present Wind-Drift & Bezel Safety (`src/scene/characters.ts`):** Added `resolveSafePresentLanding`, bounded sideways drift on landable presents, blocked wind from carrying presents across monitor bezel seams, eliminated upward mid-air teleporting over uncovered structures, and capped under-box snow backfill to small local dips (`<= 4` rows).
- **Engine/UI Fork-Boundary Decoupling (`src/engine/devTools.ts`, `src/ui/devPanel.ts`, `src/ui/hudShell.ts`, `src/ui/styles.css`):** Removed the direct `src/scene/config.ts` import and hardcoded `"Snow"` label from `DevPanelController`, moved seasonal CSS theme variables onto `#hud-root`, and eliminated hardcoded cyan/teal active colors so seasonal forks re-theme cleanly.
- **Startup Race, Tiny-Viewport Trees & Resize Hygiene (`src/engine/displayLayout.ts`, `src/scene/christmasScene.ts`, `src/scene/structures.ts`, `src/main.ts`):** Guarded async `probeGrantedPhysicalScreens` against destroyed scenes and unchanged layout rebuilds (`areDisplayLayoutsEquivalent`), capped procedural tree heights to viewport rows, enforced `ctx.imageSmoothingEnabled = false` after canvas resizes, and debounced `window` resize events (90 ms).

### Performance
- **Precomputed `SnowDriftPattern` LUT & Fast Random-Probe Spawning (`src/scene/snowDrifts.ts`, `src/scene/driftAnimals.ts`):** Replaced repeated per-pixel trigonometric evaluations with lazy per-column `Float64Array` / `Uint8Array` lookup tables and 96-probe random spot sampling — cutting 4K drift-animal spawn latency from **27–54 ms → 0.30 ms** (~90–180× faster) and speeding up full-screen snow fills by ~1.7×.
- **Zero-Allocation Color-Batched Sky & Smoke Rendering (`src/scene/sky.ts`, `src/scene/structures.ts`):** Replaced Aurora's per-frame `Map` object/string allocations with reusable typed arrays and a static `rgba(...)` LUT, pre-cached chimney smoke & shooting star trail alpha strings, and batched cross-star & pinprick-star draws.
- **Cached `MultiScreenManager` & Batched Moonlight Sparkle (`src/engine/multiScreen.ts`, `src/engine/sceneGrid.ts`, `src/scene/snow.ts`):** Added a zero-allocation single-window fast path in `MultiScreenManager.getSortedWindows()`, `O(1)` `SceneGrid.getMinAccumulatedRow()` sky-row skipping, and 5-color Moonlight Sparkle batching — reducing 4K `render()` `ctx.fillStyle` switches from **2,678 → 95/frame** (28× fewer) and JS render time by **~2.4×**.

## [1.4.0] - 2026-12-20

### Added
- Season-agnostic **`DisplayLayout`** engine (`src/engine/displayLayout.ts`) supporting heterogeneous multi-monitor setups (mixed sizes, resolutions, portrait + landscape orientations, 3+ monitors, ultrawides, and exact Window Management API rects when already granted without prompting).
- Bezel keep-out margins preventing the cabin, snowmen, Christmas trees, landed presents, cross stars, and distant mountain peaks from straddling monitor seams, plus width-proportional object and snow density for narrow portrait vs. wide landscape screens.
- Balanced multi-monitor shooting star spawning across zones, bezel-safe Yeti outer-edge clamping, and automatic primary-monitor HUD anchoring (`HudShell.applyDisplayLayout`) whenever a physical bezel sits near 50%.
- 1-click **Monitor Zones** visual guide toggle in the Event Preview dock header displaying detected bezel seams and per-zone grid dimensions.
- 6 new unit tests verifying dual 1080p, portrait + landscape, 1440p + 1080p, triple mixed arrays, single 4K/ultrawide, OS `physicalScreens`, and bezel-safe present drops (31 total tests passing).

## [1.3.1] - 2026-12-20

### Changed
- Enabled the **Cozy Cabin Door Easter Egg** (`src/scene/structures.ts`) to keep recurring naturally every ~30–60s throughout the entire duration of each scene (0% to 85% snow), washing warm translucent golden hearth light across any snowdrifts banked along the bottom porch row instead of stopping once snow builds up.

## [1.3.0] - 2026-12-20

### Added
- Procedural **Distant Nighttime Mountains** (`src/scene/mountains.ts`): 1–2 randomized peaks per screen zone across 4 silhouettes (`alpine`, `twin-peak`, `craggy-spire`, `weathered-dome`), capped at `<= 1/3` vertical viewport height, pre-baked with muted distant grey snowcaps, `#000000` star-masking interiors, and muted grey sloping ridge outlines dissolving smoothly into darkness.
- **Cozy Cabin Door Easter Egg** (`src/scene/structures.ts`): occasionally cracks the log cabin door ajar to spill gentle golden-yellow hearth light onto the porch step and snow (auto-suppressed if snow buries the doorway), paired with a 1-click **Cabin Door Glow** trigger and `Cabin` badge in Event Preview.
- Subtle 1-pixel distant background starfield behind the 5-pixel cross stars in `src/scene/sky.ts`.
- Wind-aware scene details: downwind snowdrift slope sculpting (`src/scene/snow.ts`), subtle red snowman scarf flutter in breezes/blizzards (`src/scene/structures.ts`), and damped wind drift on Santa's falling presents (`src/scene/characters.ts`).

### Changed
- Softened cabin window flicker to a calm, slow, warm yellow-tinted deep fireplace glow instead of high-contrast orange flashing.

## [1.2.1] - 2026-12-20

### Changed
- Tuned `DynamicGustController` (`src/engine/weather.ts`) to scale gust strength and duration with base `windStrength`:
  - **`windStrength = 0` (e.g. Cozy Flurry):** brief, delicate passing breezes (~0.9–1.75s peak with soft ~0.5s fade in/out, capped gently at `0.16–0.28` cols/tick).
  - **`windStrength = 1–2` (Light / Moderate):** soft-to-moderate gusts (~2–4s).
  - **`windStrength = 3–4` (Strong / Blizzard):** powerful surging storm gusts (~4–8.7s).

## [1.2.0] - 2026-12-20

### Added
- Season-agnostic `DynamicGustController` (`src/engine/weather.ts`) providing smooth calm-to-flurry wind gust cycles across snow and cabin chimney smoke, plus a 1-click **Trigger Wind Gust** Dev button and live `Gust ←/→` telemetry badge.
- Live **Retro Pixel Scale** switching (`6px`, `8px`, `10px`, `12px`) with automatic `SceneGrid` resizing and off-screen sprite re-baking (plus **Cycle Pixel Scale** in Event Preview).
- One-click **Weather Moods** presets (*Silent Night*, *Cozy Flurry*, *Blizzard*) with automatic active-state matching and display-setting preservation.
- Reusable, schema-driven, CSS-variable-themed **`HudShell`** (`src/ui/hudShell.ts`) supporting sliders, toggle switches, segmented pill controls, and weather presets, paired with declarative `src/scene/hudConfig.ts` (replacing hardcoded `src/ui/hud.ts`).
- 5 new unit tests covering `DynamicGustController`, live `pixelSize` switching, legacy settings migration, and weather preset matching (21 total tests passing).

## [1.1.2] - 2026-12-20

### Changed
- Made the **Event Preview / Dev Tools** workflow 100% mouse-driven for **WebView2 Web Screensaver** safety (where native Windows screensaver hooks exit on keypresses).
- Added a 1-click **`Dev`** button to the top-right HUD bar (auto-hides with the HUD), synced the **`Event Preview: Off / On`** toggle inside the **Controls** drawer, and added a 1-click **Hide HUD** icon button on the Event Preview dock header.
- Removed visible key prompts from the UI so nothing encourages pressing keys in WebView2 (browser hotkeys remain silently active during `npm run dev`).

## [1.1.1] - 2026-12-20

### Fixed
- Fixed landed presents disappearing until surrounding snow arrived (`SceneGrid.stampSprite` now always repaints off-screen `SceneCache` cells when `clearAccumulation: true` runs on bare ground where accumulation was already `null`).
- Added a `SceneCache` regression test in `tests/engine.test.ts` covering `stampSprite(..., { clearAccumulation: true })`.

## [1.1.0] - 2026-12-20

### Added
- Season-agnostic `DevToolsProvider` contract (`src/engine/devTools.ts`) and collapsible bottom-left **Event Preview / Dev Tools** dock (`src/ui/devPanel.ts`), toggled via `D` or the Settings drawer button and hidden by default.
- On-demand Christmas event triggers (`1`–`6` while dock is open): Santa & Presents, Shooting Star, predictively aimed **Santa + Shooting Star Easter Egg**, SkiFree Yeti, and realistic undulating snowdrift fills (35% and 80%).
- Live telemetry readout (measured FPS, `cols × rows @ 8px`, screen count, snow fill %, active event badges) and `5×` simulation fast-forward toggle (`7`) in `FixedTimestepLoop`.
- Unit tests covering event triggers, predictive easter-egg stepping, and non-resetting snowdrift fill helpers.

## [1.0.0] - 2026-12-20

### Added
- Formal TypeScript + Vite + Vitest workspace structure.
- Season-agnostic reusable core engine (`src/engine/`) separated from Christmas scene logic (`src/scene/`) for effortless future seasonal forks.
- Single-file offline production bundle (`dist/index.html` via `vite-plugin-singlefile`) with bundled `Press Start 2P` pixel font and crisp inline SVG icons — zero external CDN dependencies.
- 60 Hz fixed-timestep simulation loop for consistent speed across 30Hz, 60Hz, 120Hz, and 144Hz displays, plus automatic pause on `visibilitychange`.
- Directional **Wind & Blizzard** controls (`Wind Strength` and `Wind Direction`) ported from the Autumn prototype, affecting both falling snow and cabin chimney smoke.
- Persistent user settings via `localStorage` (`pixel_christmas_settings_v1`) with **Reset Defaults** button.
- Keyboard shortcuts (`S` settings, `F` fullscreen, `R` reset snow, `Space` pause/resume, `H`/`Esc` hide HUD).
- Automatic HUD hiding on miniature Windows Screen Saver Settings preview viewports (`< 360×220 px`).
- Local timestamped backup script (`npm run backup`) and automated `vitest` unit test suite.
- Complete documentation suite (`README.md`, `SPEC.md`, `FEATURES.md`, `FORKING_GUIDE.md`, `SETUP_GUIDE.md`).

### Performance & Quality Improvements (Ported From Autumn Prototype + New)
- Added `{ alpha: false }` canvas context and off-screen `SceneCache` canvas with dirty-only updates for twinkling baubles, cabin hearth flicker, winking snowmen, and settled snow.
- Optimized Moonlight Sparkle pass to inspect only the ~18-column beam beneath the moon rather than scanning every pixel on screen.
- Pre-baked Moon, Santa, Yeti (left & right), Present, and Shooting Star head sprites into off-screen canvases.
- Maintained snow fill ratio and column snow surface heights (`groundPileRow`) in `O(1)`.
- Batched falling snowflake rendering by palette color index and eliminated per-frame `Map` allocations in Aurora, Chimney Smoke, and Shooting Star trails.
- Ported Autumn's smart landing clearance simulation so Santa's presents never overwrite trees, snowmen, or the cabin.
- Paused spinning snowflake CSS animation when HUD fades out and throttled passive activity listeners.

## [0.1.0-original] - Archived Baseline

### Preserved
- Untouched original Gemini-assisted HTML5 builds archived in `archive/pixel-christmas-v0-original.html` and `archive/pixel-autumn-reference.html`.

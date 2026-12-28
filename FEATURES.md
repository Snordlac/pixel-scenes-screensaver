# Pixel Scenes Screensaver — Feature & Idea Tracker

A living backlog of shipped milestones, improvements, and multi-scene plans for **Pixel Scenes Screensaver** (launching with the complete **Pixel Christmas** scene).

---

## Up Next (Polish & Additional Seasonal Scenes)

- [ ] **More Distinguishable Small Stars (`src/scenes/shared/winter/sky.ts`):** Make the smaller stars more distinguishable from the falling snow.
- [ ] **Optional Retro Audio / Ambience Toggle (Muted by Default):** Gentle lo-fi wind/hearth crackle or 90s chime toggle (strictly off by default for screensaver safety).

---

## Shipped in v1.6.1 (Larger Dual-Style Log Cabins, Full Object Visibility & 23-Animation Red Fox)

- [x] **Larger 50/50 Dual-Style Log Cabins (`src/scenes/shared/winter/sprites.ts`, `src/scenes/shared/winter/structures.ts`):** Scaled the shared Christmas & Winter village cabin to ~21–23% of a 16:9 screen with a 50% chance of **Classic Frontier Log Cabin (`46×29`)** or **Steep Nordic A-Frame Lodge (`44×31`)**, keeping identical chimney smoke and flickering hearth windows while adding tailored 3-stage door-opening animations (wooden stoop spill for Frontier; elevated deck + cascading 5-row staircase spill for A-Frame).
- [x] **Full Village Object Visibility (`src/engine/sceneGrid.ts`, `src/scenes/shared/winter/structures.ts`, `src/scenes/christmas/characters.ts`):** Removed snow burial across the bottom rows of village structures (`snowyBaseRows: 0` default) so snow piles up around trees, cabins, snowmen, and landed presents while leaving full tree trunks/roots and cabin bases completely visible in every scene.
- [x] **23-Animation Woodland Classic Red Fox & Ecosystem Reactivity (`src/scenes/winter/foxSprites.ts`, `src/scenes/winter/foxController.ts`, `src/scenes/shared/winter/driftAnimals.ts`, `src/engine/sceneGrid.ts`):** 346 crisp 10–14 FPS frames (including 7 Easter Eggs + lingering mini snow-fox sculpture), dynamic snowline / 3D snowdrift ridge / bottom-edge pathing, Snowy Owl swoop escapes, startled drift-animal snow-dives, and full-height foreground structure occlusion (`drawStructuresOverRect`) with zero paw clipping behind trees, snowmen, or cabins.

---

## Shipped in v1.6.0 (Multi-Scene Engine, Pixel Winter & Swooping Great Horned White Owl)

- [x] **Unified Multi-Scene Engine & `SceneRegistry` (`src/engine/sceneRegistry.ts`, `src/engine/sceneController.ts`, `src/engine/multiSceneStore.ts`, `src/engine/fallingParticles.ts`, `src/engine/hostBridge.ts`):** Refactored `src/scene/` into `src/scenes/shared/winter/`, `src/scenes/christmas/`, and `src/scenes/winter/`; extracted shared falling-particle & wake physics; added unified v2 persistence with automatic `pixel_christmas_settings_v1` migration; and wired cross-scene `SceneSweepTransition` transitions.
- [x] **Scene Selector & Rotation in Controls & Windows Settings (`src/ui/hudShell.ts`, `src/ui/devPanel.ts`, `windows/host/HostConfig.cs`, `windows/host/SettingsForm.cs`, `windows/host/ScreensaverForm.cs`, `windows/installer/setup.iss`):** Added live Scene Selector & Rotation (**Auto by Date** default: Christmas Dec 1 – Jan 6, Winter rest of year; **Fixed Scene**; **Rotate on 85% Reset**; **Timed Rotation** `5/10/15/30` min) with two-way sync between in-canvas Controls and Windows `.scr` Settings (`/c`, `/s`, `/p`, Registry).
- [x] **Pixel Winter (`src/scenes/winter/`):** Non-Christmas arctic winter scene featuring icy-cyan/violet aurora, distant mountains (+ Dwarven door), cozy log cabin, glacier-blue scarf snowmen, a balanced 15-tree winter forest (5 bare winter trees, 5 frosted broadleaf evergreens, and 5 natural green conifer evergreens — zero baubles/stars, `<= 25%` viewport height), an **11-frame Great Horned White Owl** with smooth swoop-dives, wide pull-up flares (stirring falling snow), and fluid 8-frame climbing wingbeats, a trotting **Winter Red Fox** & noble **Woodland Stag** (with frosty breath puffs), and 7 non-holiday drift-peeking critters (including blue-scarf Polar Bear Cub).

---

## Planned Seasonal Scenes (Inside Unified `pixel-scenes-screensaver`)

Each scene shares the `src/engine/` + `src/ui/hudShell.ts` + `windows/` foundation (see `FORKING_GUIDE.md`):

- [ ] **Pixel Autumn (`src/scenes/autumn/`):** Official formal refactor of `archive/pixel-autumn-reference.html` (autumn trees, haunted house + peeking door, flying skeleton + jack-o'-lanterns, Boo ghost, British hedgehog, rain clouds + sheet lightning, UK Fireworks Night).
- [ ] **Pixel Spring (`src/scenes/spring/`):** Cherry blossom & petal drift, April showers + pixel rainbows, blooming trees, butterflies/songbirds, rising sunrise/twilight sky.
- [ ] **Pixel Summer (`src/scenes/summer/`):** Warm starry night, glowing fireflies, heat lightning/summer showers, shooting stars, firefly jars or campfire sparks, nocturnal wildlife.

---

## Shipped in v1.5.0 (Visual Polish, Fork Hardening, Installer & 4K Performance Pass)

- [x] **Standalone Windows `.scr` & `.exe` Installer (`windows/`, `npm run build:installer`):** Dedicated 64-bit WebView2 **Pixel Scenes Screensaver** (`PixelScenes.scr`) + Inno Setup installer (`release/PixelScenes-Setup-v1.5.0.exe`) bundling Microsoft's official WebView2 Evergreen Bootstrapper, configured via `windows/screensaver.config.json` ready for multi-scene expansion and future seasonal builds.
- [x] **Soft Blizzard Snow-Reset Sweep (`src/engine/sweepTransition.ts`, `src/scene/christmasScene.ts`, `src/main.ts`):** Reusable 1:1 pixel-art billowing diagonal snow-squall transition that captures the outgoing buried scene and smoothly unveils a freshly regenerated village behind the passing gust (replaces hard 1-frame reset snap at 85% snow and includes a 1-click **Blizzard Sweep** preview button).
- [x] **Blizzard Present Wind-Drift Safety & Fork-Boundary Polish (`src/scene/characters.ts`, `src/ui/devPanel.ts`, `src/ui/hudShell.ts`, `src/ui/styles.css`, `src/main.ts`):** Bounded present wind drift & bezel-safe landing (`resolveSafePresentLanding`) with zero mid-air snow pillars, decoupled `DevPanelController` from `src/scene/config.ts`, moved full HUD/Dev theming onto CSS custom properties, guarded `probeGrantedPhysicalScreens` against startup flashes & teardown races, capped tree heights on tiny preview viewports, enforced `imageSmoothingEnabled = false`, and debounced window resize.
- [x] **4K Performance & Zero-GC Overhaul (`src/scene/snowDrifts.ts`, `src/scene/driftAnimals.ts`, `src/scene/sky.ts`, `src/scene/structures.ts`, `src/scene/snow.ts`, `src/engine/multiScreen.ts`, `src/engine/sceneGrid.ts`):** Added precomputed `SnowDriftPattern` per-column LUTs + random-probe animal spawning (~90–180× faster 4K spawns), zero-allocation typed-array batched Aurora + pre-cached smoke/star LUTs, cached `MultiScreenManager.getSortedWindows()`, and `O(1)` `minAccumulatedRow` + color-batched Moonlight Sparkle (~28× fewer 4K `fillStyle` switches, ~2.4× faster JS `render()`).
- [x] **Keep Stars Behind Mountains & Upper-Half Starry Sky (`src/scene/sky.ts`, `src/scene/mountains.ts`, `src/scene/config.ts`):** Capped the entire starry sky strictly to the upper half of the screen (`< 50%`), generated mountains prior to star placement with a monotonic continuing-slope occlusion mask so zero stars ever form on, between the sides of, or below any mountain, and closed the bottom interior/skirt occlusion pass in `bakeMountainsCanvas`.
- [x] **Micro Dwarven Mountain Door & Winding Switchback Path (`src/scene/mountains.ts`, `src/scene/sky.ts`):** Rare (10% per scene refresh, at most 1 mountain) `5×5` muted slate-grey overhanging-lintel pixel door placed dynamically off-center based on the mountain's interior width (strictly inside the dark rock body with zero contact against sloping sides or snowcaps), paired with a 2-turn Alpine Switchbacks trail that starts 1 px wide at the threshold, widens with perspective down the cliff, and fades into `#000000` along `RIDGE_FADE_STEPS` in lockstep with the mountain flanks (plus 1-click preview toggle in Event Preview).
- [x] **Yeti Speech Bubble — Christmas Jokes, SkiFree Quips & Song Lyrics (`src/engine/pixelSpeech.ts`, `src/scene/yetiSpeech.ts`, `src/scene/characters.ts`):** Native 1:1 scene-pixel-scale **Midnight RPG** frosted pixel speech bubble (reusable season-agnostic `4×6` bitmap pixel font aligned to the exact `pixelSize` grid, pre-baked offscreen per line, bezel-safe & left/right mirrored) cycling non-repeatingly through 100 curated lines (40 short Christmas jokes + 20 SkiFree references with a ~1.25s setup → punchline comic beat + 40 warm-gold Christmas song & carol lyrics), plus instant next-line cycling when clicking **SkiFree Yeti** in Event Preview while active.
- [x] **Snowdrift Ridge & Diagonal Contour Patterns (`src/scene/snowDrifts.ts`):** Wind-independent stack of overlapping, non-crossing 3D snowdrift hills angled in both directions (~65% dominant / ~35% counter-angled, using front-to-back painter's occlusion so background drifts cleanly end behind foreground crests), rendered with slim ~2–3px feathered contours, an ultra-subtle 5-step frost ramp (`SNOW_DRIFT_SHADES`) with tiny powdery snow grain, and `O(1)` bright top-crust burial reveal across live snowfall, Dev Preview fills, and landed present backfill.
- [x] **Snow Drift Peeking Animals (`src/scene/driftAnimals.ts`):** 10 cute winter & Christmas pixel-art animals (Snow Bunny, Red Fox, Winter Squirrel, Christmas Robin, Baby Reindeer, Snowy Owlet, Polar Bear Cub, Baby Penguin, Woodland Mouse, and a cheeky `19×14` Santa Crocodile wearing a Santa hat with snapping jaws and a peeking wagging tail) with 5 expressive poses each (`idle`, `twitch`/chirp/snap, `waggleL`, `waggleR`, `blink`) popping briefly up from behind visible, snow-covered curved drift crests (~30-second cadence, max 2 active at once, bezel-safe & structure-clear, spreading across the entire screen as snow fills up), plus a 1-click **Drift Animal** trigger and telemetry badge in Event Preview.
- [x] **Grand Storybook Santa, Sleigh & Slim Rudolph Redraw (`src/scene/sprites.ts`, `src/scene/characters.ts`):** Completely redrawn `78×26` 4-frame flying animation featuring a double-scroll crimson & antique-gold Victorian sleigh with diamond stars and double-curled runners, bulging burlap toy sack with presents & candy cane, readable conical-hat Santa with bouncing pom-pom and sweeping beard, soaring elevated golden reins, and a tall S-necked leaping chestnut Rudolph with 4 depth-shaded articulated legs, sparkling ruby nose, and twinkling colorful antler baubles.

---

## Shipped in v1.4.0 (Heterogeneous Multi-Screen & WebView2 Polish)

- [x] **General `DisplayLayout` Engine (`src/engine/displayLayout.ts`):** Handles identical dual monitors, mixed resolutions (e.g. 4K + 1080p, 1440p + 1080p), mixed orientations (portrait + landscape), 3+ monitor arrays, single ultrawides, and manual `1–4` overrides — using exact OS monitor rects if Chromium Window Management permission is already granted (zero popups) and asymmetric seam inference from `(window.screenX, window.screen.width, window.innerWidth)` otherwise.
- [x] **Bezel-Safe Placement & Proportional Zone Density:** Keeps the cabin, snowmen, trees, landed presents, cross stars, and distant mountain peaks clear of physical monitor bezels while scaling object counts and snow density proportionally across narrow portrait and wide landscape displays.
- [x] **Balanced Multi-Screen Events & Bezel-Safe HUD:** Distributes shooting stars across every monitor zone, clamps Yeti walk-in safely inside outer monitor zones, and anchors the HUD welcome prompt and status pill inside the primary monitor whenever a bezel sits near 50%.
- [x] **Visual Monitor Zones Overlay (Dev Tools):** 1-click monitor icon in the Event Preview header overlays dashed cyan bezel seam guides and zone labels (`Zone 1 (Primary) • 240×135`) live on canvas.

---

## Shipped in v1.3.0–v1.3.1 (Christmas Scene Visual Polish & Distant Mountains)

- [x] **Distant Nighttime Mountains (`src/scene/mountains.ts`):** 1–2 randomized distant mountains per screen zone (`alpine`, `twin-peak`, `craggy-spire`, `weathered-dome`), capped at `<= 1/3` viewport height, pre-baked with muted distant grey snowcaps, `#000000` star-masking bodies, and muted grey ridge outlines fading smoothly into night darkness with no hard base line.
- [x] **Gentle Deep-Hearth Cabin Glow & Cozy Door Easter Egg:** Softened window flicker to a slow, calm, warm yellow-tinted hearth glow deep inside the cabin, plus a recurring cracked cabin door spilling soft golden hearth light onto the porch snow throughout the entire duration of each scene (with a 1-click **Cabin Door Glow** trigger in Event Preview).
- [x] **Subtle 1-Pixel Distant Starfield:** Delicate faint warm/cool background stars behind the bold 5-pixel yellow cross stars and masked naturally behind distant mountain peaks.
- [x] **Wind-Aware Scene Polish:** Downwind snowdrift slope sculpting during breezes & blizzards, subtle festive red snowman scarf flutter in wind, and gentle damped wind drift on Santa's falling presents.

---

## Shipped in v1.2.0–v1.2.1 (Core Engine Upgrades — Fork-Ready Foundation)

- [x] **Dynamic Wind & Gusts Engine (`src/engine/weather.ts`):** Season-agnostic `DynamicGustController` cycling naturally between calm lulls and organic gusts affecting falling snow and chimney smoke, paired with a live `Gust ←/→` badge and 1-click **Trigger Wind Gust** button in Event Preview.
- [x] **Live Retro Pixel Scale (`6px` / `8px` / `10px` / `12px`):** Instant live resizing of `SceneGrid` and re-baking of all pixel-art sprites for crisp retro chunkiness on 1080p monitors and 4K TVs alike (plus 1-click **Cycle Pixel Scale** in Event Preview).
- [x] **One-Click Weather Mood Presets:** *Silent Night*, *Cozy Flurry*, and *Blizzard* preset pills at the top of Controls (preserves display preferences like Pixel Scale and Screens in Window).
- [x] **Reusable, Themeable HUD Shell (`src/ui/hudShell.ts` + `src/scene/hudConfig.ts`):** Schema-driven Controls drawer supporting CSS-variable accent theming, sliders, toggle switches, segmented pill controls, and weather presets — future seasonal forks need zero HUD DOM boilerplate.

---

## Shipped in v1.1.0–v1.1.2 (Event Preview & Dev Tools)

- [x] **Season-Agnostic Event Preview & Dev Tools Dock (`D`):** Collapsible bottom-left glass dock (hidden by default; stays visible independently while the main HUD fades out) reusable across all future seasonal forks.
- [x] **On-Demand Christmas Event Triggers (`1`–`6`):** Trigger **Santa & Presents** (or queue an extra present mid-flight), **Shooting Star**, **Santa + Shooting Star Easter Egg** (predictively aimed burst beside Santa), **SkiFree Yeti**, and realistic undulating snowdrift fills (**35%** and **80%**).
- [x] **Live Performance Telemetry & 5× Fast-Forward (`7`):** Real-time measured FPS, pixel grid dimensions (`cols × rows @ 8px` & screen count), `O(1)` snow fill percentage, active event badges (`Santa`, `Yeti`, `Star`, `5× FF`), and 5× simulation speed toggle.

---

## Shipped in v1.0.0 (Formal Refactor & Engine Upgrade)

- [x] **Formal Project Structure & Version Control:** Clean TypeScript + Vite + Vitest workspace, untouched original prototypes in `archive/`, semantic version tags, and `npm run backup` local snapshot script.
- [x] **Reusable Core Engine (`src/engine/`) vs. Seasonal Scene (`src/scene/`):** Decoupled grid, sprite baker, scene cache, fixed-timestep loop, multi-screen sync, and settings persistence ready for seasonal forks.
- [x] **100% Offline Self-Contained Build (`dist/index.html`):** Zero external CDN requests (removed runtime Tailwind CDN & FontAwesome CDN; bundled crisp SVG icons, CSS, and Press Start 2P font for instant `file://` WebView2 launch).
- [x] **4K & Dual-1080p Performance Overhaul (Ported from Autumn + Enhanced):**
  - `{ alpha: false }` canvas context
  - Off-screen `SceneCache` canvas with dirty-only cell updates (eliminates ~129,600 per-frame `fillRect` calls at 4K)
  - Narrow-beam Moonlight Sparkle overlay (~30× fewer cell checks at 4K while preserving exact sparkle aesthetic)
  - Pre-baked offscreen canvases for Moon, Santa (2 frames), Yeti (2 frames × left/right), Presents (6 palettes), and Shooting Star heads (6 palettes)
  - `O(1)` snow fill ratio (`totalAccumulatedPixels`) & `O(1)` column surface heightmap (`groundPileRow: Int16Array`)
  - `O(1)` full-reset trigger check (only checked when a pixel settles on the top threshold row)
  - Color-batched falling snowflake rendering
  - Persistent reusable `Map` buffers for Aurora, Chimney Smoke, and Shooting Star trails (zero per-frame Map GC churn)
- [x] **60 Hz Fixed-Timestep Simulation Loop:** Identical animation speed on 30Hz, 60Hz, 120Hz, 144Hz, and 240Hz monitors, plus auto-pause when window/tab is hidden.
- [x] **Directional Wind & Blizzard Controls (Ported from Autumn):** Added Wind Strength (`None` / `Light` / `Moderate` / `Strong` / `Blizzard`) and Wind Direction (`Left (West)` / `None` / `Right (East)`) affecting falling snow and chimney smoke, defaulting to calm `None`.
- [x] **Smart Present Drop Clearance (Ported from Autumn):** Santa simulates landing spots and avoids stamping presents over trees, snowmen, or the log cabin until snow rises safely above them.
- [x] **Polished Offline HUD & Quality of Life:** Grouped glassmorphism Settings panel, `localStorage` persistence + Reset Defaults button, keyboard shortcuts (`S`, `F`, `R`, `Space`, `H`/`Esc`), throttled passive activity listeners, paused spin animation while HUD is hidden, and automatic HUD suppression on tiny Windows Screensaver preview panes.
- [x] **Automated Unit Tests (`vitest`):** Verifies grid invariants, `O(1)` heightmap/fill accuracy, accumulation & full reset, fixed-timestep determinism, safe present drop rules, settings persistence/clamping, and multi-screen sorting.

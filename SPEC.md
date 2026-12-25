# Pixel Scenes Screensaver — Technical Specification (`SPEC.md`)

**Project Name:** Pixel Scenes Screensaver (`pixel-scenes-screensaver`, launching with the complete **Pixel Christmas** scene)  
**Inspiration:** Early-to-mid 1990s Windows 3.1 / 95 / 98 desktop screensavers (SkiFree, After Dark, retro pixel snowfalls)  
**Primary Runtime Targets:**
- **Windows 11 Multi-Monitor Desktop** (dual 1080p spanned via **WebView2 Web Screensaver**)
- **Living Room 4K TV** (3840×2160)
- **Standard Modern Browsers** (local `file://` or HTTP static hosting)

---

## 1. Architecture & Engineering Principles

1. **Zero Runtime CDN Dependencies:**
   - The production bundle (`dist/index.html`) must work **100% offline** when opened directly via `file://` in WebView2 Web Screensaver.
   - No runtime Tailwind CDN, no FontAwesome CDN, no blocking external `<link>` tags. Fonts, SVG icons, CSS, and TypeScript bundle cleanly into one self-contained HTML artifact via `vite-plugin-singlefile`.
2. **Strict Separation of Core Engine vs. Seasonal Scene:**
   - `src/engine/` contains **only** season-agnostic reusable systems (grid/heightmap, `SceneCache`, sprite baking, fixed-timestep loop, multi-screen sync, settings persistence, math helpers).
   - `src/scene/` contains **all** Christmas-specific sprites, palettes, sky effects, ground structures, character events, and snow physics.
   - This separation guarantees that future seasonal forks (Winter, Spring, Summer, Autumn) can inherit a battle-tested engine cleanly.
3. **4K & Spanned-Desktop Performance Budget:**
   - Backing canvas uses `{ alpha: false }` to eliminate compositor alpha-blending overhead.
   - Static structures and settled accumulation live on an off-screen `SceneCache` canvas drawn in **one `drawImage` call per frame**, updated incrementally (`O(1)`) only when cells change.
   - Dynamic sprites (Moon, Santa, Yeti, Presents, Shooting Star heads, Distant Mountains, and active Yeti Midnight RPG speech bubbles) are **pre-baked** into offscreen canvases.
   - Snow fill ratio, column surface heights (`groundPileRow: Int16Array`), and highest accumulated row (`minAccumulatedRow`) are maintained incrementally in **`O(1)`** — never rescanning the full 4K grid each frame.
   - Procedural 3D snowdrift crests (`SnowDriftPattern`) precompute per-column `Float64Array` / `Uint8Array` lookup tables so live settling, fills, and peeking-animal spot checks run in `O(1)` without per-pixel trig.
   - Falling snowflakes, Aurora curtains, pinprick/cross stars, chimney smoke, shooting-star trails, and Moonlight Sparkle overlays are **color-batched** with precomputed static `rgba(...)` LUTs and reusable typed buffers for zero per-frame GC churn.
   - Moonlight sparkle scans **only** the narrow ~18-column beam slice beneath the moon starting at `minAccumulatedRow`.
4. **Refresh-Rate Independence (30Hz / 60Hz / 120Hz / 144Hz):**
   - Simulation runs on a **60 Hz fixed-timestep accumulator** (`16.6667 ms` per step, max `4` catch-up steps per paint frame) so snow speed, Santa's sleigh, twinkling lights, and timers feel identical on every monitor refresh rate and never explode after system wake/sleep.
5. **Defensive Screensaver Hygiene:**
   - Automatically pauses simulation when `document.hidden === true`.
   - Automatically suppresses the HUD on tiny Windows Screensaver preview dialogs (`width < 360 || height < 220`).
   - Gracefully catches `localStorage`, `BroadcastChannel`, and `requestFullscreen` restrictions inside sandboxed WebView2 frames.
   - Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`, `noUnusedLocals: true`, `noUnusedParameters: true`) with automated `vitest` unit tests.

---

## 2. Visual Layer Pipeline (Back to Front)

1. **Night Sky Clear:** Pure `#000000` fill.
2. **Distant Pinprick Starfield:** Faint warm/cool 1-pixel stars strictly in the upper half of the sky and masked behind distant mountains.
3. **Aurora Borealis:** Two undulating, typed-array batched pixel-art Northern Lights curtains across the upper 34% of the sky.
4. **Twinkling Cross Stars:** 3–5 spaced 5-pixel warm gold cross stars per screen zone (upper half only, mountain-occluded).
5. **Shooting Stars:** Colored pixel shooting stars (6 non-repeating celestial palettes) with feathered trails, terminal pop + curling tendrils, and the **Santa Shake Easter Egg** (spilling 3 presents off-screen if a burst occurs near Santa).
6. **Drifting Pixel Moon:** 15×15 pre-baked moon synchronized across multi-screen windows via `BroadcastChannel`.
7. **Distant Nighttime Mountains:** Pre-baked muted-grey snow-capped peaks (1–2 per zone, `<= 1/3` height) with `#000000` star-masking bodies, fading ridges, and a rare (10%) `5×5` Dwarven door + winding Alpine Switchbacks trail.
8. **Cached Scene Layer (`SceneCache`):** Procedural Christmas trees (12 silhouettes, twinkling baubles, star toppers), Cozy Log Cabin (gentle deep-hearth windows), Winking Snowmen (1 guaranteed per screen zone), Landed Presents, and 3D Non-Crossing Snowdrift Contours (`SNOW_DRIFT_SHADES`).
9. **Moonlight Sparkle Overlay:** Color-batched vertical shimmer pass across accumulated snow beneath the moon's beam.
10. **Snow Drift Peeking Animals:** Up to 2 simultaneous cute winter/Christmas pixel animals (10 species including Santa Crocodile) popping up strictly behind visible curved snowdrift contour lines.
11. **Dynamic Structure Overlays:** Recurring cracked Cabin Door hearth light spill onto porch snow and wind-reactive snowman scarf flutter.
12. **Cabin Chimney Smoke:** Color-batched rising semi-transparent lavender/silver puffs affected by ambient breeze and directional wind.
13. **Santa & Rudolph + Falling Presents:** 4-frame `78×26` storybook sleigh flyovers and bezel/structure-safe present drops (`resolveSafePresentLanding`).
14. **SkiFree Yeti + Midnight RPG Speech Bubble:** Up to 2 walk-ins per cycle along the live snow surface (`groundPileRow`) with a native 1:1 pixel-scale speech bubble cycling through 100 Christmas jokes, SkiFree quips, and lyrics.
15. **Falling Snowflakes:** Color-batched pixel flakes with buoyancy flutter, Santa slipstream wake, directional wind/gusts/blizzard support, multi-screen edge handoff, moonlight sparkle glints, and natural diagonal slope rolling.

---

## 3. Controls & Settings Persistence

Settings persist automatically in `localStorage` under `pixel_christmas_settings_v1` (with safe fallback if storage is disabled):

| Control | Range | Default | Notes |
|---|---|---|---|
| Fall Speed | `0.2x` – `3.0x` | `1.7x` | Vertical snowflake speed |
| Snowflake Density | `50` – `400` (per screen) | `300` | Scales automatically with screen count |
| Sideways Motion | `0.0` – `2.0` | `1.0` | Organic flutter/eddy intensity |
| Wind Strength | `0` – `4` (None → Blizzard) | `0` (None) | Ported from Autumn fork; affects snow & smoke |
| Wind Direction | `-1` (West) / `0` / `+1` (East) | `0` (None) | Directional push when Wind Strength > 0 |
| Screens in Window | `0` (Auto) or `1` – `4` | `0` (Auto) | Controls per-screen star, tree & snowman zones |

import { describe, expect, it, vi } from 'vitest';
import {
  LEGACY_CHRISTMAS_STORAGE_KEY,
  MULTI_SCENE_STORAGE_KEY,
  MultiSceneSettingsStore,
  SceneController,
  SceneRegistry,
  computeDisplayLayout,
  isDateInRange,
  type StorageLike,
} from '../src/engine/index.ts';
import {
  ALL_WINTER_TREES,
  BARE_WINTER_TREES,
  CHRISTMAS_SCENE_DEFINITION,
  DRIFT_ANIMAL_SPECIES,
  DriftAnimalSystem,
  FROSTED_WINTER_TREES,
  GREEN_WINTER_EVERGREENS,
  GroundStructureSystem,
  WINTER_DRIFT_ANIMAL_SPECIES,
  WINTER_SCENE_DEFINITION,
  WinterScene,
  createDefaultSceneRegistry,
  createSnowDriftPattern,
  fillSnowDriftsToRatio,
} from '../src/scenes/index.ts';
import { SceneGrid } from '../src/engine/sceneGrid.ts';
import {
  isHillCrestUnoccludedAt,
  lookupHillCrestY,
} from '../src/scenes/shared/winter/snowDrifts.ts';
import { WinterFoxController } from '../src/scenes/winter/index.ts';
import {
  DEFAULT_WINTER_USER_SETTINGS,
  WINTER_WEATHER_PRESETS,
  sanitizeWinterSettings,
} from '../src/scenes/winter/config.ts';
import {
  FOX_ANIMATION_IDS,
  FOX_CANVAS_HEIGHT,
  FOX_CANVAS_WIDTH,
  FOX_EASTER_EGG_IDS,
  MINI_SNOW_FOX_SPRITE,
  SNOWY_OWL_COLORS,
  SNOWY_OWL_FRAMES,
  WINTER_FOX_COLORS,
  WINTER_FOX_FRAMES,
  WOODLAND_STAG_COLORS,
  WOODLAND_STAG_FRAMES,
  getFoxAnimations,
} from '../src/scenes/winter/sprites.ts';
import { matchesPreset } from '../src/ui/hudShell.ts';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('SceneRegistry & Auto-by-Date seasonal resolution', () => {
  it('handles both intra-year and year-wrapping date ranges accurately', () => {
    const holidayRange = { startMonth: 12, startDay: 1, endMonth: 1, endDay: 6 };
    expect(isDateInRange(new Date(2026, 10, 30), holidayRange)).toBe(false); // Nov 30
    expect(isDateInRange(new Date(2026, 11, 1), holidayRange)).toBe(true);   // Dec 1
    expect(isDateInRange(new Date(2026, 11, 25), holidayRange)).toBe(true);  // Dec 25
    expect(isDateInRange(new Date(2027, 0, 1), holidayRange)).toBe(true);    // Jan 1
    expect(isDateInRange(new Date(2027, 0, 6), holidayRange)).toBe(true);    // Jan 6
    expect(isDateInRange(new Date(2027, 0, 7), holidayRange)).toBe(false);   // Jan 7

    const springRange = { startMonth: 3, startDay: 1, endMonth: 5, endDay: 31 };
    expect(isDateInRange(new Date(2026, 1, 28), springRange)).toBe(false);
    expect(isDateInRange(new Date(2026, 3, 15), springRange)).toBe(true);
    expect(isDateInRange(new Date(2026, 5, 1), springRange)).toBe(false);
  });

  it('resolves Christmas during Dec 1 – Jan 6 and Winter the rest of the year', () => {
    const registry = createDefaultSceneRegistry();

    expect(registry.resolveAutoDateSceneId(new Date(2026, 11, 1))).toBe('christmas');
    expect(registry.resolveAutoDateSceneId(new Date(2026, 11, 26))).toBe('christmas');
    expect(registry.resolveAutoDateSceneId(new Date(2027, 0, 6))).toBe('christmas');
    expect(registry.resolveAutoDateSceneId(new Date(2027, 0, 7))).toBe('winter');
    expect(registry.resolveAutoDateSceneId(new Date(2026, 1, 14))).toBe('winter');
    expect(registry.resolveAutoDateSceneId(new Date(2026, 6, 15))).toBe('winter');
    expect(registry.resolveAutoDateSceneId(new Date(2026, 10, 30))).toBe('winter');

    expect(registry.getNextSceneId('christmas')).toBe('winter');
    expect(registry.getNextSceneId('winter')).toBe('christmas');
  });
});

describe('MultiSceneSettingsStore & v1.5.0 legacy migration', () => {
  it('defaults to Auto-by-Date on a fresh install and isolates per-scene weather while sharing display prefs', () => {
    const registry = createDefaultSceneRegistry();
    const storage = createMemoryStorage();
    const store = new MultiSceneSettingsStore(registry, { storage });

    const globals = store.getGlobalPreferences();
    expect(globals.rotationMode).toBe('auto-date');
    expect(globals.pixelSize).toBe(8);
    expect(globals.forcedScreens).toBe(0);

    // Customize Christmas weather + global pixelSize=10
    store.saveSceneSettings('christmas', {
      ...CHRISTMAS_SCENE_DEFINITION.defaultSettings,
      flakeCount: 150,
      windStrength: 3,
      pixelSize: 10,
      forcedScreens: 2,
    });

    // Customize Winter weather independently
    store.saveSceneSettings('winter', {
      ...WINTER_SCENE_DEFINITION.defaultSettings,
      flakeCount: 375,
      windStrength: 1,
      pixelSize: 10,
      forcedScreens: 2,
    });

    const christmasReloaded = store.getSceneSettings('christmas');
    const winterReloaded = store.getSceneSettings('winter');

    expect(christmasReloaded['flakeCount']).toBe(150);
    expect(christmasReloaded['windStrength']).toBe(3);
    expect(winterReloaded['flakeCount']).toBe(375);
    expect(winterReloaded['windStrength']).toBe(1);

    // Both inherit shared global display settings
    expect(christmasReloaded['pixelSize']).toBe(10);
    expect(winterReloaded['pixelSize']).toBe(10);
    expect(winterReloaded['forcedScreens']).toBe(2);
  });

  it('migrates legacy v1.5.0 pixel_christmas_settings_v1 into unified v2 store cleanly', () => {
    const registry = createDefaultSceneRegistry();
    const storage = createMemoryStorage({
      [LEGACY_CHRISTMAS_STORAGE_KEY]: JSON.stringify({
        pixelSize: 12,
        fallSpeedMultiplier: 2.3,
        flakeCount: 350,
        windMultiplier: 1.4,
        windStrength: 2,
        windDirection: -1,
        dynamicGusts: true,
        forcedScreens: 3,
      }),
    });

    const store = new MultiSceneSettingsStore(registry, { storage });
    const globals = store.getGlobalPreferences();
    const christmas = store.getSceneSettings('christmas');
    const winter = store.getSceneSettings('winter');

    expect(globals.rotationMode).toBe('auto-date');
    expect(globals.pixelSize).toBe(12);
    expect(globals.forcedScreens).toBe(3);

    expect(christmas['fallSpeedMultiplier']).toBe(2.3);
    expect(christmas['flakeCount']).toBe(350);
    expect(christmas['windStrength']).toBe(2);
    expect(christmas['windDirection']).toBe(-1);
    expect(christmas['dynamicGusts']).toBe(true);

    // Winter inherits global display prefs while keeping its own default weather
    expect(winter['pixelSize']).toBe(12);
    expect(winter['forcedScreens']).toBe(3);
    expect(winter['flakeCount']).toBe(DEFAULT_WINTER_USER_SETTINGS.flakeCount);

    // Persisted v2 payload should now exist
    expect(storage.getItem(MULTI_SCENE_STORAGE_KEY)).not.toBeNull();
  });
});

describe('SceneController switching, rotation & Windows host config sync', () => {
  it('applies Windows host overrides on boot and switches scenes cleanly across fixed, auto-date, and timed modes', () => {
    const registry = createDefaultSceneRegistry();
    const storage = createMemoryStorage();
    const store = new MultiSceneSettingsStore(registry, { storage });
    const onSceneChanged = vi.fn();

    const controller = new SceneController({
      registry,
      store,
      enableOffscreenCache: false,
      nowProvider: () => new Date(2026, 11, 25), // Christmas Day
      hostConfig: {
        isWindowsHost: true,
        rotationMode: 'fixed',
        selectedSceneId: 'winter',
        rotationIntervalMinutes: 15,
      },
      callbacks: { onSceneChanged },
    });

    controller.resize(1280, 720);
    // Host fixed=winter overrides Auto-by-Date even on Dec 25
    expect(controller.getActiveSceneId()).toBe('winter');
    expect(controller.getGlobalPreferences().rotationIntervalMinutes).toBe(15);

    // Switch to Auto-by-Date -> swaps to Christmas immediately on Dec 25
    controller.updateGlobalPreferences({ rotationMode: 'auto-date' }, { animateSweep: false });
    expect(controller.getActiveSceneId()).toBe('christmas');
    expect(onSceneChanged).toHaveBeenCalledTimes(1);

    // Enable Timed rotation at 5 minutes and verify rotation triggers after 5*3600 ticks
    controller.updateGlobalPreferences(
      { rotationMode: 'timed', rotationIntervalMinutes: 5 },
      { animateSweep: false },
    );
    expect(controller.getActiveSceneId()).toBe('christmas');

    // Step 5*60*60 frames -> rotates cleanly to winter!
    const targetTicks = 5 * 60 * 60;
    for (let i = 0; i < targetTicks; i++) {
      controller.step();
    }
    expect(controller.getActiveSceneId()).toBe('winter');
    controller.destroy();
  });

  it('rotates scenes automatically on 85% snow reset when rotationMode is on-reset', () => {
    const registry = new SceneRegistry()
      .register(CHRISTMAS_SCENE_DEFINITION)
      .register(WINTER_SCENE_DEFINITION);
    const storage = createMemoryStorage();
    const store = new MultiSceneSettingsStore(registry, { storage });
    store.updateGlobalPreferences({ rotationMode: 'on-reset' });

    const controller = new SceneController({
      registry,
      store,
      enableOffscreenCache: false,
      nowProvider: () => new Date(2026, 11, 25), // starts on Christmas
    });

    controller.resize(960, 540);
    expect(controller.getActiveSceneId()).toBe('christmas');

    // Fill snow near threshold and run simulation until full-reset triggers rotation to Winter
    const active = controller.getActiveScene() as unknown as {
      fillSnowTo: (ratio: number) => string;
    };
    controller.applySceneSettings({
      ...controller.getActiveSettings(),
      flakeCount: 400,
      fallSpeedMultiplier: 3.0,
    });
    active.fillSnowTo(0.88);

    let rotated = false;
    for (let tick = 0; tick < 3600; tick++) {
      controller.step();
      if (controller.getActiveSceneId() === 'winter') {
        rotated = true;
        break;
      }
    }

    expect(rotated).toBe(true);
    controller.destroy();
  });
});

describe('Pixel Winter scene sprites, wildlife & non-Christmas purity', () => {
  it('validates rectangular pixel-art sprite matrices and valid palette symbols for Snowy Owl, Red Fox, Woodland Stag & bare trees', () => {
    const checkFrames = (
      frames: readonly (readonly string[])[],
      palette: Readonly<Record<string, string>>,
      expectedW: number,
      expectedH: number,
    ) => {
      expect(frames.length).toBeGreaterThanOrEqual(3);
      for (const frame of frames) {
        expect(frame.length).toBe(expectedH);
        for (const row of frame) {
          expect(row.length).toBe(expectedW);
          for (const ch of row) {
            if (ch !== '.') {
              expect(palette[ch]).toBeDefined();
            }
          }
        }
      }
    };

    expect(SNOWY_OWL_FRAMES).toHaveLength(11);
    checkFrames(SNOWY_OWL_FRAMES, SNOWY_OWL_COLORS, 32, 26);
    checkFrames(WINTER_FOX_FRAMES, WINTER_FOX_COLORS, FOX_CANVAS_WIDTH, FOX_CANVAS_HEIGHT);
    checkFrames(WOODLAND_STAG_FRAMES, WOODLAND_STAG_COLORS, 25, 24);

    // Validate all 23 Woodland Classic Red Fox animations (346 frames, >= 10 FPS) & mini snow-fox
    expect(FOX_ANIMATION_IDS).toHaveLength(23);
    expect(FOX_EASTER_EGG_IDS).toHaveLength(7);
    const foxAnims = getFoxAnimations();
    let totalFoxFrames = 0;
    for (const id of FOX_ANIMATION_IDS) {
      const def = foxAnims[id];
      expect(def.fps).toBeGreaterThanOrEqual(10);
      expect(def.frames.length).toBeGreaterThanOrEqual(8);
      checkFrames(
        def.frames.map((f) => f.sprite),
        WINTER_FOX_COLORS,
        FOX_CANVAS_WIDTH,
        FOX_CANVAS_HEIGHT,
      );
      for (const frame of def.frames) {
        totalFoxFrames++;
        for (const fx of frame.fx) {
          expect(fx.a).toBeGreaterThan(0);
          expect(fx.a).toBeLessThanOrEqual(1);
          expect(fx.color).toMatch(/^#[0-9a-f]{6}$/i);
        }
      }
    }
    expect(totalFoxFrames).toBe(346);
    checkFrames([MINI_SNOW_FOX_SPRITE, MINI_SNOW_FOX_SPRITE, MINI_SNOW_FOX_SPRITE], WINTER_FOX_COLORS, 9, 7);

    // Validate all 15 Winter tree variants (5 Bare, 5 Frosted, 5 Green Evergreen)
    expect(BARE_WINTER_TREES).toHaveLength(5);
    expect(FROSTED_WINTER_TREES).toHaveLength(5);
    expect(GREEN_WINTER_EVERGREENS).toHaveLength(5);
    expect(ALL_WINTER_TREES).toHaveLength(15);

    for (const tree of ALL_WINTER_TREES) {
      const h = tree.sprite.length;
      const w = tree.sprite[0]!.length;
      expect(h).toBeGreaterThanOrEqual(18);
      expect(h).toBeLessThanOrEqual(32); // Strictly under 25% of 1080p@8px (33.75 rows)

      for (const row of tree.sprite) {
        expect(row.length).toBe(w);
        for (const ch of row) {
          if (ch !== '.') {
            expect(tree.colors[ch]).toBeDefined();
          }
        }
      }

      // 8-connectivity check from base row ensures zero stray floating pixels
      const visited = Array.from({ length: h }, () => new Array<boolean>(w).fill(false));
      const queue: Array<[number, number]> = [];
      for (let c = 0; c < w; c++) {
        if (tree.sprite[h - 1]![c] !== '.') {
          visited[h - 1]![c] = true;
          queue.push([h - 1, c]);
        }
      }
      while (queue.length > 0) {
        const [r, c] = queue.shift()!;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (
              nr >= 0 &&
              nr < h &&
              nc >= 0 &&
              nc < w &&
              !visited[nr]![nc] &&
              tree.sprite[nr]![nc] !== '.'
            ) {
              visited[nr]![nc] = true;
              queue.push([nr, nc]);
            }
          }
        }
      }
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          if (tree.sprite[r]![c] !== '.') {
            expect(visited[r]![c]).toBe(true);
          }
        }
      }
    }

    // Green evergreen conifers must contain zero white/frost snow pixels
    for (const tree of GREEN_WINTER_EVERGREENS) {
      for (const hex of Object.values(tree.colors)) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        expect(r > 200 && g > 200 && b > 200).toBe(false);
      }
    }
  });

  it('enforces the <= 25% viewport height cap across pixel scales and generates a balanced 1/3 mix of bare, frosted & green trees', () => {
    // 1. Check strict <= 25% height cap across pixelSize 6, 8, 10, 12 on 1920x1080
    for (const pixelSize of [6, 8, 10, 12] as const) {
      const scene = new WinterScene({
        initialSettings: { ...DEFAULT_WINTER_USER_SETTINGS, pixelSize },
        enableOffscreenCache: false,
      });
      try {
        scene.resize(1920, 1080);
        const rows = scene.getDiagnostics().rows;
        const maxAllowedRows = Math.floor(rows * 0.25);
        const placed = scene.getPlacedWinterTrees();
        expect(placed.length).toBeGreaterThanOrEqual(3);
        for (const tree of placed) {
          expect(tree.sprite.length).toBeLessThanOrEqual(maxAllowedRows);
        }
      } finally {
        scene.destroy();
      }
    }

    // 2. Check balanced ~1/3 distribution across 30 regenerations at default 1080p@8px
    const counts = { bare: 0, frosted: 0, evergreen: 0 };
    const scene = new WinterScene({
      initialSettings: DEFAULT_WINTER_USER_SETTINGS,
      enableOffscreenCache: false,
    });
    try {
      scene.resize(1920, 1080);
      for (let i = 0; i < 30; i++) {
        if (i > 0) scene.reset();
        const placed = scene.getPlacedWinterTrees();
        expect(placed.length).toBeGreaterThanOrEqual(3);
        const cats = new Set(placed.map((t) => t.category));
        // On a 1920x1080 screen with >= 3 trees, all 3 styles should appear every scene!
        expect(cats.has('bare')).toBe(true);
        expect(cats.has('frosted')).toBe(true);
        expect(cats.has('evergreen')).toBe(true);
        for (const t of placed) {
          counts[t.category]++;
        }
      }

      const total = counts.bare + counts.frosted + counts.evergreen;
      expect(counts.bare / total).toBeGreaterThan(0.25);
      expect(counts.frosted / total).toBeGreaterThan(0.25);
      expect(counts.evergreen / total).toBeGreaterThan(0.25);

      // 3. Tiny Windows preview pane safety (zero clipping/crash when no tree fits 25% cap)
      scene.resize(152, 112);
      expect(scene.getPlacedWinterTrees()).toHaveLength(0);
      scene.resize(152, 64);
      expect(scene.getPlacedWinterTrees()).toHaveLength(0);
    } finally {
      scene.destroy();
    }
  });

  it('keeps Pixel Winter strictly free of Christmas baubles, Santa Crocodile, Christmas Robin, and festive red Polar Bear scarf', () => {
    const scene = new WinterScene({
      initialSettings: DEFAULT_WINTER_USER_SETTINGS,
      enableOffscreenCache: false,
    });
    scene.resize(1920, 1080);

    // Zero Christmas ornaments/baubles on Winter trees
    expect(scene.getTwinklingBaubleCount()).toBe(0);

    // Non-Christmas drift-peeking species only
    const winterSpeciesIds = scene.getAvailableDriftSpeciesIds();
    expect(winterSpeciesIds).toHaveLength(7);
    expect(winterSpeciesIds).not.toContain('crocodile');
    expect(winterSpeciesIds).not.toContain('robin');
    expect(winterSpeciesIds).not.toContain('reindeer');

    // Winter Polar Bear Cub uses icy-blue scarf instead of Christmas red/green
    const christmasBear = DRIFT_ANIMAL_SPECIES.find((s) => s.id === 'polarBear')!;
    const winterBear = WINTER_DRIFT_ANIMAL_SPECIES.find((s) => s.id === 'polarBear')!;
    expect(christmasBear.palette['R']).toBe('#dc2626');
    expect(winterBear.palette['R']).toBe('#0284c7');

    // Verify all Winter wildlife & scene events trigger cleanly and survive a 600-tick soak
    expect(scene.triggerSnowyOwl()).toContain('Snowy Owl');
    expect(scene.triggerRedFox()).toContain('Red Fox');
    expect(scene.triggerWoodlandStag()).toContain('Woodland Stag');
    expect(scene.triggerShootingStar()).toContain('Shooting star');
    expect(scene.triggerCabinDoor()).toContain('Cabin door');
    expect(scene.triggerDwarvenDoor()).toMatch(/Dwarven door/);

    scene.fillSnowTo(0.45);
    expect(scene.triggerDriftAnimal()).toContain('popped up from a drift');

    const diag = scene.getDiagnostics();
    expect(diag.activeBadges).toContain('Snowy Owl');
    expect(diag.activeBadges.some((b) => b.startsWith('Fox:'))).toBe(true);
    expect(diag.activeBadges).toContain('Stag');

    for (let i = 0; i < 600; i++) {
      scene.step();
    }

    expect(scene.triggerBlizzardReset()).toContain('sweep');
    for (let i = 0; i < 200; i++) {
      scene.step();
    }

    scene.destroy();
  });

  it('flies the Great Horned White Owl through swoop-dive, pull-up flare, and flapping climb phases cleanly across the sky', () => {
    const scene = new WinterScene({
      initialSettings: DEFAULT_WINTER_USER_SETTINGS,
      enableOffscreenCache: false,
    });
    try {
      scene.resize(1920, 1080);
      expect(scene.triggerSnowyOwl()).toMatch(/Snowy Owl soaring (east|west)!/);

      const seenPhases = new Set<string>();
      const seenFrames = new Set<number>();
      let minRow = Infinity;
      let maxRow = -Infinity;
      let exited = false;

      for (let tick = 0; tick < 1200; tick++) {
        scene.step();
        const state = scene.getOwlFlightState();
        if (!state.active) {
          exited = true;
          break;
        }
        seenPhases.add(state.phase);
        seenFrames.add(state.frameIdx);
        if (state.rowFloat < minRow) minRow = state.rowFloat;
        if (state.rowFloat > maxRow) maxRow = state.rowFloat;
      }

      expect(exited).toBe(true);
      expect(seenPhases.has('soaring')).toBe(true);
      expect(seenPhases.has('swoop_tuck')).toBe(true);
      expect(seenPhases.has('swooping')).toBe(true);
      expect(seenPhases.has('flaring')).toBe(true);
      expect(seenPhases.has('climbing')).toBe(true);
      // Must perform a real deep swoop (far deeper than Santa's +-1px bob) and climb back up
      expect(maxRow - minRow).toBeGreaterThanOrEqual(20);
      // Must exercise the dedicated flight posture frames plus fluid wingbeats
      expect(seenFrames.has(8)).toBe(true);  // Serene Glide
      expect(seenFrames.has(9)).toBe(true);  // Steep Swoop
      expect(seenFrames.has(10)).toBe(true); // Pull-Up Flare
      expect(seenFrames.size).toBeGreaterThanOrEqual(10);
    } finally {
      scene.destroy();
    }
  });

  it('cycles through all 23 Woodland Red Fox animations & 7 Easter Eggs, supports sustained sleep/chair loops, and leaves a lingering mini snow-fox', () => {
    const scene = new WinterScene({
      initialSettings: DEFAULT_WINTER_USER_SETTINGS,
      enableOffscreenCache: false,
    });
    try {
      scene.resize(1920, 1080);

      // 1. Dev Next Action cycles cleanly through all 23 animations
      const seenActionIds = new Set<string>();
      for (let i = 0; i < FOX_ANIMATION_IDS.length; i++) {
        const msg = scene.triggerFoxNextAction();
        expect(msg).toContain(`(${i + 1}/23)`);
        seenActionIds.add(scene.getFoxState().animationId);
        for (let t = 0; t < 12; t++) scene.step();
      }
      expect(seenActionIds.size).toBe(23);

      // 2. Dev Easter Egg button cycles through all 7 Easter Eggs
      const seenEggs = new Set<string>();
      for (let i = 0; i < FOX_EASTER_EGG_IDS.length; i++) {
        const msg = scene.triggerFoxEasterEgg();
        expect(msg).toContain(`(${i + 1}/7)`);
        seenEggs.add(scene.getFoxState().animationId);
      }
      expect(seenEggs.size).toBe(7);

      // 3. Gentleman Chair/Newspaper/Cigar loops reading & smoking before finishing cleanly
      expect(scene.triggerFoxAnimation('egg_newspaper')).toBe(true);
      let sawSmokeLoop = false;
      for (let t = 0; t < 400; t++) {
        scene.step();
        const st = scene.getFoxState();
        if (st.animationId === 'egg_newspaper' && st.frameIdx >= 15 && st.frameIdx <= 21) {
          sawSmokeLoop = true;
        }
        if (st.animationId !== 'egg_newspaper') break;
      }
      expect(sawSmokeLoop).toBe(true);

      // 4. Mini Snow-Fox Sculptor spawns a lingering mini snow-fox sculpture on completion
      expect(scene.triggerFoxAnimation('egg_snow_sculptor')).toBe(true);
      let spawnedSculpture = false;
      for (let t = 0; t < 240; t++) {
        scene.step();
        if (scene.getFoxState().hasLingeringSnowFox) {
          spawnedSculpture = true;
          break;
        }
      }
      expect(spawnedSculpture).toBe(true);

      // 5. Curled Sleep runs through its intro, Zzz breathing loops, and eventually finishes & exits cleanly
      expect(scene.triggerFoxAnimation('sleep_curl')).toBe(true);
      let exitedAfterSleep = false;
      for (let t = 0; t < 1600; t++) {
        scene.step();
        if (!scene.getFoxState().active) {
          exitedAfterSleep = true;
          break;
        }
      }
      expect(exitedAfterSleep).toBe(true);
    } finally {
      scene.destroy();
    }
  });

  it('tracks top snowline at scene start, walks along visible snowdrift ridge lines once snow builds, bolts in a sprint when the Owl swoops nearby, and snow-dives after startling nearby peeking drift critters', () => {
    const calmWind = { speedColsPerFrame: 0, direction: 0 as const, gustIntensity: 0, phase: 'manual' as const };
    const grid = new SceneGrid(8, 4, false);
    grid.resize(240, 135, 1920, 1080, 8);
    const pattern = createSnowDriftPattern(() => 0.42);

    // 1. At 0% snow (scene start), fox walks cleanly along the top snowline
    const fox = new WinterFoxController(8);
    expect(fox.triggerVisit(grid, undefined, undefined, pattern)).toContain('snowline');
    expect(fox.getStateSnapshot().pathMode).toBe('surface');
    for (let t = 0; t < 40; t++) {
      fox.step(grid, calmWind, undefined, undefined, pattern);
    }
    expect(fox.getStateSnapshot().pathMode).toBe('surface');

    // 2. With 45% snowdrifts, fox can roam along visible snowdrift lines and seamlessly rejoin top snowline
    fillSnowDriftsToRatio(grid, 0.45, () => 0.42, pattern);
    let sawDriftPath = false;
    let sawSurfacePath = false;
    for (let attempt = 0; attempt < 15 && !(sawDriftPath && sawSurfacePath); attempt++) {
      fox.resetCycle();
      fox.triggerVisit(grid, undefined, undefined, pattern);
      for (let t = 0; t < 240; t++) {
        fox.step(grid, calmWind, undefined, undefined, pattern);
        const st = fox.getStateSnapshot();
        if (!st.active) break;
        if (st.pathMode === 'drift' && st.activeDriftLayerIdx !== null) sawDriftPath = true;
        if (st.pathMode === 'surface') sawSurfacePath = true;
        // Fox feet must never float high above the snow surface into empty sky
        const centerCol = Math.max(0, Math.min(grid.cols - 1, Math.round(st.colFloat) + 22));
        const surfaceRow = grid.getSurfaceRowAt(centerCol, 5);
        expect(st.footRowFloat).toBeGreaterThanOrEqual(surfaceRow - 3);
      }
    }
    expect(sawDriftPath).toBe(true);
    expect(sawSurfacePath).toBe(true);

    // 3. Great Horned White Owl swooping low near the fox spooks him into a sprint escape!
    fox.resetCycle();
    expect(fox.triggerSpecificAnimation('sit_rest', grid, undefined, undefined, pattern)).toBe(true);
    const restingState = fox.getStateSnapshot();
    expect(restingState.fleeingOwl).toBe(false);

    fox.step(grid, calmWind, undefined, undefined, pattern, {
      active: true,
      dir: 1,
      phase: 'swooping',
      colFloat: restingState.colFloat + 10,
      rowFloat: restingState.footRowFloat - 36,
    });
    const spookedState = fox.getStateSnapshot();
    expect(spookedState.fleeingOwl).toBe(true);
    expect(spookedState.phase).toBe('leaving');
    expect(spookedState.animationId).toBe('sprint');
    expect(spookedState.badgeLabel).toBe('Fox: Spooked!');

    // Fox continues sprinting cleanly off-screen
    let fledOffScreen = false;
    for (let t = 0; t < 500; t++) {
      fox.step(grid, calmWind, undefined, undefined, pattern);
      if (!fox.getStateSnapshot().active) {
        fledOffScreen = true;
        break;
      }
    }
    expect(fledOffScreen).toBe(true);

    // 4. Peeking drift animal nearby -> animal briskly ducks down & fox performs Snow-Dive nearby before moving on!
    const driftAnimals = new DriftAnimalSystem(8, WINTER_DRIFT_ANIMAL_SPECIES);
    expect(driftAnimals.triggerNow(grid, pattern, undefined, 'bunny', () => 0.42)).toContain('Snow Bunny');
    // Let bunny pop visibly above the drift crest
    for (let t = 0; t < 18; t++) {
      driftAnimals.step(grid, pattern, undefined, () => 0.42);
    }
    const exposedBefore = driftAnimals.getExposedAnimals();
    expect(exposedBefore).toHaveLength(1);
    const bunny = exposedBefore[0]!;

    // Place fox on the snowdrift right near the bunny
    fox.resetCycle();
    expect(fox.triggerSpecificAnimation('idle', grid, undefined, undefined, pattern)).toBe(true);
    // Walk/position fox within proximity of the bunny using a fresh controller positioned cleanly via step
    const closeFox = new WinterFoxController(8);
    expect(closeFox.triggerSpecificAnimation('idle', grid, undefined, undefined, pattern)).toBe(true);
    // Align fox cleanly near bunny's column & crest by steering a targeted sniff then stepping with driftAnimals
    const internalFox = closeFox as unknown as { colFloat: number; targetCol: number; footRowFloat: number };
    internalFox.colFloat = Math.max(4, Math.min(grid.cols - 48, bunny.centerCol - 12));
    internalFox.targetCol = internalFox.colFloat;
    internalFox.footRowFloat = bunny.anchorCrestRow;

    closeFox.step(grid, calmWind, undefined, undefined, pattern, undefined, driftAnimals);

    // Bunny must immediately duck down (no longer exposed) and vanish swiftly!
    expect(driftAnimals.getExposedAnimals()).toHaveLength(0);
    for (let t = 0; t < 16; t++) {
      driftAnimals.step(grid, pattern, undefined, () => 0.42);
    }
    expect(driftAnimals.getActiveCount()).toBe(0);

    // Fox must hunt the critter's spot and perform his head-in-snow dive (`egg_snow_dive`), then move on!
    let sawSnowDive = false;
    let movedOnAfterDive = false;
    for (let t = 0; t < 450; t++) {
      closeFox.step(grid, calmWind, undefined, undefined, pattern, undefined, driftAnimals);
      const st = closeFox.getStateSnapshot();
      if (st.animationId === 'egg_snow_dive') {
        sawSnowDive = true;
      } else if (sawSnowDive) {
        movedOnAfterDive = true;
        break;
      }
    }
    expect(sawSnowDive).toBe(true);
    expect(movedOnAfterDive).toBe(true);
  });

  it('walks smoothly onto the bottom of the screen without bouncing up when a snowdrift reaches the bottom, and can climb up a rising snowdrift ahead', () => {
    const calmWind = { speedColsPerFrame: 0, direction: 0 as const, gustIntensity: 0, phase: 'manual' as const };
    const grid = new SceneGrid(8, 4, false);
    grid.resize(240, 135, 1920, 1080, 8);
    const pattern = createSnowDriftPattern(() => 0.42);
    fillSnowDriftsToRatio(grid, 0.45, () => 0.42, pattern);

    const bottomFloor = grid.rows - 1;

    // Locate an unoccluded drift layer that slopes DOWN to touch the bottom edge (`y <= 0`)
    let downLayer = -1;
    let downStartCol = -1;
    for (let k = 0; k < Math.min(4, pattern.layers.length) && downLayer < 0; k++) {
      for (let c = 25; c < grid.cols - 45; c++) {
        const yHere = lookupHillCrestY(pattern, k, c);
        const yAhead = lookupHillCrestY(pattern, k, c + 24);
        if (
          yHere >= 3.0 &&
          yHere <= 9.0 &&
          yAhead <= -1.0 &&
          isHillCrestUnoccludedAt(pattern, k, c)
        ) {
          downLayer = k;
          downStartCol = c;
          break;
        }
      }
    }
    expect(downLayer).toBeGreaterThanOrEqual(0);

    // 1. Walk the fox east down that drift all the way to the bottom edge -> must smoothly enter
    //    `pathMode === 'bottom'` with ZERO upward bounce/clip!
    const fox = new WinterFoxController(8);
    expect(fox.triggerSpecificAnimation('trot', grid, undefined, undefined, pattern)).toBe(true);
    const internal = fox as unknown as {
      dir: -1 | 1;
      phase: 'entering' | 'performing' | 'relocating' | 'leaving';
      pathMode: 'surface' | 'drift' | 'bottom';
      activeDriftLayerIdx: number | null;
      colFloat: number;
      targetCol: number;
      footRowFloat: number;
      driftSwitchCooldown: number;
    };
    internal.dir = 1;
    internal.phase = 'relocating';
    internal.pathMode = 'drift';
    internal.activeDriftLayerIdx = downLayer;
    internal.colFloat = downStartCol - 22;
    internal.targetCol = Math.min(grid.cols - 46, downStartCol + 40);
    internal.footRowFloat = bottomFloor - lookupHillCrestY(pattern, downLayer, downStartCol);
    internal.driftSwitchCooldown = 0;

    let enteredBottom = false;
    let prevFootRow = internal.footRowFloat;
    let maxUpwardJump = 0;

    for (let t = 0; t < 160; t++) {
      fox.step(grid, calmWind, undefined, undefined, pattern);
      const st = fox.getStateSnapshot();
      const upwardDelta = prevFootRow - st.footRowFloat;
      if (upwardDelta > maxUpwardJump) maxUpwardJump = upwardDelta;
      prevFootRow = st.footRowFloat;
      if (st.pathMode === 'bottom') {
        enteredBottom = true;
        // Must sit cleanly at the bottom of the screen, never snapped up to a higher drift
        expect(st.footRowFloat).toBeGreaterThanOrEqual(bottomFloor - 2.5);
      }
    }
    expect(enteredBottom).toBe(true);
    expect(maxUpwardJump).toBeLessThan(2.5);

    // 2. While walking along the bottom of the screen toward a rising unoccluded snowdrift,
    //    the fox should smoothly climb UP onto that new drift when choosing to ascend (and can also stay on bottom when declining).
    let upStartCol = -1;
    for (let k = 0; k < Math.min(4, pattern.layers.length) && upStartCol < 0; k++) {
      for (let c = 30; c < grid.cols - 50; c++) {
        const yHere = lookupHillCrestY(pattern, k, c);
        const yAhead = lookupHillCrestY(pattern, k, c + 12);
        const surfAhead = grid.getSurfaceRowAt(c + 12, 4);
        if (
          Math.abs(yHere) <= 1.2 &&
          yAhead >= 2.2 &&
          bottomFloor - yAhead > surfAhead + 1.5 &&
          isHillCrestUnoccludedAt(pattern, k, c + 12)
        ) {
          upStartCol = c;
          break;
        }
      }
    }
    expect(upStartCol).toBeGreaterThanOrEqual(0);

    // Case 2a: deterministic climb (Math.random -> 0.1 < 0.55)
    const randSpy = vi.spyOn(Math, 'random').mockReturnValue(0.1);
    try {
      const climber = new WinterFoxController(8);
      expect(climber.triggerSpecificAnimation('trot', grid, undefined, undefined, pattern)).toBe(true);
      const cInt = climber as unknown as typeof internal;
      cInt.dir = 1;
      cInt.phase = 'relocating';
      cInt.pathMode = 'bottom';
      cInt.activeDriftLayerIdx = null;
      cInt.colFloat = upStartCol - 22 - 8;
      cInt.targetCol = Math.min(grid.cols - 46, upStartCol + 45);
      cInt.footRowFloat = bottomFloor;
      cInt.driftSwitchCooldown = 0;

      let climbedDrift = false;
      let highestRowReached = bottomFloor;
      for (let t = 0; t < 160; t++) {
        climber.step(grid, calmWind, undefined, undefined, pattern);
        const st = climber.getStateSnapshot();
        if (st.pathMode === 'drift' && st.activeDriftLayerIdx !== null) {
          climbedDrift = true;
        }
        if (st.footRowFloat < highestRowReached) {
          highestRowReached = st.footRowFloat;
        }
      }
      expect(climbedDrift).toBe(true);
      expect(highestRowReached).toBeLessThan(bottomFloor - 3);
    } finally {
      randSpy.mockRestore();
    }

    // Case 2b: deterministic decline (Math.random -> 0.9 >= 0.55) stays smoothly on the bottom!
    const declineSpy = vi.spyOn(Math, 'random').mockReturnValue(0.9);
    try {
      const walker = new WinterFoxController(8);
      expect(walker.triggerSpecificAnimation('trot', grid, undefined, undefined, pattern)).toBe(true);
      const wInt = walker as unknown as typeof internal;
      wInt.dir = 1;
      wInt.phase = 'relocating';
      wInt.pathMode = 'bottom';
      wInt.activeDriftLayerIdx = null;
      wInt.colFloat = upStartCol - 22 - 8;
      wInt.targetCol = Math.min(grid.cols - 46, upStartCol + 20);
      wInt.footRowFloat = bottomFloor;
      wInt.driftSwitchCooldown = 0;

      for (let t = 0; t < 65; t++) {
        walker.step(grid, calmWind, undefined, undefined, pattern);
        expect(walker.getStateSnapshot().pathMode).toBe('bottom');
        expect(walker.getStateSnapshot().footRowFloat).toBeCloseTo(bottomFloor, 1);
      }
    } finally {
      declineSpy.mockRestore();
    }
  });

  it('occludes ground wildlife behind village/tree structures and exposed roof snow dustings without hiding them behind open snowdrifts', () => {
    const ps = 8;
    const grid = new SceneGrid(ps, 2, false);
    grid.resize(20, 12, 160, 96, ps);

    // Stamp a 2x4 foreground structure (bottom 2 rows = snowyBaseRows with foregroundMask=false)
    grid.setStructureCell(7, 5, '#5a321a', true);   // foreground roof/wall
    grid.setStructureCell(8, 5, '#5a321a', true);   // foreground wall
    grid.setStructureCell(9, 5, '#5a321a', false);  // snowy base row 1
    grid.setStructureCell(10, 5, '#5a321a', false); // snowy base row 2

    // Exposed 1-pixel snow dusting perched directly atop the foreground roof at (6, 5)
    grid.setAccumulationCell(6, 5, '#f8fafc');
    // Snow hugging the bottom snowyBaseRows of the structure at (9, 5) and (10, 5)
    grid.setAccumulationCell(9, 5, '#e2e8f0');
    grid.setAccumulationCell(10, 5, '#e2e8f0');

    // Open snowdrift columns beside the structure (no structure pixels) -> must NOT occlude wildlife!
    grid.setAccumulationCell(8, 7, '#f8fafc');
    grid.setAccumulationCell(9, 7, '#e2e8f0');
    grid.setAccumulationCell(10, 7, '#e2e8f0');

    // Deep background snow piled above another foreground roof at col 10 -> must NOT occlude wildlife walking above it!
    grid.setStructureCell(8, 10, '#2d5a3c', true);
    grid.setAccumulationCell(7, 10, '#f8fafc');
    grid.setAccumulationCell(6, 10, '#f8fafc'); // snow above (7, 10) -> deep drift, NOT 1px roof dusting

    const painted: Array<{ c: number; r: number; color: string }> = [];
    let currentFillStyle = '';
    const mockCtx = {
      get fillStyle() {
        return currentFillStyle;
      },
      set fillStyle(val: string) {
        currentFillStyle = val;
      },
      fillRect(x: number, y: number, _w: number, _h: number) {
        painted.push({ c: x / ps, r: y / ps, color: currentFillStyle });
      },
    } as unknown as CanvasRenderingContext2D;

    grid.drawStructuresOverRect(mockCtx, 4, 5, 11, 11);

    const byCell = new Map(painted.map((p) => [`${p.r},${p.c}`, p.color]));

    // Foreground cabin/tree walls & exposed 1px roof dusting ARE repainted over wildlife
    expect(byCell.get('6,5')).toBe('#f8fafc');
    expect(byCell.get('7,5')).toBe('#5a321a');
    expect(byCell.get('8,5')).toBe('#5a321a');
    // Snow hugging the bottom 2 snowyBaseRows of the structure IS repainted over wildlife paws
    expect(byCell.get('9,5')).toBe('#e2e8f0');
    expect(byCell.get('10,5')).toBe('#e2e8f0');
    // Foreground tree pixel at (8, 10) IS repainted
    expect(byCell.get('8,10')).toBe('#2d5a3c');

    // Open snowdrifts (col 7) & deep snow above a buried roof (rows 6-7, col 10) are NOT repainted over wildlife!
    expect(byCell.has('8,7')).toBe(false);
    expect(byCell.has('9,7')).toBe(false);
    expect(byCell.has('10,7')).toBe(false);
    expect(byCell.has('7,10')).toBe(false);
    expect(byCell.has('6,10')).toBe(false);

    // Regression: WinterFoxController must include the full FOX_CANVAS_HEIGHT (row 29 paw row = bottomRow + 1)
    // when calling grid.drawStructuresOverRect so extended trot/sprint paws never clip through cabins, trees, or snowmen
    const foxGrid = new SceneGrid(ps, 4, false);
    foxGrid.resize(120, 80, 960, 640, ps);
    const fox = new WinterFoxController(ps);
    expect(fox.triggerSpecificAnimation('trot', foxGrid)).toBe(true);
    const foxInternal = fox as unknown as {
      colFloat: number;
      footRowFloat: number;
      frameIdx: number;
      spriteCache: { getFrameCanvas: () => HTMLCanvasElement };
    };
    foxInternal.colFloat = 20;
    foxInternal.footRowFloat = 55; // topRow = 55 - 28 = 27; bottom sprite row 29 = grid row 56!
    foxInternal.frameIdx = 0; // trot frame 0 has paw pixels on canvas row 29
    vi.spyOn(foxInternal.spriteCache, 'getFrameCanvas').mockReturnValue({} as HTMLCanvasElement);

    const drawSpy = vi.spyOn(foxGrid, 'drawStructuresOverRect');
    const foxMockCtx = {
      drawImage: () => {},
      save: () => {},
      restore: () => {},
      fillRect: () => {},
      fillStyle: '',
      globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;

    fox.render(foxMockCtx, foxGrid);
    expect(drawSpy).toHaveBeenCalledTimes(1);
    const [, minC, minR, maxC, maxR] = drawSpy.mock.calls[0]!;
    expect(minC).toBeLessThanOrEqual(20);
    expect(maxC).toBeGreaterThanOrEqual(20 + FOX_CANVAS_WIDTH - 1);
    expect(minR).toBeLessThanOrEqual(27);
    expect(maxR).toBeGreaterThanOrEqual(27 + FOX_CANVAS_HEIGHT - 1); // row 56 (canvas row 29) included!
  });

  it('keeps all Pixel Winter village objects (full tree trunks, cabin bottom, snowman) fully visible while snow piles around them', () => {
    const layout = computeDisplayLayout({
      canvasWidth: 1920,
      canvasHeight: 1080,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 1920,
      forcedScreens: 0,
    });
    for (const forcedCabinVariant of ['frontier', 'aframe'] as const) {
      const grid = new SceneGrid(8, 4, false);
      grid.resize(layout.cols, layout.rows, 1920, 1080, 8);

      const structures = new GroundStructureSystem(8, { mode: 'winter' });
      structures.generate(grid, layout, { forcedCabinVariant });
      expect(structures.getPlacedWinterTrees().length).toBeGreaterThanOrEqual(3);
      const cabinVariant = structures.getPlacedCabinVariant()!;
      expect(cabinVariant.id).toBe(forcedCabinVariant);
      const cabinBaseColors = new Set<string>(
        [...cabinVariant.sprite[cabinVariant.sprite.length - 1]!]
          .filter((ch) => ch !== '.')
          .map((ch) => cabinVariant.colors[ch]!),
      );

      const pattern = createSnowDriftPattern(() => 0.42);
      fillSnowDriftsToRatio(grid, 0.35, () => 0.5, pattern);
      fillSnowDriftsToRatio(grid, 0.8, () => 0.5, pattern);

      const bottomRow = grid.rows - 1;
      let bottomRowStructurePixels = 0;
      let bottomRowSnowPixels = 0;
      let visibleCabinBasePixels = 0;

      for (let r = 0; r < grid.rows; r++) {
        for (let c = 0; c < grid.cols; c++) {
          const sColor = grid.getStructure(r, c);
          if (sColor !== null) {
            expect(grid.isForeground(r, c)).toBe(true);
            expect(grid.resolveCellRenderColor(r, c)).toBe(sColor);
            if (r === bottomRow) {
              bottomRowStructurePixels++;
              if (cabinBaseColors.has(sColor)) {
                visibleCabinBasePixels++;
              }
            }
          } else if (r === bottomRow && grid.getAccumulation(r, c) !== null) {
            bottomRowSnowPixels++;
            expect(grid.resolveCellRenderColor(r, c)).toBe(grid.getAccumulation(r, c));
          }
        }
      }

      expect(bottomRowStructurePixels).toBeGreaterThan(40);
      expect(visibleCabinBasePixels).toBeGreaterThan(20);
      expect(bottomRowSnowPixels).toBeGreaterThan(100);
    }

    // Verify WinterScene also generates both Classic Frontier and Steep Nordic A-Frame ~50/50
    const winterScene = new WinterScene({
      initialSettings: DEFAULT_WINTER_USER_SETTINGS,
      enableOffscreenCache: false,
    });
    try {
      winterScene.resize(1920, 1080);
      const counts = { frontier: 0, aframe: 0 };
      for (let i = 0; i < 160; i++) {
        if (i > 0) winterScene.reset();
        const v = winterScene.getPlacedCabinVariant();
        expect(v).not.toBeNull();
        counts[v!.id]++;
      }
      expect(counts.frontier).toBeGreaterThan(45);
      expect(counts.aframe).toBeGreaterThan(45);
    } finally {
      winterScene.destroy();
    }
  });

  it('sanitizes Winter settings and matches Winter weather presets accurately', () => {
    const sanitized = sanitizeWinterSettings({
      pixelSize: 11 as 8,
      fallSpeedMultiplier: 9.9,
      flakeCount: 12,
      windStrength: 9 as 4,
    });
    expect(sanitized.pixelSize).toBe(10);
    expect(sanitized.fallSpeedMultiplier).toBe(3.0);
    expect(sanitized.flakeCount).toBe(50);
    expect(sanitized.windStrength).toBe(4);

    for (const preset of WINTER_WEATHER_PRESETS) {
      const merged = { ...DEFAULT_WINTER_USER_SETTINGS, ...preset.values };
      expect(matchesPreset(merged, preset)).toBe(true);
    }
  });
});

import { describe, expect, it, vi } from 'vitest';
import {
  LEGACY_CHRISTMAS_STORAGE_KEY,
  MULTI_SCENE_STORAGE_KEY,
  MultiSceneSettingsStore,
  SceneController,
  SceneRegistry,
  isDateInRange,
  type StorageLike,
} from '../src/engine/index.ts';
import {
  ALL_WINTER_TREES,
  BARE_WINTER_TREES,
  CHRISTMAS_SCENE_DEFINITION,
  DRIFT_ANIMAL_SPECIES,
  FROSTED_WINTER_TREES,
  GREEN_WINTER_EVERGREENS,
  WINTER_DRIFT_ANIMAL_SPECIES,
  WINTER_SCENE_DEFINITION,
  WinterScene,
  createDefaultSceneRegistry,
} from '../src/scenes/index.ts';
import {
  DEFAULT_WINTER_USER_SETTINGS,
  WINTER_WEATHER_PRESETS,
  sanitizeWinterSettings,
} from '../src/scenes/winter/config.ts';
import {
  SNOWY_OWL_COLORS,
  SNOWY_OWL_FRAMES,
  WINTER_FOX_COLORS,
  WINTER_FOX_FRAMES,
  WOODLAND_STAG_COLORS,
  WOODLAND_STAG_FRAMES,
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
    checkFrames(WINTER_FOX_FRAMES, WINTER_FOX_COLORS, 21, 13);
    checkFrames(WOODLAND_STAG_FRAMES, WOODLAND_STAG_COLORS, 25, 24);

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
    expect(diag.activeBadges).toContain('Red Fox');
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

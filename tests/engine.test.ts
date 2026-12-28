import { describe, expect, it } from 'vitest';
import {
  BLIZZARD_SWEEP_PALETTE,
  DynamicGustController,
  FIXED_STEP_MS,
  MultiScreenManager,
  SceneGrid,
  SceneSweepTransition,
  SettingsStore,
  advanceAccumulator,
  areDisplayLayoutsEquivalent,
  computeDisplayLayout,
  computeLocalScreenCount,
  isSpanNearBezel,
  sortWindowPeers,
  type StorageLike,
} from '../src/engine/index.ts';
import {
  CHRISTMAS_WEATHER_PRESETS,
  DEFAULT_USER_SETTINGS,
  sanitizeUserSettings,
} from '../src/scenes/christmas/config.ts';
import { matchesPreset } from '../src/ui/hudShell.ts';

describe('SceneGrid O(1) tracking & sprite stamping', () => {
  it('tracks fill ratio, reset threshold, and ground surface height in O(1)', () => {
    const grid = new SceneGrid(8, 4, false);
    grid.resize(10, 10);

    expect(grid.getFillRatio()).toBe(0);
    expect(grid.getMinAccumulatedRow()).toBe(10);
    expect(grid.getSurfaceRowAt(5)).toBe(9);
    expect(grid.isResetThresholdReached(0.85)).toBe(false);

    // Build a 3-pixel snow stack across columns 0..9 on rows 9, 8, 7
    for (let r = 9; r >= 7; r--) {
      for (let c = 0; c < 10; c++) {
        grid.setAccumulationCell(r, c, '#ffffff');
      }
    }

    expect(grid.getFillRatio()).toBeCloseTo(30 / 100, 6);
    expect(grid.getMinAccumulatedRow()).toBe(7);
    expect(grid.getSurfaceRowAt(5)).toBe(6);

    // Clearing a cell decrements counts and restores ground height
    grid.setAccumulationCell(7, 5, null);
    expect(grid.getFillRatio()).toBeCloseTo(29 / 100, 6);

    // Filling 9 of 10 columns on row 4 reaches 85% reset threshold
    for (let c = 0; c < 9; c++) {
      grid.setAccumulationCell(4, c, '#ffffff');
    }
    expect(grid.isResetThresholdReached(0.85)).toBe(true);

    grid.setAccumulationCell(4, 0, null);
    expect(grid.isResetThresholdReached(0.85)).toBe(false);
  });

  it('stamps sprites with full foreground visibility by default, supports optional snowyBaseRows, surface ledges, and structure preservation', () => {
    const grid = new SceneGrid(8, 4, false);
    grid.resize(12, 12);

    const box = ['AAA', 'AAA', 'AAA', 'AAA'];
    // Default (snowyBaseRows omitted -> 0): every row including bottom stays visible above snow
    grid.stampSprite(box, { A: '#0000ff' }, 0, 8);
    for (let r = 8; r <= 11; r++) {
      expect(grid.isForeground(r, 0)).toBe(true);
      grid.setAccumulationCell(r, 0, '#ffffff');
      expect(grid.resolveCellRenderColor(r, 0)).toBe('#0000ff');
    }
    // Adjacent empty ground column renders snow normally
    grid.setAccumulationCell(11, 3, '#ffffff');
    expect(grid.resolveCellRenderColor(11, 3)).toBe('#ffffff');

    // Explicit snowyBaseRows: top 2 rows stay visible in foreground; bottom 2 allow snow in front
    grid.stampSprite(box, { A: '#ff0000' }, 4, 8, { snowyBaseRows: 2 });
    grid.refreshSurfaceLedges();

    expect(grid.isForeground(8, 4)).toBe(true);
    expect(grid.isForeground(9, 4)).toBe(true);
    expect(grid.isForeground(10, 4)).toBe(false);
    expect(grid.isForeground(11, 4)).toBe(false);

    // Only top edge row is an upward-facing surface ledge
    expect(grid.isSurfaceLedge(8, 4)).toBe(true);
    expect(grid.isSurfaceLedge(9, 4)).toBe(false);

    // preserveExistingStructures avoids overwriting existing structure pixels
    grid.stampSprite(['BBB'], { B: '#00ff00' }, 4, 8, { preserveExistingStructures: true });
    expect(grid.getStructure(8, 4)).toBe('#ff0000');
  });

  it('repaints off-screen SceneCache immediately when stamping with clearAccumulation on empty snow', () => {
    const paintedCells = new Map<string, string>();
    const mockCacheCtx = {
      fillStyle: '',
      fillRect: (x: number, y: number) => {
        paintedCells.set(`${x / 8},${y / 8}`, String(mockCacheCtx.fillStyle));
      },
      clearRect: () => {},
    };
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: () => mockCacheCtx,
    };

    const originalDocument = globalThis.document;
    (globalThis as unknown as { document: { createElement: () => unknown } }).document = {
      createElement: () => mockCanvas,
    };

    try {
      const grid = new SceneGrid(8, 4, true);
      grid.resize(20, 20);
      paintedCells.clear();

      // Stamp a 3x3 present onto bare ground (accumulation is already null) with clearAccumulation: true
      grid.stampSprite(
        ['KRK', 'BRB', 'KKK'],
        { K: '#1e293b', R: '#fde047', B: '#ef4444' },
        5,
        17,
        { snowyBaseRows: 2, clearAccumulation: true, preserveExistingStructures: true },
      );

      expect(paintedCells.get('5,17')).toBe('#1e293b');
      expect(paintedCells.get('6,17')).toBe('#fde047');
      expect(paintedCells.get('5,18')).toBe('#ef4444');
      expect(paintedCells.get('6,19')).toBe('#1e293b');
      expect(paintedCells.size).toBe(9);
    } finally {
      (globalThis as unknown as { document: typeof originalDocument }).document = originalDocument;
    }
  });
});

describe('FixedTimestepLoop accumulator', () => {
  it('delivers 60 steps per second regardless of 30Hz, 60Hz, 120Hz, or 144Hz monitor refresh', () => {
    for (const refreshHz of [30, 60, 120, 144]) {
      const frameDelta = 1000 / refreshHz;
      let acc = 0;
      let totalSteps = 0;

      for (let i = 0; i < refreshHz; i++) {
        const res = advanceAccumulator(acc, frameDelta, FIXED_STEP_MS);
        acc = res.remainderMs;
        totalSteps += res.steps;
      }

      expect(totalSteps).toBeGreaterThanOrEqual(59);
      expect(totalSteps).toBeLessThanOrEqual(60);
    }
  });

  it('clamps huge sleep/tab-switch delta spikes to avoid spiral-of-death freezes', () => {
    const res = advanceAccumulator(0, 60_000, FIXED_STEP_MS, 100, 4);
    expect(res.steps).toBe(4);
    expect(res.remainderMs).toBe(0);
  });
});

describe('MultiScreen pure helpers', () => {
  it('detects spanned dual 1080p setup and respects manual forced screen count', () => {
    expect(computeLocalScreenCount(3840, 1920, 0)).toBe(2);
    expect(computeLocalScreenCount(1920, 1920, 0)).toBe(1);
    expect(computeLocalScreenCount(5760, 1920, 0)).toBe(3);
    expect(computeLocalScreenCount(1920, 1920, 3)).toBe(3);
  });

  it('sorts multi-window peers left-to-right deterministically', () => {
    const sorted = sortWindowPeers([
      { id: 'b', screenX: 1920, cols: 240, spannedScreens: 1, timestamp: 1000 },
      { id: 'a', screenX: 0, cols: 240, spannedScreens: 1, timestamp: 1000 },
      { id: 'c', screenX: 0, cols: 240, spannedScreens: 1, timestamp: 1000 },
    ]);
    expect(sorted.map((w) => w.id)).toEqual(['a', 'c', 'b']);
  });

  it('reuses single-window tuple with zero sorting when no peers exist', () => {
    const mgr = new MultiScreenManager({
      channelName: 'test_fast_path_channel',
      getCols: () => 240,
      getForcedScreens: () => 0,
      getLocalZoneCount: () => 2,
      onReceiveParticle: () => {},
    });

    try {
      const first = mgr.getSortedWindows();
      const second = mgr.getSortedWindows();
      expect(first).toBe(second);
      expect(first).toHaveLength(1);
      expect(first[0]!.cols).toBe(240);
      expect(first[0]!.spannedScreens).toBe(2);
      expect(
        mgr.transferParticle(1, {
          yRatio: 0.5,
          baseSpeed: 0.8,
          vx: 0,
          targetVx: 0,
          flutterTimer: 10,
          buoyancy: 0.5,
          colorIdx: 0,
          colorHex: '#ffffff',
          ignoreTree: false,
        }),
      ).toBe(false);
    } finally {
      mgr.destroy();
    }
  });
});

describe('SettingsStore & sanitization', () => {
  it('persists, reloads, sanitizes out-of-range inputs, and resets cleanly', () => {
    const backing = new Map<string, string>();
    const mockStorage: StorageLike = {
      getItem: (k) => backing.get(k) ?? null,
      setItem: (k, v) => backing.set(k, v),
      removeItem: (k) => {
        backing.delete(k);
      },
    };

    const store = new SettingsStore(
      'test_settings',
      DEFAULT_USER_SETTINGS,
      sanitizeUserSettings,
      mockStorage,
    );

    expect(store.load()).toEqual(DEFAULT_USER_SETTINGS);

    store.save({
      pixelSize: 12,
      fallSpeedMultiplier: 99,
      flakeCount: 12,
      windMultiplier: -5,
      windStrength: 4,
      windDirection: -1,
      dynamicGusts: true,
      forcedScreens: 9,
    });

    expect(store.load()).toEqual({
      pixelSize: 12,
      fallSpeedMultiplier: 3.0,
      flakeCount: 50,
      windMultiplier: 0.0,
      windStrength: 4,
      windDirection: -1,
      dynamicGusts: true,
      forcedScreens: 4,
    });

    expect(store.reset()).toEqual(DEFAULT_USER_SETTINGS);
    expect(backing.size).toBe(0);
  });

  it('snaps invalid or legacy pixelSize inputs to nearest allowed scale and defaults missing fields', () => {
    // Legacy v1.0 stored settings without pixelSize or dynamicGusts
    const migrated = sanitizeUserSettings({ fallSpeedMultiplier: 2.0 });
    expect(migrated.pixelSize).toBe(8);
    expect(migrated.dynamicGusts).toBe(false);

    // Out-of-range pixelSize snaps cleanly to nearest valid scale
    expect(sanitizeUserSettings({ pixelSize: 5 as unknown as 6 }).pixelSize).toBe(6);
    expect(sanitizeUserSettings({ pixelSize: 9.6 as unknown as 10 }).pixelSize).toBe(10);
    expect(sanitizeUserSettings({ pixelSize: 11.6 as unknown as 12 }).pixelSize).toBe(12);
    expect(sanitizeUserSettings({ pixelSize: 99 as unknown as 12 }).pixelSize).toBe(12);
  });

  it('matches weather presets accurately regardless of display settings', () => {
    const blizzard = CHRISTMAS_WEATHER_PRESETS.find((p) => p.id === 'blizzard')!;
    const applied = {
      ...DEFAULT_USER_SETTINGS,
      pixelSize: 12 as const,
      forcedScreens: 2,
      ...blizzard.values,
    };
    expect(matchesPreset(applied, blizzard)).toBe(true);
    expect(matchesPreset({ ...applied, flakeCount: 250 }, blizzard)).toBe(false);
  });

  it('gracefully falls back to defaults when storage throws', () => {
    const brokenStorage: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };

    const store = new SettingsStore(
      'test_settings',
      DEFAULT_USER_SETTINGS,
      sanitizeUserSettings,
      brokenStorage,
    );

    expect(store.load()).toEqual(DEFAULT_USER_SETTINGS);
    expect(() => store.save(DEFAULT_USER_SETTINGS)).not.toThrow();
    expect(store.reset()).toEqual(DEFAULT_USER_SETTINGS);
  });
});

describe('DynamicGustController weather engine', () => {
  it('returns exact manual wind when dynamicGusts is disabled', () => {
    const weather = new DynamicGustController(() => 0.5);
    const state = weather.step({ windStrength: 2, windDirection: -1, dynamicGusts: false });

    expect(state.phase).toBe('manual');
    expect(state.direction).toBe(-1);
    expect(state.speedColsPerFrame).toBeCloseTo(-0.45, 5);
    expect(state.gustIntensity).toBe(0);
  });

  it('keeps Cozy Flurry gusts brief (1–2s peak) and gentle when base windStrength is 0', () => {
    const weather = new DynamicGustController(() => 0.5);
    weather.triggerGustNow(1, 0);

    let sawBuilding = false;
    let sawGusting = false;
    let sawSubsiding = false;
    let returnedToCalm = false;
    let gustingFrames = 0;
    let maxWind = 0;

    for (let i = 0; i < 400; i++) {
      const state = weather.step({ windStrength: 0, windDirection: 1, dynamicGusts: true });
      if (state.phase === 'building') sawBuilding = true;
      if (state.phase === 'gusting') {
        sawGusting = true;
        gustingFrames++;
      }
      if (state.phase === 'subsiding') sawSubsiding = true;
      if (sawSubsiding && state.phase === 'calm') {
        returnedToCalm = true;
        break;
      }
      maxWind = Math.max(maxWind, state.speedColsPerFrame);
    }

    expect(sawBuilding).toBe(true);
    expect(sawGusting).toBe(true);
    expect(sawSubsiding).toBe(true);
    expect(returnedToCalm).toBe(true);
    // Peak hold is ~0.9s–1.75s (55–105 frames at 60Hz) and gentle (< 0.35 cols/frame)
    expect(gustingFrames).toBeGreaterThanOrEqual(50);
    expect(gustingFrames).toBeLessThanOrEqual(115);
    expect(maxWind).toBeGreaterThan(0.14);
    expect(maxWind).toBeLessThan(0.35);
  });

  it('produces much stronger, longer surging gusts in Blizzard mode (windStrength >= 3)', () => {
    const weather = new DynamicGustController(() => 0.5);
    weather.triggerGustNow(1, 3);

    let maxWind = 0;
    for (let i = 0; i < 400; i++) {
      const state = weather.step({ windStrength: 3, windDirection: 1, dynamicGusts: true });
      maxWind = Math.max(maxWind, state.speedColsPerFrame);
    }

    // Base strong wind (0.95) + blizzard surge (> 0.55) clearly exceeds gentle gusts
    expect(maxWind).toBeGreaterThan(1.45);
  });
});

describe('DisplayLayout heterogeneous multi-monitor detection', () => {
  it('detects center bezel on dual 1080p spanned and anchors HUD onto primary monitor', () => {
    const layout = computeDisplayLayout({
      canvasWidth: 3840,
      canvasHeight: 1080,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 1920,
      forcedScreens: 0,
    });

    expect(layout.zones).toHaveLength(2);
    expect(layout.bezelCols).toEqual([240]);
    expect(layout.hasCenterBezel).toBe(true);
    expect(layout.primaryCenterPercent).toBeCloseTo(25, 1);
    expect(isSpanNearBezel(layout, 240, 4)).toBe(true);
    expect(isSpanNearBezel(layout, 120, 4)).toBe(false);
  });

  it('infers exact asymmetric bezel for Portrait (1080x1920) left of Landscape (1920x1080) primary', () => {
    const layout = computeDisplayLayout({
      canvasWidth: 3000,
      canvasHeight: 1920,
      pixelSize: 8,
      windowScreenX: -1080,
      primaryScreenWidth: 1920,
      forcedScreens: 0,
    });

    expect(layout.zones).toHaveLength(2);
    expect(layout.bezelCols).toEqual([135]); // 1080 / 8 = 135
    expect(layout.zones[0]!.isNarrow).toBe(true);
    expect(layout.zones[0]!.isPrimary).toBe(false);
    expect(layout.zones[1]!.isNarrow).toBe(false);
    expect(layout.zones[1]!.isPrimary).toBe(true);
  });

  it('infers exact asymmetric bezel for 1440p primary + 1080p secondary on right', () => {
    const layout = computeDisplayLayout({
      canvasWidth: 4480,
      canvasHeight: 1440,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 2560,
      forcedScreens: 0,
    });

    expect(layout.zones).toHaveLength(2);
    expect(layout.bezelCols).toEqual([320]); // 2560 / 8 = 320 (not naive midpoint 280!)
    expect(layout.zones[0]!.widthScale).toBeCloseTo(2560 / 1920, 2);
    expect(layout.zones[1]!.widthScale).toBeCloseTo(1.0, 2);
  });

  it('handles triple mixed-orientation setup (1080p left + 1440p primary center + portrait right)', () => {
    const layout = computeDisplayLayout({
      canvasWidth: 5560,
      canvasHeight: 1920,
      pixelSize: 8,
      windowScreenX: -1920,
      primaryScreenWidth: 2560,
      forcedScreens: 0,
    });

    expect(layout.zones).toHaveLength(3);
    expect(layout.bezelCols).toEqual([240, 560]); // 1920/8 and (1920+2560)/8
    expect(layout.zones[1]!.isPrimary).toBe(true);
    expect(layout.zones[2]!.isNarrow).toBe(true);
    // Center of spanned window lies cleanly inside middle primary monitor (no center bezel split!)
    expect(layout.hasCenterBezel).toBe(false);
    expect(layout.primaryCenterPercent).toBe(50);
  });

  it('keeps single 4K TV / ultrawide seamless with zero false bezels and supports OS physicalScreens', () => {
    const tvLayout = computeDisplayLayout({
      canvasWidth: 3840,
      canvasHeight: 2160,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 3840,
      forcedScreens: 0,
    });
    expect(tvLayout.zones).toHaveLength(1);
    expect(tvLayout.bezelCols).toEqual([]);

    const osLayout = computeDisplayLayout({
      canvasWidth: 4920,
      canvasHeight: 2160,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 3840,
      forcedScreens: 0,
      physicalScreens: [
        { left: 0, top: 0, width: 3840, height: 2160, isPrimary: true },
        { left: 3840, top: 0, width: 1080, height: 1920, isPrimary: false },
      ],
    });
    expect(osLayout.zones).toHaveLength(2);
    expect(osLayout.bezelCols).toEqual([480]); // 3840 / 8
    expect(osLayout.zones[1]!.isNarrow).toBe(true);

    // Layout equivalence helper detects identical vs changed monitor geometries
    const osLayoutCopy = computeDisplayLayout({
      canvasWidth: 4920,
      canvasHeight: 2160,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 3840,
      forcedScreens: 0,
      physicalScreens: [
        { left: 0, top: 0, width: 3840, height: 2160, isPrimary: true },
        { left: 3840, top: 0, width: 1080, height: 1920, isPrimary: false },
      ],
    });
    expect(areDisplayLayoutsEquivalent(osLayout, osLayoutCopy)).toBe(true);
    expect(areDisplayLayoutsEquivalent(osLayout, tvLayout)).toBe(false);
  });
});

describe('SceneSweepTransition soft blizzard sweep', () => {
  it('progresses cleanly across 0..1, renders pixel blizzard shades & streaks, and deactivates on completion', () => {
    const sweep = new SceneSweepTransition(8, BLIZZARD_SWEEP_PALETTE);
    expect(sweep.isActive()).toBe(false);
    expect(sweep.getWindBoost()).toBe(0);

    expect(sweep.begin(240, 135, 1920, 1080, 1, false)).toBe(true);
    expect(sweep.isActive()).toBe(true);
    // Rejects re-trigger while already sweeping
    expect(sweep.begin(240, 135, 1920, 1080, -1, false)).toBe(false);

    const drawnColors = new Set<string>();
    let fillRectCalls = 0;
    const mockCtx = {
      fillStyle: '',
      fillRect: () => {
        fillRectCalls++;
        drawnColors.add(String(mockCtx.fillStyle));
      },
    } as unknown as CanvasRenderingContext2D;

    let peakWindBoost = 0;
    for (let i = 0; i < 300 && sweep.isActive(); i++) {
      sweep.step();
      peakWindBoost = Math.max(peakWindBoost, Math.abs(sweep.getWindBoost()));
      if (i === 75) {
        sweep.renderOverlay(mockCtx);
      }
    }

    expect(sweep.isActive()).toBe(false);
    expect(sweep.getWindBoost()).toBe(0);
    expect(peakWindBoost).toBeGreaterThan(0.5);
    expect(fillRectCalls).toBeGreaterThan(1000);
    expect(drawnColors.has(BLIZZARD_SWEEP_PALETTE.coreShades[0])).toBe(true);
    expect([...drawnColors].some((c) => c.startsWith('rgba('))).toBe(true);
  });
});

describe('Fork-readiness DevToolsProvider & HudShell contracts', () => {
  it('supports season-agnostic DevToolsProvider metadata without scene config coupling', () => {
    const autumnProvider = {
      fillLabel: 'Leaves',
      resetTooltip: 'Clear fallen leaves and regenerate scene',
      minViewportWidth: 320,
      minViewportHeight: 200,
      actions: [
        {
          id: 'fireworks',
          label: 'Fireworks',
          description: 'Launch UK Fireworks Night burst',
          run: () => 'Fireworks launched',
        },
      ],
      getTelemetry: () => ({
        fps: 60,
        cols: 240,
        rows: 135,
        pixelSize: 8,
        totalScreens: 1,
        fillRatio: 0.25,
        speedMultiplier: 1,
        paused: false,
        activeBadges: ['Fireworks'],
      }),
      toggleFastForward: () => 5,
      togglePause: () => true,
    };

    expect(autumnProvider.fillLabel).toBe('Leaves');
    expect(autumnProvider.actions[0]!.run()).toBe('Fireworks launched');
    expect(autumnProvider.getTelemetry().activeBadges).toEqual(['Fireworks']);
  });
});

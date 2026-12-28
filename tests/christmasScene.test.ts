import { describe, expect, it, vi } from 'vitest';
import {
  MIDNIGHT_RPG_BUBBLE_THEME,
  PIXEL_FONT_4X6,
  SceneGrid,
  computeDisplayLayout,
  computeSpeechBubblePlacement,
  renderMidnightRpgSpeechBubble,
} from '../src/engine/index.ts';
import {
  CharacterSystem,
  canDropPresentAt,
  resolveSafePresentLanding,
  simulatePresentBottomRow,
} from '../src/scenes/christmas/characters.ts';
import { ChristmasScene } from '../src/scenes/christmas/christmasScene.ts';
import { DEFAULT_USER_SETTINGS, SCENE_TUNING } from '../src/scenes/christmas/config.ts';
import {
  DRIFT_ANIMAL_HEIGHT,
  DRIFT_ANIMAL_MAX_CLIP_SPAN,
  DRIFT_ANIMAL_MAX_WIDTH,
  DRIFT_ANIMAL_SPECIES,
  DRIFT_ANIMAL_WIDTH,
  DriftAnimalSystem,
  findVisibleDriftAnimalSpots,
  getDriftAnimalWidth,
  isValidDriftAnimalSpot,
  pickDriftAnimalFrame,
} from '../src/scenes/shared/winter/driftAnimals.ts';
import {
  DWARVEN_DOOR_CHANCE,
  DWARVEN_DOOR_COLORS,
  DWARVEN_DOOR_SPRITE,
  RIDGE_FADE_STEPS,
  createMountainOcclusionMask,
  findDwarvenDoorPlacement,
  generateDistantMountainSpecs,
  getMountainColumnSpanAtRow,
  rasterizeMountain,
  type DistantMountainSpec,
} from '../src/scenes/shared/winter/mountains.ts';
import { SkySystem } from '../src/scenes/shared/winter/sky.ts';
import { fillSnowDriftsToRatio, settleSnowPixel } from '../src/scenes/shared/winter/snow.ts';
import {
  createSnowDriftPattern,
  evaluateForegroundCrestYAt,
  evaluateForegroundDriftClipRow,
  evaluateHillCrestY,
  evaluateSnowDriftShadow,
  sampleSnowDriftColor,
  type SnowDriftPattern,
} from '../src/scenes/shared/winter/snowDrifts.ts';
import {
  CABIN_VARIANTS,
  PRESENT_PALETTES,
  PRESENT_SPRITE,
  SANTA_COLORS,
  SANTA_SPRITE_FRAMES,
  SNOW_DRIFT_SHADES,
} from '../src/scenes/christmas/sprites.ts';
import { GroundStructureSystem } from '../src/scenes/shared/winter/structures.ts';
import { YETI_SPEECH_LINES, YetiSpeechDeck } from '../src/scenes/christmas/yetiSpeech.ts';

describe('Snow settling physics', () => {
  it('rolls diagonally down steep piles to create natural snowdrifts', () => {
    const grid = new SceneGrid(8, 4, false);
    grid.resize(10, 10);

    // Drop a first flake in column 5: should rest on ground row 9
    settleSnowPixel(grid, 0, 5, true, '#ffffff', () => 0.1);
    expect(grid.getAccumulation(9, 5)).toBe('#ffffff');

    // Drop a second flake directly above column 5: should roll diagonally to (9, 4)
    settleSnowPixel(grid, 0, 5, true, '#ffffff', () => 0.1);
    expect(grid.getAccumulation(9, 4)).toBe('#ffffff');
    expect(grid.getAccumulation(8, 5)).toBeNull();
  });

  it('catches 1-pixel snow dusting on tree ledges, rolls excess off, and skips ledges when ignoreTree is set', () => {
    const grid = new SceneGrid(8, 4, false);
    grid.resize(10, 10);

    grid.setStructureCell(6, 5, '#4b6e2a', true);
    grid.setStructureCell(6, 7, '#4b6e2a', true);
    grid.refreshSurfaceLedges();

    // Regular flake lands on the bare tree ledge (row 5, col 5)
    settleSnowPixel(grid, 0, 5, false, '#ffffff');
    expect(grid.getAccumulation(5, 5)).toBe('#ffffff');

    // A second flake on the already-dusted branch rolls diagonally off to ground (row 9, col 4)
    settleSnowPixel(grid, 0, 5, false, '#f8fbfd', () => 0.1);
    expect(grid.getAccumulation(9, 4)).toBe('#f8fbfd');

    // An ignoreTree flake passes straight through bare ledge at (6, 7) to ground (row 9, col 7)
    settleSnowPixel(grid, 0, 7, true, '#fdfefe');
    expect(grid.getAccumulation(9, 7)).toBe('#fdfefe');
  });

  it('biases symmetric slope rolls gently downwind during breezes and blizzards', () => {
    const eastGrid = new SceneGrid(8, 4, false);
    eastGrid.resize(12, 10);
    settleSnowPixel(eastGrid, 0, 5, true, '#ffffff');
    // rng = 0.6 is > 0.5 (would roll left when calm) but < 0.72 under East wind -> rolls right to col 6
    settleSnowPixel(eastGrid, 0, 5, true, '#ffffff', () => 0.6, 1.0);
    expect(eastGrid.getAccumulation(9, 6)).toBe('#ffffff');

    const westGrid = new SceneGrid(8, 4, false);
    westGrid.resize(12, 10);
    settleSnowPixel(westGrid, 0, 5, true, '#ffffff');
    // Under West wind (-1.0), rollRightChance drops to ~0.28 so rng = 0.4 rolls left to col 4
    settleSnowPixel(westGrid, 0, 5, true, '#ffffff', () => 0.4, -1.0);
    expect(westGrid.getAccumulation(9, 4)).toBe('#ffffff');
  });

  it('sculpts cohesive, ultra-subtle multi-directional snowdrifts that never cross behind foreground hills', () => {
    let state = 12345;
    const rng = (): number => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    };

    const pattern = createSnowDriftPattern(rng);
    const dominantCount = pattern.layers.filter(
      (l) => l.sweepSign === pattern.dominantSweepSign,
    ).length;
    const oppositeCount = pattern.layers.length - dominantCount;

    // Independent of wind: high share in dominant direction + healthy share in opposite direction
    expect(dominantCount).toBeGreaterThan(oppositeCount);
    expect(oppositeCount).toBeGreaterThanOrEqual(4);

    // Explicit painter's occlusion check: a foreground hill MUST completely hide a background hill behind it
    const occlusionPattern: SnowDriftPattern = {
      dominantSweepSign: 1,
      grainSeedR: 127.1,
      grainSeedC: 311.7,
      layers: [
        {
          // Foreground hill: rises cleanly above background hill across right half
          baseY: 30,
          sweepSign: -1,
          amplitude: 16,
          freq: 0.025,
          phase: 0,
          subFreq: 0.01,
          subPhase: 0,
          subAmp: 0,
          skew: 0.15,
          maxThickness: 2.5,
          baseProminence: 0.9,
          taperFreq: 0.01,
          taperPhase: 0,
          minY: 10,
          maxY: 50,
        },
        {
          // Background hill: sits behind layer 0
          baseY: 28,
          sweepSign: 1,
          amplitude: 14,
          freq: 0.025,
          phase: 0.8,
          subFreq: 0.01,
          subPhase: 0,
          subAmp: 0,
          skew: 0.15,
          maxThickness: 2.5,
          baseProminence: 0.9,
          taperFreq: 0.01,
          taperPhase: 0,
          minY: 10,
          maxY: 46,
        },
      ],
    };

    const occRows = 80;
    let checkedOccludedColumns = 0;
    for (let c = 0; c < 200; c++) {
      const fgY = evaluateHillCrestY(occlusionPattern.layers[0]!, c);
      const bgY = evaluateHillCrestY(occlusionPattern.layers[1]!, c);
      if (fgY > bgY + 4) {
        checkedOccludedColumns++;
        // At 1 row above the hidden background crest (still safely inside the foreground hill),
        // the background hill must NOT bleed/cross through the foreground snowbank!
        const testRow = occRows - 1 - Math.ceil(bgY + 0.5);
        expect(evaluateSnowDriftShadow(occlusionPattern, testRow, c, occRows)).toBe(0);
      }
    }
    expect(checkedOccludedColumns).toBeGreaterThan(20);

    const allowedShades = new Set<string>(Object.values(SNOW_DRIFT_SHADES));
    const cols = 240;
    const rows = 135;
    const shadeCounts = new Map<string, number>();
    let sameHorizontal = 0;
    let totalHorizontal = 0;

    for (let r = 30; r < rows; r++) {
      let prevColor: string | null = null;
      for (let c = 0; c < cols; c++) {
        // Exposed top crust must always stay crisp pure white
        expect(sampleSnowDriftColor(pattern, r, c, rows, 0)).toBe(SNOW_DRIFT_SHADES.crest);

        const color = sampleSnowDriftColor(pattern, r, c, rows, 2);
        expect(allowedShades.has(color)).toBe(true);
        shadeCounts.set(color, (shadeCounts.get(color) ?? 0) + 1);

        if (prevColor !== null) {
          totalHorizontal++;
          if (prevColor === color) sameHorizontal++;
        }
        prevColor = color;
      }
    }

    const totalCells = (rows - 30) * cols;
    const whiteShare = (shadeCounts.get(SNOW_DRIFT_SHADES.crest) ?? 0) / totalCells;
    const coherence = sameHorizontal / totalHorizontal;

    // Predominantly snowy bright white with sleek slim contours & subtle powdery snow grain
    expect(whiteShare).toBeGreaterThan(0.72);
    expect(whiteShare).toBeLessThan(0.95);
    expect(coherence).toBeGreaterThan(0.72);
    expect(shadeCounts.get(SNOW_DRIFT_SHADES.soft) ?? 0).toBeGreaterThan(100);
    expect(shadeCounts.get(SNOW_DRIFT_SHADES.shadow) ?? 0).toBeGreaterThan(50);
    expect(shadeCounts.get(SNOW_DRIFT_SHADES.crease) ?? 0).toBeGreaterThan(10);
  });

  it('reveals subsurface snowdrift contours as live snowflakes bury the bright top crust', () => {
    let state = 98765;
    const rng = (): number => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    };
    const pattern = createSnowDriftPattern(rng);
    const rows = 60;
    const cols = 240;

    // Find a coordinate near the ground where the interior drift field has a clear shadow contour
    let targetCol = -1;
    let targetRow = -1;
    for (let r = rows - 1; r >= rows - 16 && targetCol === -1; r--) {
      for (let c = 4; c < cols - 4 && targetCol === -1; c++) {
        if (evaluateSnowDriftShadow(pattern, r, c, rows) >= 0.55) {
          targetCol = c;
          targetRow = r;
        }
      }
    }
    expect(targetCol).toBeGreaterThanOrEqual(0);

    const grid = new SceneGrid(8, 4, false);
    grid.resize(cols, rows);

    // Pre-fill floor up to targetRow - 1 in neighboring cols and up to targetRow + 1 below targetCol
    for (let dc = -3; dc <= 3; dc++) {
      for (let r = rows - 1; r >= targetRow - 2; r--) {
        if (dc === 0 && r <= targetRow) continue;
        grid.setAccumulationCell(r, targetCol + dc, SNOW_DRIFT_SHADES.crest);
      }
    }

    // 1st flake lands at (targetRow, targetCol): exposed to open sky -> crisp white top crust
    settleSnowPixel(grid, 0, targetCol, true, '#ffffff', () => 0.5, 0, pattern);
    expect(grid.getAccumulation(targetRow, targetCol)).toBe(SNOW_DRIFT_SHADES.crest);

    // 2nd & 3rd flakes stack above it: buried cell reveals its true interior contour shade
    settleSnowPixel(grid, 0, targetCol, true, '#ffffff', () => 0.5, 0, pattern);
    settleSnowPixel(grid, 0, targetCol, true, '#ffffff', () => 0.5, 0, pattern);
    expect(grid.getAccumulation(targetRow - 2, targetCol)).toBe(SNOW_DRIFT_SHADES.crest);
    expect(grid.getAccumulation(targetRow, targetCol)).toBe(
      sampleSnowDriftColor(pattern, targetRow, targetCol, rows, 2),
    );
    expect(grid.getAccumulation(targetRow, targetCol)).not.toBe(SNOW_DRIFT_SHADES.crest);

    // Isolated 1-pixel tree ledge dusting stays crisp white and never creates snow underneath
    grid.setStructureCell(20, 10, '#4b6e2a', true);
    grid.refreshSurfaceLedges();
    settleSnowPixel(grid, 0, 10, false, '#f5f9fc', () => 0.5, 0, pattern);
    expect(grid.getAccumulation(19, 10)).toBe(SNOW_DRIFT_SHADES.crest);
    expect(grid.getAccumulation(20, 10)).toBeNull();
  });

  it('continues the same snowdrift contour field seamlessly across incremental fillSnowDriftsToRatio calls', () => {
    let state = 424242;
    const rng = (): number => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    };
    const pattern = createSnowDriftPattern(rng);
    const grid = new SceneGrid(8, 4, false);
    grid.resize(120, 80);

    fillSnowDriftsToRatio(grid, 0.35, () => 0.5, pattern);
    fillSnowDriftsToRatio(grid, 0.8, () => 0.5, pattern);

    // Every interior cell buried beneath the 80% surface (including around old 35% height row 52)
    // must match the exact sculpted interior contour with zero leftover horizontal white seam
    for (let c = 0; c < grid.cols; c++) {
      expect(grid.getAccumulation(52, c)).toBe(sampleSnowDriftColor(pattern, 52, c, grid.rows, 2));
    }
  });
});

describe('Distant nighttime mountains', () => {
  it('generates 1–2 muted-grey snow-capped mountains per screen capped at <= 1/3 screen height', () => {
    const cols = 240;
    const rows = 135;
    const maxAllowedHeight = Math.floor(rows / 3);

    for (let trial = 0; trial < 20; trial++) {
      const specs = generateDistantMountainSpecs(cols, rows, 1);
      expect(specs.length).toBeGreaterThanOrEqual(1);
      expect(specs.length).toBeLessThanOrEqual(2);

      for (const spec of specs) {
        expect(spec.heightRows).toBeLessThanOrEqual(maxAllowedHeight);
        expect(spec.apexRow).toBeGreaterThanOrEqual(5);

        const pixels = rasterizeMountain(spec, cols, rows);
        expect(pixels.length).toBeGreaterThan(20);
        // Must NEVER use bright foreground white (#ffffff) for distant mountain snowcaps
        expect(pixels.some((p) => p.color === '#ffffff')).toBe(false);
        // Must contain pure black interior body pixels to mask background stars behind the mountain
        expect(pixels.some((p) => p.color === '#000000')).toBe(true);
        // Must contain muted grey snowcap & fading ridge pixels
        expect(pixels.some((p) => p.color === '#6a7484' || p.color === '#505968')).toBe(true);
      }
    }
  });

  it('spawns a faint grey Dwarven door on at most 1 mountain with a ~10% chance across refreshes', () => {
    expect(DWARVEN_DOOR_CHANCE).toBe(0.1);

    // Deterministic LCG PRNG for reproducible statistical verification
    let state = 1337;
    const seededRng = (): number => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    };

    const cols = 480; // Dual-1080p spanned layout (up to 4 mountains)
    const rows = 135;
    const trials = 1000;
    let scenesWithDoor = 0;

    for (let t = 0; t < trials; t++) {
      const specs = generateDistantMountainSpecs(cols, rows, 2, seededRng);
      const doorMountains = specs.filter((s) => s.hasDwarvenDoor);
      // Never more than 1 mountain with a Dwarven door per scene
      expect(doorMountains.length).toBeLessThanOrEqual(1);
      if (doorMountains.length === 1) {
        scenesWithDoor++;
      }
    }

    // With 1000 trials at p = 0.10 (std dev ~9.5), expect comfortably within [7%, 13%]
    expect(scenesWithDoor).toBeGreaterThanOrEqual(70);
    expect(scenesWithDoor).toBeLessThanOrEqual(130);
  });

  it('rasterizes the 5x5 micro Dwarven door & widening alpine switchback path strictly inside dark rock with zero side contact', () => {
    const doorColorSet = new Set(Object.values(DWARVEN_DOOR_COLORS));
    const ridgeFadeSet = new Set<string>(RIDGE_FADE_STEPS);
    const fadeRank = new Map<string, number>(RIDGE_FADE_STEPS.map((c, i) => [c, i]));

    // Verify across 1080p @ 8px (240x135) and 1080p @ 12px (160x90)
    for (const [cols, rows] of [
      [240, 135],
      [160, 90],
    ] as const) {
      let state = 4242 + cols;
      const rng = (): number => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 0x100000000;
      };

      const offsetsFromApex: number[] = [];
      let sawWideningPath = false;

      for (let trial = 0; trial < 60; trial++) {
        const specs = generateDistantMountainSpecs(cols, rows, 1, rng, {
          forceDwarvenDoor: true,
        });
        const doorSpec = specs.find((s) => s.hasDwarvenDoor);
        if (!doorSpec) continue;

        const placement = findDwarvenDoorPlacement(doorSpec, cols, rows);
        expect(placement).not.toBeNull();
        expect(placement!.sprite).toBe(DWARVEN_DOOR_SPRITE);
        expect(placement!.sprite).toHaveLength(5);
        expect(placement!.sprite[0]).toHaveLength(5);
        expect(placement!.pathPixels.length).toBeGreaterThan(0);

        const doorCenterCol = placement!.leftCol + 2;
        offsetsFromApex.push(doorCenterCol - doorSpec.apexCol);

        // Compare against identical mountain WITHOUT door/path to identify exact outline & snowcap pixels
        const barePixels = rasterizeMountain({ ...doorSpec, hasDwarvenDoor: false }, cols, rows);
        const outlineAndSnowCoords = new Set<string>();
        const bareByRow = new Map<number, { minC: number; maxC: number }>();
        for (const bp of barePixels) {
          const prev = bareByRow.get(bp.r);
          if (!prev) {
            bareByRow.set(bp.r, { minC: bp.c, maxC: bp.c });
          } else {
            if (bp.c < prev.minC) prev.minC = bp.c;
            if (bp.c > prev.maxC) prev.maxC = bp.c;
          }
          if (bp.color !== '#000000') {
            outlineAndSnowCoords.add(`${bp.c},${bp.r}`);
          }
        }

        const pixels = rasterizeMountain(doorSpec, cols, rows);
        const seen = new Set<string>();
        let doorPixelCount = 0;

        for (const px of pixels) {
          const key = `${px.c},${px.r}`;
          expect(seen.has(key)).toBe(false);
          seen.add(key);
          if (doorColorSet.has(px.color)) {
            doorPixelCount++;
            // Door must sit strictly inside the dark mountain body and never touch sides or snowcap
            const rowSpan = bareByRow.get(px.r);
            expect(rowSpan).toBeDefined();
            expect(px.c).toBeGreaterThan(rowSpan!.minC + 1);
            expect(px.c).toBeLessThan(rowSpan!.maxC - 1);
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                expect(outlineAndSnowCoords.has(`${px.c + dc},${px.r + dr}`)).toBe(false);
              }
            }
          }
        }

        // Verify every path pixel uses RIDGE_FADE_STEPS grey and never touches mountain sides (even diagonally)
        const pathByRow = new Map<number, number[]>();
        let topFade = Infinity;
        let bottomFade = -1;
        const minPathRow = Math.min(...placement!.pathPixels.map((p) => p.r));
        const maxPathRow = Math.max(...placement!.pathPixels.map((p) => p.r));

        for (const pp of placement!.pathPixels) {
          expect(ridgeFadeSet.has(pp.color)).toBe(true);
          expect(pp.r).toBeGreaterThanOrEqual(placement!.topRow + placement!.sprite.length);

          // Strictly inside mountain body & zero orthogonal/diagonal contact with sloping ridge outlines
          const dy = pp.r - doorSpec.apexRow;
          const rowSpan = bareByRow.get(pp.r);
          if (rowSpan && dy < doorSpec.heightRows - 2) {
            if (rowSpan.minC > 0) expect(pp.c).toBeGreaterThan(rowSpan.minC + 1);
            if (rowSpan.maxC < cols - 1) expect(pp.c).toBeLessThan(rowSpan.maxC - 1);
          }
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              expect(outlineAndSnowCoords.has(`${pp.c + dc},${pp.r + dr}`)).toBe(false);
            }
          }

          const arr = pathByRow.get(pp.r) ?? [];
          arr.push(pp.c);
          pathByRow.set(pp.r, arr);

          const rank = fadeRank.get(pp.color)!;
          if (pp.r === minPathRow && rank < topFade) topFade = rank;
          if (pp.r === maxPathRow && rank > bottomFade) bottomFade = rank;
        }

        // Top of path starts narrow (1px) and fades darker toward the bottom of the mountain
        const topWidth = pathByRow.get(minPathRow)?.length ?? 0;
        const maxWidth = Math.max(...[...pathByRow.values()].map((a) => a.length));
        expect(topWidth).toBe(1);
        if (maxPathRow - minPathRow >= 5) {
          expect(bottomFade).toBeGreaterThan(topFade);
          if (maxWidth >= 3) sawWideningPath = true;
        }

        // Expect EVERY non-transparent pixel of the 5x5 door sprite (17 px) to render unclipped
        const expectedSpritePixels = placement!.sprite.reduce(
          (sum, row) => sum + [...row].filter((ch) => ch !== '.').length,
          0,
        );
        expect(doorPixelCount).toBe(expectedSpritePixels);
        expect(pixels.some((p) => p.color === DWARVEN_DOOR_COLORS['H'])).toBe(true);
        expect(pixels.some((p) => p.color === DWARVEN_DOOR_COLORS['L'])).toBe(true);
        expect(pixels.some((p) => p.color === '#ffffff')).toBe(false);
      }

      expect(sawWideningPath).toBe(true);
      // Placements must spread across both left and right flanks (not always centered on apex)
      expect(offsetsFromApex.some((dx) => dx <= -3)).toBe(true);
      expect(offsetsFromApex.some((dx) => dx >= 3)).toBe(true);
    }

    // Verify horizontal placement range scales with mountain width (wider dome > narrower spire)
    const makeSpec = (
      style: DistantMountainSpec['style'],
      slope: number,
      offset: number,
    ): DistantMountainSpec => ({
      style,
      apexCol: 120,
      apexRow: 20,
      heightRows: 38,
      leftSlope: slope,
      rightSlope: slope,
      snowlineFrac: 0.32,
      secondaryPeakOffset: 0,
      secondaryPeakDrop: 0,
      crestHalfWidth: style === 'weathered-dome' ? 2 : 0,
      snowNoiseSeed: 42.7,
      moonlitSide: -1,
      hasDwarvenDoor: true,
      dwarvenDoorOffset: offset,
    });

    const domeLeft = findDwarvenDoorPlacement(makeSpec('weathered-dome', 1.4, -0.85), 240, 135)!;
    const domeRight = findDwarvenDoorPlacement(makeSpec('weathered-dome', 1.4, 0.85), 240, 135)!;
    const spireLeft = findDwarvenDoorPlacement(makeSpec('craggy-spire', 0.82, -0.85), 240, 135)!;
    const spireRight = findDwarvenDoorPlacement(makeSpec('craggy-spire', 0.82, 0.85), 240, 135)!;

    expect(domeRight.leftCol - domeLeft.leftCol).toBeGreaterThan(
      spireRight.leftCol - spireLeft.leftCol,
    );
  });
});

describe('Smart present drop clearance', () => {
  it('defines a validated 4-frame 78x26 Santa, Victorian sleigh & slim Rudolph sprite with baubles and glowing nose', () => {
    expect(SANTA_SPRITE_FRAMES).toHaveLength(4);

    for (const frame of SANTA_SPRITE_FRAMES) {
      expect(frame).toHaveLength(26);
      const chars = new Set<string>();
      for (const row of frame) {
        expect(row).toHaveLength(78);
        for (const ch of row) {
          if (ch !== '.') {
            expect(SANTA_COLORS[ch]).toBeDefined();
            chars.add(ch);
          }
        }
      }
      // Verify key festive elements stay present in every frame: glowing red nose, antler baubles & gold sleigh/reins
      expect(chars.has('N')).toBe(true);
      expect(chars.has('G')).toBe(true);
      expect(chars.has('b')).toBe(true);
      expect(chars.has('Y')).toBe(true);
    }
  });

  it('blocks drops over uncovered ground structures and allows drops over open snow', () => {
    const grid = new SceneGrid(8, 4, false);
    grid.resize(60, 40);

    // Place a structure centered at col 20 spanning rows 25..39
    for (let r = 25; r < 40; r++) {
      for (let c = 17; c <= 23; c++) {
        grid.setStructureCell(r, c, '#4b6e2a', r < 38);
      }
    }
    grid.occupiedIntervals.push({ start: 16, end: 24 });

    // Dropping right onto col 20 while snow is low must be rejected
    expect(canDropPresentAt(grid, 20, 18)).toBe(false);

    // Dropping in open snow at col 45 must be allowed and land on ground row 39
    expect(canDropPresentAt(grid, 45, 18)).toBe(true);
    expect(simulatePresentBottomRow(grid, 45, 18)).toBe(39);

    // Once snow rises well above the structure (rows 20..39 filled), dropping at col 20 becomes safe
    for (let r = 20; r < 40; r++) {
      for (let c = 0; c < 60; c++) {
        grid.setAccumulationCell(r, c, '#ffffff');
      }
    }
    expect(canDropPresentAt(grid, 20, 8)).toBe(true);

    // Bezel safety: refuse drops straddling a physical monitor bezel seam
    const dualLayout = computeDisplayLayout({
      canvasWidth: 480,
      canvasHeight: 320,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 240,
      forcedScreens: 2,
    });
    expect(dualLayout.bezelCols).toEqual([30]);
    expect(canDropPresentAt(grid, 30, 8, dualLayout)).toBe(false);
    expect(canDropPresentAt(grid, 45, 8, dualLayout)).toBe(true);
  });

  it('never teleports wind-drifted presents upward over structures or splits monitor bezels on landing', () => {
    const grid = new SceneGrid(8, 4, false);
    grid.resize(80, 50);

    // Uncovered tree/cabin structure centered at col 24 (rows 32..49)
    for (let r = 32; r < 50; r++) {
      for (let c = 21; c <= 27; c++) {
        grid.setStructureCell(r, c, '#4b6e2a', r < 48);
      }
    }
    grid.occupiedIntervals.push({ start: 20, end: 28 });

    // Attempting to land directly over the uncovered structure must NOT teleport upward to row 30!
    expect(resolveSafePresentLanding(grid, 24, 49)).toBeNull();

    // Slightly off the edge of the structure: nudges cleanly onto open adjacent ground at row 49
    const edgeNudge = resolveSafePresentLanding(grid, 31, 49, undefined, 1);
    expect(edgeNudge).not.toBeNull();
    expect(edgeNudge!.bottomRow).toBe(49);
    expect(edgeNudge!.col).toBeGreaterThanOrEqual(33);

    // Bezel safety on landing: a column sitting on a bezel (col 40) nudges clear of the bezel
    const dualLayout = computeDisplayLayout({
      canvasWidth: 640,
      canvasHeight: 400,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 320,
      forcedScreens: 2,
    });
    expect(dualLayout.bezelCols).toEqual([40]);
    expect(resolveSafePresentLanding(grid, 40, 49, dualLayout)).toBeNull();

    // Under full Blizzard wind in ChristmasScene, Santa + presents settle cleanly with zero snow pillars
    const scene = new ChristmasScene({
      initialSettings: {
        ...DEFAULT_USER_SETTINGS,
        windStrength: 4,
        windDirection: 1,
        dynamicGusts: true,
        forcedScreens: 2,
      },
      enableOffscreenCache: false,
    });
    try {
      scene.resize(3840, 1080);
      scene.triggerSanta();
      for (let i = 0; i < 600; i++) scene.step();
      expect(scene.getDiagnostics().fillRatio).toBeGreaterThanOrEqual(0);
      expect(scene.getDiagnostics().fillRatio).toBeLessThan(0.5);
    } finally {
      scene.destroy();
    }
  });
});

describe('Small-viewport safety & full snow-cycle soak', () => {
  it('keeps trees unclipped on tiny Windows preview panes and survives full 0% -> 85% -> reset cycles', () => {
    const previewScene = new ChristmasScene({
      initialSettings: DEFAULT_USER_SETTINGS,
      enableOffscreenCache: false,
    });
    try {
      // Standard Windows screensaver miniature preview (152x112 -> 19x14) and ultra-short (152x64 -> 19x8)
      previewScene.resize(152, 112);
      for (let i = 0; i < 60; i++) previewScene.step();
      previewScene.resize(152, 64);
      for (let i = 0; i < 60; i++) previewScene.step();
      expect(previewScene.getDiagnostics().rows).toBe(8);
    } finally {
      previewScene.destroy();
    }

    // Full accumulation -> auto-reset cycle soak test under Blizzard + events
    const soakScene = new ChristmasScene({
      initialSettings: {
        ...DEFAULT_USER_SETTINGS,
        fallSpeedMultiplier: 3.0,
        flakeCount: 400,
        windStrength: 3,
        windDirection: 1,
        dynamicGusts: true,
      },
      enableOffscreenCache: false,
    });
    try {
      soakScene.resize(1920, 1080);
      soakScene.fillSnowTo(0.8);
      soakScene.triggerSanta();
      soakScene.triggerYeti();
      soakScene.triggerDriftAnimal();
      soakScene.triggerCabinDoor();

      let sawAutoReset = false;
      let prevFill = soakScene.getDiagnostics().fillRatio;
      for (let tick = 0; tick < 3500; tick++) {
        soakScene.step();
        const curFill = soakScene.getDiagnostics().fillRatio;
        expect(Number.isFinite(curFill)).toBe(true);
        if (prevFill > 0.7 && curFill < 0.1) {
          sawAutoReset = true;
          break;
        }
        prevFill = curFill;
      }
      expect(sawAutoReset).toBe(true);
      // Auto-reset activates the smooth soft blizzard sweep rather than hard-snapping
      expect(soakScene.getDiagnostics().activeBadges).toContain('Blizzard Sweep');

      // Step through the rest of the sweep until it clears cleanly
      for (let i = 0; i < 240; i++) soakScene.step();
      expect(soakScene.getDiagnostics().activeBadges).not.toContain('Blizzard Sweep');

      // On-demand Dev Preview trigger starts the sweep and clears snow cleanly
      soakScene.fillSnowTo(0.6);
      expect(soakScene.triggerBlizzardReset()).toMatch(/blizzard reset sweep/i);
      expect(soakScene.getDiagnostics().activeBadges).toContain('Blizzard Sweep');
      expect(soakScene.getDiagnostics().fillRatio).toBeLessThan(0.1);
    } finally {
      soakScene.destroy();
    }
  });

  it('guards async probeGrantedPhysicalScreens against post-destroy calls and redundant startup rebuilds', async () => {
    let resolveScreens!: (value: {
      screens: Array<{ left: number; top: number; width: number; height: number; isPrimary: boolean }>;
    }) => void;

    const origWindow = globalThis.window;
    const origNavigator = globalThis.navigator;

    const installScreenDetailsMock = (): void => {
      const deferred = new Promise<{
        screens: Array<{ left: number; top: number; width: number; height: number; isPrimary: boolean }>;
      }>((resolve) => {
        resolveScreens = resolve;
      });
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: {
          screenX: 0,
          screen: { width: 1920 },
          getScreenDetails: () => deferred,
        },
      });
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          permissions: {
            query: async () => ({ state: 'granted' }),
          },
        },
      });
    };

    try {
      // 1. Destroyed scene ignores late-resolving physicalScreens callback
      installScreenDetailsMock();
      const destroyedScene = new ChristmasScene({
        initialSettings: DEFAULT_USER_SETTINGS,
        enableOffscreenCache: false,
      });
      destroyedScene.resize(1920, 1080);
      const resizeSpy1 = vi.spyOn(destroyedScene, 'resize');
      destroyedScene.destroy();
      resolveScreens({
        screens: [
          { left: 0, top: 0, width: 1920, height: 1080, isPrimary: true },
          { left: 1920, top: 0, width: 1920, height: 1080, isPrimary: false },
        ],
      });
      await new Promise((r) => setTimeout(r, 10));
      expect(resizeSpy1).not.toHaveBeenCalled();

      // 2. Identical inferred layout skips redundant resize (zero startup flash!)
      installScreenDetailsMock();
      const sameLayoutScene = new ChristmasScene({
        initialSettings: DEFAULT_USER_SETTINGS,
        enableOffscreenCache: false,
      });
      sameLayoutScene.resize(1920, 1080);
      const resizeSpy2 = vi.spyOn(sameLayoutScene, 'resize');
      resolveScreens({
        screens: [{ left: 0, top: 0, width: 1920, height: 1080, isPrimary: true }],
      });
      await new Promise((r) => setTimeout(r, 10));
      expect(resizeSpy2).not.toHaveBeenCalled();
      sameLayoutScene.destroy();

      // 3. Genuinely different physical monitor layout triggers resize to apply exact bezels
      installScreenDetailsMock();
      const diffLayoutScene = new ChristmasScene({
        initialSettings: DEFAULT_USER_SETTINGS,
        enableOffscreenCache: false,
      });
      diffLayoutScene.resize(3840, 1080);
      const resizeSpy3 = vi.spyOn(diffLayoutScene, 'resize');
      resolveScreens({
        screens: [
          { left: 0, top: 0, width: 2560, height: 1080, isPrimary: true },
          { left: 2560, top: 0, width: 1280, height: 1080, isPrimary: false },
        ],
      });
      await new Promise((r) => setTimeout(r, 10));
      expect(resizeSpy3).toHaveBeenCalledTimes(1);
      expect(diffLayoutScene.getDisplayLayout().bezelCols).toEqual([320]);
      diffLayoutScene.destroy();
    } finally {
      Object.defineProperty(globalThis, 'window', { configurable: true, value: origWindow });
      Object.defineProperty(globalThis, 'navigator', { configurable: true, value: origNavigator });
    }
  });
});

describe('ChristmasScene headless stability across target resolutions', () => {
  it('steps cleanly across dual-1080p, 4K, and tiny Windows preview dimensions', () => {
    const scene = new ChristmasScene({
      initialSettings: DEFAULT_USER_SETTINGS,
      enableOffscreenCache: false,
    });

    try {
      // Spanned dual 1080p
      scene.resize(3840, 1080);
      for (let i = 0; i < 120; i++) scene.step();

      // 4K TV
      scene.resize(3840, 2160);
      for (let i = 0; i < 60; i++) scene.step();

      // Miniature Windows Screen Saver Settings preview pane
      scene.resize(152, 112);
      for (let i = 0; i < 60; i++) scene.step();
    } finally {
      scene.destroy();
    }
  });

  it('renders night sky, aurora, stars, structures, and accumulates snow under blizzard wind', () => {
    const scene = new ChristmasScene({
      initialSettings: {
        ...DEFAULT_USER_SETTINGS,
        windStrength: 4,
        windDirection: 1,
      },
      enableOffscreenCache: false,
    });

    const drawnColors = new Set<string>();
    let fillRectCalls = 0;
    const mockCtx = {
      fillStyle: '#000000',
      fillRect: () => {
        fillRectCalls++;
        drawnColors.add(String(mockCtx.fillStyle));
      },
      drawImage: () => {},
    } as unknown as CanvasRenderingContext2D;

    try {
      scene.resize(1920, 1080);
      for (let i = 0; i < 180; i++) scene.step();
      scene.render(mockCtx);

      expect(fillRectCalls).toBeGreaterThan(500);
      // Night sky clear
      expect(drawnColors.has('#000000')).toBe(true);
      // Falling or settled snow
      expect(drawnColors.has('#ffffff')).toBe(true);
      // Snowman scarf / ornaments
      expect(drawnColors.has('#dc2626')).toBe(true);
      // Tree toppers / stars
      expect(drawnColors.has('#f2c12e')).toBe(true);
      // Aurora translucent rgba strokes
      expect([...drawnColors].some((c) => c.startsWith('rgba('))).toBe(true);
    } finally {
      scene.destroy();
    }
  });
});

describe('Dev Tools event triggers & snowdrift fill helpers', () => {
  it('triggers Santa, Shooting Star, SkiFree Yeti, and Santa+Star easter egg on demand', () => {
    const scene = new ChristmasScene({
      initialSettings: DEFAULT_USER_SETTINGS,
      enableOffscreenCache: false,
    });

    try {
      scene.resize(1920, 1080);

      expect(scene.triggerSanta()).toMatch(/Santa launched/);
      expect(scene.triggerShootingStar()).toBe('Shooting star launched');
      expect(scene.triggerYeti()).toMatch(/Yeti walking in/);

      const diag = scene.getDiagnostics();
      expect(diag.activeBadges).toContain('Santa');
      expect(diag.activeBadges).toContain('Star');
      expect(diag.activeBadges).toContain('Yeti');
      expect(diag.cols).toBe(240);
      expect(diag.rows).toBe(135);

      // Step through Santa + aimed Shooting Star easter egg cleanly
      scene.reset();
      expect(scene.triggerSantaStarEasterEgg()).toBe('Santa + Shooting Star easter egg!');
      for (let i = 0; i < 65; i++) scene.step();

      // Toggle Dwarven Door preview on/off cleanly and reflect in diagnostics badges
      const hadDoorInitially = scene.getDiagnostics().activeBadges.includes('Dwarf Door');
      const firstToggle = scene.triggerDwarvenDoor();
      expect(firstToggle).toMatch(hadDoorInitially ? /hidden/i : /carved/i);
      expect(scene.getDiagnostics().activeBadges.includes('Dwarf Door')).toBe(!hadDoorInitially);
      const secondToggle = scene.triggerDwarvenDoor();
      expect(secondToggle).toMatch(hadDoorInitially ? /carved/i : /hidden/i);
      expect(scene.getDiagnostics().activeBadges.includes('Dwarf Door')).toBe(hadDoorInitially);
    } finally {
      scene.destroy();
    }
  });

  it('fills snowdrifts to 35% and 80% realistically without prematurely tripping the 85% reset', () => {
    const grid = new SceneGrid(8, 4, false);
    grid.resize(120, 80);

    fillSnowDriftsToRatio(grid, 0.35, () => 0.5);
    expect(grid.getFillRatio()).toBeGreaterThan(0.28);
    expect(grid.getFillRatio()).toBeLessThan(0.42);
    expect(grid.isResetThresholdReached(0.85)).toBe(false);

    fillSnowDriftsToRatio(grid, 0.8, () => 0.5);
    expect(grid.getFillRatio()).toBeGreaterThan(0.72);
    expect(grid.isResetThresholdReached(0.85)).toBe(false);
  });

  it('supports live Retro Pixel Scale switching (6px, 8px, 10px, 12px) and wind gust triggers', () => {
    const scene = new ChristmasScene({
      initialSettings: DEFAULT_USER_SETTINGS,
      enableOffscreenCache: false,
    });

    try {
      scene.resize(1920, 1080);
      expect(scene.getDiagnostics().cols).toBe(240);
      expect(scene.getDiagnostics().pixelSize).toBe(8);

      // Switch live to 12px (4K chunky retro)
      scene.applySettings({ ...DEFAULT_USER_SETTINGS, pixelSize: 12 });
      expect(scene.getDiagnostics().cols).toBe(160);
      expect(scene.getDiagnostics().rows).toBe(90);
      expect(scene.getDiagnostics().pixelSize).toBe(12);

      // Switch live to 6px (fine retro)
      scene.applySettings({ ...DEFAULT_USER_SETTINGS, pixelSize: 6 });
      expect(scene.getDiagnostics().cols).toBe(320);
      expect(scene.getDiagnostics().rows).toBe(180);

      // Trigger passing gust and verify active Gust badge appears
      expect(scene.triggerWindGust()).toMatch(/triggered/i);
      for (let i = 0; i < 40; i++) scene.step();
      expect(scene.getDiagnostics().activeBadges.some((b) => b.startsWith('Gust'))).toBe(true);
    } finally {
      scene.destroy();
    }
  });

  it('triggers Cozy Cabin Door glow repeatedly throughout the entire scene, even in deep snow', () => {
    const scene = new ChristmasScene({
      initialSettings: DEFAULT_USER_SETTINGS,
      enableOffscreenCache: false,
    });

    try {
      scene.resize(1920, 1080);

      expect(scene.triggerCabinDoor()).toMatch(/Cabin door cracked open/i);
      expect(scene.getDiagnostics().activeBadges).toContain('Cabin');

      // Step through full opening -> open -> closing -> closed lifecycle
      for (let i = 0; i < 320; i++) scene.step();
      expect(scene.getDiagnostics().activeBadges).not.toContain('Cabin');

      // Continues to work throughout the rest of the scene even at 35% and 80% snow depth
      scene.fillSnowTo(0.35);
      expect(scene.triggerCabinDoor()).toMatch(/Cabin door cracked open/i);
      expect(scene.getDiagnostics().activeBadges).toContain('Cabin');

      for (let i = 0; i < 320; i++) scene.step();
      scene.fillSnowTo(0.8);
      expect(scene.triggerCabinDoor()).toMatch(/Cabin door cracked open/i);
    } finally {
      scene.destroy();
    }
  });

  it('keeps all Christmas village objects (full tree trunks, cabin bottom, snowman, presents) fully visible while snow piles around them', () => {
    const layout = computeDisplayLayout({
      canvasWidth: 1920,
      canvasHeight: 1080,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 1920,
      forcedScreens: 0,
    });
    const grid = new SceneGrid(8, 4, false);
    grid.resize(layout.cols, layout.rows, 1920, 1080, 8);

    const structures = new GroundStructureSystem(8, { mode: 'christmas' });
    structures.generate(grid, layout);
    const cabinVariant = structures.getPlacedCabinVariant();
    expect(cabinVariant).not.toBeNull();
    const cabinBaseColors = new Set<string>(
      [...cabinVariant!.sprite[cabinVariant!.sprite.length - 1]!]
        .filter((ch) => ch !== '.')
        .map((ch) => cabinVariant!.colors[ch]!),
    );

    // Fill snowdrifts high around the entire village (35% and then 80%)
    const pattern = createSnowDriftPattern(() => 0.42);
    fillSnowDriftsToRatio(grid, 0.35, () => 0.5, pattern);
    fillSnowDriftsToRatio(grid, 0.8, () => 0.5, pattern);

    const bottomRow = grid.rows - 1;
    let totalStructurePixels = 0;
    let bottomRowStructurePixels = 0;
    let bottomRowSnowPixels = 0;
    let visibleTrunkPixelsAtBottom = 0;
    let visibleCabinBasePixelsAtBottom = 0;

    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        const sColor = grid.getStructure(r, c);
        if (sColor !== null) {
          totalStructurePixels++;
          // Every pixel of every object stays in foreground and renders its own pixel art
          expect(grid.isForeground(r, c)).toBe(true);
          expect(grid.resolveCellRenderColor(r, c)).toBe(sColor);
          if (r === bottomRow) {
            bottomRowStructurePixels++;
            if (sColor === '#633714') visibleTrunkPixelsAtBottom++;
            if (cabinBaseColors.has(sColor)) {
              visibleCabinBasePixelsAtBottom++;
            }
          }
        } else if (r === bottomRow && grid.getAccumulation(r, c) !== null) {
          bottomRowSnowPixels++;
          expect(grid.resolveCellRenderColor(r, c)).toBe(grid.getAccumulation(r, c));
        }
      }
    }

    expect(totalStructurePixels).toBeGreaterThan(200);
    expect(bottomRowStructurePixels).toBeGreaterThan(20);
    expect(visibleTrunkPixelsAtBottom).toBeGreaterThan(0);
    expect(visibleCabinBasePixelsAtBottom).toBeGreaterThan(0);
    // Snow still piles up around all objects along the bottom of the screen as normal
    expect(bottomRowSnowPixels).toBeGreaterThan(100);

    // Cabin door cracked open in deep snow still renders the full bottom door row & shifted doorknob
    expect(structures.triggerCabinDoor()).toMatch(/Cabin door cracked open/i);
    const doorColors = new Set<string>();
    const mockCtx = {
      fillStyle: '',
      fillRect: () => {
        doorColors.add(String(mockCtx.fillStyle));
      },
    } as unknown as CanvasRenderingContext2D;
    structures.renderStructureOverlays(mockCtx, grid, 10, {
      speedColsPerFrame: 0,
      direction: 0,
      gustIntensity: 0,
      phase: 'manual',
    });
    expect(doorColors.has('#fbbf24')).toBe(true); // Shifted golden doorknob on opening door

    // Landed presents also keep all 9 rows (including bottom row) visible above surrounding snow
    const presentGrid = new SceneGrid(8, 4, false);
    presentGrid.resize(40, 30);
    const palette = PRESENT_PALETTES[0]!;
    presentGrid.stampSprite(PRESENT_SPRITE, palette, 10, 21, {
      clearAccumulation: true,
      preserveExistingStructures: true,
    });
    fillSnowDriftsToRatio(presentGrid, 0.5, () => 0.5, pattern);
    for (let r = 21; r < 30; r++) {
      for (let c = 10; c < 19; c++) {
        const sColor = presentGrid.getStructure(r, c);
        if (sColor !== null) {
          expect(presentGrid.isForeground(r, c)).toBe(true);
          expect(presentGrid.resolveCellRenderColor(r, c)).toBe(sColor);
        }
      }
    }
  });

  it('validates both redesigned cabin styles (Classic Frontier & Steep Nordic A-Frame), 50/50 Christmas spawning, chimney smoke alignment, and tailored 3-stage door animations', () => {
    expect(CABIN_VARIANTS).toHaveLength(2);
    expect(CABIN_VARIANTS.map((v) => v.id)).toEqual(['frontier', 'aframe']);

    // 1. Sprite geometry, palette, 8-connectivity, zero baked snow, exact chimney flue & door bounds
    for (const variant of CABIN_VARIANTS) {
      const h = variant.sprite.length;
      const w = variant.sprite[0]!.length;
      // Sized ~20-25% of 16:9 (135 rows @ 8px -> 27..33 rows tall)
      expect(h).toBeGreaterThanOrEqual(27);
      expect(h).toBeLessThanOrEqual(33);
      expect(w).toBeGreaterThanOrEqual(40);
      expect(w).toBeLessThanOrEqual(52);

      for (const row of variant.sprite) {
        expect(row).toHaveLength(w);
        for (const ch of row) {
          if (ch !== '.') {
            expect(variant.colors[ch]).toBeDefined();
          }
        }
      }

      // Zero baked-in bright white snow pixels so falling snow settles naturally via surfaceLedges
      for (const hex of Object.values(variant.colors)) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        expect(r > 235 && g > 235 && b > 235).toBe(false);
      }

      // 8-connectivity from ground base row ensures zero stray floating pixels
      const visited = Array.from({ length: h }, () => new Array<boolean>(w).fill(false));
      const queue: Array<[number, number]> = [];
      for (let c = 0; c < w; c++) {
        if (variant.sprite[h - 1]![c] !== '.') {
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
              variant.sprite[nr]![nc] !== '.'
            ) {
              visited[nr]![nc] = true;
              queue.push([nr, nc]);
            }
          }
        }
      }
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          if (variant.sprite[r]![c] !== '.') {
            expect(visited[r]![c]).toBe(true);
          }
        }
      }

      // Smoke origin sits directly 1 row above the exact center of the chimney flue cap 'KKKK'
      const flueRow = variant.smokeOriginOffset.row + 1;
      const flueLeft = Math.floor(variant.smokeOriginOffset.col - 1.5);
      expect(variant.sprite[flueRow]!.slice(flueLeft, flueLeft + 4)).toBe('KKKK');

      // Door interior lies cleanly inside the 'F' wooden frame
      const { originCol, originRow, width, height } = variant.door;
      expect(variant.sprite[originRow - 1]!.slice(originCol - 1, originCol + width + 1)).toBe(
        'F'.repeat(width + 2),
      );
      for (let ry = 0; ry < height; ry++) {
        expect(variant.sprite[originRow + ry]![originCol - 1]).toBe('F');
        expect(variant.sprite[originRow + ry]![originCol + width]).toBe('F');
      }
    }

    // 2. Verify ~50/50 variant generation across ChristmasScene resets
    const scene = new ChristmasScene({
      initialSettings: DEFAULT_USER_SETTINGS,
      enableOffscreenCache: false,
    });
    try {
      scene.resize(1920, 1080);
      const counts = { frontier: 0, aframe: 0 };
      for (let i = 0; i < 160; i++) {
        if (i > 0) scene.reset();
        const placed = scene.getPlacedCabinVariant();
        expect(placed).not.toBeNull();
        counts[placed!.id]++;
      }
      expect(counts.frontier).toBeGreaterThan(45);
      expect(counts.aframe).toBeGreaterThan(45);
    } finally {
      scene.destroy();
    }

    // 3. Verify BOTH Frontier & A-Frame tailored 3-stage door animations + hearth spill + smoke
    const layout = computeDisplayLayout({
      canvasWidth: 1920,
      canvasHeight: 1080,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 1920,
      forcedScreens: 0,
    });
    const calmWind = {
      speedColsPerFrame: 0,
      direction: 0 as const,
      gustIntensity: 0,
      phase: 'manual' as const,
    };

    for (const variant of CABIN_VARIANTS) {
      const grid = new SceneGrid(8, 4, false);
      grid.resize(layout.cols, layout.rows, 1920, 1080, 8);
      const structures = new GroundStructureSystem(8, { mode: 'christmas' });
      structures.generate(grid, layout, { forcedCabinVariant: variant.id });
      expect(structures.getPlacedCabinVariant()?.id).toBe(variant.id);
      expect(structures.getSmokeOrigin()).not.toBeNull();

      fillSnowDriftsToRatio(grid, 0.5, () => 0.5);
      expect(structures.triggerCabinDoor()).toContain(variant.name);

      const drawnStage1 = new Set<string>();
      const drawnOpenRows = new Set<number>();
      const drawnOpenColors = new Set<string>();
      const makeCtx = (colors: Set<string>, rows?: Set<number>) =>
        ({
          fillStyle: '',
          fillRect: (_x: number, y: number) => {
            colors.add(String(ctxRef.fillStyle));
            rows?.add(Math.round(y / 8));
          },
        }) as unknown as CanvasRenderingContext2D;

      let ctxRef = makeCtx(drawnStage1);
      structures.renderStructureOverlays(ctxRef, grid, 1, calmWind);
      expect(drawnStage1.has('#fbbf24')).toBe(true); // Stage 1 crack brass doorknob

      // Step into full 'open' stage (after 24 opening ticks) and verify tailored door + step spill
      for (let t = 0; t < 26; t++) {
        structures.step(grid, t, t * 0.01, DEFAULT_USER_SETTINGS, calmWind);
      }
      ctxRef = makeCtx(drawnOpenColors, drawnOpenRows);
      structures.renderStructureOverlays(ctxRef, grid, 30, calmWind);
      expect(drawnOpenColors.has('#eab308')).toBe(true); // Swung-in brass doorknob
      expect(drawnOpenColors.has('#fce8a6')).toBe(true); // Bright interior threshold glow
      expect([...drawnOpenColors].some((c) => c.startsWith('rgba('))).toBe(true); // Warm porch/stair spill

      // A-Frame spills further down its 5-row front staircase (reaching bottom row `grid.rows - 1`)
      expect(drawnOpenRows.has(grid.rows - 1)).toBe(true);
      if (variant.id === 'aframe') {
        expect(drawnOpenColors.has('#e6c25c')).toBe(true); // 3-col Nordic lodge foyer fade
      } else {
        expect(drawnOpenColors.has('#6b3518')).toBe(true); // Frontier fire-lit timber door bevel
      }
    }
  });

  it('handles mixed Portrait + Landscape spanned layouts and Monitor Zones overlay cleanly', () => {
    const scene = new ChristmasScene({
      initialSettings: DEFAULT_USER_SETTINGS,
      enableOffscreenCache: false,
    });

    const mockCtx = {
      fillStyle: '#000000',
      strokeStyle: '#ffffff',
      lineWidth: 1,
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
      save: () => {},
      restore: () => {},
      fillRect: () => {},
      strokeRect: () => {},
      drawImage: () => {},
      setLineDash: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      measureText: () => ({ width: 120 }),
      fillText: () => {},
    } as unknown as CanvasRenderingContext2D;

    try {
      scene.resize(3000, 1920, { windowScreenX: -1080, primaryScreenWidth: 1920 });
      const layout = scene.getDisplayLayout();
      expect(layout.zones).toHaveLength(2);
      expect(layout.bezelCols).toEqual([135]);

      expect(scene.toggleMonitorZones()).toBe(true);
      expect(scene.getDiagnostics().activeBadges).toContain('Zones');

      for (let i = 0; i < 40; i++) scene.step();
      expect(() => scene.render(mockCtx)).not.toThrow();
    } finally {
      scene.destroy();
    }
  });
});

describe('Snow drift peeking animals', () => {
  it('defines 10 validated winter/Christmas animal species (including the 19x14 Santa Crocodile) across all 5 animation frames', () => {
    expect(DRIFT_ANIMAL_SPECIES).toHaveLength(10);

    const ids = new Set(DRIFT_ANIMAL_SPECIES.map((s) => s.id));
    for (const required of ['bunny', 'fox', 'squirrel', 'robin', 'reindeer', 'crocodile'] as const) {
      expect(ids.has(required)).toBe(true);
    }

    const frameKeys = ['idle', 'twitch', 'waggleL', 'waggleR', 'blink'] as const;
    for (const species of DRIFT_ANIMAL_SPECIES) {
      const expectedWidth = species.id === 'crocodile' ? 19 : DRIFT_ANIMAL_WIDTH;
      expect(getDriftAnimalWidth(species)).toBe(expectedWidth);
      expect(expectedWidth).toBeLessThanOrEqual(DRIFT_ANIMAL_MAX_WIDTH);

      for (const fk of frameKeys) {
        const matrix = species.frames[fk];
        expect(matrix).toHaveLength(DRIFT_ANIMAL_HEIGHT);
        for (const row of matrix) {
          expect(row).toHaveLength(expectedWidth);
          for (const ch of row) {
            if (ch !== '.') {
              expect(species.palette[ch]).toBeDefined();
            }
          }
        }
      }
    }

    // Expressive animation script cycles through idle, twitch, waggleL, waggleR, and blink
    const visitedFrames = new Set<string>();
    for (let f = 0; f < 260; f++) {
      visitedFrames.add(pickDriftAnimalFrame(f));
    }
    for (const fk of frameKeys) {
      expect(visitedFrames.has(fk)).toBe(true);
    }
  });

  it('only spawns along visible snow-covered drift lines, spreads across the whole screen at high fill, and respects bezels & structures', () => {
    let state = 54321;
    const rng = (): number => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    };
    const pattern = createSnowDriftPattern(rng);
    const grid = new SceneGrid(8, 4, false);
    grid.resize(240, 135);

    // 0% snow: no drift lines are visible yet -> zero spawn spots
    expect(findVisibleDriftAnimalSpots(grid, pattern)).toHaveLength(0);

    // 35% snow: drift lines appear in the lower snowpack only
    fillSnowDriftsToRatio(grid, 0.35, () => 0.5, pattern);
    const lowSpots = findVisibleDriftAnimalSpots(grid, pattern);
    expect(lowSpots.length).toBeGreaterThan(5);
    expect(lowSpots.every((s) => s.anchorCrestRow > Math.floor(grid.rows * 0.55))).toBe(true);

    // 80% snow (mostly filled): drift lines span across both lower and upper halves of the screen
    fillSnowDriftsToRatio(grid, 0.8, () => 0.5, pattern);
    const highSpots = findVisibleDriftAnimalSpots(grid, pattern);
    expect(highSpots.length).toBeGreaterThan(lowSpots.length);
    expect(highSpots.some((s) => s.anchorCrestRow < Math.floor(grid.rows * 0.45))).toBe(true);
    expect(highSpots.some((s) => s.anchorCrestRow > Math.floor(grid.rows * 0.65))).toBe(true);

    // Foreground structure clearance: stamping a foreground block over a spot invalidates it
    const sampleSpot = highSpots[Math.floor(highSpots.length / 2)]!;
    expect(isValidDriftAnimalSpot(grid, pattern, sampleSpot.layerIdx, sampleSpot.centerCol)).toBe(
      true,
    );
    grid.setStructureCell(sampleSpot.anchorCrestRow - 4, sampleSpot.centerCol, '#4b6e2a', true);
    expect(isValidDriftAnimalSpot(grid, pattern, sampleSpot.layerIdx, sampleSpot.centerCol)).toBe(
      false,
    );

    // Multi-monitor bezel seam safety
    const dualLayout = computeDisplayLayout({
      canvasWidth: 1920,
      canvasHeight: 1080,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 960,
      forcedScreens: 2,
    });
    expect(dualLayout.bezelCols).toEqual([120]);
    const bezelSafeSpots = findVisibleDriftAnimalSpots(grid, pattern, dualLayout);
    expect(bezelSafeSpots.length).toBeGreaterThan(0);
    expect(bezelSafeSpots.every((s) => Math.abs(s.centerCol - 120) > 7)).toBe(true);

    // Wide 19x14 Santa Crocodile also respects bezel seams with wider half-width margin
    const crocBezelSafeSpots = findVisibleDriftAnimalSpots(grid, pattern, dualLayout, undefined, 0, 19);
    expect(crocBezelSafeSpots.length).toBeGreaterThan(0);
    expect(crocBezelSafeSpots.every((s) => Math.abs(s.centerCol - 120) > 9)).toBe(true);
  });

  it('caps simultaneous peeking animals at 2, animates full pop-up/idle/pop-down lifecycle, and renders cleanly', () => {
    let state = 7777;
    const rng = (): number => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    };
    const pattern = createSnowDriftPattern(rng);
    const grid = new SceneGrid(8, 4, false);
    grid.resize(240, 135);

    const system = new DriftAnimalSystem(8);

    // Before snow builds up, trigger politely declines
    expect(system.triggerNow(grid, pattern)).toMatch(/No visible snow drift/i);
    expect(system.getActiveCount()).toBe(0);

    // Fill snow so drift lines are visible across the screen
    fillSnowDriftsToRatio(grid, 0.8, () => 0.5, pattern);

    // Trigger 3 times in a row -> hard cap of 2 active animals at once
    expect(system.triggerNow(grid, pattern, undefined, 'bunny', rng)).toMatch(/Snow Bunny/);
    expect(system.getActiveCount()).toBe(1);
    expect(system.triggerNow(grid, pattern, undefined, 'fox', rng)).toMatch(/Red Fox/);
    expect(system.getActiveCount()).toBe(2);
    expect(system.triggerNow(grid, pattern, undefined, 'reindeer', rng)).toMatch(/Baby Reindeer/);
    expect(system.getActiveCount()).toBe(2);

    // Advance into full peeking stay phase and verify distinct fox/reindeer palette colors render
    for (let i = 0; i < 40; i++) system.step(grid, pattern, undefined, rng);
    const drawnColors = new Set<string>();
    const mockCtx = {
      fillStyle: '',
      fillRect: () => {
        drawnColors.add(String(mockCtx.fillStyle));
      },
    } as unknown as CanvasRenderingContext2D;
    system.render(mockCtx, grid);
    expect(drawnColors.has('#1e293b')).toBe(true); // Crisp animal outline
    expect(drawnColors.has('#ea580c')).toBe(true); // Red Fox russet fur
    expect(drawnColors.has('#a16236')).toBe(true); // Baby Reindeer fawn fur

    // Step through the rest of their stay & pop-down until both duck cleanly back behind the drifts
    for (let i = 0; i < 360; i++) system.step(grid, pattern, undefined, rng);
    expect(system.getActiveCount()).toBe(0);

    // Spontaneous ~30-second ambient cadence: over 2.5 simulated minutes, animals pop up multiple times & never exceed 2
    let sawSpontaneous = false;
    let peakCount = 0;
    for (let tick = 0; tick < 9000; tick++) {
      system.step(grid, pattern, undefined, rng);
      const count = system.getActiveCount();
      if (count > 0) sawSpontaneous = true;
      if (count > peakCount) peakCount = count;
    }
    expect(sawSpontaneous).toBe(true);
    expect(peakCount).toBeLessThanOrEqual(2);
  });

  it('integrates triggerDriftAnimal and active telemetry badges into ChristmasScene', () => {
    const scene = new ChristmasScene({
      initialSettings: DEFAULT_USER_SETTINGS,
      enableOffscreenCache: false,
    });

    try {
      scene.resize(1920, 1080);

      // Empty snow: gracefully reports no visible drifts yet
      expect(scene.triggerDriftAnimal()).toMatch(/No visible snow drift/i);

      // Fill snow to 75% and trigger 2 animals (including Santa Crocodile) -> reflected in diagnostics badges
      scene.fillSnowTo(0.75);
      expect(scene.triggerDriftAnimal('crocodile')).toMatch(/Santa Crocodile/);
      expect(scene.getDiagnostics().activeBadges).toContain('Santa Crocodile');

      expect(scene.triggerDriftAnimal('polarBear')).toMatch(/Polar Bear Cub/);
      expect(scene.getDiagnostics().activeBadges).toContain('2 Animals');

      // Render across pop-up + snapping jaw frames and verify crocodile green, Santa hat red & open mouth pink render
      const drawnColors = new Set<string>();
      const mockCtx = {
        fillStyle: '#000000',
        fillRect: () => {
          drawnColors.add(String(mockCtx.fillStyle));
        },
        drawImage: () => {},
      } as unknown as CanvasRenderingContext2D;
      for (let i = 0; i < 85; i++) {
        scene.step();
        scene.render(mockCtx);
      }
      expect(drawnColors.has('#22c55e')).toBe(true); // Santa Crocodile emerald green
      expect(drawnColors.has('#dc2626')).toBe(true); // Santa hat crimson red
      expect(drawnColors.has('#9f1239')).toBe(true); // Snapping open mouth interior

      for (let i = 0; i < 360; i++) scene.step();
      expect(scene.getDiagnostics().activeBadges).not.toContain('2 Animals');
      expect(scene.getDiagnostics().activeBadges).not.toContain('Santa Crocodile');
    } finally {
      scene.destroy();
    }
  });

  it('keeps every animal pixel (including the 19x14 Santa Crocodile) strictly behind snow drift grey lines with no steep-slope clipping', () => {
    let state = 314159;
    const rng = (): number => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    };
    const pattern = createSnowDriftPattern(rng);
    const grid = new SceneGrid(8, 4, false);
    grid.resize(240, 135);
    fillSnowDriftsToRatio(grid, 0.8, rng, pattern);

    // Every valid Santa Crocodile spot must stay within the gentle slope cap across its full 19-col width
    const crocSpots = findVisibleDriftAnimalSpots(grid, pattern, undefined, undefined, 0, 19);
    expect(crocSpots.length).toBeGreaterThan(20);
    for (const spot of crocSpots) {
      let minClip = Infinity;
      let maxClip = -Infinity;
      for (let dc = -9; dc <= 9; dc++) {
        const clipR = evaluateForegroundDriftClipRow(
          pattern,
          spot.layerIdx,
          spot.centerCol + dc,
          grid.rows,
        );
        if (clipR < minClip) minClip = clipR;
        if (clipR > maxClip) maxClip = clipR;
      }
      expect(maxClip - minClip).toBeLessThanOrEqual(DRIFT_ANIMAL_MAX_CLIP_SPAN);
    }

    // Verify rendered pixels across ALL 10 species (starting with Santa Crocodile) across full pop-up/stay/pop-down
    const system = new DriftAnimalSystem(8);
    const greyDriftShades = new Set<string>([
      SNOW_DRIFT_SHADES.soft,
      SNOW_DRIFT_SHADES.shadow,
      SNOW_DRIFT_SHADES.crease,
    ]);

    for (const species of DRIFT_ANIMAL_SPECIES) {
      system.resetCycle();
      expect(system.triggerNow(grid, pattern, undefined, species.id, rng)).toContain(species.name);
      const spot = system.getActiveSpots()[0]!;
      expect(spot).toBeDefined();

      let totalDrawnPixels = 0;
      const drawnCells: { r: number; c: number }[] = [];
      const mockCtx = {
        fillStyle: '',
        fillRect: (x: number, y: number) => {
          drawnCells.push({ r: Math.round(y / 8), c: Math.round(x / 8) });
        },
      } as unknown as CanvasRenderingContext2D;

      for (let tick = 0; tick < 360; tick++) {
        drawnCells.length = 0;
        system.render(mockCtx, grid);
        totalDrawnPixels += drawnCells.length;

        for (let i = 0; i < drawnCells.length; i++) {
          const cell = drawnCells[i]!;
          const clipRow = evaluateForegroundDriftClipRow(pattern, spot.layerIdx, cell.c, grid.rows);
          const crestCeil = Math.ceil(
            grid.rows - 1 - evaluateForegroundCrestYAt(pattern, spot.layerIdx, cell.c),
          );
          // Strictly behind both the foreground snowbank crest AND every visible grey drift line pixel
          if (cell.r >= clipRow) {
            expect(cell.r).toBeLessThan(clipRow);
          }
          if (cell.r >= crestCeil - 1) {
            expect(cell.r).toBeLessThan(crestCeil - 1);
          }

          // Double-check directly against the rendered snow drift shade when cell lies within the foreground shadow band
          if (cell.r >= crestCeil - 4) {
            const snowColor = grid.getAccumulation(cell.r, cell.c);
            if (snowColor && greyDriftShades.has(snowColor)) {
              // Only background layers (> layerIdx) or random open-snow grain may exist above clipRow
              const fgDist =
                grid.rows - 1 - cell.r - evaluateForegroundCrestYAt(pattern, spot.layerIdx, cell.c);
              if (fgDist <= 1.0) {
                expect(fgDist).toBeGreaterThan(1.0);
              }
            }
          }
        }

        system.step(grid, pattern, undefined, rng);
        if (system.getActiveCount() === 0) break;
      }

      expect(totalDrawnPixels).toBeGreaterThan(500);
    }
  });
});

describe('Yeti Midnight RPG speech bubble & 100-line festive catalog', () => {
  it('provides 100 unique lines (40 jokes + 20 SkiFree references + 40 lyrics) with 100% pixel font coverage & compact wrapping', () => {
    expect(YETI_SPEECH_LINES).toHaveLength(100);

    const jokes = YETI_SPEECH_LINES.filter((e) => e.kind === 'joke');
    const skifree = YETI_SPEECH_LINES.filter((e) => e.kind === 'skifree');
    const lyrics = YETI_SPEECH_LINES.filter((e) => e.kind === 'lyric');
    expect(jokes).toHaveLength(40);
    expect(skifree).toHaveLength(20);
    expect(lyrics).toHaveLength(40);

    const ids = new Set<string>();
    for (const entry of YETI_SPEECH_LINES) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(entry.setup.trim().length).toBeGreaterThan(0);

      if (entry.kind === 'joke' || entry.kind === 'skifree') {
        expect(entry.punchline?.trim().length).toBeGreaterThan(0);
      }

      // Every character in setup & punchline must exist in PIXEL_FONT_4X6 so nothing drops out
      const combined = `${entry.setup}${entry.punchline ?? ''}`;
      for (const ch of combined) {
        expect(PIXEL_FONT_4X6.glyphs[ch]).toBeDefined();
      }

      // Every entry must wrap cleanly inside a compact Midnight RPG bubble with no orphan music note
      const placement = computeSpeechBubblePlacement({
        setup: entry.setup,
        punchline: entry.punchline,
        isLyric: entry.kind === 'lyric',
        showPunchline: true,
        pixelSize: 8,
        speakerAnchorX: 160,
        speakerHeadTopY: 640,
        side: 'left',
        viewportWidth: 1920,
      });
      expect(placement.lines.length).toBeLessThanOrEqual(entry.kind === 'lyric' ? 2 : 3);
      expect(placement.boxH).toBeLessThanOrEqual(27 * 8);
      for (const line of placement.lines) {
        expect(line.text).not.toBe('♪');
      }
    }

    // Verify user-requested highlights are included
    expect(jokes.some((j) => j.setup.includes('3 gardens') && j.punchline?.includes('ho, ho, ho'))).toBe(true);
    expect(skifree.some((s) => s.setup.includes('Seen any skiers') && s.punchline?.includes('Asking for a friend'))).toBe(true);
    expect(skifree.some((s) => s.setup.includes('F key'))).toBe(true);
    expect(lyrics.some((l) => l.setup.includes('weather outside is frightful'))).toBe(true);
    expect(lyrics.some((l) => l.setup.includes('In dulci jubilo'))).toBe(true);
  });

  it('cycles through all 100 lines without repeating before reshuffling or across reshuffle boundaries', () => {
    let state = 20261222;
    const rng = (): number => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    };

    const deck = new YetiSpeechDeck();
    const firstPass = new Set<string>();
    let lastId = '';
    for (let i = 0; i < 100; i++) {
      const next = deck.next(rng);
      expect(firstPass.has(next.id)).toBe(false);
      firstPass.add(next.id);
      lastId = next.id;
    }
    expect(firstPass.size).toBe(100);

    // First draw of the second pass must never immediately repeat the last draw of the first pass
    const secondPassFirst = deck.next(rng);
    expect(secondPassFirst.id).not.toBe(lastId);
  });

  it('keeps Midnight RPG bubble dimensions compact, bezel-safe, and constant across punchline reveal', () => {
    const dualLayout = computeDisplayLayout({
      canvasWidth: 3840,
      canvasHeight: 1080,
      pixelSize: 8,
      windowScreenX: 0,
      primaryScreenWidth: 1920,
      forcedScreens: 2,
    });

    const beforeReveal = computeSpeechBubblePlacement({
      setup: 'Why does Santa have 3 gardens?',
      punchline: 'So he can ho, ho, ho!',
      isLyric: false,
      showPunchline: false,
      pixelSize: 8,
      speakerAnchorX: 160,
      speakerHeadTopY: 640,
      side: 'left',
      viewportWidth: 3840,
      layout: dualLayout,
    });

    const afterReveal = computeSpeechBubblePlacement({
      setup: 'Why does Santa have 3 gardens?',
      punchline: 'So he can ho, ho, ho!',
      isLyric: false,
      showPunchline: true,
      pixelSize: 8,
      speakerAnchorX: 160,
      speakerHeadTopY: 640,
      side: 'left',
      viewportWidth: 3840,
      layout: dualLayout,
    });

    // Uses native 1:1 scene pixel scale and exact pixel-grid alignment
    expect(beforeReveal.dot).toBe(8);
    expect(beforeReveal.boxX % 8).toBe(0);
    expect(beforeReveal.boxY % 8).toBe(0);
    expect(beforeReveal.boxW % 8).toBe(0);
    expect(beforeReveal.boxH % 8).toBe(0);

    // Box geometry is pre-sized identically before & after punchline reveal (zero jump!)
    expect(beforeReveal.boxW).toBe(afterReveal.boxW);
    expect(beforeReveal.boxH).toBe(afterReveal.boxH);
    expect(beforeReveal.boxX).toBe(afterReveal.boxX);
    expect(beforeReveal.boxY).toBe(afterReveal.boxY);
    expect(beforeReveal.boxW).toBeLessThanOrEqual(100 * 8);
    expect(beforeReveal.boxH).toBeLessThanOrEqual(32 * 8);
    // Stays completely inside left monitor zone (never crosses bezel at x = 1920)
    expect(beforeReveal.boxX + beforeReveal.boxW).toBeLessThan(1920);

    // Right-side Yeti stays inside the right monitor zone and mirrors tail right
    const rightSide = computeSpeechBubblePlacement({
      setup: '♪ In dulci jubilo! ♪',
      isLyric: true,
      showPunchline: true,
      pixelSize: 8,
      speakerAnchorX: 3680,
      speakerHeadTopY: 640,
      side: 'right',
      viewportWidth: 3840,
      layout: dualLayout,
    });
    expect(rightSide.tailSide).toBe('right');
    expect(rightSide.dot).toBe(8);
    expect(rightSide.boxX).toBeGreaterThan(1920);
    expect(rightSide.boxX + rightSide.boxW).toBeLessThanOrEqual(3832);

    // Renders Option B Midnight RPG colors cleanly
    const colors = new Set<string>();
    const mockCtx = {
      fillStyle: '',
      globalAlpha: 1,
      fillRect: () => {
        colors.add(String(mockCtx.fillStyle));
      },
    } as unknown as CanvasRenderingContext2D;
    renderMidnightRpgSpeechBubble(mockCtx, afterReveal, 1);
    expect(colors.has(MIDNIGHT_RPG_BUBBLE_THEME.outerBorder)).toBe(true);
    expect(colors.has(MIDNIGHT_RPG_BUBBLE_THEME.frostBorder)).toBe(true);
    expect(colors.has(MIDNIGHT_RPG_BUBBLE_THEME.cornerHighlight)).toBe(true);
    expect(colors.has(MIDNIGHT_RPG_BUBBLE_THEME.primaryText)).toBe(true);
    expect(colors.has(MIDNIGHT_RPG_BUBBLE_THEME.punchlineText)).toBe(true);
  });

  it('shows the Midnight RPG speech bubble while the Yeti pauses, cycles lines on repeat trigger, and clears on exit', () => {
    const scene = new ChristmasScene({
      initialSettings: DEFAULT_USER_SETTINGS,
      enableOffscreenCache: false,
    });

    try {
      scene.resize(1920, 1080);
      expect(scene.triggerYeti()).toMatch(/Yeti walking in/);

      const initialSpeech = scene.getYetiSpeechState();
      expect(initialSpeech).not.toBeNull();
      // Bubble stays hidden while Yeti is still walking onto the screen
      expect(initialSpeech!.visible).toBe(false);

      // Step until Yeti enters its pausing phase and speech bubble fades in
      let becameVisible = false;
      for (let i = 0; i < 320; i++) {
        scene.step();
        const st = scene.getYetiSpeechState();
        if (st && st.visible && st.alpha >= 0.9) {
          becameVisible = true;
          break;
        }
      }
      expect(becameVisible).toBe(true);

      // Verify render() draws Midnight RPG border & text onto canvas
      const drawnColors = new Set<string>();
      const mockCtx = {
        fillStyle: '#000000',
        globalAlpha: 1,
        fillRect: () => {
          drawnColors.add(String(mockCtx.fillStyle));
        },
        drawImage: () => {},
      } as unknown as CanvasRenderingContext2D;
      scene.render(mockCtx);
      expect(drawnColors.has(MIDNIGHT_RPG_BUBBLE_THEME.frostBorder)).toBe(true);
      expect(drawnColors.has(MIDNIGHT_RPG_BUBBLE_THEME.cornerHighlight)).toBe(true);

      // Triggering Yeti while already active cycles immediately to a different joke/lyric
      const prevId = scene.getYetiSpeechState()!.entry.id;
      expect(scene.triggerYeti()).toMatch(/Yeti next (joke|SkiFree quip|lyric) queued/);
      const nextSpeech = scene.getYetiSpeechState()!;
      expect(nextSpeech.entry.id).not.toBe(prevId);

      // Advance past punchline delay -> punchline (or lyric) is fully visible
      for (let i = 0; i < SCENE_TUNING.yeti.punchlineDelayFrames + 15; i++) {
        scene.step();
      }
      expect(scene.getYetiSpeechState()?.punchlineVisible).toBe(true);

      // Step through remainder of pause & walk-out until Yeti exits cleanly
      for (let i = 0; i < 650; i++) {
        scene.step();
      }
      expect(scene.getYetiSpeechState()).toBeNull();
      expect(scene.getDiagnostics().activeBadges).not.toContain('Yeti');
    } finally {
      scene.destroy();
    }
  });

  it('renders Santa and falling presents behind the Yeti and Yeti speech bubble when they cross', () => {
    const scene = new ChristmasScene({
      initialSettings: DEFAULT_USER_SETTINGS,
      enableOffscreenCache: false,
    });

    const callOrder: string[] = [];
    const origRenderSanta = CharacterSystem.prototype.renderSantaAndPresents;
    const origRenderYeti = CharacterSystem.prototype.renderYeti;
    const santaWrap = vi
      .spyOn(CharacterSystem.prototype, 'renderSantaAndPresents')
      .mockImplementation(function (this: CharacterSystem, ctx, twinkleTime) {
        callOrder.push('santaAndPresents');
        return origRenderSanta.call(this, ctx, twinkleTime);
      });
    const yetiWrap = vi
      .spyOn(CharacterSystem.prototype, 'renderYeti')
      .mockImplementation(function (this: CharacterSystem, ctx, cols, rows, twinkleTime, layout) {
        callOrder.push('yetiAndSpeechBubble');
        return origRenderYeti.call(this, ctx, cols, rows, twinkleTime, layout);
      });

    try {
      scene.resize(1920, 1080);
      scene.triggerYeti();

      // Advance until Yeti is pausing with visible Midnight RPG speech bubble
      for (let i = 0; i < 320; i++) {
        scene.step();
        const st = scene.getYetiSpeechState();
        if (st && st.visible && st.alpha >= 0.9) break;
      }
      expect(scene.getYetiSpeechState()?.visible).toBe(true);

      // Launch Santa + aimed shooting star so both Santa AND falling presents are active at once
      scene.triggerSantaStarEasterEgg();
      for (let i = 0; i < 55; i++) scene.step();

      callOrder.length = 0;
      const drawEvents: string[] = [];
      const mockCtx = {
        fillStyle: '#000000',
        globalAlpha: 1,
        fillRect: () => {
          if (mockCtx.fillStyle === MIDNIGHT_RPG_BUBBLE_THEME.frostBorder) {
            drawEvents.push('yetiBubbleBorder');
          }
        },
        drawImage: () => {
          drawEvents.push('drawImage');
        },
      } as unknown as CanvasRenderingContext2D;

      scene.render(mockCtx);

      // Santa & presents render strictly before Yeti & Yeti's speech bubble
      expect(callOrder).toEqual(['santaAndPresents', 'yetiAndSpeechBubble']);
      expect(drawEvents).toContain('yetiBubbleBorder');
    } finally {
      santaWrap.mockRestore();
      yetiWrap.mockRestore();
      scene.destroy();
    }
  });
});

describe('Starry sky horizon and mountain occlusion', () => {
  it('fills every mountain interior row (including bottom rows) with #000000 and widens occlusion monotonically below the mountain', () => {
    const spec: DistantMountainSpec = {
      style: 'twin-peak',
      apexCol: 100,
      apexRow: 24,
      heightRows: 36,
      leftSlope: 1.2,
      rightSlope: 1.3,
      snowlineFrac: 0.32,
      secondaryPeakOffset: 16,
      secondaryPeakDrop: 8,
      crestHalfWidth: 0,
      snowNoiseSeed: 12.5,
      moonlitSide: -1,
      hasDwarvenDoor: false,
    };

    const pixels = rasterizeMountain(spec, 240, 135);
    const byRow = new Map<number, Set<number>>();
    for (const px of pixels) {
      const set = byRow.get(px.r) ?? new Set<number>();
      set.add(px.c);
      byRow.set(px.r, set);
    }

    // Every single row including the bottom two rows (h - 2, h - 1) must be solid with zero interior holes
    for (let dy = 0; dy < spec.heightRows; dy++) {
      const r = spec.apexRow + dy;
      const span = getMountainColumnSpanAtRow(spec, r);
      expect(span).not.toBeNull();
      const rowCols = byRow.get(r);
      expect(rowCols).toBeDefined();
      for (let c = span!.leftCol; c <= span!.rightCol; c++) {
        expect(rowCols!.has(c)).toBe(true);
      }
    }

    // Above apex: not occluded
    expect(getMountainColumnSpanAtRow(spec, spec.apexRow - 1)).toBeNull();

    // Below visible mountain bottom: slopes continue widening monotonically downward
    const baseSpan = getMountainColumnSpanAtRow(spec, spec.apexRow + spec.heightRows - 1)!;
    let prevLeft = baseSpan.leftCol;
    let prevRight = baseSpan.rightCol;
    for (let extra = 1; extra <= 25; extra++) {
      const span = getMountainColumnSpanAtRow(spec, spec.apexRow + spec.heightRows - 1 + extra)!;
      expect(span.leftCol).toBeLessThanOrEqual(prevLeft);
      expect(span.rightCol).toBeGreaterThanOrEqual(prevRight);
      prevLeft = span.leftCol;
      prevRight = span.rightCol;
    }

    const mask = createMountainOcclusionMask([spec]);
    // Above peak is clear; inside mountain and below its base are strictly occluded
    expect(mask.isOccluded(spec.apexCol, spec.apexRow - 1)).toBe(false);
    expect(mask.isOccluded(spec.apexCol, spec.apexRow + 15)).toBe(true);
    expect(mask.isOccluded(spec.apexCol, spec.apexRow + spec.heightRows - 1)).toBe(true);
    expect(mask.isOccluded(spec.apexCol, spec.apexRow + spec.heightRows + 12)).toBe(true);
    expect(mask.isOccluded(baseSpan.leftCol - 1, spec.apexRow + spec.heightRows + 4)).toBe(true);
    expect(mask.isOccluded(baseSpan.rightCol + 1, spec.apexRow + spec.heightRows + 4)).toBe(true);
  });

  it('keeps all cross stars and small stars strictly in the upper half of the screen and never on, inside, or below any mountain', () => {
    const viewports = [
      { w: 1920, h: 1080, pixelSize: 8, forcedScreens: 0 },
      { w: 3840, h: 1080, pixelSize: 8, forcedScreens: 2 },
      { w: 3840, h: 2160, pixelSize: 12, forcedScreens: 0 },
      { w: 3000, h: 1920, pixelSize: 8, forcedScreens: 0, screenX: -1080, primaryW: 1920 },
      { w: 152, h: 112, pixelSize: 8, forcedScreens: 0 },
    ] as const;

    for (const vp of viewports) {
      const layout = computeDisplayLayout({
        canvasWidth: vp.w,
        canvasHeight: vp.h,
        pixelSize: vp.pixelSize,
        windowScreenX: 'screenX' in vp ? vp.screenX : 0,
        primaryScreenWidth: 'primaryW' in vp ? vp.primaryW : 1920,
        forcedScreens: vp.forcedScreens,
      });

      const halfRowLimit = Math.floor(layout.rows * 0.5);
      const sky = new SkySystem(vp.pixelSize, null);

      for (let trial = 0; trial < 25; trial++) {
        sky.generateStars(layout);
        const mountains = sky.getMountainSpecs();
        const mask = createMountainOcclusionMask(mountains);
        const crossStars = sky.getCrossStars();
        const smallStars = sky.getSmallStars();

        for (const st of crossStars) {
          // Entire 5-pixel cross stays strictly in the upper half of the screen
          expect(st.r + 1).toBeLessThan(halfRowLimit);
          // None of the 5 cross pixels may fall on, inside, or below any mountain
          const footprint = [
            [st.c, st.r],
            [st.c - 1, st.r],
            [st.c + 1, st.r],
            [st.c, st.r - 1],
            [st.c, st.r + 1],
          ] as const;
          for (const [fc, fr] of footprint) {
            expect(mask.isOccluded(fc, fr, 0, 0)).toBe(false);
          }
        }

        for (const ps of smallStars) {
          // Strictly in the upper half of the screen
          expect(ps.r).toBeGreaterThanOrEqual(1);
          expect(ps.r).toBeLessThan(halfRowLimit);
          // Never on a mountain edge, inside a mountain's sides, or below a mountain
          expect(mask.isOccluded(ps.c, ps.r, 0, 0)).toBe(false);
        }
      }
    }
  });
});

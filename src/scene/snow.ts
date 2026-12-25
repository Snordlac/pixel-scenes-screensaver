import { clamp, hash2D, randomInt } from '../engine/math.ts';
import type { MultiScreenManager } from '../engine/multiScreen.ts';
import type { SceneGrid } from '../engine/sceneGrid.ts';
import type { ParticleTransferPayload } from '../engine/types.ts';
import type { EffectiveWindState } from '../engine/weather.ts';
import type { SantaWakeInfo } from './characters.ts';
import { ENGINE_SETTINGS, SCENE_TUNING, type ChristmasUserSettings } from './config.ts';
import {
  createSnowDriftPattern,
  ensureSnowDriftCache,
  sampleSnowDriftColor,
  type SnowDriftPattern,
} from './snowDrifts.ts';
import { SNOW_COLORS } from './sprites.ts';

const SPARKLE_OVERLAY_COLORS: readonly string[] = [
  '#eaf4fc', // 0: bright ice glint
  '#fffce8', // 1: bright warm glint
  '#f3f9fe', // 2: soft ice glint
  '#fffef5', // 3: soft warm glint
  '#ffffff', // 4: pure top-crust sheen
];

interface PixelFlake {
  col: number;
  x: number;
  y: number;
  fractionalY: number;
  baseSpeed: number;
  buoyancy: number;
  vx: number;
  targetVx: number;
  flutterTimer: number;
  columnAccumulator: number;
  wakeShiftRemaining: number;
  lastStirredFlight: number;
  colorIdx: number;
  colorHex: string;
  canMoonSparkle: boolean;
  ignoreTree: boolean;
}

/**
 * Pure snow-settling algorithm with diagonal slope rolling for realistic snowdrifts.
 * When `driftPattern` is provided, settled cells take cohesive 3D snowdrift ridge & diagonal
 * contour shading (with a crisp sunlit top crust that reveals subsurface contours as snow buries it).
 * Returns true if the full-screen reset coverage threshold was reached.
 */
export function settleSnowPixel(
  grid: SceneGrid,
  startR: number,
  startC: number,
  ignoreTree: boolean,
  colorHex: string,
  rng: () => number = Math.random,
  windDriftCols = 0,
  driftPattern?: SnowDriftPattern,
): boolean {
  let sr = startR;
  let sc = startC;
  let bypassTree = ignoreTree;

  if (
    !bypassTree &&
    sr + 1 < grid.rows &&
    grid.isSurfaceLedge(sr + 1, sc) &&
    grid.getAccumulation(sr, sc) !== null
  ) {
    bypassTree = true;
  }

  // Gentle downwind slope sculpting during breezes & blizzards (exact 50/50 when calm)
  const rollLeftChance = clamp(0.5 - windDriftCols * 0.22, 0.26, 0.74);

  for (let step = 0; step < 30; step++) {
    while (sr + 1 < grid.rows && !grid.isSolidSurface(sr + 1, sc, bypassTree)) {
      sr++;
    }
    if (sr < 0) return false;

    if (
      !bypassTree &&
      sr + 1 < grid.rows &&
      grid.isSurfaceLedge(sr + 1, sc) &&
      grid.getAccumulation(sr, sc) === null
    ) {
      break;
    }

    const canLeft = sc > 0 && !grid.isSolidSurface(sr + 1, sc - 1, bypassTree);
    const canRight = sc < grid.cols - 1 && !grid.isSolidSurface(sr + 1, sc + 1, bypassTree);

    if (canLeft && canRight) {
      sc += rng() < rollLeftChance ? -1 : 1;
      sr++;
    } else if (canLeft) {
      sc--;
      sr++;
    } else if (canRight) {
      sc++;
      sr++;
    } else {
      break;
    }
  }

  if (grid.inBounds(sr, sc)) {
    if (driftPattern) {
      const above1 = sr > 0 && grid.getAccumulation(sr - 1, sc) !== null;
      const above2 = above1 && sr > 1 && grid.getAccumulation(sr - 2, sc) !== null;
      const cellDepth = above2 ? 2 : above1 ? 1 : 0;

      grid.setAccumulationCell(
        sr,
        sc,
        sampleSnowDriftColor(driftPattern, sr, sc, grid.rows, cellDepth),
      );

      // Reveal sculpted interior drift contours on up to 2 contiguous snow cells newly buried beneath
      for (let offset = 1; offset <= 2; offset++) {
        const belowR = sr + offset;
        if (belowR >= grid.rows || grid.getAccumulation(belowR, sc) === null) break;
        grid.setAccumulationCell(
          belowR,
          sc,
          sampleSnowDriftColor(driftPattern, belowR, sc, grid.rows, cellDepth + offset),
        );
      }
    } else {
      grid.setAccumulationCell(sr, sc, colorHex);
    }

    if (sr <= grid.resetThresholdRow) {
      return grid.isResetThresholdReached(ENGINE_SETTINGS.snowResetCoverageRatio);
    }
  }

  return false;
}

/**
 * Instantly populates realistic undulating snowdrifts up to `targetRatio` of screen height
 * plus a delicate 1-pixel dusting on exposed tree/cabin ledges (used by Dev Preview controls).
 * Clamps below `resetThresholdRow` so filling to e.g. 80% lets you watch the natural reset trigger.
 */
export function fillSnowDriftsToRatio(
  grid: SceneGrid,
  targetRatio: number,
  rng: () => number = Math.random,
  driftPattern?: SnowDriftPattern,
): void {
  const safeRatio = clamp(targetRatio, 0.05, 0.88);
  const minSurfaceRow = grid.resetThresholdRow + 2;
  const maxDepthRows = Math.max(1, grid.rows - minSurfaceRow);
  const baseDepth = Math.round(grid.rows * safeRatio);
  const phase1 = rng() * Math.PI * 2;
  const phase2 = rng() * Math.PI * 2;
  const pattern = driftPattern ?? createSnowDriftPattern(rng);
  ensureSnowDriftCache(pattern, grid.cols);

  for (let c = 0; c < grid.cols; c++) {
    const wave =
      Math.sin(c * 0.055 + phase1) * 2.2 +
      Math.cos(c * 0.13 + phase2) * 1.1;
    const colDepth = clamp(Math.round(baseDepth + wave), 1, maxDepthRows);
    const surfaceRow = grid.rows - colDepth;

    for (let r = grid.rows - 1; r >= surfaceRow; r--) {
      const surfaceDepth = r - surfaceRow;
      grid.setAccumulationCell(
        r,
        c,
        sampleSnowDriftColor(pattern, r, c, grid.rows, surfaceDepth),
      );
    }
  }

  // Also sprinkle authentic 1-pixel snow dusting on exposed upward-facing ledges above the drift
  for (let r = 1; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      if (
        grid.isSurfaceLedge(r, c) &&
        grid.getAccumulation(r - 1, c) === null &&
        rng() < 0.75
      ) {
        grid.setAccumulationCell(r - 1, c, sampleSnowDriftColor(pattern, r - 1, c, grid.rows, 0));
      }
    }
  }
}

/**
 * Manages the falling snowflake pool, directional wind / blizzard physics,
 * Santa slipstream wake, multi-screen handoff, color-batched rendering, and
 * narrow-beam moonlight sparkle glints on settled snow.
 */
export class SnowSystem {
  private pixelSize: number;
  private flakes: PixelFlake[] = [];
  private driftPattern: SnowDriftPattern = createSnowDriftPattern();

  // Reusable color buckets reduce ctx.fillStyle changes from ~600+/frame down to ~13/frame
  private readonly colorBuckets: PixelFlake[][];
  private readonly glintIceBucket: PixelFlake[] = [];
  private readonly glintWarmBucket: PixelFlake[] = [];
  private readonly glintPureBucket: PixelFlake[] = [];
  private readonly sparkleCellBuckets: number[][] = Array.from(
    { length: SPARKLE_OVERLAY_COLORS.length },
    () => [],
  );

  constructor(pixelSize: number) {
    this.pixelSize = pixelSize;
    this.colorBuckets = Array.from({ length: SNOW_COLORS.length }, () => []);
  }

  public regenerateDriftPattern(): void {
    this.driftPattern = createSnowDriftPattern();
  }

  public getDriftPattern(): SnowDriftPattern {
    return this.driftPattern;
  }

  public setPixelScale(pixelSize: number): void {
    this.pixelSize = pixelSize;
  }

  public setFlakeCount(targetCount: number, cols: number, canvasHeight: number): void {
    const safeTarget = Math.max(0, Math.floor(targetCount));
    while (this.flakes.length < safeTarget) {
      const flake = this.createFlake(cols, true, canvasHeight);
      this.flakes.push(flake);
    }
    while (this.flakes.length > safeTarget) {
      this.flakes.pop();
    }
  }

  public scatterAllFlakes(cols: number, canvasHeight: number): void {
    for (const flake of this.flakes) {
      this.resetFlake(flake, cols);
      flake.y = Math.random() * Math.max(1, canvasHeight);
      flake.fractionalY = flake.y;
    }
  }

  public receiveTransferredFlake(
    payload: ParticleTransferPayload,
    cols: number,
    canvasHeight: number,
  ): void {
    if (this.flakes.length === 0) return;
    const f = this.flakes[Math.floor(Math.random() * this.flakes.length)]!;
    f.col = payload.enterSide === 'left' ? 0 : Math.max(0, cols - 1);
    f.x = f.col * this.pixelSize;
    f.fractionalY = Math.min(
      Math.max(0, canvasHeight - this.pixelSize * 2),
      Math.max(0, payload.yRatio * canvasHeight),
    );
    f.y = Math.floor(f.fractionalY / this.pixelSize) * this.pixelSize;
    f.baseSpeed = payload.baseSpeed;
    f.vx = payload.vx || 0;
    f.targetVx = payload.targetVx || 0;
    f.flutterTimer = payload.flutterTimer || 20;
    f.buoyancy = payload.buoyancy || 0.5;
    const safeIdx =
      payload.colorIdx >= 0 && payload.colorIdx < SNOW_COLORS.length
        ? payload.colorIdx
        : Math.floor(Math.random() * SNOW_COLORS.length);
    f.colorIdx = safeIdx;
    f.colorHex = SNOW_COLORS[safeIdx]!;
    f.ignoreTree = payload.ignoreTree;
    f.columnAccumulator = 0;
  }

  /**
   * Advances all snowflakes by 1 fixed tick.
   * Returns true if accumulated snow reached full-reset coverage.
   */
  public step(
    grid: SceneGrid,
    canvasHeight: number,
    ambientAirPhase: number,
    settings: ChristmasUserSettings,
    effectiveWind: EffectiveWindState,
    santaWake: SantaWakeInfo,
    multiScreen: MultiScreenManager,
  ): boolean {
    const ps = this.pixelSize;
    const directionalBase = effectiveWind.speedColsPerFrame;

    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i]!;

      if (--f.flutterTimer <= 0) {
        f.flutterTimer = randomInt(20, 109);
        if (Math.random() < 0.25) {
          f.targetVx = (Math.random() - 0.5) * 0.03;
        } else {
          const localEddy =
            Math.sin(ambientAirPhase + f.col * 0.07 + f.fractionalY * 0.015) * 0.06;
          f.targetVx = ((Math.random() - 0.5) * 0.24 + localEddy) * f.buoyancy;
        }
      }

      f.vx += (f.targetVx - f.vx) * 0.035;
      const currentRow = Math.floor(f.y / ps);

      // Slipstream wake shift when Santa flies past
      let santaVerticalStir = 0;
      if (santaWake.active && f.lastStirredFlight !== santaWake.flightId) {
        if (
          f.col >= santaWake.colFloat - 6 &&
          f.col <= santaWake.colFloat + santaWake.widthCols &&
          Math.abs(currentRow - santaWake.centerRow) <= 16
        ) {
          f.wakeShiftRemaining = 5 + Math.random() * 5;
          f.lastStirredFlight = santaWake.flightId;
        }
      }

      if (f.wakeShiftRemaining > 0.05) {
        const stepShift = Math.min(0.32, f.wakeShiftRemaining * 0.08 + 0.04);
        f.columnAccumulator += stepShift;
        f.wakeShiftRemaining -= stepShift;
        santaVerticalStir = -0.18 * Math.min(1, f.wakeShiftRemaining / 4);
      } else {
        f.wakeShiftRemaining = 0;
      }

      const windPush = directionalBase * (0.75 + f.buoyancy * 0.35);
      f.columnAccumulator += f.vx * settings.windMultiplier + windPush;

      let transferred = false;
      while (f.columnAccumulator >= 1.0) {
        f.columnAccumulator -= 1.0;
        if (f.col < grid.cols - 1) {
          if (!grid.isSolidSurface(currentRow, f.col + 1, f.ignoreTree)) {
            f.col++;
          } else {
            f.columnAccumulator = 0;
            break;
          }
        } else if (
          multiScreen.transferParticle(1, {
            yRatio: f.y / Math.max(1, canvasHeight),
            baseSpeed: f.baseSpeed,
            vx: f.vx,
            targetVx: f.targetVx,
            flutterTimer: f.flutterTimer,
            buoyancy: f.buoyancy,
            colorIdx: f.colorIdx,
            colorHex: f.colorHex,
            ignoreTree: f.ignoreTree,
          })
        ) {
          this.resetFlake(f, grid.cols);
          transferred = true;
          break;
        } else if (!grid.isSolidSurface(currentRow, 0, f.ignoreTree)) {
          f.col = 0;
        } else {
          f.columnAccumulator = 0;
          break;
        }
      }

      if (transferred) continue;

      while (f.columnAccumulator <= -1.0) {
        f.columnAccumulator += 1.0;
        if (f.col > 0) {
          if (!grid.isSolidSurface(currentRow, f.col - 1, f.ignoreTree)) {
            f.col--;
          } else {
            f.columnAccumulator = 0;
            break;
          }
        } else if (
          multiScreen.transferParticle(-1, {
            yRatio: f.y / Math.max(1, canvasHeight),
            baseSpeed: f.baseSpeed,
            vx: f.vx,
            targetVx: f.targetVx,
            flutterTimer: f.flutterTimer,
            buoyancy: f.buoyancy,
            colorIdx: f.colorIdx,
            colorHex: f.colorHex,
            ignoreTree: f.ignoreTree,
          })
        ) {
          this.resetFlake(f, grid.cols);
          transferred = true;
          break;
        } else if (!grid.isSolidSurface(currentRow, grid.cols - 1, f.ignoreTree)) {
          f.col = grid.cols - 1;
        } else {
          f.columnAccumulator = 0;
          break;
        }
      }

      if (transferred) continue;

      f.x = f.col * ps;

      // Vertical descent with air-resistance glide lift
      const prevRow = Math.floor(f.y / ps);
      const glideLift = Math.min(0.28, Math.abs(f.vx) * 0.85);
      const microFlutter = 0.92 + Math.random() * 0.16;
      const fallStep =
        Math.max(0.15, f.baseSpeed * (1 - glideLift) * microFlutter) *
        settings.fallSpeedMultiplier;

      f.fractionalY += fallStep + santaVerticalStir;
      f.y = Math.floor(f.fractionalY / ps) * ps;
      const newRow = Math.floor(f.y / ps);

      const startCheck = Math.max(0, prevRow);
      const endCheck = Math.min(grid.rows - 1, newRow);
      let settled = false;

      for (let r = startCheck; r <= endCheck; r++) {
        if (grid.isSolidSurface(r + 1, f.col, f.ignoreTree)) {
          const shouldReset = settleSnowPixel(
            grid,
            r,
            f.col,
            f.ignoreTree,
            f.colorHex,
            Math.random,
            directionalBase,
            this.driftPattern,
          );
          if (shouldReset) return true;
          this.resetFlake(f, grid.cols);
          settled = true;
          break;
        }
      }

      if (!settled && newRow >= grid.rows - 1) {
        const shouldReset = settleSnowPixel(
          grid,
          grid.rows - 1,
          f.col,
          f.ignoreTree,
          f.colorHex,
          Math.random,
          directionalBase,
          this.driftPattern,
        );
        if (shouldReset) return true;
        this.resetFlake(f, grid.cols);
      }
    }

    return false;
  }

  /**
   * Renders moonlight reflection sparkles ONLY in the narrow ~18-column vertical beam
   * directly beneath the moon, layered seamlessly on top of the cached SceneCache canvas.
   */
  public renderMoonlightSparkleOverlay(
    ctx: CanvasRenderingContext2D,
    grid: SceneGrid,
    moonCenterCol: number,
    twinkleTime: number,
  ): void {
    const moonCfg = SCENE_TUNING.moon;
    const minCol = Math.max(0, Math.floor(moonCenterCol - moonCfg.beamHalfWidth));
    const maxCol = Math.min(grid.cols - 1, Math.ceil(moonCenterCol + moonCfg.beamHalfWidth));
    // O(1) skip of all empty sky rows above the highest accumulated snow cell
    const startRow = Math.max(moonCfg.row + 13, grid.getMinAccumulatedRow());
    if (minCol > maxCol || startRow >= grid.rows) return;

    const cols = grid.cols;

    for (let r = startRow; r < grid.rows; r++) {
      const accRow = grid.accumulation[r]!;
      const fgRow = grid.foregroundMask[r]!;
      const aboveRow = r > 0 ? grid.accumulation[r - 1]! : null;
      const rowOffset = r * cols;

      for (let c = minCol; c <= maxCol; c++) {
        const snowColor = accRow[c];
        if (!snowColor || fgRow[c]) continue;

        const distFromMoon = Math.abs(c - moonCenterCol);
        if (distFromMoon > moonCfg.beamHalfWidth) continue;

        if (hash2D(r, c, 419.2, 593.1) >= moonCfg.sparkleEligibility) continue;

        const isTopSurface = aboveRow === null || aboveRow[c] === null;
        const edgePenalty = distFromMoon > 6.5 ? (distFromMoon - 6.5) * 0.08 : 0;
        const rand1 = hash2D(r, c, 127.1, 311.7);
        const rand2 = hash2D(r, c, 269.5, 183.3);

        const speed = moonCfg.settledSparkleBaseSpeed + rand1 * moonCfg.settledSparkleSpeedRange;
        const phase = rand2 * Math.PI * 2;
        const wave =
          Math.sin(twinkleTime * speed + phase) * 0.6 +
          Math.cos(twinkleTime * (speed * 0.65) - phase * 1.4) * 0.4;
        const threshold = (isTopSurface ? 0.52 : 0.62) + edgePenalty;

        let bucketIdx = -1;
        if (wave > threshold + 0.14) {
          bucketIdx = rand1 < 0.55 ? 0 : 1;
        } else if (wave > threshold) {
          bucketIdx = rand1 < 0.55 ? 2 : 3;
        } else if (isTopSurface && wave > 0.25 && snowColor !== '#ffffff') {
          bucketIdx = 4;
        }

        if (bucketIdx >= 0) {
          this.sparkleCellBuckets[bucketIdx]!.push(rowOffset + c);
        }
      }
    }

    const ps = this.pixelSize;
    for (let b = 0; b < SPARKLE_OVERLAY_COLORS.length; b++) {
      const bucket = this.sparkleCellBuckets[b]!;
      if (bucket.length === 0) continue;
      ctx.fillStyle = SPARKLE_OVERLAY_COLORS[b]!;
      for (let i = 0; i < bucket.length; i++) {
        const key = bucket[i]!;
        const c = key % cols;
        const r = (key - c) / cols;
        ctx.fillRect(c * ps, r * ps, ps, ps);
      }
      bucket.length = 0;
    }
  }

  /** Renders all falling snowflakes using color batching + moonlight sparkle glints. */
  public renderFallingSnow(
    ctx: CanvasRenderingContext2D,
    moonCenterCol: number,
    twinkleTime: number,
  ): void {
    const ps = this.pixelSize;
    const moonCfg = SCENE_TUNING.moon;
    const minGlintRow = moonCfg.row + 13;

    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i]!;
      const distFromMoon = Math.abs(f.col - moonCenterCol);
      const gridRow = Math.floor(f.y / ps);

      if (f.canMoonSparkle && distFromMoon <= moonCfg.flakeBeamHalfWidth && gridRow > minGlintRow) {
        const wave = Math.sin(
          twinkleTime * moonCfg.flakeSparkleSpeed + f.col * 1.9 + f.fractionalY * 0.012,
        );
        if (wave > 0.78) {
          if (f.col % 2 === 0) {
            this.glintIceBucket.push(f);
          } else {
            this.glintWarmBucket.push(f);
          }
          continue;
        }
        if (wave > 0.52) {
          this.glintPureBucket.push(f);
          continue;
        }
      }

      this.colorBuckets[f.colorIdx]!.push(f);
    }

    for (let cIdx = 0; cIdx < SNOW_COLORS.length; cIdx++) {
      const bucket = this.colorBuckets[cIdx]!;
      if (bucket.length === 0) continue;
      ctx.fillStyle = SNOW_COLORS[cIdx]!;
      for (let j = 0; j < bucket.length; j++) {
        const f = bucket[j]!;
        ctx.fillRect(f.x, f.y, ps, ps);
      }
      bucket.length = 0;
    }

    this.flushGlintBucket(ctx, this.glintPureBucket, '#ffffff');
    this.flushGlintBucket(ctx, this.glintIceBucket, '#eaf4fc');
    this.flushGlintBucket(ctx, this.glintWarmBucket, '#fffce8');
  }

  private flushGlintBucket(
    ctx: CanvasRenderingContext2D,
    bucket: PixelFlake[],
    color: string,
  ): void {
    if (bucket.length === 0) return;
    const ps = this.pixelSize;
    ctx.fillStyle = color;
    for (let i = 0; i < bucket.length; i++) {
      const f = bucket[i]!;
      ctx.fillRect(f.x, f.y, ps, ps);
    }
    bucket.length = 0;
  }

  private createFlake(cols: number, scatterVertically: boolean, canvasHeight: number): PixelFlake {
    const flake: PixelFlake = {
      col: 0,
      x: 0,
      y: 0,
      fractionalY: 0,
      baseSpeed: 0.7,
      buoyancy: 0.7,
      vx: 0,
      targetVx: 0,
      flutterTimer: 30,
      columnAccumulator: 0,
      wakeShiftRemaining: 0,
      lastStirredFlight: -1,
      colorIdx: 0,
      colorHex: SNOW_COLORS[0]!,
      canMoonSparkle: false,
      ignoreTree: false,
    };

    this.resetFlake(flake, cols);
    if (scatterVertically) {
      flake.y = Math.random() * Math.max(1, canvasHeight);
      flake.fractionalY = flake.y;
    }
    return flake;
  }

  private resetFlake(f: PixelFlake, cols: number): void {
    const ps = this.pixelSize;
    f.col = Math.floor(Math.random() * Math.max(1, cols));
    f.x = f.col * ps;
    f.y = -ps * (1 + Math.random() * 18);
    f.fractionalY = f.y;
    f.baseSpeed = 0.35 + Math.pow(Math.random(), 1.3) * 1.15;
    f.buoyancy = 0.4 + Math.random() * 0.9;
    f.vx = (Math.random() - 0.5) * 0.12;
    f.targetVx = (Math.random() - 0.5) * 0.18;
    f.flutterTimer = randomInt(15, 89);
    f.columnAccumulator = (Math.random() - 0.5) * 0.5;
    f.wakeShiftRemaining = 0;
    f.lastStirredFlight = -1;
    f.colorIdx = Math.floor(Math.random() * SNOW_COLORS.length);
    f.colorHex = SNOW_COLORS[f.colorIdx]!;
    f.canMoonSparkle = Math.random() < SCENE_TUNING.moon.sparkleEligibility;
    f.ignoreTree = Math.random() < 0.35;
  }
}

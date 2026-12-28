import { clamp } from './math.ts';
import type { MultiScreenManager } from './multiScreen.ts';
import type { SceneGrid } from './sceneGrid.ts';
import type { ParticleTransferPayload, ParticleWakeZone } from './types.ts';

export interface SettleParticleOptions {
  /** Base fraction of threshold row columns required to trigger a full-screen reset (default 0.85). */
  readonly resetCoverageRatio?: number;
  /** Downwind drift bias in cols/frame for gentle slope sculpting (0 = 50/50 symmetric). */
  readonly windDriftCols?: number;
  /** Optional custom color resolver for settled cells & up to 2 newly buried cells beneath. */
  readonly resolveColor?: (r: number, c: number, rows: number, surfaceDepth: number) => string;
  /** Optional RNG for deterministic testing. */
  readonly rng?: () => number;
}

export interface HorizontalParticleState {
  col: number;
  y: number;
  baseSpeed: number;
  vx: number;
  targetVx: number;
  flutterTimer: number;
  buoyancy: number;
  columnAccumulator: number;
  colorIdx: number;
  colorHex: string;
  ignoreTree: boolean;
}

export interface WakeParticleState {
  col: number;
  wakeShiftRemaining: number;
  wakePushDir: -1 | 1;
  lastStirredWakeId: number;
}

/**
 * Season-agnostic falling-particle settling algorithm with diagonal slope rolling,
 * 1-pixel exposed ledge dusting, gentle downwind slope sculpting, and O(1) reset checks.
 *
 * Reusable across snowy scenes (Christmas, Winter) and future accumulating particles
 * (autumn leaves, spring blossoms).
 */
export function settleAccumulatingPixel(
  grid: SceneGrid,
  startR: number,
  startC: number,
  ignoreLedges: boolean,
  fallbackColorHex: string,
  options?: SettleParticleOptions,
): boolean {
  const rng = options?.rng ?? Math.random;
  const windDriftCols = options?.windDriftCols ?? 0;
  const resetCoverageRatio = options?.resetCoverageRatio ?? 0.85;
  const resolveColor = options?.resolveColor;

  let sr = startR;
  let sc = startC;
  let bypassLedges = ignoreLedges;

  if (
    !bypassLedges &&
    sr + 1 < grid.rows &&
    grid.isSurfaceLedge(sr + 1, sc) &&
    grid.getAccumulation(sr, sc) !== null
  ) {
    bypassLedges = true;
  }

  // Gentle downwind slope sculpting during breezes & blizzards (exact 50/50 when calm)
  const rollLeftChance = clamp(0.5 - windDriftCols * 0.22, 0.26, 0.74);

  for (let step = 0; step < 30; step++) {
    while (sr + 1 < grid.rows && !grid.isSolidSurface(sr + 1, sc, bypassLedges)) {
      sr++;
    }
    if (sr < 0) return false;

    if (
      !bypassLedges &&
      sr + 1 < grid.rows &&
      grid.isSurfaceLedge(sr + 1, sc) &&
      grid.getAccumulation(sr, sc) === null
    ) {
      break;
    }

    const canLeft = sc > 0 && !grid.isSolidSurface(sr + 1, sc - 1, bypassLedges);
    const canRight = sc < grid.cols - 1 && !grid.isSolidSurface(sr + 1, sc + 1, bypassLedges);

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
    if (resolveColor) {
      const above1 = sr > 0 && grid.getAccumulation(sr - 1, sc) !== null;
      const above2 = above1 && sr > 1 && grid.getAccumulation(sr - 2, sc) !== null;
      const cellDepth = above2 ? 2 : above1 ? 1 : 0;

      grid.setAccumulationCell(sr, sc, resolveColor(sr, sc, grid.rows, cellDepth));

      // Reveal sculpted interior contours on up to 2 contiguous cells newly buried beneath
      for (let offset = 1; offset <= 2; offset++) {
        const belowR = sr + offset;
        if (belowR >= grid.rows || grid.getAccumulation(belowR, sc) === null) break;
        grid.setAccumulationCell(belowR, sc, resolveColor(belowR, sc, grid.rows, cellDepth + offset));
      }
    } else {
      grid.setAccumulationCell(sr, sc, fallbackColorHex);
    }

    if (sr <= grid.resetThresholdRow) {
      return grid.isResetThresholdReached(resetCoverageRatio);
    }
  }

  return false;
}

/**
 * Applies slipstream wake turbulence to a falling particle whenever a flying actor
 * (e.g. Santa's sleigh, gliding Snowy Owl, flying Skeleton) passes nearby.
 * Returns the vertical uplift stir (in pixels/frame) to add to the particle's descent.
 */
export function applyParticleWakeStir(
  particle: WakeParticleState,
  currentRow: number,
  wake: ParticleWakeZone | null | undefined,
  rng: () => number = Math.random,
): { horizontalShift: number; verticalStir: number } {
  if (wake && wake.active && particle.lastStirredWakeId !== wake.wakeId) {
    const verticalReach = wake.verticalReachRows ?? 16;
    if (
      particle.col >= wake.colFloat - 6 &&
      particle.col <= wake.colFloat + wake.widthCols &&
      Math.abs(currentRow - wake.centerRow) <= verticalReach
    ) {
      const intensity = wake.intensity ?? 1.0;
      particle.wakeShiftRemaining = (5 + rng() * 5) * intensity;
      particle.wakePushDir = wake.pushDir ?? 1;
      particle.lastStirredWakeId = wake.wakeId;
    }
  }

  if (particle.wakeShiftRemaining > 0.05) {
    const stepShift = Math.min(0.32, particle.wakeShiftRemaining * 0.08 + 0.04);
    particle.wakeShiftRemaining -= stepShift;
    return {
      horizontalShift: stepShift * particle.wakePushDir,
      verticalStir: -0.18 * Math.min(1, particle.wakeShiftRemaining / 4),
    };
  }

  particle.wakeShiftRemaining = 0;
  return { horizontalShift: 0, verticalStir: 0 };
}

/**
 * Steps a falling particle's horizontal column accumulator across solid obstacles,
 * screen wrap-around, and multi-screen `BroadcastChannel` edge handoffs.
 * Returns `true` if the particle was transferred to an adjacent monitor window.
 */
export function advanceParticleHorizontalStep(
  particle: HorizontalParticleState,
  currentRow: number,
  grid: SceneGrid,
  canvasHeight: number,
  multiScreen: MultiScreenManager,
): boolean {
  const buildPayload = (): Omit<ParticleTransferPayload, 'enterSide'> => ({
    yRatio: particle.y / Math.max(1, canvasHeight),
    baseSpeed: particle.baseSpeed,
    vx: particle.vx,
    targetVx: particle.targetVx,
    flutterTimer: particle.flutterTimer,
    buoyancy: particle.buoyancy,
    colorIdx: particle.colorIdx,
    colorHex: particle.colorHex,
    ignoreTree: particle.ignoreTree,
  });

  while (particle.columnAccumulator >= 1.0) {
    particle.columnAccumulator -= 1.0;
    if (particle.col < grid.cols - 1) {
      if (!grid.isSolidSurface(currentRow, particle.col + 1, particle.ignoreTree)) {
        particle.col++;
      } else {
        particle.columnAccumulator = 0;
        break;
      }
    } else if (multiScreen.transferParticle(1, buildPayload())) {
      return true;
    } else if (!grid.isSolidSurface(currentRow, 0, particle.ignoreTree)) {
      particle.col = 0;
    } else {
      particle.columnAccumulator = 0;
      break;
    }
  }

  while (particle.columnAccumulator <= -1.0) {
    particle.columnAccumulator += 1.0;
    if (particle.col > 0) {
      if (!grid.isSolidSurface(currentRow, particle.col - 1, particle.ignoreTree)) {
        particle.col--;
      } else {
        particle.columnAccumulator = 0;
        break;
      }
    } else if (multiScreen.transferParticle(-1, buildPayload())) {
      return true;
    } else if (!grid.isSolidSurface(currentRow, grid.cols - 1, particle.ignoreTree)) {
      particle.col = grid.cols - 1;
    } else {
      particle.columnAccumulator = 0;
      break;
    }
  }

  return false;
}

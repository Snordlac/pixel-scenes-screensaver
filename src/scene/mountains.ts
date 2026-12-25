import type { DisplayLayout } from '../engine/displayLayout.ts';
import { clamp, randomInt } from '../engine/math.ts';
import { SCENE_TUNING } from './config.ts';

export type MountainStyle = 'alpine' | 'twin-peak' | 'craggy-spire' | 'weathered-dome';

export interface DistantMountainSpec {
  readonly style: MountainStyle;
  readonly apexCol: number;
  readonly apexRow: number;
  readonly heightRows: number;
  readonly leftSlope: number;
  readonly rightSlope: number;
  readonly snowlineFrac: number;
  readonly secondaryPeakOffset: number; // cols offset for twin-peak
  readonly secondaryPeakDrop: number;   // rows lower than main apex
  readonly crestHalfWidth: number;      // 0 for sharp apex, 1-2 for weathered dome
  readonly snowNoiseSeed: number;
  readonly moonlitSide: -1 | 1;
  readonly hasDwarvenDoor: boolean;
  /** Normalized horizontal placement bias in [-1, 1] across the mountain's safe interior width. */
  readonly dwarvenDoorOffset?: number;
}

export interface MountainPixel {
  readonly c: number;
  readonly r: number;
  readonly color: string;
}

export interface MountainRowSpan {
  readonly leftCol: number;
  readonly rightCol: number;
}

export interface MountainOcclusionMask {
  /**
   * Returns true if grid cell `(c, r)` lies on, inside, or below any distant mountain's
   * silhouette (including continuing lower flanks below `heightRows`).
   * Optional positive padding expands the keep-out envelope laterally and downward.
   */
  isOccluded(c: number, r: number, paddingCols?: number, paddingRows?: number): boolean;
}

export interface GenerateMountainOptions {
  /** Override the default 10% Dwarven door spawn probability (0..1). */
  readonly dwarvenDoorChance?: number;
  /** Force a Dwarven door onto 1 eligible mountain (`true`) or suppress it (`false`). */
  readonly forceDwarvenDoor?: boolean;
}

export interface DwarvenDoorPlacement {
  readonly leftCol: number;
  readonly topRow: number;
  readonly sprite: readonly string[];
  readonly pathPixels: readonly MountainPixel[];
}

export const DWARVEN_DOOR_CHANCE = SCENE_TUNING.mountains.dwarvenDoorChance;

/**
 * Compact 5x5 micro overhanging-lintel Dwarven door (17 active pixels):
 * flat 5px stone lintel overhanging a narrow 3px double door with crossbar & dark center seam.
 * Kept deliberately small so distant mountains feel massive and atmospheric.
 */
export const DWARVEN_DOOR_SPRITE: readonly string[] = [
  'HHHHH',
  '.LSL.',
  '.MDM.',
  '.LSL.',
  '.LSL.',
];

/**
 * Muted cool slate-grey stone palette harmonized with the distant mountain ridge fade:
 * dimmer than the snowcap so it stays subtle and mysterious, yet clearly legible on #000000 rock.
 */
export const DWARVEN_DOOR_COLORS: Readonly<Record<string, string>> = {
  H: '#5d6674', // Faint pale-grey overhanging stone lintel
  L: '#4a5260', // Muted grey double-door leaves
  M: '#353c47', // Dim weathered horizontal crossbar
  D: '#222730', // Recessed center crossbar join
  S: '#0e1015', // Narrow dark vertical seam splitting the double doors
};

interface MountainGeometry {
  readonly leftCols: Int32Array;
  readonly rightCols: Int32Array;
  readonly leftOutlineEnd: Int32Array;
  readonly rightOutlineStart: Int32Array;
  readonly baseSnowRows: number;
}

const MOUNTAIN_STYLES: readonly MountainStyle[] = [
  'alpine',
  'twin-peak',
  'craggy-spire',
  'weathered-dome',
];

// Muted distant grey snowcap palette (deliberately muted so it never competes with foreground #ffffff snow)
const SNOWCAP_HIGHLIGHT = '#848f9e';
const SNOWCAP_MAIN = '#6a7484';
const SNOWCAP_SHADE = '#505968';
const SNOWCAP_DEEP = '#3c4452';

// Muted grey ridge outline steps that fade smoothly into #000000 blackness toward the unseen landscape
export const RIDGE_FADE_STEPS: readonly string[] = [
  '#636c7a',
  '#515966',
  '#414854',
  '#323842',
  '#252a32',
  '#1a1d24',
  '#111318',
  '#090b0e',
];

/** Samples a varied horizontal bias in [-0.9, 0.9] so doors spread naturally across wide flanks instead of always centering. */
export function sampleDwarvenDoorOffset(rng: () => number = Math.random): number {
  if (rng() < 0.78) {
    const sign = rng() < 0.5 ? -1 : 1;
    return sign * (0.22 + rng() * 0.68);
  }
  return (rng() * 2 - 1) * 0.22;
}

function deterministicNoise(seed: number, x: number): number {
  const v = Math.sin(seed * 127.1 + x * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function computeMountainGeometry(spec: DistantMountainSpec): MountainGeometry {
  const h = spec.heightRows;
  const maxLocalRow = h - 1;
  const leftCols = new Int32Array(h);
  const rightCols = new Int32Array(h);

  for (let dy = 0; dy < h; dy++) {
    const frac = dy / Math.max(1, maxLocalRow);
    // Subtle craggy flare for craggy-spire, gentle organic jitter along slopes
    const flare = spec.style === 'craggy-spire' ? 1 + frac * 0.28 : 1 + frac * 0.08;
    const jitterL = (deterministicNoise(spec.snowNoiseSeed + 1.3, dy) - 0.5) * 1.1;
    const jitterR = (deterministicNoise(spec.snowNoiseSeed + 7.9, dy) - 0.5) * 1.1;

    let lCol = Math.round(spec.apexCol - spec.crestHalfWidth - dy * spec.leftSlope * flare + jitterL);
    let rCol = Math.round(spec.apexCol + spec.crestHalfWidth + dy * spec.rightSlope * flare + jitterR);

    // Optional twin-peak shoulder crest merged into the same silhouette
    if (spec.style === 'twin-peak' && dy >= spec.secondaryPeakDrop) {
      const subDy = dy - spec.secondaryPeakDrop;
      const subCenter = spec.apexCol + spec.secondaryPeakOffset;
      const subLeft = Math.round(subCenter - subDy * spec.leftSlope * 0.92);
      const subRight = Math.round(subCenter + subDy * spec.rightSlope * 0.92);
      lCol = Math.min(lCol, subLeft);
      rCol = Math.max(rCol, subRight);
    }

    if (lCol > rCol) {
      lCol = spec.apexCol;
      rCol = spec.apexCol;
    }

    leftCols[dy] = lCol;
    rightCols[dy] = rCol;
  }

  // Enforce monotonic-ish mountain widening so ridge outlines stay crisp and connected
  for (let dy = 1; dy < h; dy++) {
    if (leftCols[dy]! > leftCols[dy - 1]!) leftCols[dy] = leftCols[dy - 1]!;
    if (rightCols[dy]! < rightCols[dy - 1]!) rightCols[dy] = rightCols[dy - 1]!;
  }

  // Exact horizontal extents of the left & right sloping ridge outlines on every row
  const leftOutlineEnd = new Int32Array(h);
  const rightOutlineStart = new Int32Array(h);
  for (let dy = 0; dy < h; dy++) {
    const lCol = leftCols[dy]!;
    const rCol = rightCols[dy]!;
    leftOutlineEnd[dy] = dy > 0 ? Math.max(lCol, leftCols[dy - 1]! - 1) : lCol;
    rightOutlineStart[dy] = dy > 0 ? Math.min(rCol, rightCols[dy - 1]! + 1) : rCol;
  }

  return {
    leftCols,
    rightCols,
    leftOutlineEnd,
    rightOutlineStart,
    baseSnowRows: Math.max(3, Math.round(h * spec.snowlineFrac)),
  };
}

/**
 * Returns the inclusive `[leftCol, rightCol]` horizontal span of a distant mountain at grid row `r`,
 * or `null` when `r` is above the mountain's apex.
 * For rows below `apexRow + heightRows - 1`, monotonically continues the mountain's sloping flanks
 * downward so stars and sky effects are masked as if the mountain continues into the dark foothills.
 */
export function getMountainColumnSpanAtRow(
  spec: DistantMountainSpec,
  r: number,
  precomputedGeom?: MountainGeometry,
): MountainRowSpan | null {
  if (r < spec.apexRow || spec.heightRows <= 0) return null;
  const geom = precomputedGeom ?? computeMountainGeometry(spec);
  const h = spec.heightRows;
  const dy = r - spec.apexRow;

  if (dy < h) {
    return {
      leftCol: geom.leftCols[dy]!,
      rightCol: geom.rightCols[dy]!,
    };
  }

  const extraDy = dy - (h - 1);
  const endFlare = spec.style === 'craggy-spire' ? 1.28 : 1.08;
  let leftCol = Math.floor(geom.leftCols[h - 1]! - extraDy * spec.leftSlope * endFlare);
  let rightCol = Math.ceil(geom.rightCols[h - 1]! + extraDy * spec.rightSlope * endFlare);

  if (spec.style === 'twin-peak') {
    const subDy = dy - spec.secondaryPeakDrop;
    const subCenter = spec.apexCol + spec.secondaryPeakOffset;
    leftCol = Math.min(leftCol, Math.floor(subCenter - subDy * spec.leftSlope * 0.92));
    rightCol = Math.max(rightCol, Math.ceil(subCenter + subDy * spec.rightSlope * 0.92));
  }

  return { leftCol, rightCol };
}

/**
 * Builds a precomputed occlusion mask across all distant mountains in the scene.
 * Because each mountain widens monotonically downward, testing `r + paddingRows` with
 * `[leftCol - paddingCols, rightCol + paddingCols]` cleanly rejects any star whose footprint
 * would touch a ridge, sit inside a mountain's dark rock body, or appear beneath its flanks.
 */
export function createMountainOcclusionMask(
  specs: readonly DistantMountainSpec[],
): MountainOcclusionMask {
  const entries = specs.map((spec) => ({
    spec,
    geom: computeMountainGeometry(spec),
  }));

  return {
    isOccluded(c: number, r: number, paddingCols = 0, paddingRows = 0): boolean {
      const padC = Math.max(0, paddingCols);
      const padR = Math.max(0, paddingRows);
      const checkRow = r + padR;

      for (let i = 0; i < entries.length; i++) {
        const { spec, geom } = entries[i]!;
        if (checkRow < spec.apexRow) continue;
        const span = getMountainColumnSpanAtRow(spec, checkRow, geom);
        if (!span) continue;
        if (c >= span.leftCol - padC && c <= span.rightCol + padC) {
          return true;
        }
      }
      return false;
    },
  };
}

/**
 * Returns the strict interior dark-rock column bounds [minCol, maxCol] on row `dy` that keep
 * at least 1 pure `#000000` interior cell away from EVERY left & right ridge outline pixel
 * (both orthogonally and diagonally).
 */
function getSafeInteriorBounds(
  geom: MountainGeometry,
  dy: number,
  cols: number,
): { minCol: number; maxCol: number } {
  const leftCur = geom.leftOutlineEnd[dy]!;
  const leftPrev = dy > 0 ? geom.leftOutlineEnd[dy - 1]! : leftCur;
  const rightCur = geom.rightOutlineStart[dy]!;
  const rightPrev = dy > 0 ? geom.rightOutlineStart[dy - 1]! : rightCur;

  const minCol = Math.max(1, Math.max(leftCur, leftPrev) + 2);
  const maxCol = Math.min(cols - 2, Math.min(rightCur, rightPrev) - 2);
  return { minCol, maxCol };
}

function evaluateSnowcap(
  spec: DistantMountainSpec,
  geom: MountainGeometry,
  dy: number,
  c: number,
): { inSnowcap: boolean; localSnowDepth: number; inSecondarySnowcap: boolean } {
  const lCol = geom.leftCols[dy]!;
  const rCol = geom.rightCols[dy]!;
  const span = Math.max(1, rCol - lCol);

  // Local jagged snowline depth varies organically across columns (deeper along ridges)
  const normX = (c - lCol) / span; // 0 = left ridge, 1 = right ridge
  const edgeBonus = Math.abs(normX - 0.5) * 2.4;
  const waveNoise =
    Math.sin((c - spec.apexCol) * 0.55 + spec.snowNoiseSeed) * 1.4 +
    (deterministicNoise(spec.snowNoiseSeed + 3.7, c) - 0.5) * 1.8;

  const localSnowDepth = geom.baseSnowRows + edgeBonus + waveNoise;

  // Give the twin-peak shoulder its own smaller muted snowcap!
  let inSecondarySnowcap = false;
  if (spec.style === 'twin-peak' && dy >= spec.secondaryPeakDrop) {
    const subDy = dy - spec.secondaryPeakDrop;
    const subCenter = spec.apexCol + spec.secondaryPeakOffset;
    const subSnowRows = Math.max(2, Math.round(geom.baseSnowRows * 0.55));
    const distFromSub = Math.abs(c - subCenter);
    if (subDy <= subSnowRows && distFromSub <= subDy * 1.3 + 1.5) {
      inSecondarySnowcap = true;
    }
  }

  return {
    inSnowcap: dy <= localSnowDepth || inSecondarySnowcap,
    localSnowDepth,
    inSecondarySnowcap,
  };
}

/** Returns true if `(dy, c)` or any of its 8-neighbors belongs to a primary or secondary snowcap. */
function touchesSnowcap(
  spec: DistantMountainSpec,
  geom: MountainGeometry,
  dy: number,
  c: number,
): boolean {
  const h = spec.heightRows;
  for (let dr = -1; dr <= 1; dr++) {
    const ny = dy + dr;
    if (ny < 0 || ny >= h) continue;
    for (let dc = -1; dc <= 1; dc++) {
      if (evaluateSnowcap(spec, geom, ny, c + dc).inSnowcap) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Builds the Option 2 Alpine Switchbacks winding grey path descending from the micro Dwarven door:
 * - Starts 1px wide directly beneath the door threshold
 * - Winds in 2 smooth switchback bends inward across the mountain body, scaling amplitude to width
 * - Widens progressively with perspective (1 -> 2 -> 3 -> 4 -> 5 px)
 * - Fades down `RIDGE_FADE_STEPS` into `#000000` in lockstep with the mountain's sloping flanks
 * - Strictly stays inside `[safeMin, safeMax]` and off snowcaps so it never touches mountain sides
 */
function buildDwarvenPathPixels(
  spec: DistantMountainSpec,
  geom: MountainGeometry,
  cols: number,
  rows: number,
  leftCol: number,
  topDy: number,
  sprite: readonly string[],
): MountainPixel[] {
  const h = spec.heightRows;
  const doorH = sprite.length;
  const doorW = sprite[0]?.length ?? 0;
  const startDy = topDy + doorH;
  const endDy = h - 1;
  const pathRows = endDy - startDy + 1;
  if (pathRows < 2 || doorW === 0) return [];

  const doorCenter = leftCol + Math.floor(doorW / 2);

  // Compute the strictly side-safe, snow-free horizontal corridor on each descending row
  const rowBounds: { minCol: number; maxCol: number }[] = [];
  for (let i = 0; i < pathRows; i++) {
    const dy = startDy + i;
    const { minCol, maxCol } = getSafeInteriorBounds(geom, dy, cols);
    rowBounds.push({ minCol, maxCol });
  }

  // Launch the first switchback leg inward toward the wider side of the mountain body
  const startBounds = rowBounds[0]!;
  const startMid = (startBounds.minCol + startBounds.maxCol) * 0.5;
  const initialDir =
    doorCenter < startMid - 1 ? 1 : doorCenter > startMid + 1 ? -1 : spec.moonlitSide;

  const pixels: MountainPixel[] = [];
  let prevCenter = doorCenter;

  for (let i = 0; i < pathRows; i++) {
    const dy = startDy + i;
    const gr = spec.apexRow + dy;
    if (gr < 0 || gr >= rows) continue;

    const t = i / Math.max(1, pathRows - 1);
    const { minCol: safeMin, maxCol: safeMax } = rowBounds[i]!;
    if (safeMax < safeMin) continue;

    // Fade down RIDGE_FADE_STEPS so the path dissolves into #000000 alongside the mountain flanks
    const fadeFloat = 1.15 + Math.pow(t, 1.12) * (RIDGE_FADE_STEPS.length - 0.35);
    const baseFadeIdx = Math.floor(fadeFloat);
    if (baseFadeIdx >= RIDGE_FADE_STEPS.length) continue;

    // Perspective widening: 1px right at the door -> up to 5px on taller mountains (4px on short)
    let targetWidth: number;
    if (pathRows <= 9) {
      targetWidth = t < 0.22 ? 1 : t < 0.50 ? 2 : t < 0.78 ? 3 : 4;
    } else {
      targetWidth = t < 0.18 ? 1 : t < 0.38 ? 2 : t < 0.58 ? 3 : t < 0.78 ? 4 : 5;
    }
    const maxAllowedWidth = Math.max(1, safeMax - safeMin + 1);
    const width = Math.min(targetWidth, maxAllowedWidth);
    const halfL = Math.floor((width - 1) / 2);
    const halfR = Math.ceil((width - 1) / 2);

    // Drift the spine gently inward toward the local mountain center as the mountain widens
    const rowMid = (safeMin + safeMax) * 0.5;
    const baseline = doorCenter + (rowMid - doorCenter) * Math.pow(t, 1.1) * 0.38;

    // Smooth 2-turn alpine switchback scaled strictly to available interior room on each side
    const wave = Math.sin(t * Math.PI * 2.55) * initialDir;
    const roomOnWaveSide =
      wave >= 0
        ? Math.max(0, safeMax - halfR - baseline)
        : Math.max(0, baseline - (safeMin + halfL));
    const desiredAmp = 2.6 + t * 9.8;
    const amp = Math.min(roomOnWaveSide * 0.72, desiredAmp);
    const rawCenter = baseline + wave * amp * Math.pow(t, 0.72);

    const maxStep = t < 0.24 ? 1 : 2;
    const stepped =
      i === 0 ? doorCenter : clamp(Math.round(rawCenter), prevCenter - maxStep, prevCenter + maxStep);
    const minCenter = safeMin + halfL;
    const maxCenter = safeMax - halfR;
    const center = minCenter <= maxCenter ? clamp(stepped, minCenter, maxCenter) : Math.round(rowMid);

    let colStart = center - halfL;
    let colEnd = center + halfR;

    // Keep clean diagonal connectivity with the previous row without widening into flat bars
    if (i > 0) {
      if (colStart > prevCenter + 1) colStart = prevCenter + 1;
      if (colEnd < prevCenter - 1) colEnd = prevCenter - 1;
    }
    colStart = clamp(colStart, safeMin, safeMax);
    colEnd = clamp(colEnd, safeMin, safeMax);

    // Trim any end pixels that would touch a twin-peak secondary snowcap (orthogonally or diagonally)
    while (colStart <= colEnd && touchesSnowcap(spec, geom, dy, colStart)) {
      colStart++;
    }
    while (colEnd >= colStart && touchesSnowcap(spec, geom, dy, colEnd)) {
      colEnd--;
    }
    if (colStart > colEnd) {
      prevCenter = center;
      continue;
    }

    const spanW = colEnd - colStart + 1;
    const turning = i > 0 && Math.abs(center - prevCenter) >= 2;

    for (let c = colStart; c <= colEnd; c++) {
      if (touchesSnowcap(spec, geom, dy, c)) continue;
      const isEdge = (c === colStart || c === colEnd) && spanW >= 3;
      const idx = baseFadeIdx + (isEdge ? (turning ? 0 : 1) : 0);
      if (idx < RIDGE_FADE_STEPS.length) {
        pixels.push({ c, r: gr, color: RIDGE_FADE_STEPS[idx]! });
      }
    }

    prevCenter = clamp(Math.round((colStart + colEnd) * 0.5), safeMin, safeMax);
  }

  return pixels;
}

/**
 * Finds a clean, non-overlapping upper-mid rock-face placement for the compact 5x5 Dwarven door
 * and its widening alpine switchback path:
 * - Off-center horizontally based on the available width of the mountain body (left, center, or right)
 * - Strictly below primary & twin-peak snowcaps
 * - Never touches either sloping side of the mountain (neither door nor winding path)
 */
export function findDwarvenDoorPlacement(
  spec: DistantMountainSpec,
  cols: number,
  rows: number,
  precomputedGeom?: MountainGeometry,
): DwarvenDoorPlacement | null {
  const geom = precomputedGeom ?? computeMountainGeometry(spec);
  const h = spec.heightRows;
  const sprite = DWARVEN_DOOR_SPRITE;
  const doorH = sprite.length;
  const doorW = sprite[0]?.length ?? 0;
  if (doorW === 0 || h < doorH + 5) return null;

  const doorHalfW = Math.floor(doorW / 2);
  const rawOffset =
    spec.dwarvenDoorOffset ??
    (deterministicNoise(spec.snowNoiseSeed + 19.3, spec.apexCol) * 1.8 - 0.9);
  const bias = clamp(rawOffset, -1, 1);

  const minTopDy = geom.baseSnowRows + 2;
  const maxTopDy = Math.min(Math.floor(h * 0.56), h - doorH - 3);
  if (maxTopDy < minTopDy) return null;

  const preferredGaps = h >= 28 ? [3, 2, 1] : [2, 1];

  for (const snowGap of preferredGaps) {
    // Collect every valid (topDy, leftCol) across the upper-mid rock band first,
    // so horizontal placement uses the true width of the mountain body rather than
    // getting trapped in a narrow central pocket directly under the summit.
    const validByRow: { topDy: number; leftCols: number[] }[] = [];
    let globalMinLeft = Infinity;
    let globalMaxLeft = -Infinity;

    for (let topDy = minTopDy; topDy <= maxTopDy; topDy++) {
      const topRow = spec.apexRow + topDy;
      if (topDy < 2 || topRow < 0 || topRow + doorH >= rows) continue;

      // Intersect strict side-safe interior bounds across all rows occupied by the door
      let rangeMinLeft = 1;
      let rangeMaxLeft = cols - 1 - doorW;
      for (let dr = 0; dr < doorH; dr++) {
        const dy = topDy + dr;
        const { minCol, maxCol } = getSafeInteriorBounds(geom, dy, cols);
        const rowStr = sprite[dr]!;
        let firstSolid = doorW;
        let lastSolid = -1;
        for (let dc = 0; dc < doorW; dc++) {
          if (rowStr[dc] !== '.') {
            if (dc < firstSolid) firstSolid = dc;
            if (dc > lastSolid) lastSolid = dc;
          }
        }
        if (lastSolid >= firstSolid) {
          rangeMinLeft = Math.max(rangeMinLeft, minCol - firstSolid);
          rangeMaxLeft = Math.min(rangeMaxLeft, maxCol - lastSolid);
        }
      }

      if (rangeMaxLeft < rangeMinLeft) continue;

      // Also verify the path's starting threshold row directly beneath the door center is side-safe
      const threshDy = topDy + doorH;
      const threshBounds =
        threshDy < h ? getSafeInteriorBounds(geom, threshDy, cols) : { minCol: 1, maxCol: cols - 2 };

      const rowValidLefts: number[] = [];
      for (let leftCol = rangeMinLeft; leftCol <= rangeMaxLeft; leftCol++) {
        const doorCenter = leftCol + doorHalfW;
        if (doorCenter < threshBounds.minCol || doorCenter > threshBounds.maxCol) continue;
        if (threshDy < h && touchesSnowcap(spec, geom, threshDy, doorCenter)) continue;

        let fits = true;
        for (let dr = 0; dr < doorH && fits; dr++) {
          const dy = topDy + dr;
          const rowStr = sprite[dr]!;
          for (let dc = 0; dc < doorW; dc++) {
            const ch = rowStr[dc];
            if (!ch || ch === '.') continue;
            const c = leftCol + dc;

            if (touchesSnowcap(spec, geom, dy, c)) {
              fits = false;
              break;
            }

            const aboveChar = dr > 0 ? sprite[dr - 1]![dc] : '.';
            if (!aboveChar || aboveChar === '.') {
              for (let g = 1; g <= snowGap; g++) {
                const checkDy = dy - g;
                if (checkDy < 0 || evaluateSnowcap(spec, geom, checkDy, c).inSnowcap) {
                  fits = false;
                  break;
                }
              }
              if (!fits) break;
            }
          }
        }

        if (fits) {
          rowValidLefts.push(leftCol);
          if (leftCol < globalMinLeft) globalMinLeft = leftCol;
          if (leftCol > globalMaxLeft) globalMaxLeft = leftCol;
        }
      }

      if (rowValidLefts.length > 0) {
        validByRow.push({ topDy, leftCols: rowValidLefts });
      }
    }

    if (validByRow.length === 0 || globalMinLeft > globalMaxLeft) continue;

    // Map normalized horizontal bias [-1, 1] across the full width of the valid rock body,
    // keeping a gentle inward inset on wide mountains so extreme offsets still sit naturally inside.
    const span = globalMaxLeft - globalMinLeft;
    const extraInset = Math.min(3, Math.floor(span * 0.14));
    const lo = globalMinLeft + extraInset;
    const hi = globalMaxLeft - extraInset;
    const targetLeft =
      lo <= hi
        ? Math.round(lo + ((bias + 1) * 0.5) * (hi - lo))
        : Math.round((globalMinLeft + globalMaxLeft) * 0.5);

    // Choose the highest clean row that accommodates `targetLeft` (minimizing horizontal error first,
    // then preferring higher elevation so the winding path has generous room to descend & widen).
    let bestTopDy = -1;
    let bestLeft = -1;
    let bestDist = Infinity;

    for (const entry of validByRow) {
      for (const candidate of entry.leftCols) {
        const dist = Math.abs(candidate - targetLeft);
        if (dist < bestDist) {
          bestDist = dist;
          bestTopDy = entry.topDy;
          bestLeft = candidate;
        }
      }
      // Once we have an exact hit on the highest available row, lock it in!
      if (bestDist === 0) break;
    }

    if (bestTopDy < 0 || bestLeft < 0) continue;

    // Slight natural vertical nudge (+0..+1 row on tall peaks) when `bestTopDy` sits very high
    // and the exact same `bestLeft` is also valid 1 row lower, avoiding mechanical uniformity.
    if (h >= 30 && bestTopDy + 1 <= maxTopDy) {
      const nudge = deterministicNoise(spec.snowNoiseSeed + 5.1, h) < 0.5 ? 1 : 0;
      if (nudge === 1) {
        const nextRowEntry = validByRow.find((e) => e.topDy === bestTopDy + 1);
        if (nextRowEntry && nextRowEntry.leftCols.includes(bestLeft)) {
          bestTopDy += 1;
        }
      }
    }

    const pathPixels = buildDwarvenPathPixels(spec, geom, cols, rows, bestLeft, bestTopDy, sprite);
    if (pathPixels.length === 0) continue;

    return {
      leftCol: bestLeft,
      topRow: spec.apexRow + bestTopDy,
      sprite,
      pathPixels,
    };
  }

  return null;
}

/**
 * Picks 1 eligible mountain index to host the micro Dwarven door & winding switchback path.
 */
export function selectMountainIndexForDwarvenDoor(
  specs: readonly DistantMountainSpec[],
  cols: number,
  rows: number,
  rng: () => number = Math.random,
): number {
  const eligible: number[] = [];

  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i]!;
    if (findDwarvenDoorPlacement(spec, cols, rows) !== null) {
      eligible.push(i);
    }
  }

  if (eligible.length === 0) return -1;
  return eligible[Math.floor(rng() * eligible.length)]!;
}

/**
 * Generates 1 or 2 randomized distant nighttime mountains per display zone.
 * - Strictly caps visible height at <= 1/3 of vertical grid height
 * - Keeps mountain peaks clear of internal bezel seams
 * - Scales count cleanly for narrow portrait monitors (1 peak) vs standard/wide monitors (1–2 peaks)
 * - Rolls a 10% chance per scene start/refresh for 1 mountain to carry a faint LOTR Dwarven door
 */
export function generateDistantMountainSpecs(
  cols: number,
  rows: number,
  layoutOrScreenCount: DisplayLayout | number,
  rng: () => number = Math.random,
  options?: GenerateMountainOptions,
): DistantMountainSpec[] {
  const maxVisibleHeight = Math.floor(rows / 3);
  if (cols < 36 || maxVisibleHeight < 9) return [];

  const minVisibleHeight = Math.max(8, Math.min(maxVisibleHeight, Math.floor(rows * 0.14)));
  const specs: DistantMountainSpec[] = [];

  const zoneSlices =
    typeof layoutOrScreenCount === 'number'
      ? Array.from({ length: Math.max(1, layoutOrScreenCount) }, (_, s) => {
          const w = cols / Math.max(1, layoutOrScreenCount);
          const start = Math.floor(s * w);
          const end = Math.floor((s + 1) * w);
          return {
            safeStartCol: start + 2,
            safeEndCol: end - 2,
            spanCols: end - start,
            isNarrow: end - start < 155,
          };
        })
      : layoutOrScreenCount.zones;

  for (const zone of zoneSlices) {
    const span = zone.safeEndCol - zone.safeStartCol;
    if (span < 28) continue;

    // Narrow portrait side monitors look cleanest with 1 distinct peak; standard/wide get 1–2
    const count = zone.isNarrow ? 1 : rng() < 0.45 ? 1 : 2;
    const placedCenters: number[] = [];

    for (let m = 0; m < count; m++) {
      let chosenApex = -1;
      for (let attempt = 0; attempt < 60; attempt++) {
        const margin = Math.max(10, Math.floor(span * 0.18));
        const minC = zone.safeStartCol + margin;
        const maxC = zone.safeEndCol - margin;
        if (maxC <= minC) break;

        const candidate = randomInt(minC, maxC, rng);
        const minSep = Math.max(22, Math.floor(span * 0.34));
        if (placedCenters.every((prev) => Math.abs(prev - candidate) >= minSep)) {
          chosenApex = candidate;
          break;
        }
      }

      if (chosenApex === -1) continue;
      placedCenters.push(chosenApex);

      const style = MOUNTAIN_STYLES[Math.floor(rng() * MOUNTAIN_STYLES.length)]!;
      const heightRows = clamp(
        randomInt(minVisibleHeight, maxVisibleHeight, rng),
        8,
        maxVisibleHeight,
      );

      // Position the invisible bottom comfortably above the foreground ground line (~48%–70% down screen)
      const bottomMinRow = Math.max(heightRows + 6, Math.floor(rows * 0.48));
      const bottomMaxRow = Math.max(bottomMinRow, Math.floor(rows * 0.7));
      const visibleBottomRow = randomInt(bottomMinRow, bottomMaxRow, rng);
      const apexRow = Math.max(5, visibleBottomRow - heightRows);

      let leftSlope = 1.05 + rng() * 0.55;
      let rightSlope = 1.05 + rng() * 0.55;
      let snowlineFrac = 0.3 + rng() * 0.13;
      let secondaryPeakOffset = 0;
      let secondaryPeakDrop = 0;
      let crestHalfWidth = 0;

      if (style === 'craggy-spire') {
        leftSlope = 0.78 + rng() * 0.32;
        rightSlope = 0.85 + rng() * 0.35;
        snowlineFrac = 0.34 + rng() * 0.12;
      } else if (style === 'weathered-dome') {
        leftSlope = 1.25 + rng() * 0.45;
        rightSlope = 1.25 + rng() * 0.45;
        crestHalfWidth = randomInt(1, 2, rng);
        snowlineFrac = 0.28 + rng() * 0.12;
      } else if (style === 'twin-peak') {
        const side = rng() < 0.5 ? -1 : 1;
        secondaryPeakOffset = side * randomInt(Math.max(5, Math.round(heightRows * 0.38)), Math.max(8, Math.round(heightRows * 0.65)), rng);
        secondaryPeakDrop = randomInt(Math.max(2, Math.round(heightRows * 0.18)), Math.max(4, Math.round(heightRows * 0.34)), rng);
      }

      specs.push({
        style,
        apexCol: chosenApex,
        apexRow,
        heightRows,
        leftSlope,
        rightSlope,
        snowlineFrac,
        secondaryPeakOffset,
        secondaryPeakDrop,
        crestHalfWidth,
        snowNoiseSeed: rng() * 100,
        moonlitSide: rng() < 0.55 ? -1 : 1,
        hasDwarvenDoor: false,
        dwarvenDoorOffset: sampleDwarvenDoorOffset(rng),
      });
    }
  }

  if (specs.length > 0) {
    const chance = options?.dwarvenDoorChance ?? DWARVEN_DOOR_CHANCE;
    const shouldAddDoor =
      options?.forceDwarvenDoor !== undefined ? options.forceDwarvenDoor : rng() < chance;
    if (shouldAddDoor) {
      const targetIdx = selectMountainIndexForDwarvenDoor(specs, cols, rows, rng);
      if (targetIdx >= 0) {
        specs[targetIdx] = { ...specs[targetIdx]!, hasDwarvenDoor: true };
      }
    }
  }

  return specs;
}

/**
 * Rasterizes a single distant mountain spec into grid-aligned pixels:
 * - Pure `#000000` interior below the snowline (masks distant stars/aurora naturally)
 * - Muted grey snow-capped summit with organic jagged snowline
 * - Muted grey sloping ridge outlines that fade step-by-step into `#000000` blackness
 *   so no flat horizontal base is ever visible
 * - Optional faint muted-grey 5x5 micro Dwarven door + widening alpine switchback path
 *   that winds down the cliff and fades alongside the mountain's flanks
 */
export function rasterizeMountain(
  spec: DistantMountainSpec,
  cols: number,
  rows: number,
): MountainPixel[] {
  const pixels: MountainPixel[] = [];
  const h = spec.heightRows;
  const geom = computeMountainGeometry(spec);
  const { leftCols, rightCols, baseSnowRows } = geom;

  const doorPlacement = spec.hasDwarvenDoor
    ? findDwarvenDoorPlacement(spec, cols, rows, geom)
    : null;

  let pathLookup: Map<number, string> | null = null;
  if (doorPlacement && doorPlacement.pathPixels.length > 0) {
    pathLookup = new Map<number, string>();
    for (const px of doorPlacement.pathPixels) {
      pathLookup.set(px.r * cols + px.c, px.color);
    }
  }

  for (let dy = 0; dy < h; dy++) {
    const gr = spec.apexRow + dy;
    if (gr < 0 || gr >= rows) continue;

    const lCol = leftCols[dy]!;
    const rCol = rightCols[dy]!;
    const prevL = dy > 0 ? leftCols[dy - 1]! : lCol;
    const prevR = dy > 0 ? rightCols[dy - 1]! : rCol;

    // How far past the snowline this row sits (0 = at snowline, 1 = bottom fading into night)
    const belowSnowFrac = clamp((dy - baseSnowRows) / Math.max(1, h - baseSnowRows), 0, 1);

    for (let c = lCol; c <= rCol; c++) {
      if (c < 0 || c >= cols) continue;

      const isLeftOutline = c === lCol || (dy > 0 && c < prevL);
      const isRightOutline = c === rCol || (dy > 0 && c > prevR);
      const isOutline = isLeftOutline || isRightOutline || dy === 0;

      const { inSnowcap, localSnowDepth, inSecondarySnowcap } = evaluateSnowcap(spec, geom, dy, c);

      if (inSnowcap) {
        // Shaded facet split down the summit ridge for crisp retro 3D mountain depth
        const ridgeSplitCol =
          spec.apexCol +
          Math.round(Math.sin(dy * 0.35 + spec.snowNoiseSeed) * 0.9);
        const onMoonlitSide = spec.moonlitSide < 0 ? c <= ridgeSplitCol : c >= ridgeSplitCol;
        const nearSnowline = dy >= localSnowDepth - 1.2 && !inSecondarySnowcap;

        let snowColor: string;
        if (nearSnowline) {
          snowColor = onMoonlitSide ? SNOWCAP_SHADE : SNOWCAP_DEEP;
        } else if (isOutline) {
          snowColor = onMoonlitSide ? SNOWCAP_HIGHLIGHT : SNOWCAP_SHADE;
        } else {
          snowColor = onMoonlitSide ? SNOWCAP_MAIN : SNOWCAP_SHADE;
        }
        pixels.push({ c, r: gr, color: snowColor });
      } else if (isOutline) {
        // Sloping mountain ridge outline below snowline: fades smoothly into #000000 blackness
        const fadeIndex = Math.floor(belowSnowFrac * (RIDGE_FADE_STEPS.length + 1));
        if (fadeIndex < RIDGE_FADE_STEPS.length) {
          // Slightly dimmer on the shadowed flank
          const shadowShift =
            (spec.moonlitSide < 0 && isRightOutline) || (spec.moonlitSide > 0 && isLeftOutline)
              ? 1
              : 0;
          const clampedIdx = Math.min(RIDGE_FADE_STEPS.length - 1, fadeIndex + shadowShift);
          pixels.push({ c, r: gr, color: RIDGE_FADE_STEPS[clampedIdx]! });
        } else {
          // Bottom-most rows dissolve fully into night black (no hard base line!)
          pixels.push({ c, r: gr, color: '#000000' });
        }
      } else {
        if (doorPlacement) {
          const dr = gr - doorPlacement.topRow;
          const dc = c - doorPlacement.leftCol;
          if (dr >= 0 && dr < doorPlacement.sprite.length) {
            const ch = doorPlacement.sprite[dr]![dc];
            if (ch && ch !== '.') {
              const doorColor = DWARVEN_DOOR_COLORS[ch];
              if (doorColor) {
                pixels.push({ c, r: gr, color: doorColor });
                continue;
              }
            }
          }

          if (pathLookup) {
            const pathColor = pathLookup.get(gr * cols + c);
            if (pathColor) {
              pixels.push({ c, r: gr, color: pathColor });
              continue;
            }
          }
        }

        // Solid pitch-black mountain interior masks distant stars, aurora & shooting stars behind the silhouette
        pixels.push({ c, r: gr, color: '#000000' });
      }
    }
  }

  return pixels;
}

/**
 * Pre-bakes all distant mountains into a single off-screen canvas for 1-call rendering at 4K.
 * Pass 1 fills full pitch-black mountain silhouettes all the way down through continuing flanks
 * so no sky element can ever bleed through inside or below a mountain; Pass 2 renders visible
 * snowcaps, fading ridges, rock faces, and any Dwarven door (drawn last so neighbors never clip it).
 */
export function bakeMountainsCanvas(
  specs: readonly DistantMountainSpec[],
  cols: number,
  rows: number,
  pixelSize: number,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || specs.length === 0) return null;
  const offCanvas = document.createElement('canvas');
  offCanvas.width = cols * pixelSize;
  offCanvas.height = rows * pixelSize;
  const offCtx = offCanvas.getContext('2d');
  if (!offCtx) return null;

  // Pass 1: Continuous pitch-black occlusion mask behind every mountain down to the ground
  offCtx.fillStyle = '#000000';
  for (const spec of specs) {
    const geom = computeMountainGeometry(spec);
    const startRow = Math.max(0, spec.apexRow);
    for (let r = startRow; r < rows; r++) {
      const span = getMountainColumnSpanAtRow(spec, r, geom);
      if (!span) continue;
      const minC = Math.max(0, span.leftCol);
      const maxC = Math.min(cols - 1, span.rightCol);
      if (minC <= maxC) {
        offCtx.fillRect(minC * pixelSize, r * pixelSize, (maxC - minC + 1) * pixelSize, pixelSize);
      }
    }
  }

  // Pass 2: Visible mountain faces & Dwarven door on top
  const ordered = [
    ...specs.filter((s) => !s.hasDwarvenDoor),
    ...specs.filter((s) => s.hasDwarvenDoor),
  ];

  for (const spec of ordered) {
    const pixels = rasterizeMountain(spec, cols, rows);
    for (const px of pixels) {
      offCtx.fillStyle = px.color;
      offCtx.fillRect(px.c * pixelSize, px.r * pixelSize, pixelSize, pixelSize);
    }
  }

  return offCanvas;
}

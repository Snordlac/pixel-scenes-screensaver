import { clamp, hash2D } from '../engine/math.ts';
import { SNOW_DRIFT_SHADES } from './sprites.ts';

/**
 * A single opaque 3D snowbank hill layer ordered front-to-back in elevation space.
 *
 * Each layer defines a sweeping, asymmetrically wind-sculpted snowbank crest `crestY(c)`.
 * Because every closer layer (`k`) completely occludes all farther layers (`m > k`) beneath
 * its crest, opposing snowdrifts NEVER cross: a background drift cleanly terminates where
 * it tucks behind the bright white crest of a foreground drift.
 */
export interface SnowDriftHillLayer {
  /** Vertical anchor height in grid rows above the bottom of the screen. */
  readonly baseY: number;
  /** Primary sweep direction of this individual drift (+1 = down-right, -1 = down-left). */
  readonly sweepSign: -1 | 1;
  /** Vertical half-amplitude of the asymmetric snowbank crest wave (grid rows). */
  readonly amplitude: number;
  /** Horizontal angular frequency (radians per grid column). */
  readonly freq: number;
  /** Horizontal phase offset (radians). */
  readonly phase: number;
  /** Subtle secondary swell harmonic for natural hilltop irregularity. */
  readonly subFreq: number;
  readonly subPhase: number;
  readonly subAmp: number;
  /** Asymmetric dune skew creating a long sweeping diagonal flank & gentler opposite shoulder. */
  readonly skew: number;
  /** Slim maximum contour shadow thickness above this hill's crest (in grid rows). */
  readonly maxThickness: number;
  /** Base contour prominence (0.55..1.0) so some ridges read slightly crisper, others softer. */
  readonly baseProminence: number;
  /** Slow horizontal taper frequency/phase so drifts gently breathe along their sweep. */
  readonly taperFreq: number;
  readonly taperPhase: number;
  /** Precomputed vertical bounds for fast O(1) per-pixel painter's culling. */
  readonly minY: number;
  readonly maxY: number;
}

/**
 * Per-scene procedural stack of overlapping, non-crossing 3D snowdrift hills.
 *
 * Independent of wind direction: each scene randomly picks a dominant sweep side (~65% of drifts)
 * while weaving in a natural share (~35%) of opposite-angled snowbanks so lying snow reads like
 * layered winter hillsides sculpted from multiple directions.
 */
export interface SnowDriftPattern {
  /** Dominant sweep direction randomly chosen for this scene (+1 or -1). */
  readonly dominantSweepSign: -1 | 1;
  /** Ordered front-to-back stack of opaque snowbank hill layers. */
  readonly layers: readonly SnowDriftHillLayer[];
  /** Per-scene deterministic grain seeds for delicate powdery snow texture. */
  readonly grainSeedR: number;
  readonly grainSeedC: number;
}

/** Per-pattern precomputed per-column lookup tables eliminating repeated trig inside hot loops. */
interface SnowDriftColumnCache {
  readonly cols: number;
  readonly layerCount: number;
  /** crestY[layerIdx * cols + c] = evaluateHillCrestY(layers[layerIdx], c) */
  readonly crestY: Float64Array;
  /** prominence[layerIdx * cols + c] */
  readonly prominence: Float64Array;
  /** effectiveThickness[layerIdx * cols + c] */
  readonly effectiveThickness: Float64Array;
  /** fgMaxCrestY[layerIdx * cols + c] = max_{0 <= j <= layerIdx} crestY[j, c] */
  readonly fgMaxCrestY: Float64Array;
  /** fgMaxLayerIdx[layerIdx * cols + c] = argmax_{0 <= j <= layerIdx} crestY[j, c] */
  readonly fgMaxLayerIdx: Uint16Array;
  /** unoccluded[layerIdx * cols + c] = 1 iff no closer layer j < layerIdx has crestY >= target - 0.5 */
  readonly unoccluded: Uint8Array;
}

const patternCacheMap = new WeakMap<SnowDriftPattern, SnowDriftColumnCache>();

function buildPatternColumnCache(
  pattern: SnowDriftPattern,
  cols: number,
): SnowDriftColumnCache {
  const safeCols = Math.max(1, cols);
  const { layers } = pattern;
  const layerCount = layers.length;
  const total = layerCount * safeCols;

  const crestY = new Float64Array(total);
  const prominence = new Float64Array(total);
  const effectiveThickness = new Float64Array(total);
  const fgMaxCrestY = new Float64Array(total);
  const fgMaxLayerIdx = new Uint16Array(total);
  const unoccluded = new Uint8Array(total);

  for (let k = 0; k < layerCount; k++) {
    const layer = layers[k]!;
    const rowOffset = k * safeCols;
    const prevRowOffset = (k - 1) * safeCols;

    for (let c = 0; c < safeCols; c++) {
      const idx = rowOffset + c;
      const cy = evaluateHillCrestY(layer, c);
      crestY[idx] = cy;

      const taperWave = Math.sin(c * layer.taperFreq + layer.taperPhase);
      const prom = clamp(layer.baseProminence * (0.74 + 0.3 * taperWave), 0.36, 1.0);
      prominence[idx] = prom;
      effectiveThickness[idx] = Math.max(1.85, layer.maxThickness * (0.68 + 0.32 * prom));

      if (k === 0) {
        fgMaxCrestY[idx] = cy;
        fgMaxLayerIdx[idx] = 0;
        unoccluded[idx] = 1;
      } else {
        const prevMax = fgMaxCrestY[prevRowOffset + c]!;
        const prevIdx = fgMaxLayerIdx[prevRowOffset + c]!;
        unoccluded[idx] = prevMax >= cy - 0.5 ? 0 : 1;
        if (cy > prevMax) {
          fgMaxCrestY[idx] = cy;
          fgMaxLayerIdx[idx] = k;
        } else {
          fgMaxCrestY[idx] = prevMax;
          fgMaxLayerIdx[idx] = prevIdx;
        }
      }
    }
  }

  const cache: SnowDriftColumnCache = {
    cols: safeCols,
    layerCount,
    crestY,
    prominence,
    effectiveThickness,
    fgMaxCrestY,
    fgMaxLayerIdx,
    unoccluded,
  };
  patternCacheMap.set(pattern, cache);
  return cache;
}

/**
 * Ensures the column lookup table for `pattern` covers columns `0..minCols - 1`.
 * Safe to call on scene resize/reset or lazily on first access.
 */
export function ensureSnowDriftCache(
  pattern: SnowDriftPattern,
  minCols: number,
): SnowDriftColumnCache {
  const existing = patternCacheMap.get(pattern);
  if (existing && existing.cols >= minCols && existing.layerCount === pattern.layers.length) {
    return existing;
  }
  // Round up to multiples of 256 so incremental column scans build the table at most once or twice
  const targetCols = Math.max(256, Math.ceil(Math.max(1, minCols) / 256) * 256);
  return buildPatternColumnCache(pattern, targetCols);
}

/** Evaluates the asymmetric snowbank crest height `y` (rows above bottom) of `layer` at column `c`. */
export function evaluateHillCrestY(layer: SnowDriftHillLayer, c: number): number {
  // Flip theta sign with sweepSign so +1 sweeps long flanks downward left-to-right (\)
  // and -1 sweeps long flanks upward left-to-right (/)
  const theta = layer.sweepSign * c * layer.freq + layer.phase;
  const duneWave =
    Math.sin(theta) +
    layer.skew * Math.sin(2 * theta) +
    layer.skew * 0.28 * Math.sin(3 * theta);
  const subSwell = Math.sin(c * layer.subFreq + layer.subPhase) * layer.subAmp;
  return layer.baseY + duneWave * layer.amplitude + subSwell;
}

/** Fast O(1) lookup for a layer's crest height at integer column `c >= 0`. */
export function lookupHillCrestY(
  pattern: SnowDriftPattern,
  layerIdx: number,
  c: number,
): number {
  if (c >= 0 && (c | 0) === c && layerIdx >= 0 && layerIdx < pattern.layers.length) {
    const cache = ensureSnowDriftCache(pattern, c + 1);
    return cache.crestY[layerIdx * cache.cols + c]!;
  }
  const layer = pattern.layers[layerIdx];
  return layer ? evaluateHillCrestY(layer, c) : -Infinity;
}

/**
 * Evaluates the highest foreground ridge elevation `y` (rows above bottom) among
 * layer `layerIdx` and all closer layers `0..layerIdx - 1` at column `c`.
 *
 * Used to clip peeking characters cleanly behind both their own curved snowbank
 * crest AND any closer foreground hill that rises in front of them.
 */
export function evaluateForegroundCrestYAt(
  pattern: SnowDriftPattern,
  layerIdx: number,
  c: number,
): number {
  const { layers } = pattern;
  if (layers.length === 0) return -Infinity;
  const clampedIdx = clamp(layerIdx, 0, layers.length - 1);

  if (c >= 0 && (c | 0) === c) {
    const cache = ensureSnowDriftCache(pattern, c + 1);
    return cache.fgMaxCrestY[clampedIdx * cache.cols + c]!;
  }

  let maxY = evaluateHillCrestY(layers[clampedIdx]!, c);
  for (let j = 0; j < clampedIdx; j++) {
    const fg = layers[j]!;
    if (fg.maxY <= maxY) continue;
    const fgY = evaluateHillCrestY(fg, c);
    if (fgY > maxY) {
      maxY = fgY;
    }
  }
  return maxY;
}

/**
 * Returns true if layer `layerIdx`'s ridge crest at column `c` is physically visible
 * (not occluded by any closer foreground snowbank hill `j < layerIdx`).
 */
export function isHillCrestUnoccludedAt(
  pattern: SnowDriftPattern,
  layerIdx: number,
  c: number,
): boolean {
  const { layers } = pattern;
  if (layerIdx < 0 || layerIdx >= layers.length) return false;

  if (c >= 0 && (c | 0) === c) {
    const cache = ensureSnowDriftCache(pattern, c + 1);
    return cache.unoccluded[layerIdx * cache.cols + c] === 1;
  }

  const targetY = evaluateHillCrestY(layers[layerIdx]!, c);
  for (let j = 0; j < layerIdx; j++) {
    const fg = layers[j]!;
    if (fg.maxY < targetY - 0.5) continue;
    if (evaluateHillCrestY(fg, c) >= targetY - 0.5) {
      return false;
    }
  }
  return true;
}

/**
 * Generates a fresh randomized stack of overlapping, non-crossing snowdrift hills for a scene cycle.
 * Completely independent of wind direction, blending a dominant sweep (~65%) with a healthy share
 * of counter-angled drifts (~35%).
 */
export function createSnowDriftPattern(rng: () => number = Math.random): SnowDriftPattern {
  const dominantSweepSign: -1 | 1 = rng() < 0.5 ? 1 : -1;
  const layers: SnowDriftHillLayer[] = [];

  // Cover from slightly below ground up through 4K @ 6px heights (~400 rows)
  let cursorY = -12 + rng() * 6;
  let sameDirStreak = 0;
  let oppositeDirStreak = 0;

  while (cursorY <= 410) {
    // High share (~65%) in dominant direction, healthy share (~35%) in opposite direction,
    // with gentle streak capping so both angles always appear organically across any viewport height
    let useDominant: boolean;
    if (sameDirStreak >= 3) {
      useDominant = false;
    } else if (oppositeDirStreak >= 2) {
      useDominant = true;
    } else {
      useDominant = rng() < 0.65;
    }

    if (useDominant) {
      sameDirStreak++;
      oppositeDirStreak = 0;
    } else {
      oppositeDirStreak++;
      sameDirStreak = 0;
    }

    const sweepSign: -1 | 1 = useDominant ? dominantSweepSign : (-dominantSweepSign as -1 | 1);
    const wavelength = 195 + rng() * 115; // 195–310 cols -> graceful shallow diagonal snowbank slopes
    const freq = (Math.PI * 2) / wavelength;
    const amplitude = 8.5 + rng() * 5.0;
    const skew = 0.15 + rng() * 0.07;
    const subAmp = 0.8 + rng() * 0.9;
    // Max envelope of sin(t) + skew*sin(2t) + 0.28*skew*sin(3t) is safely bounded by 1 + 1.28*skew
    const verticalExtent = amplitude * (1 + 1.28 * skew) + subAmp + 0.5;

    layers.push({
      baseY: cursorY,
      sweepSign,
      amplitude,
      freq,
      phase: rng() * Math.PI * 2,
      subFreq: 0.032 + rng() * 0.02,
      subPhase: rng() * Math.PI * 2,
      subAmp,
      skew,
      // Sleek, slim unbroken contour thickness: ~2 to 3 rows max (half of old thick ribbons)
      maxThickness: 2.1 + rng() * 1.0,
      baseProminence: 0.65 + rng() * 0.35,
      taperFreq: 0.013 + rng() * 0.011,
      taperPhase: rng() * Math.PI * 2,
      minY: cursorY - verticalExtent,
      maxY: cursorY + verticalExtent,
    });

    // Staggered vertical spacing smaller than peak-to-trough swing ensures natural hill-behind-hill occlusion
    cursorY += 12.5 + rng() * 5.0;
  }

  return {
    dominantSweepSign,
    layers,
    grainSeedR: 127.1 + rng() * 90,
    grainSeedC: 311.7 + rng() * 90,
  };
}

/**
 * Computes the continuous 3D snowdrift shadow intensity in [0, 1] at cell `(r, c)`
 * using strict front-to-back painter's occlusion.
 *
 * For pixel `(c, y)`:
 * - Walk snowbank layers from front (closest/lowest) to back (farthest/highest).
 * - Stop at the first layer `k` whose `crestY(c) >= y` (the visible snowbank at this pixel);
 *   every layer behind `k` is physically occluded and ignored.
 * - Among foreground layers `j < k` strictly in front of `(c, y)` (`crestY_j(c) < y`),
 *   ONLY the single highest foreground crest casts a slim, soft concave shadow just above
 *   its bright white ridge lip.
 *
 * Consequently, drifts NEVER cross each other — background drifts always end cleanly behind
 * foreground crests.
 */
export function evaluateSnowDriftShadow(
  pattern: SnowDriftPattern,
  r: number,
  c: number,
  rows: number,
): number {
  const y = Math.max(0, rows - 1 - r);
  const { layers } = pattern;
  if (layers.length === 0) return 0;

  if (c >= 0 && (c | 0) === c) {
    const cache = ensureSnowDriftCache(pattern, c + 1);
    const stride = cache.cols;
    let maxFgCrestY = -Infinity;
    let occludingIdx = -1;

    for (let k = 0; k < layers.length; k++) {
      const layer = layers[k]!;
      if (y < layer.minY) break;
      if (y > layer.maxY + layer.maxThickness + 0.5) continue;

      const crestY = cache.crestY[k * stride + c]!;
      if (crestY >= y) break;

      if (crestY > maxFgCrestY) {
        maxFgCrestY = crestY;
        occludingIdx = k;
      }
    }

    if (occludingIdx < 0) return 0;

    const flatIdx = occludingIdx * stride + c;
    const dist = y - maxFgCrestY;
    const effectiveThickness = cache.effectiveThickness[flatIdx]!;
    if (dist >= effectiveThickness) return 0;

    const t = 1 - dist / effectiveThickness;
    return clamp(Math.pow(t, 1.2) * cache.prominence[flatIdx]!, 0, 1);
  }

  let maxFgCrestY = -Infinity;
  let occludingLayer: SnowDriftHillLayer | null = null;

  for (let k = 0; k < layers.length; k++) {
    const layer = layers[k]!;

    // Fast O(1) vertical bounds culling:
    // If y is strictly below this hill's lowest possible point, this hill covers (c, y) -> stop!
    if (y < layer.minY) break;
    // If even this hill's highest peak + shadow reach lies below y, it cannot cast a shadow here
    if (y > layer.maxY + layer.maxThickness + 0.5) continue;

    const crestY = evaluateHillCrestY(layer, c);
    if (crestY >= y) {
      // Layer k is the visible foreground snowbank covering (c, y); everything behind it is hidden
      break;
    }

    if (crestY > maxFgCrestY) {
      maxFgCrestY = crestY;
      occludingLayer = layer;
    }
  }

  if (!occludingLayer) return 0;

  const dist = y - maxFgCrestY; // strictly > 0 rows above the highest foreground crest
  return evaluateLayerShadowFromDist(occludingLayer, c, dist);
}

/** Evaluates the raw concave shadow intensity cast by `layer` at elevation `dist > 0` above its crest. */
function evaluateLayerShadowFromDist(layer: SnowDriftHillLayer, c: number, dist: number): number {
  const taperWave = Math.sin(c * layer.taperFreq + layer.taperPhase);
  const prominence = clamp(layer.baseProminence * (0.74 + 0.3 * taperWave), 0.36, 1.0);
  // Keep effective thickness >= 1.85 rows so slim lines stay silky and unbroken without 1-px gaps
  const effectiveThickness = Math.max(1.85, layer.maxThickness * (0.68 + 0.32 * prominence));

  if (dist >= effectiveThickness) return 0;

  const t = 1 - dist / effectiveThickness;
  return clamp(Math.pow(t, 1.2) * prominence, 0, 1);
}

/**
 * Computes the highest grid row `r` (smallest row index) at column `c` occupied by
 * foreground snowbank layers `0..layerIdx` OR their visible grey contour line
 * (`soft`, `shadow`, or `crease`, plus always the primary ridge crease row `crestCeil - 1`).
 *
 * Drawing peeking characters strictly at `gr < clipRow` guarantees that every pixel stays
 * completely behind both the foreground snowbank and its grey contour lines.
 */
export function evaluateForegroundDriftClipRow(
  pattern: SnowDriftPattern,
  layerIdx: number,
  c: number,
  rows: number,
): number {
  const { layers } = pattern;
  if (layers.length === 0) return rows;
  const clampedIdx = clamp(layerIdx, 0, layers.length - 1);

  let maxFgCrestY: number;
  let prominence: number;
  let effectiveThickness: number;

  if (c >= 0 && (c | 0) === c) {
    const cache = ensureSnowDriftCache(pattern, c + 1);
    const stride = cache.cols;
    const cellIdx = clampedIdx * stride + c;
    maxFgCrestY = cache.fgMaxCrestY[cellIdx]!;
    const occIdx = cache.fgMaxLayerIdx[cellIdx]!;
    const occFlat = occIdx * stride + c;
    prominence = cache.prominence[occFlat]!;
    effectiveThickness = cache.effectiveThickness[occFlat]!;
  } else {
    let occludingLayer = layers[clampedIdx]!;
    maxFgCrestY = evaluateHillCrestY(occludingLayer, c);
    for (let j = 0; j < clampedIdx; j++) {
      const fg = layers[j]!;
      if (fg.maxY <= maxFgCrestY) continue;
      const fgY = evaluateHillCrestY(fg, c);
      if (fgY > maxFgCrestY) {
        maxFgCrestY = fgY;
        occludingLayer = fg;
      }
    }
    const taperWave = Math.sin(c * occludingLayer.taperFreq + occludingLayer.taperPhase);
    prominence = clamp(occludingLayer.baseProminence * (0.74 + 0.3 * taperWave), 0.36, 1.0);
    effectiveThickness = Math.max(1.85, occludingLayer.maxThickness * (0.68 + 0.32 * prominence));
  }

  const crestCeil = Math.ceil(rows - 1 - maxFgCrestY);
  // Always preserve the foreground snowbank (>= crestCeil) and primary ridge crease row (crestCeil - 1)
  let clipRow = crestCeil - 1;

  // Also preserve any visible upper grey contour rows (soft / shadow / crease -> shadow >= 0.30)
  const maxCheckOffset = Math.ceil(effectiveThickness) + 1;
  for (let offset = 2; offset <= maxCheckOffset; offset++) {
    const r = crestCeil - offset;
    if (r < 0) break;
    const dist = rows - 1 - r - maxFgCrestY;
    if (dist >= effectiveThickness) break;
    const t = 1 - dist / effectiveThickness;
    const rawShadow = clamp(Math.pow(t, 1.2) * prominence, 0, 1);
    if (rawShadow < 0.08) break;

    const grain = hash2D(r, c, pattern.grainSeedR, pattern.grainSeedC);
    const feather = rawShadow < 0.72 ? (grain - 0.5) * 0.08 : 0;
    const shadow = clamp(rawShadow + feather, 0, 1);
    if (shadow >= 0.30) {
      clipRow = r;
    }
  }

  return clipRow;
}

/**
 * Resolves the ultra-subtle 5-step pixel-art color for a settled snow cell at `(r, c)`.
 *
 * Includes gentle deterministic micro-feathering along fading drift edges plus a tiny
 * powdery off-white frost grain (~8%) across open pure-white snow.
 *
 * @param surfaceDepth Rows below the exposed sky snow surface:
 *   - `0`: exposed top crust / tree or cabin ledge dusting -> crisp pure white
 *   - `1`: 1 row beneath exposed top crust -> softly eased contour transition
 *   - `>= 2`: full interior 3D snowdrift ridge shading
 */
export function sampleSnowDriftColor(
  pattern: SnowDriftPattern,
  r: number,
  c: number,
  rows: number,
  surfaceDepth = 2,
): string {
  if (surfaceDepth <= 0) {
    return SNOW_DRIFT_SHADES.crest;
  }

  const rawShadow = evaluateSnowDriftShadow(pattern, r, c, rows);
  const depthScale = surfaceDepth === 1 ? 0.65 : 1.0;
  const baseShadow = rawShadow * depthScale;

  // Deterministic per-cell hash for delicate powdery edge feathering & subtle open-snow grain
  const grain = hash2D(r, c, pattern.grainSeedR, pattern.grainSeedC);

  if (baseShadow >= 0.08) {
    const feather = baseShadow < 0.72 ? (grain - 0.5) * 0.08 : 0;
    const shadow = clamp(baseShadow + feather, 0, 1);

    if (shadow >= 0.80) return SNOW_DRIFT_SHADES.crease;
    if (shadow >= 0.54) return SNOW_DRIFT_SHADES.shadow;
    if (shadow >= 0.30) return SNOW_DRIFT_SHADES.soft;
    if (shadow >= 0.14) return SNOW_DRIFT_SHADES.whisper;
    return SNOW_DRIFT_SHADES.crest;
  }

  // Tiny hint of powdery off-white snow texture inside open sunlit snowbanks (~7.5% whisper, ~1.2% soft)
  if (grain > 0.988) return SNOW_DRIFT_SHADES.soft;
  if (grain > 0.913) return SNOW_DRIFT_SHADES.whisper;
  return SNOW_DRIFT_SHADES.crest;
}

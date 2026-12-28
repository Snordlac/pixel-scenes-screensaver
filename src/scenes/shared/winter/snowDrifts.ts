import { clamp, hash2D } from '../../../engine/math.ts';
import { SNOW_DRIFT_SHADES } from './sprites.ts';

/**
 * A single opaque 3D snowbank hill layer ordered front-to-back in elevation space.
 */
export interface SnowDriftHillLayer {
  readonly baseY: number;
  readonly sweepSign: -1 | 1;
  readonly amplitude: number;
  readonly freq: number;
  readonly phase: number;
  readonly subFreq: number;
  readonly subPhase: number;
  readonly subAmp: number;
  readonly skew: number;
  readonly maxThickness: number;
  readonly baseProminence: number;
  readonly taperFreq: number;
  readonly taperPhase: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * Per-scene procedural stack of overlapping, non-crossing 3D snowdrift hills.
 */
export interface SnowDriftPattern {
  readonly dominantSweepSign: -1 | 1;
  readonly layers: readonly SnowDriftHillLayer[];
  readonly grainSeedR: number;
  readonly grainSeedC: number;
}

interface SnowDriftColumnCache {
  readonly cols: number;
  readonly layerCount: number;
  readonly crestY: Float64Array;
  readonly prominence: Float64Array;
  readonly effectiveThickness: Float64Array;
  readonly fgMaxCrestY: Float64Array;
  readonly fgMaxLayerIdx: Uint16Array;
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

export function ensureSnowDriftCache(
  pattern: SnowDriftPattern,
  minCols: number,
): SnowDriftColumnCache {
  const existing = patternCacheMap.get(pattern);
  if (existing && existing.cols >= minCols && existing.layerCount === pattern.layers.length) {
    return existing;
  }
  const targetCols = Math.max(256, Math.ceil(Math.max(1, minCols) / 256) * 256);
  return buildPatternColumnCache(pattern, targetCols);
}

export function evaluateHillCrestY(layer: SnowDriftHillLayer, c: number): number {
  const theta = layer.sweepSign * c * layer.freq + layer.phase;
  const duneWave =
    Math.sin(theta) +
    layer.skew * Math.sin(2 * theta) +
    layer.skew * 0.28 * Math.sin(3 * theta);
  const subSwell = Math.sin(c * layer.subFreq + layer.subPhase) * layer.subAmp;
  return layer.baseY + duneWave * layer.amplitude + subSwell;
}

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

export function createSnowDriftPattern(rng: () => number = Math.random): SnowDriftPattern {
  const dominantSweepSign: -1 | 1 = rng() < 0.5 ? 1 : -1;
  const layers: SnowDriftHillLayer[] = [];

  let cursorY = -12 + rng() * 6;
  let sameDirStreak = 0;
  let oppositeDirStreak = 0;

  while (cursorY <= 410) {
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
    const wavelength = 195 + rng() * 115;
    const freq = (Math.PI * 2) / wavelength;
    const amplitude = 8.5 + rng() * 5.0;
    const skew = 0.15 + rng() * 0.07;
    const subAmp = 0.8 + rng() * 0.9;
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
      maxThickness: 2.1 + rng() * 1.0,
      baseProminence: 0.65 + rng() * 0.35,
      taperFreq: 0.013 + rng() * 0.011,
      taperPhase: rng() * Math.PI * 2,
      minY: cursorY - verticalExtent,
      maxY: cursorY + verticalExtent,
    });

    cursorY += 12.5 + rng() * 5.0;
  }

  return {
    dominantSweepSign,
    layers,
    grainSeedR: 127.1 + rng() * 90,
    grainSeedC: 311.7 + rng() * 90,
  };
}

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
    if (y < layer.minY) break;
    if (y > layer.maxY + layer.maxThickness + 0.5) continue;

    const crestY = evaluateHillCrestY(layer, c);
    if (crestY >= y) break;

    if (crestY > maxFgCrestY) {
      maxFgCrestY = crestY;
      occludingLayer = layer;
    }
  }

  if (!occludingLayer) return 0;

  const dist = y - maxFgCrestY;
  return evaluateLayerShadowFromDist(occludingLayer, c, dist);
}

function evaluateLayerShadowFromDist(layer: SnowDriftHillLayer, c: number, dist: number): number {
  const taperWave = Math.sin(c * layer.taperFreq + layer.taperPhase);
  const prominence = clamp(layer.baseProminence * (0.74 + 0.3 * taperWave), 0.36, 1.0);
  const effectiveThickness = Math.max(1.85, layer.maxThickness * (0.68 + 0.32 * prominence));

  if (dist >= effectiveThickness) return 0;

  const t = 1 - dist / effectiveThickness;
  return clamp(Math.pow(t, 1.2) * prominence, 0, 1);
}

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
  let clipRow = crestCeil - 1;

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

  if (grain > 0.988) return SNOW_DRIFT_SHADES.soft;
  if (grain > 0.913) return SNOW_DRIFT_SHADES.whisper;
  return SNOW_DRIFT_SHADES.crest;
}

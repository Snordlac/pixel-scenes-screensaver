import { clamp, getWindSpeedForStrength, randomInt } from './math.ts';
import type { WindDirection, WindStrength } from './types.ts';

export type GustPhase = 'manual' | 'calm' | 'building' | 'gusting' | 'subsiding';

export interface WindInputConfig {
  readonly windStrength: WindStrength;
  readonly windDirection: WindDirection;
  readonly dynamicGusts: boolean;
}

export interface EffectiveWindState {
  /** Signed horizontal push in grid columns per 60Hz tick (negative = West, positive = East). */
  readonly speedColsPerFrame: number;
  /** Effective directional sign (-1 = West, 0 = None, 1 = East). */
  readonly direction: WindDirection;
  /** Normalized gust intensity in [0, 1] (0 = calm/manual, 1 = peak gust). */
  readonly gustIntensity: number;
  readonly phase: GustPhase;
}

interface GustProfile {
  readonly minSpeed: number;
  readonly maxSpeed: number;
  readonly buildMin: number;
  readonly buildMax: number;
  readonly holdMin: number;
  readonly holdMax: number;
  readonly subsideMin: number;
  readonly subsideMax: number;
  readonly calmMin: number;
  readonly calmMax: number;
}

/**
 * Scales gust intensity and duration naturally with the base `windStrength`:
 * - `0` (None / Cozy Flurry): brief, gentle 1–2s passing breeze (never strong)
 * - `1–2` (Light / Moderate): soft-to-moderate gusts lasting ~2–4s
 * - `3–4` (Strong / Blizzard): powerful surging storm gusts lasting ~4–8s
 */
export function getGustProfileForStrength(windStrength: WindStrength): GustProfile {
  if (windStrength === 0) {
    return {
      minSpeed: 0.16,
      maxSpeed: 0.28,
      buildMin: 24,   // ~0.4s ease in
      buildMax: 38,   // ~0.6s ease in
      holdMin: 55,    // ~0.9s peak
      holdMax: 105,   // ~1.75s peak
      subsideMin: 36, // ~0.6s ease out
      subsideMax: 54, // ~0.9s ease out
      calmMin: 900,   // ~15s calm lull
      calmMax: 1800,  // ~30s calm lull
    };
  }

  if (windStrength <= 2) {
    return {
      minSpeed: 0.24,
      maxSpeed: 0.48,
      buildMin: 50,
      buildMax: 90,
      holdMin: 120,   // ~2s
      holdMax: 240,   // ~4s
      subsideMin: 65,
      subsideMax: 105,
      calmMin: 960,
      calmMax: 1920,
    };
  }

  // Strong / Blizzard surging storm gusts
  return {
    minSpeed: 0.55,
    maxSpeed: 1.1,
    buildMin: 90,
    buildMax: 150,
    holdMin: 240,     // ~4s
    holdMax: 520,     // ~8.7s
    subsideMin: 120,
    subsideMax: 200,
    calmMin: 720,
    calmMax: 1500,
  };
}

/**
 * Season-agnostic organic wind & gust state machine.
 *
 * - When `dynamicGusts` is false, outputs exact manual wind from `windStrength` & `windDirection`.
 * - When `dynamicGusts` is true, cycles naturally between calm lulls and gusts scaled to `windStrength`
 *   (brief 1–2s gentle breezes when base wind is None; powerful surges in Blizzard mode).
 * - Designed to be shared unchanged across Christmas, Winter, Spring, Summer, and Autumn forks.
 */
export class DynamicGustController {
  private phase: GustPhase = 'calm';
  private phaseTimer = 720;
  private phaseDuration = 720;
  private gustDirection: -1 | 1 = 1;
  private peakGustSpeed = 0.22;
  private currentGustSpeed = 0;
  private wavePhase = 0;

  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    this.reset();
  }

  public reset(windStrength: WindStrength = 0): void {
    const profile = getGustProfileForStrength(windStrength);
    this.phase = 'calm';
    this.phaseDuration = randomInt(Math.round(profile.calmMin * 0.6), Math.round(profile.calmMax * 0.6), this.rng);
    this.phaseTimer = this.phaseDuration;
    this.gustDirection = this.rng() < 0.5 ? -1 : 1;
    this.peakGustSpeed = profile.minSpeed + this.rng() * (profile.maxSpeed - profile.minSpeed);
    this.currentGustSpeed = 0;
    this.wavePhase = this.rng() * Math.PI * 2;
  }

  /** Immediately initiates a gust scaled appropriately to `windStrength` (for Dev Tools previewing). */
  public triggerGustNow(
    preferredDirection: WindDirection = 0,
    windStrength: WindStrength = 0,
  ): void {
    const profile = getGustProfileForStrength(windStrength);
    this.gustDirection =
      preferredDirection !== 0 ? preferredDirection : this.rng() < 0.5 ? -1 : 1;
    this.peakGustSpeed = profile.minSpeed + this.rng() * (profile.maxSpeed - profile.minSpeed);
    this.phase = 'building';
    this.phaseDuration = randomInt(profile.buildMin, profile.buildMax, this.rng);
    this.phaseTimer = this.phaseDuration;
  }

  public step(config: WindInputConfig): EffectiveWindState {
    const manualSpeed = getWindSpeedForStrength(config.windStrength);

    if (!config.dynamicGusts) {
      this.currentGustSpeed = 0;
      const signed = manualSpeed * config.windDirection;
      return {
        speedColsPerFrame: signed,
        direction: config.windStrength > 0 ? config.windDirection : 0,
        gustIntensity: 0,
        phase: 'manual',
      };
    }

    const profile = getGustProfileForStrength(config.windStrength);
    // Cap peakGustSpeed immediately if user lowers base wind (e.g. Blizzard -> Cozy Flurry)
    if (this.peakGustSpeed > profile.maxSpeed) {
      this.peakGustSpeed = profile.maxSpeed;
    }

    this.wavePhase += 0.055;

    if (config.windDirection !== 0) {
      this.gustDirection = config.windDirection;
    }

    this.phaseTimer--;
    if (this.phaseTimer <= 0) {
      this.advancePhase(config.windDirection, profile);
    }

    const progress = clamp(1 - this.phaseTimer / Math.max(1, this.phaseDuration), 0, 1);
    const organicSwell =
      0.9 + 0.1 * Math.sin(this.wavePhase) + 0.05 * Math.cos(this.wavePhase * 2.1);

    let envelope = 0;
    if (this.phase === 'calm') {
      envelope = 0;
    } else if (this.phase === 'building') {
      envelope = progress * progress * (3 - 2 * progress);
    } else if (this.phase === 'gusting') {
      envelope = 1;
    } else if (this.phase === 'subsiding') {
      const inv = 1 - progress;
      envelope = inv * inv * (3 - 2 * inv);
    }

    // Respond snappier on short 1-2s gusts so the breeze rises and settles cleanly
    const smoothing = config.windStrength === 0 ? 0.16 : 0.09;
    const gustBonus = this.peakGustSpeed * envelope * organicSwell;
    this.currentGustSpeed += (gustBonus - this.currentGustSpeed) * smoothing;

    if (this.phase === 'calm' && this.currentGustSpeed < 0.005) {
      this.currentGustSpeed = 0;
    }

    const effectiveMagnitude = manualSpeed + this.currentGustSpeed;
    const effectiveDirection: WindDirection =
      effectiveMagnitude > 0.02 ? this.gustDirection : 0;

    return {
      speedColsPerFrame: effectiveMagnitude * effectiveDirection,
      direction: effectiveDirection,
      gustIntensity: clamp(envelope, 0, 1),
      phase: this.phase,
    };
  }

  public isGusting(): boolean {
    return this.phase === 'building' || this.phase === 'gusting' || this.phase === 'subsiding';
  }

  public getPhase(): GustPhase {
    return this.phase;
  }

  private advancePhase(preferredDirection: WindDirection, profile: GustProfile): void {
    if (this.phase === 'calm') {
      this.gustDirection =
        preferredDirection !== 0 ? preferredDirection : this.rng() < 0.5 ? -1 : 1;
      this.peakGustSpeed =
        profile.minSpeed + this.rng() * (profile.maxSpeed - profile.minSpeed);
      this.phase = 'building';
      this.phaseDuration = randomInt(profile.buildMin, profile.buildMax, this.rng);
    } else if (this.phase === 'building') {
      this.phase = 'gusting';
      this.phaseDuration = randomInt(profile.holdMin, profile.holdMax, this.rng);
    } else if (this.phase === 'gusting') {
      this.phase = 'subsiding';
      this.phaseDuration = randomInt(profile.subsideMin, profile.subsideMax, this.rng);
    } else {
      this.phase = 'calm';
      this.phaseDuration = randomInt(profile.calmMin, profile.calmMax, this.rng);
    }
    this.phaseTimer = this.phaseDuration;
  }
}

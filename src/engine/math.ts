import type { WindStrength } from './types.ts';

/**
 * Shared horizontal wind speed lookup table indexed by windStrength (0..4).
 * 0 = None, 1 = Light, 2 = Moderate, 3 = Strong, 4 = Blizzard / Hurricane
 */
export const WIND_STRENGTH_SPEEDS: readonly [number, number, number, number, number] = [
  0,
  0.18,
  0.45,
  0.95,
  2.15,
];

export function getWindSpeedForStrength(strength: WindStrength): number {
  return WIND_STRENGTH_SPEEDS[strength] ?? 0;
}

/** Clamps a finite number into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Returns a random integer in [min, max] inclusive. */
export function randomInt(min: number, max: number, rng: () => number = Math.random): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Returns a random element from a non-empty array. */
export function randomChoice<T>(arr: readonly T[], rng: () => number = Math.random): T {
  const index = Math.floor(rng() * arr.length);
  const item = arr[index];
  if (item === undefined) {
    throw new Error('randomChoice requires a non-empty array');
  }
  return item;
}

/** Returns a Fisher-Yates shuffled shallow copy without mutating the input array. */
export function shuffledCopy<T>(arr: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

/** Deterministic 2D hash returning a pseudo-random float in [0, 1). */
export function hash2D(r: number, c: number, multR: number, multC: number): number {
  const val = Math.sin(r * multR + c * multC) * 43758.5453;
  return val - Math.floor(val);
}

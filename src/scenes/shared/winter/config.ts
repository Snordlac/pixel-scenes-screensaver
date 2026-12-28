import { clamp } from '../../../engine/math.ts';
import {
  ALLOWED_PIXEL_SCALES,
  type PixelScale,
  type WindDirection,
  type WindStrength,
} from '../../../engine/types.ts';

export const SHARED_ENGINE_SETTINGS = {
  pixelSize: 8,                   // Screen pixels per retro grid cell
  uiHideDelayMs: 5000,            // Milliseconds of inactivity before HUD fades out
  snowResetThresholdRow: 4,       // Row from top checked for full-screen snow reset
  snowResetCoverageRatio: 0.85,   // Fraction of columns filled at threshold row to reset
  minHudViewportWidth: 360,       // Hide HUD automatically on tiny Windows preview panes
  minHudViewportHeight: 220,
} as const;

export interface WinterWeatherSettings extends Record<string, unknown> {
  pixelSize: PixelScale;
  fallSpeedMultiplier: number;
  flakeCount: number;
  windMultiplier: number;
  windStrength: WindStrength;
  windDirection: WindDirection;
  dynamicGusts: boolean;
  forcedScreens: number; // 0 = Auto-detect spanned screens
}

export const DEFAULT_WINTER_WEATHER_SETTINGS: WinterWeatherSettings = {
  pixelSize: 8,
  fallSpeedMultiplier: 1.7,
  flakeCount: 300,
  windMultiplier: 1.0,
  windStrength: 0,
  windDirection: 0,
  dynamicGusts: false,
  forcedScreens: 0,
};

export interface WeatherPreset<TSettings = WinterWeatherSettings> {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly values: Partial<TSettings>;
}

export const WIND_STRENGTH_LABELS: readonly [string, string, string, string, string] = [
  'None',
  'Light',
  'Moderate',
  'Strong',
  'Blizzard',
];

export function sanitizePixelScale(value: unknown, fallback: PixelScale): PixelScale {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  let closest: PixelScale = fallback;
  let bestDist = Infinity;
  for (const scale of ALLOWED_PIXEL_SCALES) {
    const dist = Math.abs(scale - value);
    if (dist < bestDist) {
      bestDist = dist;
      closest = scale;
    }
  }
  return closest;
}

export function sanitizeWinterWeatherSettings(
  raw: Partial<WinterWeatherSettings>,
  defaults: WinterWeatherSettings = DEFAULT_WINTER_WEATHER_SETTINGS,
): WinterWeatherSettings {
  const num = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;

  const rawWindStrength = Math.round(clamp(num(raw.windStrength, defaults.windStrength), 0, 4));
  const rawWindDirection = Math.round(clamp(num(raw.windDirection, defaults.windDirection), -1, 1));

  return {
    pixelSize: sanitizePixelScale(raw.pixelSize, defaults.pixelSize),
    fallSpeedMultiplier:
      Math.round(clamp(num(raw.fallSpeedMultiplier, defaults.fallSpeedMultiplier), 0.2, 3.0) * 10) /
      10,
    flakeCount: Math.round(clamp(num(raw.flakeCount, defaults.flakeCount), 50, 400) / 25) * 25,
    windMultiplier:
      Math.round(clamp(num(raw.windMultiplier, defaults.windMultiplier), 0.0, 2.0) * 10) / 10,
    windStrength: rawWindStrength as WindStrength,
    windDirection: rawWindDirection as WindDirection,
    dynamicGusts:
      typeof raw.dynamicGusts === 'boolean' ? raw.dynamicGusts : defaults.dynamicGusts,
    forcedScreens: Math.round(clamp(num(raw.forcedScreens, defaults.forcedScreens), 0, 4)),
  };
}

/** Shared winter biome tuning (sky, moon, aurora, trees, smoke, mountains, drift animals). */
export const SHARED_WINTER_TUNING = {
  stars: {
    minPerScreen: 3,
    maxPerScreen: 5,
    maxSkyRowRatio: 0.35,
    maxPinprickRowRatio: 0.5, // Entire starry sky stays strictly in the upper half of the screen
  },
  trees: {
    minPerScreen: 2,
    maxPerScreen: 4,
    winterMinPerScreen: 4, // 1 Snowman + 3..5 Winter trees per 1080p zone (showcases all 3 tree styles)
    winterMaxPerScreen: 6,
    maxHeightRatio: 0.25,  // Winter trees stay strictly <= 25% of viewport height from bottom
    minBaubleDensity: 0.07,
    maxBaubleDensity: 0.38,
    twinkleFraction: 0.25,
  },
  moon: {
    row: 4,
    speedColsPerFrame: 0.004,
    multiScreenSpeed: 0.00024,
    sparkleEligibility: 0.24, // 24% of snow pixels beneath moon catch a glint
    settledSparkleBaseSpeed: 0.0048,
    settledSparkleSpeedRange: 0.0066,
    flakeSparkleSpeed: 0.0096,
    beamHalfWidth: 8.5,
    flakeBeamHalfWidth: 7.5,
  },
  aurora: {
    phaseStep: 0.014,
    maxSkyRowRatio: 0.34,
    alphaSteps: 24,
  },
  shootingStar: {
    initialDelayMin: 240,   // ~4s at 60Hz
    initialDelayRange: 300,
    repeatDelayMin: 600,    // ~10s at 60Hz
    repeatDelayRange: 840,
    maxBurstFrames: 34,
  },
  smoke: {
    spawnMinFrames: 12,
    spawnRangeFrames: 10,
    maxAgeMin: 210,
    maxAgeRange: 80,
  },
  mountains: {
    dwarvenDoorChance: 0.1, // 10% chance per scene start/refresh for 1 mountain to show a faint Dwarven door
  },
  driftAnimals: {
    maxActive: 2,                  // Hard cap: at most 2 animals peeking at once
    initialDelayMinFrames: 300,    // ~5s after first visible snow drift line appears
    initialDelayRangeFrames: 360,  // +0..6s (5–11s for first cheerful peek once drifts appear)
    spawnIntervalMinFrames: 1350,  // ~22.5s at 60Hz
    spawnIntervalRangeFrames: 900, // +0..15s -> ~22.5–37.5s (averages ~30 seconds)
    pairChance: 0.35,              // 35% chance a second friend pops up shortly after
    pairStaggerMinFrames: 36,      // ~0.6s stagger for second friend
    pairStaggerRangeFrames: 64,    // +0..1.05s stagger
    popUpFrames: 25,               // ~0.42s eased pop-up from behind snow drift
    stayMinFrames: 230,            // ~3.8s minimum peeking duration
    stayRangeFrames: 70,           // +0..1.2s -> ~3.8–5.0s looking around, twitching & waggling
    popDownFrames: 22,             // ~0.37s smooth duck back behind drift
    minSpacingCols: 22,            // Minimum separation when 2 animals peek together
  },
} as const;

import { clamp } from '../engine/math.ts';
import type { WindDirection, WindStrength } from '../engine/types.ts';

export const SETTINGS_STORAGE_KEY = 'pixel_christmas_settings_v1';
export const MULTISCREEN_CHANNEL_NAME = 'pixel_christmas_multiscreen_v1';

export const ENGINE_SETTINGS = {
  pixelSize: 8,                   // Screen pixels per retro grid cell
  uiHideDelayMs: 5000,            // Milliseconds of inactivity before HUD fades out
  snowResetThresholdRow: 4,       // Row from top checked for full-screen snow reset
  snowResetCoverageRatio: 0.85,   // Fraction of columns filled at threshold row to reset
  minHudViewportWidth: 360,       // Hide HUD automatically on tiny Windows preview panes
  minHudViewportHeight: 220,
} as const;

export type PixelScale = 6 | 8 | 10 | 12;

export const ALLOWED_PIXEL_SCALES: readonly PixelScale[] = [6, 8, 10, 12];

export interface ChristmasUserSettings extends Record<string, unknown> {
  pixelSize: PixelScale;
  fallSpeedMultiplier: number;
  flakeCount: number;
  windMultiplier: number;
  windStrength: WindStrength;
  windDirection: WindDirection;
  dynamicGusts: boolean;
  forcedScreens: number; // 0 = Auto-detect spanned screens
}

export const DEFAULT_USER_SETTINGS: ChristmasUserSettings = {
  pixelSize: 8,
  fallSpeedMultiplier: 1.7,
  flakeCount: 300,
  windMultiplier: 1.0,
  windStrength: 0,
  windDirection: 0,
  dynamicGusts: false,
  forcedScreens: 0,
};

export interface WeatherPreset {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly values: Partial<ChristmasUserSettings>;
}

/** One-click weather moods (never override display preferences like pixelSize or forcedScreens). */
export const CHRISTMAS_WEATHER_PRESETS: readonly WeatherPreset[] = [
  {
    id: 'silent-night',
    label: 'Silent Night',
    description: 'Calm, slow drifting snowfall with zero wind',
    values: {
      fallSpeedMultiplier: 1.1,
      flakeCount: 175,
      windMultiplier: 0.6,
      windStrength: 0,
      windDirection: 0,
      dynamicGusts: false,
    },
  },
  {
    id: 'cozy-flurry',
    label: 'Cozy Flurry',
    description: 'Classic 90s snowfall with gentle, natural passing gusts',
    values: {
      fallSpeedMultiplier: 1.7,
      flakeCount: 300,
      windMultiplier: 1.0,
      windStrength: 0,
      windDirection: 0,
      dynamicGusts: true,
    },
  },
  {
    id: 'blizzard',
    label: 'Blizzard',
    description: 'Fast, dense driving snowstorm with strong gusts',
    values: {
      fallSpeedMultiplier: 2.5,
      flakeCount: 400,
      windMultiplier: 1.7,
      windStrength: 3,
      windDirection: 1,
      dynamicGusts: true,
    },
  },
];

export const WIND_STRENGTH_LABELS: readonly [string, string, string, string, string] = [
  'None',
  'Light',
  'Moderate',
  'Strong',
  'Blizzard',
];

function sanitizePixelScale(value: unknown, fallback: PixelScale): PixelScale {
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

export function sanitizeUserSettings(
  raw: Partial<ChristmasUserSettings>,
  defaults: ChristmasUserSettings = DEFAULT_USER_SETTINGS,
): ChristmasUserSettings {
  const num = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;

  const rawWindStrength = Math.round(clamp(num(raw.windStrength, defaults.windStrength), 0, 4));
  const rawWindDirection = Math.round(clamp(num(raw.windDirection, defaults.windDirection), -1, 1));

  return {
    pixelSize: sanitizePixelScale(raw.pixelSize, defaults.pixelSize),
    fallSpeedMultiplier: Math.round(clamp(num(raw.fallSpeedMultiplier, defaults.fallSpeedMultiplier), 0.2, 3.0) * 10) / 10,
    flakeCount: Math.round(clamp(num(raw.flakeCount, defaults.flakeCount), 50, 400) / 25) * 25,
    windMultiplier: Math.round(clamp(num(raw.windMultiplier, defaults.windMultiplier), 0.0, 2.0) * 10) / 10,
    windStrength: rawWindStrength as WindStrength,
    windDirection: rawWindDirection as WindDirection,
    dynamicGusts: typeof raw.dynamicGusts === 'boolean' ? raw.dynamicGusts : defaults.dynamicGusts,
    forcedScreens: Math.round(clamp(num(raw.forcedScreens, defaults.forcedScreens), 0, 4)),
  };
}

/** Tunable parameters for every visual system in the Christmas scene. */
export const SCENE_TUNING = {
  stars: {
    minPerScreen: 3,
    maxPerScreen: 5,
    maxSkyRowRatio: 0.35,
    maxPinprickRowRatio: 0.5, // Entire starry sky stays strictly in the upper half of the screen
  },
  trees: {
    minPerScreen: 2,
    maxPerScreen: 4,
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
  santa: {
    speed: 0.34,
    maxFlightsPerCycle: 7,
    maxPresentsPerCycle: 8,
    maxPresentsPerPass: 2,
    initialDelayMin: 960,   // ~16s at 60Hz
    initialDelayRange: 840,
    returnDelayMin: 1320,   // ~22s at 60Hz
    returnDelayRange: 1200,
    shakeFrames: 46,
    nearBurstMarginCols: 10,
  },
  yeti: {
    speed: 0.16,
    maxAppearancesPerCycle: 2,
    pauseFrames: 300,           // ~5.0s pause for jokes (setup -> punchline reveal + reading time)
    lyricPauseFrames: 255,      // ~4.25s pause for short Christmas song & carol lyrics
    punchlineDelayFrames: 75,   // ~1.25s comic beat before revealing the punchline
    speechFadeFrames: 12,       // ~0.2s smooth fade-in / fade-out
    initialCooldownMin: 1200,
    initialCooldownRange: 2700,
    repeatCooldownMin: 1200,
    repeatCooldownRange: 1800,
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
    pairStaggerMinFrames: 36,     // ~0.6s stagger for second friend
    pairStaggerRangeFrames: 64,   // +0..1.05s stagger
    popUpFrames: 25,              // ~0.42s eased pop-up from behind snow drift
    stayMinFrames: 230,           // ~3.8s minimum peeking duration
    stayRangeFrames: 70,          // +0..1.2s -> ~3.8–5.0s looking around, twitching & waggling
    popDownFrames: 22,            // ~0.37s smooth duck back behind drift
    minSpacingCols: 22,           // Minimum separation when 2 animals peek together
  },
} as const;

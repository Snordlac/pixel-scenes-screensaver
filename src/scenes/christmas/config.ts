import {
  DEFAULT_WINTER_WEATHER_SETTINGS,
  SHARED_ENGINE_SETTINGS,
  SHARED_WINTER_TUNING,
  WIND_STRENGTH_LABELS,
  sanitizeWinterWeatherSettings,
  type WeatherPreset,
  type WinterWeatherSettings,
} from '../shared/winter/config.ts';

export { ALLOWED_PIXEL_SCALES, type PixelScale } from '../../engine/types.ts';
export { WIND_STRENGTH_LABELS };

export const SETTINGS_STORAGE_KEY = 'pixel_christmas_settings_v1';
export const MULTISCREEN_CHANNEL_NAME = 'pixel_christmas_multiscreen_v1';

export const ENGINE_SETTINGS = SHARED_ENGINE_SETTINGS;

export type ChristmasUserSettings = WinterWeatherSettings;

export const DEFAULT_USER_SETTINGS: ChristmasUserSettings = {
  ...DEFAULT_WINTER_WEATHER_SETTINGS,
};

export type ChristmasWeatherPreset = WeatherPreset<ChristmasUserSettings>;

/** One-click weather moods (never override display preferences like pixelSize or forcedScreens). */
export const CHRISTMAS_WEATHER_PRESETS: readonly ChristmasWeatherPreset[] = [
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

export function sanitizeUserSettings(
  raw: Partial<ChristmasUserSettings>,
  defaults: ChristmasUserSettings = DEFAULT_USER_SETTINGS,
): ChristmasUserSettings {
  return sanitizeWinterWeatherSettings(raw, defaults);
}

/** Tunable parameters for every visual system in the Christmas scene. */
export const SCENE_TUNING = {
  ...SHARED_WINTER_TUNING,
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
} as const;

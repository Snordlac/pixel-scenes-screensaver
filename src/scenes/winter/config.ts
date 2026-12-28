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

export const WINTER_MULTISCREEN_CHANNEL_NAME = 'pixel_winter_multiscreen_v1';

export const WINTER_ENGINE_SETTINGS = SHARED_ENGINE_SETTINGS;

export type WinterUserSettings = WinterWeatherSettings;

export const DEFAULT_WINTER_USER_SETTINGS: WinterUserSettings = {
  ...DEFAULT_WINTER_WEATHER_SETTINGS,
  fallSpeedMultiplier: 1.5,
  flakeCount: 275,
  dynamicGusts: true,
};

export type WinterWeatherPreset = WeatherPreset<WinterUserSettings>;

/** One-click winter weather moods (preserve display preferences like pixelSize & forcedScreens). */
export const WINTER_WEATHER_PRESETS: readonly WinterWeatherPreset[] = [
  {
    id: 'crisp-twilight',
    label: 'Crisp Twilight',
    description: 'Still, quiet arctic snowfall under glowing northern lights',
    values: {
      fallSpeedMultiplier: 1.0,
      flakeCount: 150,
      windMultiplier: 0.5,
      windStrength: 0,
      windDirection: 0,
      dynamicGusts: false,
    },
  },
  {
    id: 'alpine-flurry',
    label: 'Alpine Flurry',
    description: 'Gentle mountain snowfall with soft passing winter breezes',
    values: {
      fallSpeedMultiplier: 1.5,
      flakeCount: 275,
      windMultiplier: 1.0,
      windStrength: 0,
      windDirection: 0,
      dynamicGusts: true,
    },
  },
  {
    id: 'whiteout',
    label: 'Whiteout',
    description: 'Heavy driving winter gale with gusting snow squalls',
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

export function sanitizeWinterSettings(
  raw: Partial<WinterUserSettings>,
  defaults: WinterUserSettings = DEFAULT_WINTER_USER_SETTINGS,
): WinterUserSettings {
  return sanitizeWinterWeatherSettings(raw, defaults);
}

/** Tunable parameters for Pixel Winter's non-Christmas wildlife & ambient events. */
export const WINTER_SCENE_TUNING = {
  ...SHARED_WINTER_TUNING,
  snowyOwl: {
    speed: 0.42,             // Base serene soaring cruise speed (cols/frame at 60Hz)
    swoopTuckFrames: 7,      // Brief wrist-fold entry before plunging into steep swoop
    flareFrames: 22,         // Wide-wing air-brake pull-up flare at trough (~0.37s)
    initialDelayMin: 600,    // ~10s at 60Hz
    initialDelayRange: 720,
    repeatDelayMin: 1500,    // ~25s at 60Hz
    repeatDelayRange: 1200,
  },
  redFox: {
    speed: 0.23,
    pauseFrames: 210,        // ~3.5s alert pause with frosty breath
    initialDelayMin: 900,    // ~15s at 60Hz
    initialDelayRange: 1200,
    repeatDelayMin: 1800,    // ~30s at 60Hz
    repeatDelayRange: 1500,
  },
  woodlandStag: {
    speed: 0.16,
    pauseFrames: 270,        // ~4.5s noble pause surveying the winter night with frosty breath
    initialDelayMin: 1400,   // ~23s at 60Hz
    initialDelayRange: 1500,
    repeatDelayMin: 2100,    // ~35s at 60Hz
    repeatDelayRange: 1800,
  },
} as const;

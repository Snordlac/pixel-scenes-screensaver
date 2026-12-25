import type { HudSchema } from '../ui/hudShell.ts';
import { ICONS } from '../ui/icons.ts';
import {
  CHRISTMAS_WEATHER_PRESETS,
  ENGINE_SETTINGS,
  WIND_STRENGTH_LABELS,
  type ChristmasUserSettings,
} from './config.ts';

function formatFlakeLabel(count: number): string {
  return count < 120 ? 'Low' : count < 280 ? 'Medium' : 'High';
}

function formatDriftLabel(multiplier: number): string {
  if (multiplier === 0) return 'None';
  if (multiplier < 1.0) return 'Gentle';
  if (multiplier <= 1.5) return 'Normal';
  return 'Breezy';
}

/**
 * Declarative HUD schema for Pixel Christmas.
 * Seasonal forks (Winter, Spring, Summer, Autumn) simply customize this file
 * and reuse `HudShell` without duplicating any DOM or lifecycle boilerplate.
 */
export const CHRISTMAS_HUD_SCHEMA: HudSchema<ChristmasUserSettings> = {
  title: 'PIXEL SNOW',
  subtitle: 'Retro Pixel Christmas Screen Saver',
  brandIconSvg: ICONS.snowflake,
  brandIconSpin: true,
  controlsHeading: 'Snow Controls',
  clearActionLabel: 'Clear Accumulated Snow',
  welcomePrompt: 'Move your mouse to view snow controls.',
  footerTagline: 'Windows 11 Multi-Screen Ready',
  uiHideDelayMs: ENGINE_SETTINGS.uiHideDelayMs,
  minViewportWidth: ENGINE_SETTINGS.minHudViewportWidth,
  minViewportHeight: ENGINE_SETTINGS.minHudViewportHeight,
  theme: {
    accentHex: '#38bdf8',
    accentSoftHex: '#67e8f9',
    accentBorderRgba: 'rgba(34, 211, 238, 0.32)',
    brandIconHex: '#22d3ee',
  },
  presets: CHRISTMAS_WEATHER_PRESETS,
  sections: [
    {
      id: 'snowfall',
      title: 'Snowfall',
      iconSvg: ICONS.snowflake,
      tone: 'accent',
      controls: [
        {
          type: 'range',
          key: 'fallSpeedMultiplier',
          label: 'Fall Speed',
          min: 0.2,
          max: 3.0,
          step: 0.1,
          valueTone: 'accent',
          formatValue: (v) => `${v.toFixed(1)}x`,
        },
        {
          type: 'range',
          key: 'flakeCount',
          label: 'Snowflake Density',
          min: 50,
          max: 400,
          step: 25,
          valueTone: 'accent',
          formatValue: formatFlakeLabel,
        },
        {
          type: 'range',
          key: 'windMultiplier',
          label: 'Sideways Motion',
          min: 0.0,
          max: 2.0,
          step: 0.1,
          valueTone: 'accent',
          formatValue: formatDriftLabel,
        },
      ],
    },
    {
      id: 'wind',
      title: 'Wind & Gusts',
      iconSvg: ICONS.wind,
      tone: 'teal',
      controls: [
        {
          type: 'toggle',
          key: 'dynamicGusts',
          label: 'Dynamic Gusts',
          hint: 'Natural passing snow flurries & calm lulls',
        },
        {
          type: 'range',
          key: 'windStrength',
          label: 'Base Wind Strength',
          min: 0,
          max: 4,
          step: 1,
          valueTone: 'teal',
          formatValue: (v) => WIND_STRENGTH_LABELS[Math.round(v)] ?? 'None',
          onAfterChange: (draft) => {
            if (draft.windStrength > 0 && draft.windDirection === 0) {
              draft.windDirection = 1;
            }
          },
        },
        {
          type: 'segmented',
          key: 'windDirection',
          label: 'Wind Direction',
          options: [
            { value: -1, label: 'West ←', title: 'Blow snow left (West)' },
            { value: 0, label: 'Auto', title: 'No fixed direction (gusts pick naturally)' },
            { value: 1, label: 'East →', title: 'Blow snow right (East)' },
          ],
        },
      ],
    },
    {
      id: 'display',
      title: 'Display & Scale',
      iconSvg: ICONS.desktop,
      tone: 'emerald',
      controls: [
        {
          type: 'segmented',
          key: 'pixelSize',
          label: 'Retro Pixel Scale',
          options: [
            { value: 6, label: '6px', title: 'Fine retro grid (more detail)' },
            { value: 8, label: '8px', title: 'Classic 90s default scale' },
            { value: 10, label: '10px', title: 'Chunky retro scale' },
            { value: 12, label: '12px', title: 'Extra chunky — great for native 4K TVs' },
          ],
        },
        {
          type: 'segmented',
          key: 'forcedScreens',
          label: 'Screens in Window',
          rebuildScene: true,
          options: [
            { value: 0, label: 'Auto', title: 'Auto-detect spanned screens' },
            { value: 1, label: '1' },
            { value: 2, label: '2' },
            { value: 3, label: '3' },
            { value: 4, label: '4' },
          ],
        },
      ],
    },
  ],
};

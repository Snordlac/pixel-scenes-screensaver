import type { SceneDefinition } from '../../engine/sceneRegistry.ts';
import { BLIZZARD_SWEEP_PALETTE } from '../../engine/sweepTransition.ts';
import {
  DEFAULT_WINTER_USER_SETTINGS,
  sanitizeWinterSettings,
  type WinterUserSettings,
} from './config.ts';
import { WINTER_HUD_SCHEMA } from './hudConfig.ts';
import { WinterScene } from './winterScene.ts';

export * from './config.ts';
export * from './foxSprites.ts';
export * from './foxController.ts';
export * from './sprites.ts';
export * from './winterCharacters.ts';
export * from './hudConfig.ts';
export * from './winterScene.ts';

export const WINTER_SCENE_DEFINITION: SceneDefinition<WinterUserSettings> = {
  id: 'winter',
  name: 'Pixel Winter',
  shortLabel: 'Winter',
  description:
    'Arctic aurora night with frosted pines, bare winter birches, log cabin, Snowy Owl, Red Fox & Woodland Stag',
  fillLabel: 'Snow',
  resetTooltip: 'Reset snow and regenerate winter landscape',
  sweepPalette: BLIZZARD_SWEEP_PALETTE,
  // Year-round default winter fallback when no higher-priority holiday/seasonal window is active
  autoDateWindowLabel: 'Rest of Year',
  fallbackPriority: 5,
  hudSchema: WINTER_HUD_SCHEMA,
  defaultSettings: DEFAULT_WINTER_USER_SETTINGS,
  sanitizeSettings: sanitizeWinterSettings,
  createScene: (context) =>
    new WinterScene({
      initialSettings: context.initialSettings,
      onMultiScreenStatusChange: context.onMultiScreenStatusChange,
      onDisplayLayoutChange: context.onDisplayLayoutChange,
      onFullResetReached: context.onFullResetReached,
      enableOffscreenCache: context.enableOffscreenCache,
    }),
};

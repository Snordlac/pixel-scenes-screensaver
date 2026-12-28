import type { SceneDefinition } from '../../engine/sceneRegistry.ts';
import { BLIZZARD_SWEEP_PALETTE } from '../../engine/sweepTransition.ts';
import { ChristmasScene } from './christmasScene.ts';
import {
  DEFAULT_USER_SETTINGS,
  sanitizeUserSettings,
  type ChristmasUserSettings,
} from './config.ts';
import { CHRISTMAS_HUD_SCHEMA } from './hudConfig.ts';

export * from './config.ts';
export * from './sprites.ts';
export * from './yetiSpeech.ts';
export * from './characters.ts';
export * from './hudConfig.ts';
export * from './christmasScene.ts';

export const CHRISTMAS_SCENE_DEFINITION: SceneDefinition<ChristmasUserSettings> = {
  id: 'christmas',
  name: 'Pixel Christmas',
  shortLabel: 'Christmas',
  description: 'Festive village with Santa, presents, twinkling trees, SkiFree Yeti & holiday critters',
  fillLabel: 'Snow',
  resetTooltip: 'Reset snow and regenerate Christmas village',
  sweepPalette: BLIZZARD_SWEEP_PALETTE,
  dateRanges: [{ startMonth: 12, startDay: 1, endMonth: 1, endDay: 6, priority: 10 }],
  autoDateWindowLabel: 'Dec 1 – Jan 6',
  fallbackPriority: 0,
  hudSchema: CHRISTMAS_HUD_SCHEMA,
  defaultSettings: DEFAULT_USER_SETTINGS,
  sanitizeSettings: sanitizeUserSettings,
  createScene: (context) =>
    new ChristmasScene({
      initialSettings: context.initialSettings,
      onMultiScreenStatusChange: context.onMultiScreenStatusChange,
      onDisplayLayoutChange: context.onDisplayLayoutChange,
      onFullResetReached: context.onFullResetReached,
      enableOffscreenCache: context.enableOffscreenCache,
    }),
};

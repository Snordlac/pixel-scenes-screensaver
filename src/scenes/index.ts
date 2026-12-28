import { SceneRegistry } from '../engine/sceneRegistry.ts';
import { CHRISTMAS_SCENE_DEFINITION } from './christmas/index.ts';
import { WINTER_SCENE_DEFINITION } from './winter/index.ts';

export * from './shared/winter/index.ts';
export { CHRISTMAS_SCENE_DEFINITION, ChristmasScene } from './christmas/index.ts';
export { WINTER_SCENE_DEFINITION, WinterScene } from './winter/index.ts';

/**
 * Builds the default unified `SceneRegistry` containing all shipped scenes.
 * Order determines the rotation sequence for `on-reset` and `timed` modes.
 */
export function createDefaultSceneRegistry(): SceneRegistry {
  return new SceneRegistry()
    .register(CHRISTMAS_SCENE_DEFINITION)
    .register(WINTER_SCENE_DEFINITION);
}

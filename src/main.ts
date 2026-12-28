import '@fontsource/press-start-2p/latin-400.css';
import './ui/styles.css';

import type { DevToolsProvider } from './engine/devTools.ts';
import { FixedTimestepLoop } from './engine/fixedTimestep.ts';
import { MultiSceneSettingsStore } from './engine/multiSceneStore.ts';
import { SceneController } from './engine/sceneController.ts';
import { SHARED_ENGINE_SETTINGS, createDefaultSceneRegistry } from './scenes/index.ts';
import { DevPanelController } from './ui/devPanel.ts';
import { HudShell, type HudSceneOption, type HudSceneSelectorState } from './ui/hudShell.ts';

function bootstrap(): void {
  const canvas = document.getElementById('screenSaverCanvas') as HTMLCanvasElement | null;
  const hudRoot = document.getElementById('hud-root');
  if (!canvas || !hudRoot) {
    throw new Error('Required root elements (#screenSaverCanvas, #hud-root) not found.');
  }

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Unable to acquire 2D canvas rendering context.');
  }

  const registry = createDefaultSceneRegistry();
  const store = new MultiSceneSettingsStore(registry);

  const sceneOptions: readonly HudSceneOption[] = registry.getAll().map((def) => ({
    id: def.id,
    name: def.name,
    shortLabel: def.shortLabel,
    description: def.description,
    autoDateWindowLabel: def.autoDateWindowLabel,
  }));

  let hud: HudShell<Record<string, unknown>> | null = null;
  let devPanel: DevPanelController | null = null;
  let userPaused = false;

  const buildSceneSelectorState = (): HudSceneSelectorState => ({
    scenes: sceneOptions,
    activeSceneId: controller.getActiveSceneId(),
    preferences: controller.getGlobalPreferences(),
  });

  const controller = new SceneController({
    registry,
    store,
    callbacks: {
      onMultiScreenStatusChange: (totalScreens) => {
        hud?.updateMultiScreenStatus(totalScreens);
      },
      onDisplayLayoutChange: (layout) => {
        hud?.applyDisplayLayout(layout);
      },
      onSettingsSynced: (sceneSettings) => {
        hud?.syncSettings(sceneSettings);
        hud?.syncSceneSelector(buildSceneSelectorState());
      },
      onSceneChanged: (definition, sceneSettings) => {
        hud?.setSceneSchema(definition.hudSchema, sceneSettings, buildSceneSelectorState());
        devPanel?.setProvider(buildDevProvider());
      },
    },
  });

  const loop = new FixedTimestepLoop(
    () => controller.step(),
    () => controller.render(ctx),
  );

  const togglePause = (): boolean => {
    userPaused = loop.togglePause();
    hud?.setPausedState(userPaused);
    return userPaused;
  };

  const buildDevProvider = (): DevToolsProvider => {
    const def = controller.getActiveDefinition();
    return {
      fillLabel: def.fillLabel,
      resetTooltip: def.resetTooltip,
      minViewportWidth: SHARED_ENGINE_SETTINGS.minHudViewportWidth,
      minViewportHeight: SHARED_ENGINE_SETTINGS.minHudViewportHeight,
      actions: controller.getActiveDevActions(),
      getTelemetry: () => {
        const diag = controller.getDiagnostics();
        return {
          fps: loop.getMeasuredFps(),
          cols: diag.cols,
          rows: diag.rows,
          pixelSize: diag.pixelSize,
          totalScreens: diag.totalScreens,
          fillRatio: diag.fillRatio,
          speedMultiplier: loop.getSpeedMultiplier(),
          paused: loop.isPaused(),
          activeBadges: diag.activeBadges,
        };
      },
      toggleFastForward: () => {
        const next = loop.getSpeedMultiplier() > 1 ? 1 : 5;
        loop.setSpeedMultiplier(next);
        return next;
      },
      togglePause,
    };
  };

  hud = new HudShell<Record<string, unknown>>(
    hudRoot,
    controller.getActiveDefinition().hudSchema,
    controller.getActiveSettings(),
    {
      onSettingsChange: (next, options) => {
        controller.applySceneSettings(next, options);
      },
      onClearScene: () => {
        controller.triggerResetSweep();
      },
      onResetDefaults: () => controller.resetActiveSceneDefaults(),
      onToggleDevPanel: () => devPanel?.toggle() ?? false,
      onSelectScene: (sceneId) => {
        // Picking a specific scene switches immediately via sweep and pins rotationMode to 'fixed'
        controller.updateGlobalPreferences({
          rotationMode: 'fixed',
          selectedSceneId: sceneId,
        });
        hud?.syncSceneSelector(buildSceneSelectorState());
      },
      onRotationPreferencesChange: (patch) => {
        controller.updateGlobalPreferences(patch);
        hud?.syncSceneSelector(buildSceneSelectorState());
      },
      onOutsideCanvasClick: () => {
        devPanel?.close();
      },
    },
    buildSceneSelectorState(),
  );

  devPanel = new DevPanelController(hudRoot, buildDevProvider(), {
    onClearScene: () => {
      controller.triggerResetSweep();
    },
    onHideHud: () => {
      hud?.hideOverlayImmediately();
    },
    onToggleMonitorZones: () => controller.toggleMonitorZones(),
    onOpenChange: (isOpen) => {
      hud?.setDevPanelState(isOpen);
      if (!isOpen) {
        controller.setShowMonitorZones(false);
      }
    },
  });

  let resizeTimer: ReturnType<typeof setTimeout> | null = null;

  const applyResize = (): void => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    // Canvas resizing resets 2D context state; keep crisp nearest-neighbor pixel blits
    ctx.imageSmoothingEnabled = false;
    controller.resize(canvas.width, canvas.height);
    hud?.updateViewportSuppression();
    devPanel?.updateViewportSuppression();
  };

  const handleResize = (): void => {
    if (resizeTimer !== null) {
      clearTimeout(resizeTimer);
    }
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      applyResize();
    }, 90);
  };

  const handleVisibilityChange = (): void => {
    if (document.hidden) {
      loop.pause();
    } else if (!userPaused) {
      loop.resume();
    }
  };

  window.addEventListener('resize', handleResize);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('beforeunload', () => {
    if (resizeTimer !== null) {
      clearTimeout(resizeTimer);
      resizeTimer = null;
    }
    window.removeEventListener('resize', handleResize);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    loop.stop();
    devPanel?.destroy();
    hud?.destroy();
    controller.destroy();
  });

  applyResize();
  loop.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}

import '@fontsource/press-start-2p/latin-400.css';
import './ui/styles.css';

import type { DevToolsProvider } from './engine/devTools.ts';
import { FixedTimestepLoop } from './engine/fixedTimestep.ts';
import { SettingsStore } from './engine/settingsStore.ts';
import { ChristmasScene } from './scene/christmasScene.ts';
import {
  DEFAULT_USER_SETTINGS,
  ENGINE_SETTINGS,
  SETTINGS_STORAGE_KEY,
  sanitizeUserSettings,
  type ChristmasUserSettings,
} from './scene/config.ts';
import { CHRISTMAS_HUD_SCHEMA } from './scene/hudConfig.ts';
import { DevPanelController } from './ui/devPanel.ts';
import { HudShell } from './ui/hudShell.ts';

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

  const settingsStore = new SettingsStore<ChristmasUserSettings>(
    SETTINGS_STORAGE_KEY,
    DEFAULT_USER_SETTINGS,
    sanitizeUserSettings,
  );
  let currentSettings = settingsStore.load();

  let hud: HudShell<ChristmasUserSettings> | null = null;
  let devPanel: DevPanelController | null = null;
  let userPaused = false;

  const scene = new ChristmasScene({
    initialSettings: currentSettings,
    onMultiScreenStatusChange: (totalScreens) => {
      hud?.updateMultiScreenStatus(totalScreens);
    },
    onDisplayLayoutChange: (layout) => {
      hud?.applyDisplayLayout(layout);
    },
  });

  const loop = new FixedTimestepLoop(
    () => scene.step(),
    () => scene.render(ctx),
  );

  const togglePause = (): boolean => {
    userPaused = loop.togglePause();
    hud?.setPausedState(userPaused);
    return userPaused;
  };

  const devProvider: DevToolsProvider = {
    fillLabel: 'Snow',
    resetTooltip: 'Reset snow and regenerate scene',
    minViewportWidth: ENGINE_SETTINGS.minHudViewportWidth,
    minViewportHeight: ENGINE_SETTINGS.minHudViewportHeight,
    actions: [
      {
        id: 'santa',
        label: 'Santa & Presents',
        description: 'Launch Santa & Rudolph immediately (or queue an extra present if already flying)',
        run: () => scene.triggerSanta(),
      },
      {
        id: 'shooting-star',
        label: 'Shooting Star',
        description: 'Launch a colored pixel shooting star across the sky',
        run: () => scene.triggerShootingStar(),
      },
      {
        id: 'santa-star-egg',
        label: 'Santa + Star Egg',
        description: 'Aim a shooting star burst beside Santa to trigger the sleigh shake & spilled presents',
        variant: 'accent',
        run: () => scene.triggerSantaStarEasterEgg(),
      },
      {
        id: 'yeti',
        label: 'SkiFree Yeti',
        description:
          'Walk the SkiFree Yeti onto the snowdrift with a Christmas joke or song bubble (click again while active for the next line)',
        run: () => scene.triggerYeti(),
      },
      {
        id: 'drift-animal',
        label: 'Drift Animal',
        description: 'Pop a cute fuzzy winter animal up from behind a visible snow drift line (max 2 at once)',
        variant: 'accent',
        run: () => scene.triggerDriftAnimal(),
      },
      {
        id: 'cabin-door',
        label: 'Cabin Door Glow',
        description: 'Crack the log cabin door ajar to spill warm hearth light onto the porch snow',
        variant: 'accent',
        run: () => scene.triggerCabinDoor(),
      },
      {
        id: 'dwarven-door',
        label: 'Dwarven Door',
        description:
          'Toggle the rare (10% chance) tiny grey Dwarven door & winding switchback path on a distant mountain',
        variant: 'accent',
        run: () => scene.triggerDwarvenDoor(),
      },
      {
        id: 'wind-gust',
        label: 'Trigger Wind Gust',
        description: 'Enable Dynamic Gusts and trigger a passing breeze/gust right away',
        variant: 'accent',
        run: () => {
          if (!currentSettings.dynamicGusts) {
            currentSettings = { ...currentSettings, dynamicGusts: true };
            settingsStore.save(currentSettings);
            hud?.syncSettings(currentSettings);
          }
          return scene.triggerWindGust();
        },
      },
      {
        id: 'fill-35',
        label: 'Fill Snow 35%',
        description: 'Build natural snowdrifts up to ~35% height',
        variant: 'warning',
        run: () => scene.fillSnowTo(0.35),
      },
      {
        id: 'fill-80',
        label: 'Fill Snow 80%',
        description: 'Fill snow near the top so you can watch the 85% full-screen reset trigger',
        variant: 'warning',
        run: () => scene.fillSnowTo(0.8),
      },
      {
        id: 'blizzard-reset',
        label: 'Blizzard Sweep',
        description:
          'Preview the soft blizzard snow-reset sweep that unveils a fresh regenerated village',
        variant: 'warning',
        run: () => scene.triggerBlizzardReset(),
      },
    ],
    getTelemetry: () => {
      const diag = scene.getDiagnostics();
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

  hud = new HudShell<ChristmasUserSettings>(hudRoot, CHRISTMAS_HUD_SCHEMA, currentSettings, {
    onSettingsChange: (next, options) => {
      currentSettings = { ...next };
      settingsStore.save(currentSettings);
      scene.applySettings(currentSettings, options);
    },
    onClearScene: () => {
      scene.triggerBlizzardReset();
    },
    onResetDefaults: () => {
      currentSettings = settingsStore.reset();
      scene.applySettings(currentSettings, { rebuildScene: true });
      return currentSettings;
    },
    onToggleDevPanel: () => devPanel?.toggle() ?? false,
    onOutsideCanvasClick: () => {
      devPanel?.close();
    },
  });

  devPanel = new DevPanelController(hudRoot, devProvider, {
    onClearScene: () => {
      scene.triggerBlizzardReset();
    },
    onHideHud: () => {
      hud?.hideOverlayImmediately();
    },
    onToggleMonitorZones: () => scene.toggleMonitorZones(),
    onOpenChange: (isOpen) => {
      hud?.setDevPanelState(isOpen);
      if (!isOpen) {
        scene.setShowMonitorZones(false);
      }
    },
  });

  let resizeTimer: ReturnType<typeof setTimeout> | null = null;

  const applyResize = (): void => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    // Canvas resizing resets 2D context state; keep crisp nearest-neighbor pixel blits
    ctx.imageSmoothingEnabled = false;
    scene.resize(canvas.width, canvas.height);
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
    scene.destroy();
  });

  applyResize();
  loop.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}

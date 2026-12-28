import type { DevEventAction } from './devTools.ts';
import type { DisplayLayout } from './displayLayout.ts';
import { notifyHostSceneSettings, readHostSceneConfig, type HostSceneConfig } from './hostBridge.ts';
import type { MultiSceneSettingsStore } from './multiSceneStore.ts';
import type { SceneDefinition, SceneRegistry } from './sceneRegistry.ts';
import { BLIZZARD_SWEEP_PALETTE, SceneSweepTransition } from './sweepTransition.ts';
import type {
  GlobalScenePreferences,
  ManagedScreensaverScene,
  SceneDevActionHelpers,
  SceneDiagnostics,
  SceneDisplayOverrides,
  SceneId,
} from './types.ts';

export interface SceneControllerCallbacks {
  onSceneChanged?: (
    definition: SceneDefinition<Record<string, unknown>>,
    sceneSettings: Record<string, unknown>,
    globalPrefs: GlobalScenePreferences,
  ) => void;
  onSettingsSynced?: (
    sceneSettings: Record<string, unknown>,
    globalPrefs: GlobalScenePreferences,
  ) => void;
  onMultiScreenStatusChange?: (totalScreens: number) => void;
  onDisplayLayoutChange?: (layout: DisplayLayout) => void;
}

export interface SceneControllerOptions {
  readonly registry: SceneRegistry;
  readonly store: MultiSceneSettingsStore;
  readonly callbacks?: SceneControllerCallbacks;
  readonly enableOffscreenCache?: boolean;
  /** Optional clock override for deterministic Auto-by-Date testing. */
  readonly nowProvider?: () => Date;
  /** Optional host config override (defaults to `readHostSceneConfig()`). */
  readonly hostConfig?: HostSceneConfig | null;
}

const TICKS_PER_MINUTE = 60 * 60;
const AUTO_DATE_RECHECK_TICKS = 60 * 60; // Check calendar date once per minute

/**
 * Top-level multi-scene coordinator managing:
 * - Active scene lifecycle (`resize`, `step`, `render`, `destroy`)
 * - Seamless cross-scene `SceneSweepTransition` animations when switching or rotating scenes
 * - Rotation modes: `auto-date`, `fixed`, `on-reset`, and `timed` (`5/10/15/30` min)
 * - Two-way Windows `.scr` WebView2 host synchronization via `hostBridge`
 */
export class SceneController {
  private readonly registry: SceneRegistry;
  private readonly store: MultiSceneSettingsStore;
  private readonly callbacks: SceneControllerCallbacks;
  private readonly canUseSnapshot: boolean;
  private readonly nowProvider: () => Date;

  private globalPrefs: GlobalScenePreferences;
  private activeSceneId: SceneId;
  private activeDefinition: SceneDefinition<Record<string, unknown>>;
  private activeSettings: Record<string, unknown>;
  private activeScene: ManagedScreensaverScene<Record<string, unknown>>;

  private crossSceneSweep: SceneSweepTransition;
  private pendingTargetSceneId: SceneId | null = null;
  private canvasWidth = 0;
  private canvasHeight = 0;
  private lastDisplayOverrides?: SceneDisplayOverrides;
  private showMonitorZones = false;

  private timedRotationTicks = 0;
  private autoDateCheckTicks = 0;
  private destroyed = false;

  constructor(options: SceneControllerOptions) {
    this.registry = options.registry;
    this.store = options.store;
    this.callbacks = options.callbacks ?? {};
    this.canUseSnapshot = options.enableOffscreenCache ?? typeof document !== 'undefined';
    this.nowProvider = options.nowProvider ?? (() => new Date());

    // Apply Windows .scr host (or URL query) overrides on startup so Windows Settings always win on launch
    const hostConfig =
      options.hostConfig !== undefined ? options.hostConfig : readHostSceneConfig();
    if (hostConfig) {
      const hostPatch: Partial<GlobalScenePreferences> = {};
      if (hostConfig.rotationMode) hostPatch.rotationMode = hostConfig.rotationMode;
      if (hostConfig.selectedSceneId && this.registry.has(hostConfig.selectedSceneId)) {
        hostPatch.selectedSceneId = hostConfig.selectedSceneId;
      }
      if (hostConfig.rotationIntervalMinutes) {
        hostPatch.rotationIntervalMinutes = hostConfig.rotationIntervalMinutes;
      }
      if (Object.keys(hostPatch).length > 0) {
        this.store.updateGlobalPreferences(hostPatch);
      }
    }

    this.globalPrefs = this.store.getGlobalPreferences();
    this.activeSceneId = this.resolveInitialSceneId(this.globalPrefs);
    this.activeDefinition = this.requireDefinition(this.activeSceneId);
    this.activeSettings = this.store.getSceneSettings(this.activeSceneId);
    this.crossSceneSweep = new SceneSweepTransition(
      this.globalPrefs.pixelSize,
      this.activeDefinition.sweepPalette ?? BLIZZARD_SWEEP_PALETTE,
    );

    this.activeScene = this.instantiateScene(this.activeDefinition, this.activeSettings);
  }

  public getRegistry(): SceneRegistry {
    return this.registry;
  }

  public getActiveSceneId(): SceneId {
    return this.activeSceneId;
  }

  public getActiveDefinition(): SceneDefinition<Record<string, unknown>> {
    return this.activeDefinition;
  }

  public getActiveScene(): ManagedScreensaverScene<Record<string, unknown>> {
    return this.activeScene;
  }

  public getActiveSettings(): Record<string, unknown> {
    return { ...this.activeSettings };
  }

  public getGlobalPreferences(): GlobalScenePreferences {
    return { ...this.globalPrefs };
  }

  public isCrossSceneSweepActive(): boolean {
    return this.crossSceneSweep.isActive();
  }

  public resize(width: number, height: number, displayOverrides?: SceneDisplayOverrides): void {
    this.canvasWidth = Math.max(this.globalPrefs.pixelSize, Math.floor(width));
    this.canvasHeight = Math.max(this.globalPrefs.pixelSize, Math.floor(height));
    if (displayOverrides) {
      this.lastDisplayOverrides = displayOverrides;
    }

    // If a cross-scene swap was pending a snapshot, commit immediately before resizing
    if (this.pendingTargetSceneId !== null) {
      const targetId = this.pendingTargetSceneId;
      this.pendingTargetSceneId = null;
      this.crossSceneSweep.cancel();
      this.commitSceneSwap(targetId);
      return;
    }

    this.crossSceneSweep.cancel();
    this.activeScene.resize(this.canvasWidth, this.canvasHeight, this.lastDisplayOverrides);
  }

  public step(): void {
    if (this.destroyed) return;

    this.crossSceneSweep.step(() => {
      if (this.pendingTargetSceneId !== null) {
        const targetId = this.pendingTargetSceneId;
        this.pendingTargetSceneId = null;
        this.commitSceneSwap(targetId);
      }
    });

    this.activeScene.step();

    // Handle Timed Rotation (only when >1 scene is registered and not already mid-transition)
    if (
      this.globalPrefs.rotationMode === 'timed' &&
      this.registry.getAll().length > 1 &&
      !this.crossSceneSweep.isActive()
    ) {
      const targetTicks = this.globalPrefs.rotationIntervalMinutes * TICKS_PER_MINUTE;
      this.timedRotationTicks++;
      if (this.timedRotationTicks >= targetTicks) {
        this.timedRotationTicks = 0;
        this.rotateToNextScene(true);
      }
    } else if (this.globalPrefs.rotationMode !== 'timed') {
      this.timedRotationTicks = 0;
    }

    // Handle Auto-by-Date rollover (e.g. running overnight across Dec 1 or Jan 7)
    if (this.globalPrefs.rotationMode === 'auto-date' && !this.crossSceneSweep.isActive()) {
      this.autoDateCheckTicks++;
      if (this.autoDateCheckTicks >= AUTO_DATE_RECHECK_TICKS) {
        this.autoDateCheckTicks = 0;
        const expectedSceneId = this.registry.resolveAutoDateSceneId(this.nowProvider());
        if (expectedSceneId !== this.activeSceneId) {
          this.switchScene(expectedSceneId, { animateSweep: true });
        }
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.destroyed) return;

    // Capture the outgoing scene right before swapping so the billowing sweep unveils the new scene!
    if (this.crossSceneSweep.isPendingSnapshot() && this.pendingTargetSceneId !== null) {
      const targetId = this.pendingTargetSceneId;
      this.crossSceneSweep.captureSnapshotAndSwap(
        (snapCtx) => {
          this.activeScene.render(snapCtx);
        },
        () => {
          this.pendingTargetSceneId = null;
          this.commitSceneSwap(targetId);
        },
      );
    }

    this.activeScene.render(ctx);

    if (this.crossSceneSweep.isActive()) {
      this.crossSceneSweep.renderOverlay(ctx);
    }
  }

  public applySceneSettings(
    nextSettings: Record<string, unknown>,
    options?: { rebuildScene?: boolean },
  ): void {
    const saved = this.store.saveSceneSettings(this.activeSceneId, nextSettings);
    this.globalPrefs = saved.global;
    this.activeSettings = saved.scene;
    this.crossSceneSweep.setPixelScale(this.globalPrefs.pixelSize);
    this.activeScene.applySettings(this.activeSettings, options);
  }

  public resetActiveSceneDefaults(): Record<string, unknown> {
    this.activeSettings = this.store.resetSceneDefaults(this.activeSceneId);
    this.globalPrefs = this.store.getGlobalPreferences();
    this.crossSceneSweep.setPixelScale(this.globalPrefs.pixelSize);
    this.activeScene.applySettings(this.activeSettings, { rebuildScene: true });
    return { ...this.activeSettings };
  }

  public updateGlobalPreferences(
    patch: Partial<GlobalScenePreferences>,
    options?: { animateSweep?: boolean },
  ): GlobalScenePreferences {
    const prevPrefs = this.globalPrefs;
    const nextPrefs = this.store.updateGlobalPreferences(patch);
    this.globalPrefs = nextPrefs;

    // Notify Windows .scr host whenever Scene Selector or Rotation preferences change
    if (
      prevPrefs.rotationMode !== nextPrefs.rotationMode ||
      prevPrefs.selectedSceneId !== nextPrefs.selectedSceneId ||
      prevPrefs.rotationIntervalMinutes !== nextPrefs.rotationIntervalMinutes
    ) {
      notifyHostSceneSettings(nextPrefs);
    }

    this.timedRotationTicks = 0;

    let desiredSceneId = this.activeSceneId;
    if (nextPrefs.rotationMode === 'fixed') {
      desiredSceneId = nextPrefs.selectedSceneId;
    } else if (nextPrefs.rotationMode === 'auto-date') {
      desiredSceneId = this.registry.resolveAutoDateSceneId(this.nowProvider());
    } else if (patch.selectedSceneId && this.registry.has(patch.selectedSceneId)) {
      desiredSceneId = patch.selectedSceneId;
    }

    if (desiredSceneId !== this.activeSceneId) {
      this.switchScene(desiredSceneId, { animateSweep: options?.animateSweep ?? true });
    } else {
      // Sync display changes (pixelSize / forcedScreens) if patched directly
      const needsPixelOrScreens =
        prevPrefs.pixelSize !== nextPrefs.pixelSize ||
        prevPrefs.forcedScreens !== nextPrefs.forcedScreens;
      if (needsPixelOrScreens) {
        this.activeSettings = this.store.getSceneSettings(this.activeSceneId);
        this.crossSceneSweep.setPixelScale(nextPrefs.pixelSize);
        this.activeScene.applySettings(this.activeSettings, {
          rebuildScene: prevPrefs.forcedScreens !== nextPrefs.forcedScreens,
        });
      }
      this.callbacks.onSettingsSynced?.(this.getActiveSettings(), this.getGlobalPreferences());
    }

    return this.getGlobalPreferences();
  }

  public switchScene(
    targetSceneId: SceneId,
    options?: { animateSweep?: boolean },
  ): string {
    if (!this.registry.has(targetSceneId)) {
      return `Unknown scene: ${targetSceneId}`;
    }

    const targetDef = this.requireDefinition(targetSceneId);
    if (targetSceneId === this.activeSceneId && this.pendingTargetSceneId === null) {
      return `Already showing ${targetDef.name}`;
    }

    this.timedRotationTicks = 0;
    const shouldAnimate =
      (options?.animateSweep ?? true) &&
      this.canvasWidth > 0 &&
      this.canvasHeight > 0;

    if (!shouldAnimate) {
      this.pendingTargetSceneId = null;
      this.crossSceneSweep.cancel();
      this.commitSceneSwap(targetSceneId);
      return `Switched to ${targetDef.name}`;
    }

    // Build/refresh sweep transition using the incoming scene's seasonal sweep palette
    this.crossSceneSweep = new SceneSweepTransition(
      this.globalPrefs.pixelSize,
      targetDef.sweepPalette ?? BLIZZARD_SWEEP_PALETTE,
    );
    this.pendingTargetSceneId = targetSceneId;

    const diag = this.activeScene.getDiagnostics();
    const started = this.crossSceneSweep.begin(
      Math.max(1, diag.cols),
      Math.max(1, diag.rows),
      this.canvasWidth,
      this.canvasHeight,
      1,
      this.canUseSnapshot,
    );

    if (!started) {
      this.pendingTargetSceneId = null;
      this.commitSceneSwap(targetSceneId);
      return `Switched to ${targetDef.name}`;
    }

    // In headless/test environments without a DOM snapshot canvas, swap right away
    if (!this.crossSceneSweep.isPendingSnapshot()) {
      this.pendingTargetSceneId = null;
      this.commitSceneSwap(targetSceneId);
    }

    return `Sweeping to ${targetDef.name}!`;
  }

  public rotateToNextScene(animateSweep = true): string {
    if (this.registry.getAll().length <= 1) {
      return this.triggerResetSweep();
    }
    const nextId = this.registry.getNextSceneId(this.activeSceneId);
    return this.switchScene(nextId, { animateSweep });
  }

  public triggerResetSweep(): string {
    return this.activeScene.triggerResetSweep();
  }

  public toggleMonitorZones(): boolean {
    this.showMonitorZones = this.activeScene.toggleMonitorZones();
    return this.showMonitorZones;
  }

  public setShowMonitorZones(show: boolean): void {
    this.showMonitorZones = show;
    this.activeScene.setShowMonitorZones(show);
  }

  public getDiagnostics(): SceneDiagnostics {
    const diag = this.activeScene.getDiagnostics();
    if (this.crossSceneSweep.isActive() && !diag.activeBadges.includes('Scene Sweep')) {
      return {
        ...diag,
        activeBadges: [...diag.activeBadges, 'Scene Sweep'],
      };
    }
    return diag;
  }

  public getActiveDevActions(): readonly DevEventAction[] {
    const helpers: SceneDevActionHelpers<Record<string, unknown>> = {
      getCurrentSettings: () => this.getActiveSettings(),
      patchSettings: (patch, opts) => {
        const next = { ...this.activeSettings, ...patch };
        this.applySceneSettings(next, opts);
        this.callbacks.onSettingsSynced?.(this.getActiveSettings(), this.getGlobalPreferences());
      },
    };
    const sceneActions = this.activeScene.getDevActions(helpers);

    if (this.registry.getAll().length > 1) {
      const nextDef = this.requireDefinition(this.registry.getNextSceneId(this.activeSceneId));
      return [
        ...sceneActions,
        {
          id: 'switch-next-scene',
          label: `Switch: ${nextDef.shortLabel}`,
          description: `Preview the billowing cross-scene sweep into ${nextDef.name}`,
          variant: 'accent',
          run: () => this.rotateToNextScene(true),
        },
      ];
    }

    return sceneActions;
  }

  public destroy(): void {
    this.destroyed = true;
    this.pendingTargetSceneId = null;
    this.crossSceneSweep.cancel();
    this.activeScene.destroy();
  }

  private resolveInitialSceneId(prefs: GlobalScenePreferences): SceneId {
    if (prefs.rotationMode === 'fixed') {
      return this.registry.has(prefs.selectedSceneId)
        ? prefs.selectedSceneId
        : this.registry.getDefaultSceneId();
    }
    if (prefs.rotationMode === 'auto-date') {
      return this.registry.resolveAutoDateSceneId(this.nowProvider());
    }
    // For 'on-reset' and 'timed', start on the date-appropriate scene (or selected if explicitly set)
    return this.registry.resolveAutoDateSceneId(this.nowProvider());
  }

  private handleSceneFullResetReached(): boolean {
    if (this.crossSceneSweep.isActive()) return true;

    if (this.globalPrefs.rotationMode === 'on-reset' && this.registry.getAll().length > 1) {
      this.rotateToNextScene(true);
      return true;
    }

    if (this.globalPrefs.rotationMode === 'auto-date') {
      const expectedId = this.registry.resolveAutoDateSceneId(this.nowProvider());
      if (expectedId !== this.activeSceneId) {
        this.switchScene(expectedId, { animateSweep: true });
        return true;
      }
    }

    return false;
  }

  private commitSceneSwap(targetSceneId: SceneId): void {
    const nextDef = this.requireDefinition(targetSceneId);
    const nextSettings = this.store.getSceneSettings(targetSceneId);

    this.activeScene.destroy();

    this.activeSceneId = targetSceneId;
    this.activeDefinition = nextDef;
    this.activeSettings = nextSettings;
    this.activeScene = this.instantiateScene(nextDef, nextSettings);
    this.activeScene.setShowMonitorZones(this.showMonitorZones);

    if (this.canvasWidth > 0 && this.canvasHeight > 0) {
      this.activeScene.resize(this.canvasWidth, this.canvasHeight, this.lastDisplayOverrides);
    }

    this.callbacks.onSceneChanged?.(
      this.activeDefinition,
      this.getActiveSettings(),
      this.getGlobalPreferences(),
    );
  }

  private instantiateScene(
    definition: SceneDefinition<Record<string, unknown>>,
    settings: Record<string, unknown>,
  ): ManagedScreensaverScene<Record<string, unknown>> {
    return definition.createScene({
      initialSettings: { ...settings },
      onMultiScreenStatusChange: (totalScreens) => {
        this.callbacks.onMultiScreenStatusChange?.(totalScreens);
      },
      onDisplayLayoutChange: (layout) => {
        this.callbacks.onDisplayLayoutChange?.(layout);
      },
      onFullResetReached: () => this.handleSceneFullResetReached(),
      enableOffscreenCache: this.canUseSnapshot,
    });
  }

  private requireDefinition(id: SceneId): SceneDefinition<Record<string, unknown>> {
    const def = this.registry.get(id);
    if (!def) {
      throw new Error(`Scene "${id}" is not registered in SceneRegistry.`);
    }
    return def;
  }
}

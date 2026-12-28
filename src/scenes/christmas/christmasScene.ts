import type { DevEventAction } from '../../engine/devTools.ts';
import {
  areDisplayLayoutsEquivalent,
  computeDisplayLayout,
  probeGrantedPhysicalScreens,
  type DisplayLayout,
  type PhysicalScreenRect,
} from '../../engine/displayLayout.ts';
import { renderMonitorZonesOverlay } from '../../engine/monitorOverlay.ts';
import { MultiScreenManager } from '../../engine/multiScreen.ts';
import { SceneGrid } from '../../engine/sceneGrid.ts';
import { BLIZZARD_SWEEP_PALETTE, SceneSweepTransition } from '../../engine/sweepTransition.ts';
import type {
  ManagedScreensaverScene,
  SceneDevActionHelpers,
  SceneDiagnostics,
  SceneDisplayOverrides,
} from '../../engine/types.ts';
import { DynamicGustController, type EffectiveWindState } from '../../engine/weather.ts';
import {
  DRIFT_ANIMAL_SPECIES,
  DriftAnimalSystem,
  type DriftAnimalSpeciesId,
} from '../shared/winter/driftAnimals.ts';
import { SkySystem } from '../shared/winter/sky.ts';
import { SnowSystem, fillSnowDriftsToRatio } from '../shared/winter/snow.ts';
import { GroundStructureSystem } from '../shared/winter/structures.ts';
import { CharacterSystem } from './characters.ts';
import {
  ENGINE_SETTINGS,
  MULTISCREEN_CHANNEL_NAME,
  type ChristmasUserSettings,
} from './config.ts';
import {
  AURORA_RIBBONS,
  bakeChristmasSprites,
  type BakedChristmasSprites,
} from './sprites.ts';

export interface ChristmasSceneOptions {
  initialSettings: ChristmasUserSettings;
  onMultiScreenStatusChange?: (totalScreens: number) => void;
  onDisplayLayoutChange?: (layout: DisplayLayout) => void;
  onFullResetReached?: () => boolean;
  enableOffscreenCache?: boolean;
}

/**
 * Top-level Pixel Christmas scene coordinator implementing `ManagedScreensaverScene`.
 */
export class ChristmasScene implements ManagedScreensaverScene<ChristmasUserSettings> {
  private pixelSize: number;
  private readonly grid: SceneGrid;
  private sprites: BakedChristmasSprites | null;
  private readonly sky: SkySystem;
  private readonly structures: GroundStructureSystem;
  private readonly characters: CharacterSystem;
  private readonly driftAnimals: DriftAnimalSystem;
  private readonly snow: SnowSystem;
  private readonly weather: DynamicGustController;
  private readonly resetSweep: SceneSweepTransition;
  private readonly multiScreen: MultiScreenManager;
  private readonly onDisplayLayoutChange?: (layout: DisplayLayout) => void;
  private readonly onFullResetReached?: () => boolean;
  private readonly canUseSnapshot: boolean;

  private settings: ChristmasUserSettings;
  private canvasWidth = 0;
  private canvasHeight = 0;
  private physicalScreens: PhysicalScreenRect[] | null = null;
  private layout: DisplayLayout;
  private destroyed = false;
  private showMonitorZones = false;
  private twinkleTime = 0;
  private ambientAirPhase = Math.random() * 1000;
  private lastEffectiveWind: EffectiveWindState = {
    speedColsPerFrame: 0,
    direction: 0,
    gustIntensity: 0,
    phase: 'manual',
  };

  constructor(options: ChristmasSceneOptions) {
    this.settings = { ...options.initialSettings };
    this.pixelSize = this.settings.pixelSize;
    this.onDisplayLayoutChange = options.onDisplayLayoutChange;
    this.onFullResetReached = options.onFullResetReached;

    this.layout = computeDisplayLayout({
      canvasWidth: 1920,
      canvasHeight: 1080,
      pixelSize: this.pixelSize,
      windowScreenX: 0,
      primaryScreenWidth: 1920,
      forcedScreens: this.settings.forcedScreens,
    });

    const canUseCanvas = typeof document !== 'undefined';
    this.canUseSnapshot = options.enableOffscreenCache ?? canUseCanvas;
    this.grid = new SceneGrid(
      this.pixelSize,
      ENGINE_SETTINGS.snowResetThresholdRow,
      this.canUseSnapshot,
    );
    this.sprites = canUseCanvas ? bakeChristmasSprites(this.pixelSize) : null;

    this.sky = new SkySystem(this.pixelSize, this.sprites, { auroraRibbons: AURORA_RIBBONS });
    this.structures = new GroundStructureSystem(this.pixelSize, { mode: 'christmas' });
    this.characters = new CharacterSystem(this.pixelSize, this.sprites);
    this.driftAnimals = new DriftAnimalSystem(this.pixelSize, DRIFT_ANIMAL_SPECIES);
    this.snow = new SnowSystem(this.pixelSize);
    this.weather = new DynamicGustController();
    this.resetSweep = new SceneSweepTransition(this.pixelSize, BLIZZARD_SWEEP_PALETTE);

    this.multiScreen = new MultiScreenManager({
      channelName: MULTISCREEN_CHANNEL_NAME,
      getCols: () => this.grid.cols,
      getForcedScreens: () => this.settings.forcedScreens,
      getLocalZoneCount: () => this.layout.zones.length,
      onReceiveParticle: (payload) => {
        this.snow.receiveTransferredFlake(payload, this.grid.cols, this.canvasHeight);
      },
      onStatusChange: options.onMultiScreenStatusChange,
    });

    this.multiScreen.start();

    void probeGrantedPhysicalScreens().then((screens) => {
      if (this.destroyed || !screens || screens.length === 0) return;
      this.physicalScreens = screens;
      if (this.canvasWidth > 0 && this.canvasHeight > 0) {
        const nextLayout = this.buildLayout();
        if (!areDisplayLayoutsEquivalent(this.layout, nextLayout)) {
          this.resize(this.canvasWidth, this.canvasHeight);
        }
      }
    });
  }

  public resize(
    width: number,
    height: number,
    displayOverrides?: SceneDisplayOverrides,
  ): void {
    this.canvasWidth = Math.max(this.pixelSize, Math.floor(width));
    this.canvasHeight = Math.max(this.pixelSize, Math.floor(height));

    if (displayOverrides?.physicalScreens) {
      this.physicalScreens = [...displayOverrides.physicalScreens];
    }

    this.layout = this.buildLayout(displayOverrides?.windowScreenX, displayOverrides?.primaryScreenWidth);
    this.resetSweep.cancel();
    this.grid.resize(
      this.layout.cols,
      this.layout.rows,
      this.canvasWidth,
      this.canvasHeight,
      this.pixelSize,
    );
    this.rebuildScene();
    this.syncFlakeCount();
    this.onDisplayLayoutChange?.(this.layout);
    this.multiScreen.broadcastState();
    this.multiScreen.notifyStatus(true);
  }

  public reset(): void {
    this.resetSweep.cancel();
    this.rebuildScene();
    this.snow.scatterAllFlakes(this.grid.cols, this.canvasHeight);
  }

  public triggerResetSweep(): string {
    return this.triggerBlizzardReset();
  }

  public triggerBlizzardReset(): string {
    if (this.resetSweep.isActive()) {
      return 'Blizzard reset sweep already active';
    }

    const sweepDir: -1 | 0 | 1 =
      this.lastEffectiveWind.direction !== 0
        ? this.lastEffectiveWind.direction
        : this.settings.windDirection !== 0
          ? this.settings.windDirection
          : 1;

    const started = this.resetSweep.begin(
      this.grid.cols,
      this.grid.rows,
      this.canvasWidth,
      this.canvasHeight,
      sweepDir,
      this.canUseSnapshot,
    );

    if (!started) {
      this.reset();
      return 'Scene regenerated';
    }

    if (!this.resetSweep.isPendingSnapshot()) {
      this.rebuildScene();
      this.snow.scatterAllFlakes(this.grid.cols, this.canvasHeight);
    }

    return 'Soft blizzard reset sweep!';
  }

  public applySettings(
    nextSettings: ChristmasUserSettings,
    options?: { rebuildScene?: boolean },
  ): void {
    const prevForcedScreens = this.settings.forcedScreens;
    const prevPixelSize = this.settings.pixelSize;
    const prevDynamicGusts = this.settings.dynamicGusts;
    this.settings = { ...nextSettings };

    if (!prevDynamicGusts && nextSettings.dynamicGusts) {
      this.weather.reset(nextSettings.windStrength);
    }

    if (prevPixelSize !== nextSettings.pixelSize) {
      this.applyPixelScale(nextSettings.pixelSize);
      return;
    }

    if (options?.rebuildScene || prevForcedScreens !== nextSettings.forcedScreens) {
      if (this.canvasWidth > 0 && this.canvasHeight > 0) {
        this.layout = this.buildLayout();
        this.onDisplayLayoutChange?.(this.layout);
      }
      this.rebuildScene();
      this.multiScreen.broadcastState();
      this.multiScreen.notifyStatus(true);
    }

    this.syncFlakeCount();
  }

  public step(): void {
    this.ambientAirPhase += 0.008;
    this.twinkleTime += 1;

    this.lastEffectiveWind = this.weather.step({
      windStrength: this.settings.windStrength,
      windDirection: this.settings.windDirection,
      dynamicGusts: this.settings.dynamicGusts,
    });

    this.resetSweep.step(() => {
      this.rebuildScene();
      this.snow.scatterAllFlakes(this.grid.cols, this.canvasHeight);
    });

    const sweepWindBoost = this.resetSweep.getWindBoost();
    const activeWind: EffectiveWindState =
      sweepWindBoost !== 0
        ? {
            ...this.lastEffectiveWind,
            speedColsPerFrame: this.lastEffectiveWind.speedColsPerFrame + sweepWindBoost,
            direction:
              this.lastEffectiveWind.speedColsPerFrame + sweepWindBoost < -0.02
                ? -1
                : this.lastEffectiveWind.speedColsPerFrame + sweepWindBoost > 0.02
                  ? 1
                  : this.lastEffectiveWind.direction,
          }
        : this.lastEffectiveWind;

    this.sky.step(this.layout, this.multiScreen, (burstX, burstY) => {
      this.characters.handleShootingStarBurst(burstX, burstY, this.grid.cols);
    });

    this.structures.step(
      this.grid,
      this.twinkleTime,
      this.ambientAirPhase,
      this.settings,
      activeWind,
    );
    this.characters.step(
      this.grid,
      this.settings,
      activeWind,
      this.layout,
      this.snow.getDriftPattern(),
    );
    this.driftAnimals.step(this.grid, this.snow.getDriftPattern(), this.layout);

    const reachedFullReset = this.snow.step(
      this.grid,
      this.canvasHeight,
      this.ambientAirPhase,
      this.settings,
      activeWind,
      this.characters.getSantaWakeInfo(),
      this.multiScreen,
    );

    if (reachedFullReset && !this.resetSweep.isActive()) {
      const intercepted = this.onFullResetReached?.() ?? false;
      if (!intercepted) {
        this.triggerBlizzardReset();
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.resetSweep.isPendingSnapshot()) {
      this.resetSweep.captureSnapshotAndSwap(
        (snapCtx) => this.renderSceneLayers(snapCtx),
        () => {
          this.rebuildScene();
          this.snow.scatterAllFlakes(this.grid.cols, this.canvasHeight);
        },
      );
    }

    this.renderSceneLayers(ctx);

    if (this.resetSweep.isActive()) {
      this.resetSweep.renderOverlay(ctx);
    }

    if (this.showMonitorZones) {
      renderMonitorZonesOverlay(ctx, this.layout, this.pixelSize, this.canvasHeight);
    }
  }

  private renderSceneLayers(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, this.canvasWidth, this.canvasHeight);

    this.sky.render(ctx, this.grid.cols, this.grid.rows, this.twinkleTime);
    this.grid.drawCacheTo(ctx);
    this.snow.renderMoonlightSparkleOverlay(
      ctx,
      this.grid,
      this.sky.getMoonCenterCol(),
      this.twinkleTime,
    );
    this.driftAnimals.render(ctx, this.grid);
    this.structures.renderStructureOverlays(
      ctx,
      this.grid,
      this.twinkleTime,
      this.lastEffectiveWind,
    );
    this.structures.renderChimneySmoke(ctx, this.grid.cols, this.grid.rows);
    this.characters.renderSantaAndPresents(ctx, this.twinkleTime);
    this.characters.renderYeti(ctx, this.grid.cols, this.grid.rows, this.twinkleTime, this.layout);
    this.snow.renderFallingSnow(ctx, this.sky.getMoonCenterCol(), this.twinkleTime);
  }

  public destroy(): void {
    this.destroyed = true;
    this.resetSweep.cancel();
    this.multiScreen.destroy();
  }

  public getDisplayLayout(): DisplayLayout {
    return this.layout;
  }

  public setShowMonitorZones(show: boolean): void {
    this.showMonitorZones = show;
  }

  public toggleMonitorZones(): boolean {
    this.showMonitorZones = !this.showMonitorZones;
    return this.showMonitorZones;
  }

  // --- Dev / Preview Event Triggers & Telemetry ---

  public triggerSanta(): string {
    return this.characters.triggerSanta(this.grid, this.layout);
  }

  public triggerShootingStar(): string {
    const ok = this.sky.triggerShootingStar(this.layout);
    return ok ? 'Shooting star launched' : 'Viewport too small for shooting star';
  }

  public triggerSantaStarEasterEgg(): string {
    if (this.grid.cols < 40 || this.grid.rows < 24) {
      return 'Viewport too small for easter egg';
    }

    if (!this.characters.isSantaActive()) {
      const startCol = Math.max(2, Math.floor(this.grid.cols * 0.16));
      this.characters.triggerSanta(this.grid, this.layout, startCol);
    }

    const predicted = this.characters.predictSantaTarget(42);
    if (!predicted) return 'Unable to target Santa';

    const launched = this.sky.triggerShootingStar(this.layout, predicted);
    return launched ? 'Santa + Shooting Star easter egg!' : 'Unable to launch shooting star';
  }

  public triggerYeti(): string {
    return this.characters.triggerYeti(this.grid, this.layout);
  }

  public getYetiSpeechState(): ReturnType<CharacterSystem['getActiveYetiSpeech']> {
    return this.characters.getActiveYetiSpeech();
  }

  public getPlacedCabinVariant(): ReturnType<GroundStructureSystem['getPlacedCabinVariant']> {
    return this.structures.getPlacedCabinVariant();
  }

  public triggerCabinDoor(): string {
    return this.structures.triggerCabinDoor();
  }

  public triggerDwarvenDoor(): string {
    return this.sky.toggleDwarvenDoor(this.layout);
  }

  public triggerDriftAnimal(speciesId?: DriftAnimalSpeciesId): string {
    return this.driftAnimals.triggerNow(
      this.grid,
      this.snow.getDriftPattern(),
      this.layout,
      speciesId,
    );
  }

  public fillSnowTo(ratio: number): string {
    fillSnowDriftsToRatio(this.grid, ratio, Math.random, this.snow.getDriftPattern());
    const pct = Math.round(this.grid.getFillRatio() * 100);
    return `Snow drifts filled to ${pct}%`;
  }

  public triggerWindGust(): string {
    if (!this.settings.dynamicGusts) {
      this.settings.dynamicGusts = true;
    }
    this.weather.triggerGustNow(this.settings.windDirection, this.settings.windStrength);
    return this.settings.windStrength === 0
      ? 'Gentle 1–2s snow breeze triggered!'
      : 'Strong snow gust triggered!';
  }

  public getDevActions(
    helpers: SceneDevActionHelpers<ChristmasUserSettings>,
  ): readonly DevEventAction[] {
    return [
      {
        id: 'santa',
        label: 'Santa & Presents',
        description: 'Launch Santa & Rudolph immediately (or queue an extra present if already flying)',
        run: () => this.triggerSanta(),
      },
      {
        id: 'shooting-star',
        label: 'Shooting Star',
        description: 'Launch a colored pixel shooting star across the sky',
        run: () => this.triggerShootingStar(),
      },
      {
        id: 'santa-star-egg',
        label: 'Santa + Star Egg',
        description: 'Aim a shooting star burst beside Santa to trigger the sleigh shake & spilled presents',
        variant: 'accent',
        run: () => this.triggerSantaStarEasterEgg(),
      },
      {
        id: 'yeti',
        label: 'SkiFree Yeti',
        description:
          'Walk the SkiFree Yeti onto the snowdrift with a Christmas joke or song bubble (click again while active for the next line)',
        run: () => this.triggerYeti(),
      },
      {
        id: 'drift-animal',
        label: 'Drift Animal',
        description: 'Pop a cute fuzzy winter animal up from behind a visible snow drift line (max 2 at once)',
        variant: 'accent',
        run: () => this.triggerDriftAnimal(),
      },
      {
        id: 'cabin-door',
        label: 'Cabin Door Glow',
        description: 'Crack the log cabin door ajar to spill warm hearth light onto the porch snow',
        variant: 'accent',
        run: () => this.triggerCabinDoor(),
      },
      {
        id: 'dwarven-door',
        label: 'Dwarven Door',
        description:
          'Toggle the rare (10% chance) tiny grey Dwarven door & winding switchback path on a distant mountain',
        variant: 'accent',
        run: () => this.triggerDwarvenDoor(),
      },
      {
        id: 'wind-gust',
        label: 'Trigger Wind Gust',
        description: 'Enable Dynamic Gusts and trigger a passing breeze/gust right away',
        variant: 'accent',
        run: () => {
          if (!helpers.getCurrentSettings().dynamicGusts) {
            helpers.patchSettings({ dynamicGusts: true });
          }
          return this.triggerWindGust();
        },
      },
      {
        id: 'fill-35',
        label: 'Fill Snow 35%',
        description: 'Build natural snowdrifts up to ~35% height',
        variant: 'warning',
        run: () => this.fillSnowTo(0.35),
      },
      {
        id: 'fill-80',
        label: 'Fill Snow 80%',
        description: 'Fill snow near the top so you can watch the 85% full-screen reset trigger',
        variant: 'warning',
        run: () => this.fillSnowTo(0.8),
      },
      {
        id: 'blizzard-reset',
        label: 'Blizzard Sweep',
        description:
          'Preview the soft blizzard snow-reset sweep that unveils a fresh regenerated village',
        variant: 'warning',
        run: () => this.triggerBlizzardReset(),
      },
    ];
  }

  public getDiagnostics(): SceneDiagnostics {
    const activeBadges: string[] = [];
    if (this.characters.isSantaActive()) activeBadges.push('Santa');
    if (this.characters.isYetiActive()) activeBadges.push('Yeti');
    if (this.sky.isShootingStarActive()) activeBadges.push('Star');
    if (this.structures.isCabinDoorOpen()) activeBadges.push('Cabin');
    if (this.sky.hasDwarvenDoor()) activeBadges.push('Dwarf Door');
    const peekingAnimals = this.driftAnimals.getActiveNames();
    if (peekingAnimals.length === 1) {
      activeBadges.push(peekingAnimals[0]!);
    } else if (peekingAnimals.length > 1) {
      activeBadges.push(`${peekingAnimals.length} Animals`);
    }
    if (this.resetSweep.isActive()) activeBadges.push('Blizzard Sweep');
    if (this.showMonitorZones) activeBadges.push('Zones');
    if (this.settings.dynamicGusts && this.weather.isGusting()) {
      const dirArrow = this.lastEffectiveWind.direction < 0 ? '←' : '→';
      activeBadges.push(`Gust ${dirArrow}`);
    }

    return {
      cols: this.grid.cols,
      rows: this.grid.rows,
      pixelSize: this.pixelSize,
      totalScreens: this.multiScreen.getTotalScreenCount(),
      fillRatio: this.grid.getFillRatio(),
      activeBadges,
    };
  }

  private buildLayout(
    overrideWindowScreenX?: number,
    overridePrimaryScreenWidth?: number,
  ): DisplayLayout {
    const winScreenX =
      overrideWindowScreenX ??
      (typeof window !== 'undefined' ? (window.screenX ?? window.screenLeft ?? 0) : 0);
    const primaryScreenWidth =
      overridePrimaryScreenWidth ??
      (typeof window !== 'undefined' && window.screen ? window.screen.width : 1920);

    return computeDisplayLayout({
      canvasWidth: this.canvasWidth,
      canvasHeight: this.canvasHeight,
      pixelSize: this.pixelSize,
      windowScreenX: winScreenX,
      primaryScreenWidth,
      forcedScreens: this.settings.forcedScreens,
      physicalScreens: this.physicalScreens ?? undefined,
    });
  }

  private applyPixelScale(nextPixelSize: number): void {
    this.pixelSize = nextPixelSize;
    this.sprites = typeof document !== 'undefined' ? bakeChristmasSprites(this.pixelSize) : null;
    this.sky.setPixelScale(this.pixelSize, this.sprites);
    this.structures.setPixelScale(this.pixelSize);
    this.characters.setPixelScale(this.pixelSize, this.sprites);
    this.driftAnimals.setPixelScale(this.pixelSize);
    this.snow.setPixelScale(this.pixelSize);
    this.resetSweep.setPixelScale(this.pixelSize);

    if (this.canvasWidth > 0 && this.canvasHeight > 0) {
      this.resize(this.canvasWidth, this.canvasHeight);
      this.snow.scatterAllFlakes(this.grid.cols, this.canvasHeight);
    }
  }

  private rebuildScene(): void {
    this.grid.clearAll();
    this.snow.regenerateDriftPattern();
    this.sky.generateStars(this.layout);
    this.structures.generate(this.grid, this.layout);
    this.grid.rebuildCache();
    this.characters.resetCycle(this.grid.rows);
    this.driftAnimals.resetCycle();
    this.sky.resetShootingStar();
  }

  private syncFlakeCount(): void {
    const targetCount = Math.max(
      25,
      Math.round(this.settings.flakeCount * this.layout.effectiveWidthScale),
    );
    this.snow.setFlakeCount(targetCount, this.grid.cols, this.canvasHeight);
  }
}

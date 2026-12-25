import {
  areDisplayLayoutsEquivalent,
  computeDisplayLayout,
  probeGrantedPhysicalScreens,
  type DisplayLayout,
  type PhysicalScreenRect,
} from '../engine/displayLayout.ts';
import { MultiScreenManager } from '../engine/multiScreen.ts';
import { SceneGrid } from '../engine/sceneGrid.ts';
import { BLIZZARD_SWEEP_PALETTE, SceneSweepTransition } from '../engine/sweepTransition.ts';
import type { ScreensaverScene } from '../engine/types.ts';
import { DynamicGustController, type EffectiveWindState } from '../engine/weather.ts';
import { CharacterSystem } from './characters.ts';
import {
  ENGINE_SETTINGS,
  MULTISCREEN_CHANNEL_NAME,
  type ChristmasUserSettings,
} from './config.ts';
import { DriftAnimalSystem, type DriftAnimalSpeciesId } from './driftAnimals.ts';
import { SkySystem } from './sky.ts';
import { SnowSystem, fillSnowDriftsToRatio } from './snow.ts';
import { bakeChristmasSprites, type BakedChristmasSprites } from './sprites.ts';
import { GroundStructureSystem } from './structures.ts';

export interface ChristmasSceneOptions {
  initialSettings: ChristmasUserSettings;
  onMultiScreenStatusChange?: (totalScreens: number) => void;
  onDisplayLayoutChange?: (layout: DisplayLayout) => void;
  enableOffscreenCache?: boolean;
}

/**
 * Top-level Pixel Christmas scene coordinator implementing `ScreensaverScene`.
 * Connects the season-agnostic `SceneGrid`, `DisplayLayout`, `DynamicGustController`,
 * and `MultiScreenManager` with all Christmas subsystems (Sky, Structures, Characters, Snow).
 */
export class ChristmasScene implements ScreensaverScene<ChristmasUserSettings> {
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

    this.sky = new SkySystem(this.pixelSize, this.sprites);
    this.structures = new GroundStructureSystem(this.pixelSize);
    this.characters = new CharacterSystem(this.pixelSize, this.sprites);
    this.driftAnimals = new DriftAnimalSystem(this.pixelSize);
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

    // Quietly read exact OS screen rects ONLY if Window Management permission is already granted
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
    displayOverrides?: {
      windowScreenX?: number;
      primaryScreenWidth?: number;
      physicalScreens?: readonly PhysicalScreenRect[];
    },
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

  /**
   * Starts a soft 1:1 pixel-art blizzard sweep across the viewport that seamlessly
   * masks the scene regeneration and unveils a brand-new snowy village behind the gust.
   */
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

    // In headless environments without a DOM snapshot canvas, swap the scene right away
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

    // While the blizzard sweep passes, add a gentle decaying downwind breeze to live snow & smoke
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
      this.triggerBlizzardReset();
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Capture the outgoing scene before swapping so the blizzard sweep unveils the new village seamlessly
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

    // 7b. Soft pixel-art blizzard reset sweep (outgoing snapshot ahead + billowing snow gust)
    if (this.resetSweep.isActive()) {
      this.resetSweep.renderOverlay(ctx);
    }

    // 8. Optional Dev Inspector overlay showing detected monitor zones & bezel seams
    if (this.showMonitorZones) {
      this.renderMonitorZonesOverlay(ctx);
    }
  }

  private renderSceneLayers(ctx: CanvasRenderingContext2D): void {
    // 1. Night sky clear
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, this.canvasWidth, this.canvasHeight);

    // 2. Sky layers: Pinprick stars, Aurora, cross stars, shooting stars, Moon & distant mountains
    this.sky.render(ctx, this.grid.cols, this.grid.rows, this.twinkleTime);

    // 3. Cached static & accumulated scene layer (single drawImage call!)
    this.grid.drawCacheTo(ctx);

    // 4. Targeted moonlight sparkle glints inside the ~18-col beam beneath the moon
    this.snow.renderMoonlightSparkleOverlay(
      ctx,
      this.grid,
      this.sky.getMoonCenterCol(),
      this.twinkleTime,
    );

    // 4b. Cute fuzzy winter animals peeking up from behind visible curved snow drift lines
    this.driftAnimals.render(ctx, this.grid);

    // 5. Dynamic structure accents (cracked cabin door hearth light & windy scarf flutter)
    this.structures.renderStructureOverlays(
      ctx,
      this.grid,
      this.twinkleTime,
      this.lastEffectiveWind,
    );

    // 6. Cabin chimney smoke, Santa + falling presents, and SkiFree Yeti (+ speech bubble on top)
    this.structures.renderChimneySmoke(ctx, this.grid.cols, this.grid.rows);
    this.characters.renderSantaAndPresents(ctx, this.twinkleTime);
    this.characters.renderYeti(ctx, this.grid.cols, this.grid.rows, this.twinkleTime, this.layout);

    // 7. Color-batched falling snowflakes with moonlight glint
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

  // --- Dev / Preview Event Triggers & Live Telemetry Helpers ---

  public triggerSanta(): string {
    return this.characters.triggerSanta(this.grid, this.layout);
  }

  public triggerShootingStar(): string {
    const ok = this.sky.triggerShootingStar(this.layout);
    return ok ? 'Shooting star launched' : 'Viewport too small for shooting star';
  }

  /**
   * Launches a shooting star timed to burst right next to Santa so you can preview
   * the sleigh-shake + 3 spilled presents easter egg on demand.
   */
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

  /** Immediately initiates a passing wind gust scaled to current base wind strength. */
  public triggerWindGust(): string {
    if (!this.settings.dynamicGusts) {
      this.settings.dynamicGusts = true;
    }
    this.weather.triggerGustNow(this.settings.windDirection, this.settings.windStrength);
    return this.settings.windStrength === 0
      ? 'Gentle 1–2s snow breeze triggered!'
      : 'Strong snow gust triggered!';
  }

  public getDiagnostics(): {
    cols: number;
    rows: number;
    pixelSize: number;
    totalScreens: number;
    fillRatio: number;
    activeBadges: string[];
  } {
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
    // Scale flake count proportionally to total display width so mixed-size/orientation monitors
    // get uniform snow density everywhere instead of overcrowded portrait screens
    const targetCount = Math.max(
      25,
      Math.round(this.settings.flakeCount * this.layout.effectiveWidthScale),
    );
    this.snow.setFlakeCount(targetCount, this.grid.cols, this.canvasHeight);
  }

  private renderMonitorZonesOverlay(ctx: CanvasRenderingContext2D): void {
    const ps = this.pixelSize;
    ctx.save();

    // Draw vertical dashed bezel seam guides + subtle keep-out shading
    for (const bezelCol of this.layout.bezelCols) {
      const seamX = bezelCol * ps;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(seamX - 4 * ps, 0, 8 * ps, this.canvasHeight);

      ctx.strokeStyle = 'rgba(103, 232, 249, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(seamX, 0);
      ctx.lineTo(seamX, this.canvasHeight);
      ctx.stroke();
    }

    // Label each detected monitor zone at top center
    ctx.setLineDash([]);
    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const zone of this.layout.zones) {
      const centerX = ((zone.startCol + zone.endCol) / 2) * ps;
      const label = `Zone ${zone.index + 1}${zone.isPrimary ? ' (Primary)' : ''} • ${zone.spanCols}×${this.layout.rows}${zone.isNarrow ? ' • Narrow' : ''}`;
      const pillW = Math.min(zone.spanCols * ps - 16, ctx.measureText(label).width + 20);
      if (pillW < 60) continue;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(centerX - pillW / 2, 16, pillW, 24);
      ctx.strokeStyle = zone.isPrimary ? 'rgba(52, 211, 153, 0.7)' : 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(centerX - pillW / 2, 16, pillW, 24);

      ctx.fillStyle = zone.isPrimary ? '#6ee7b7' : '#bae6fd';
      ctx.fillText(label, centerX, 28);
    }

    ctx.restore();
  }
}

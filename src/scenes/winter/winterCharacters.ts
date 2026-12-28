import { isSpanNearBezel, pickWeightedZone, type DisplayLayout } from '../../engine/displayLayout.ts';
import { clamp, randomInt } from '../../engine/math.ts';
import type { SceneGrid } from '../../engine/sceneGrid.ts';
import { drawGridPixel } from '../../engine/spriteBaker.ts';
import type { ParticleWakeZone } from '../../engine/types.ts';
import type { EffectiveWindState } from '../../engine/weather.ts';
import type { DriftAnimalSystem } from '../shared/winter/driftAnimals.ts';
import type { SnowDriftPattern } from '../shared/winter/snowDrifts.ts';
import { WINTER_SCENE_TUNING } from './config.ts';
import { WinterFoxController, type FoxStateSnapshot } from './foxController.ts';
import type { FoxAnimationId } from './foxSprites.ts';
import {
  OWL_FRAME_PULL_UP_FLARE,
  OWL_FRAME_SERENE_GLIDE,
  OWL_FRAME_STEEP_SWOOP,
  OWL_FRAME_WRIST_FOLD,
  OWL_WINGBEAT_FRAME_COUNT,
  SNOWY_OWL_FRAMES,
  WOODLAND_STAG_FRAMES,
  type BakedWinterSprites,
} from './sprites.ts';

export type OwlFlightPhase = 'soaring' | 'swoop_tuck' | 'swooping' | 'flaring' | 'climbing';

export interface OwlFlightSnapshot {
  readonly active: boolean;
  readonly dir: -1 | 1;
  readonly phase: OwlFlightPhase;
  readonly frameIdx: number;
  readonly colFloat: number;
  readonly rowFloat: number;
}

interface FrostBreathPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
}

interface GroundWalkerState {
  active: boolean;
  dir: -1 | 1; // +1 = left -> right, -1 = right -> left
  phase: 'entering' | 'pausing' | 'leaving';
  colFloat: number;
  pauseCol: number;
  pauseTimer: number;
  footRowFloat: number;
  cooldownTimer: number;
  breathCooldown: number;
}

const BREATH_ALPHA_STEPS = 12;
const BREATH_RGBA_LUT: readonly string[] = Array.from(
  { length: BREATH_ALPHA_STEPS + 1 },
  (_, step) => `rgba(224, 242, 254, ${((step / BREATH_ALPHA_STEPS) * 0.72).toFixed(3)})`,
);

/**
 * Manages Pixel Winter's non-Christmas ambient wildlife:
 * - Great Horned White Owl soaring across the moonlit sky with dramatic swoop-dives,
 *   wide pull-up flares (stirring falling snow via `ParticleWakeZone`), and smooth 8-frame climbing flaps
 * - Winter Red Fox trotting gracefully across live snowdrifts with an alert pause & frosty breath
 * - Woodland Stag striding calmly across live snowdrifts with a noble pause & frosty breath
 */
export class WinterWildlifeSystem {
  private pixelSize: number;
  private sprites: BakedWinterSprites | null;

  // Swooping & soaring Great Horned White Owl state
  private owlActive = false;
  private owlDir: -1 | 1 = 1;
  private owlColFloat = -34;
  private owlRowFloat = 8;
  private owlVx = 0.42;
  private owlVy = 0;
  private owlPhase: OwlFlightPhase = 'soaring';
  private owlPhaseTimer = 0;
  private owlFrameIdx = OWL_FRAME_SERENE_GLIDE;
  private owlWingCycle = 0;
  private owlClimbFlapsLeft = 0;
  private owlGlideBeatCooldown = 60;
  private owlSingleBeatActive = false;
  private owlTargetHighRow = 8;
  private owlTargetLowRow = 36;
  private owlFlightTicks = 0;
  private owlFlightId = 0;
  private owlCooldownTimer = 700;

  // Multi-behavior Woodland Classic Red Fox controller (23 smooth animations)
  private readonly foxController: WinterFoxController;

  // Walking Woodland Stag state
  private readonly stag: GroundWalkerState = {
    active: false,
    dir: -1,
    phase: 'entering',
    colFloat: -28,
    pauseCol: 40,
    pauseTimer: 0,
    footRowFloat: 0,
    cooldownTimer: 1600,
    breathCooldown: 0,
  };

  private breathPuffs: FrostBreathPuff[] = [];

  constructor(pixelSize: number, sprites: BakedWinterSprites | null) {
    this.pixelSize = pixelSize;
    this.sprites = sprites;
    this.foxController = new WinterFoxController(pixelSize);
  }

  public setPixelScale(pixelSize: number, sprites: BakedWinterSprites | null): void {
    this.pixelSize = pixelSize;
    this.sprites = sprites;
    this.foxController.setPixelScale(pixelSize);
  }

  public resetCycle(): void {
    const owlCfg = WINTER_SCENE_TUNING.snowyOwl;
    const stagCfg = WINTER_SCENE_TUNING.woodlandStag;

    this.owlActive = false;
    this.owlCooldownTimer =
      owlCfg.initialDelayMin + Math.floor(Math.random() * owlCfg.initialDelayRange);

    this.foxController.resetCycle();

    this.stag.active = false;
    this.stag.cooldownTimer =
      stagCfg.initialDelayMin + Math.floor(Math.random() * stagCfg.initialDelayRange);

    this.breathPuffs = [];
  }

  public isOwlActive(): boolean {
    return this.owlActive;
  }

  public getOwlFlightState(): OwlFlightSnapshot {
    return {
      active: this.owlActive,
      dir: this.owlDir,
      phase: this.owlPhase,
      frameIdx: this.owlFrameIdx,
      colFloat: this.owlColFloat,
      rowFloat: this.owlRowFloat,
    };
  }

  public isFoxActive(): boolean {
    return this.foxController.isActive();
  }

  public getFoxState(): FoxStateSnapshot {
    return this.foxController.getStateSnapshot();
  }

  public getFoxActiveBadge(): string | null {
    return this.foxController.getActiveBadge();
  }

  public isStagActive(): boolean {
    return this.stag.active;
  }

  public getOwlWakeInfo(): ParticleWakeZone {
    const spriteW = SNOWY_OWL_FRAMES[0]?.[0]?.length ?? 32;
    const spriteH = SNOWY_OWL_FRAMES[0]?.length ?? 26;
    const wakeIntensity =
      this.owlPhase === 'flaring'
        ? 1.15
        : this.owlPhase === 'climbing'
          ? 0.95
          : this.owlPhase === 'swooping'
            ? 0.85
            : 0.72;
    return {
      active: this.owlActive,
      wakeId: this.owlFlightId,
      colFloat: this.owlColFloat,
      widthCols: spriteW,
      centerRow: Math.round(this.owlRowFloat) + Math.floor(spriteH / 2),
      pushDir: this.owlDir,
      verticalReachRows: 13,
      intensity: wakeIntensity,
    };
  }

  public triggerSnowyOwl(grid: SceneGrid): string {
    const spriteW = SNOWY_OWL_FRAMES[0]?.[0]?.length ?? 32;
    const spriteH = SNOWY_OWL_FRAMES[0]?.length ?? 26;
    if (grid.cols < spriteW + 10 || grid.rows < spriteH + 8) {
      return 'Viewport too small for Snowy Owl';
    }
    if (this.owlActive) {
      return 'Snowy Owl is already soaring overhead';
    }
    this.startOwlFlight(grid);
    return `Snowy Owl soaring ${this.owlDir > 0 ? 'east' : 'west'}!`;
  }

  public triggerRedFox(
    grid: SceneGrid,
    layout?: DisplayLayout,
    driftPattern?: SnowDriftPattern,
  ): string {
    return this.foxController.triggerVisit(
      grid,
      layout,
      this.stag.active ? this.stag.pauseCol : undefined,
      driftPattern,
    );
  }

  public triggerFoxNextAction(
    grid: SceneGrid,
    layout?: DisplayLayout,
    driftPattern?: SnowDriftPattern,
  ): string {
    return this.foxController.cycleNextAnimation(
      grid,
      layout,
      this.stag.active ? this.stag.pauseCol : undefined,
      driftPattern,
    );
  }

  public triggerFoxEasterEgg(
    grid: SceneGrid,
    layout?: DisplayLayout,
    driftPattern?: SnowDriftPattern,
  ): string {
    return this.foxController.cycleNextEasterEgg(
      grid,
      layout,
      this.stag.active ? this.stag.pauseCol : undefined,
      driftPattern,
    );
  }

  public triggerFoxAnimation(
    animId: FoxAnimationId,
    grid: SceneGrid,
    layout?: DisplayLayout,
    driftPattern?: SnowDriftPattern,
  ): boolean {
    return this.foxController.triggerSpecificAnimation(
      animId,
      grid,
      layout,
      this.stag.active ? this.stag.pauseCol : undefined,
      driftPattern,
    );
  }

  public triggerWoodlandStag(grid: SceneGrid, layout?: DisplayLayout): string {
    if (this.stag.active) {
      return 'Woodland Stag is already in the clearing';
    }
    const started = this.startGroundWalker(
      this.stag,
      WOODLAND_STAG_FRAMES[0]?.[0]?.length ?? 25,
      WOODLAND_STAG_FRAMES[0]?.length ?? 24,
      WINTER_SCENE_TUNING.woodlandStag.pauseFrames,
      grid,
      layout,
      this.foxController.getActiveCol(),
    );
    return started
      ? `Woodland Stag striding ${this.stag.dir > 0 ? 'east' : 'west'}!`
      : 'Snow too deep or viewport too small for Woodland Stag';
  }

  public step(
    grid: SceneGrid,
    effectiveWind: EffectiveWindState,
    layout?: DisplayLayout,
    driftPattern?: SnowDriftPattern,
    driftAnimals?: DriftAnimalSystem,
  ): void {
    this.stepOwl(grid);
    this.foxController.step(
      grid,
      effectiveWind,
      layout,
      this.stag.active ? this.stag.pauseCol : undefined,
      driftPattern,
      this.owlActive ? this.getOwlFlightState() : undefined,
      driftAnimals,
    );
    this.stepStag(grid, effectiveWind, layout);
    this.stepBreathPuffs(effectiveWind);
  }

  public renderSkyWildlife(ctx: CanvasRenderingContext2D, _twinkleTime: number): void {
    if (!this.owlActive || !this.sprites) return;
    const ps = this.pixelSize;
    const frameIdx = clamp(this.owlFrameIdx, 0, SNOWY_OWL_FRAMES.length - 1);
    const canvas =
      this.owlDir > 0
        ? this.sprites.owlRightFrames[frameIdx]!
        : this.sprites.owlLeftFrames[frameIdx]!;
    ctx.drawImage(canvas, Math.round(this.owlColFloat) * ps, Math.round(this.owlRowFloat) * ps);
  }

  public renderGroundWildlife(
    ctx: CanvasRenderingContext2D,
    grid: SceneGrid,
    twinkleTime: number,
  ): void {
    const ps = this.pixelSize;
    const cols = grid.cols;
    const rows = grid.rows;

    // Render Stag behind Fox (and behind village/trees via structure occlusion)
    if (this.stag.active && this.sprites) {
      const spriteW = WOODLAND_STAG_FRAMES[0]?.[0]?.length ?? 25;
      const spriteH = WOODLAND_STAG_FRAMES[0]?.length ?? 24;
      const leftCol = Math.round(this.stag.colFloat);
      const bottomRow = Math.max(spriteH, Math.min(rows - 1, Math.round(this.stag.footRowFloat)));
      const topRow = bottomRow - spriteH + 1;
      const frameIdx =
        this.stag.phase === 'pausing' ? 2 : Math.floor(twinkleTime / 11) % 2;
      const canvas =
        this.stag.dir > 0
          ? this.sprites.stagRightFrames[frameIdx]!
          : this.sprites.stagLeftFrames[frameIdx]!;
      ctx.drawImage(canvas, leftCol * ps, topRow * ps);
      grid.drawStructuresOverRect(ctx, leftCol, topRow, leftCol + spriteW - 1, bottomRow);
    }

    // Render Woodland Classic Red Fox (+ translucent FX & lingering snow-fox sculpture, behind village/trees)
    this.foxController.render(ctx, grid);

    // Render soft frosty breath clouds rising into the cold winter air (masked behind village/trees)
    for (let i = 0; i < this.breathPuffs.length; i++) {
      const p = this.breathPuffs[i]!;
      const lifeRatio = p.age / p.maxAge;
      const alpha = Math.min(1, p.age / 5) * (1 - lifeRatio);
      const step = Math.min(BREATH_ALPHA_STEPS, Math.max(1, Math.round(alpha * BREATH_ALPHA_STEPS)));
      const color = BREATH_RGBA_LUT[step]!;
      const gc = Math.round(p.x);
      const gr = Math.round(p.y);
      drawGridPixel(ctx, gc, gr, color, ps, cols, rows);
      if (lifeRatio > 0.3 && lifeRatio < 0.85) {
        const softStep = Math.max(1, Math.floor(step * 0.6));
        drawGridPixel(ctx, gc, gr - 1, BREATH_RGBA_LUT[softStep]!, ps, cols, rows);
      }
      grid.drawStructuresOverRect(ctx, gc, gr - 1, gc, gr);
    }
  }

  private computeSafeOwlLowRow(grid: SceneGrid, highRow: number, spriteH: number): number {
    const snowClearRow = grid.getAmbientGroundLineRow() - spriteH - 4;
    const desiredLow = Math.floor(grid.rows * (0.42 + Math.random() * 0.14));
    const maxSafeLow = Math.max(highRow + 4, Math.min(grid.rows - spriteH - 6, snowClearRow));
    return clamp(desiredLow, Math.min(maxSafeLow, highRow + 10), maxSafeLow);
  }

  private startOwlFlight(grid: SceneGrid): void {
    const cfg = WINTER_SCENE_TUNING.snowyOwl;
    const spriteW = SNOWY_OWL_FRAMES[0]?.[0]?.length ?? 32;
    const spriteH = SNOWY_OWL_FRAMES[0]?.length ?? 26;
    this.owlDir = Math.random() < 0.5 ? 1 : -1;
    this.owlActive = true;
    this.owlFlightId++;
    this.owlFlightTicks = 0;
    this.owlColFloat = this.owlDir > 0 ? -spriteW - 2 : grid.cols + 2;

    const minHigh = 4;
    const maxHigh = Math.max(minHigh + 2, Math.min(18, Math.floor(grid.rows * 0.16)));
    this.owlTargetHighRow = randomInt(minHigh, maxHigh);
    this.owlTargetLowRow = this.computeSafeOwlLowRow(grid, this.owlTargetHighRow, spriteH);
    this.owlRowFloat = this.owlTargetHighRow;
    this.owlVx = this.owlDir * cfg.speed;
    this.owlVy = 0;
    this.owlPhase = 'soaring';
    this.owlPhaseTimer = randomInt(28, 52);
    this.owlFrameIdx = OWL_FRAME_SERENE_GLIDE;
    this.owlWingCycle = 0;
    this.owlClimbFlapsLeft = 0;
    this.owlGlideBeatCooldown = randomInt(45, 85);
    this.owlSingleBeatActive = false;
  }

  private stepOwl(grid: SceneGrid): void {
    const cfg = WINTER_SCENE_TUNING.snowyOwl;
    const spriteW = SNOWY_OWL_FRAMES[0]?.[0]?.length ?? 32;
    const spriteH = SNOWY_OWL_FRAMES[0]?.length ?? 26;

    if (!this.owlActive) {
      if (grid.cols < spriteW + 10 || grid.rows < spriteH + 8) return;
      if (--this.owlCooldownTimer <= 0 && grid.getFillRatio() < 0.8) {
        this.startOwlFlight(grid);
      }
      return;
    }

    this.owlFlightTicks++;
    const baseCruise = cfg.speed;
    const snowCeilingRow = Math.max(
      this.owlTargetHighRow + 3,
      Math.min(grid.rows - spriteH - 5, grid.getAmbientGroundLineRow() - spriteH - 3),
    );

    if (this.owlPhase === 'soaring') {
      // Gentle high cruise near the aurora with occasional calm single recovery wingbeats
      this.owlVx += (this.owlDir * baseCruise - this.owlVx) * 0.05;
      const targetRow = this.owlTargetHighRow + Math.sin(this.owlFlightTicks * 0.025) * 2.2;
      this.owlVy += ((targetRow - this.owlRowFloat) * 0.025 - this.owlVy) * 0.08;

      if (this.owlSingleBeatActive) {
        this.owlWingCycle += 0.18;
        if (this.owlWingCycle >= OWL_WINGBEAT_FRAME_COUNT) {
          this.owlSingleBeatActive = false;
          this.owlWingCycle = 0;
          this.owlFrameIdx = OWL_FRAME_SERENE_GLIDE;
        } else {
          this.owlFrameIdx = Math.floor(this.owlWingCycle) % OWL_WINGBEAT_FRAME_COUNT;
          if (this.owlFrameIdx >= 2 && this.owlFrameIdx <= 4) {
            this.owlVy -= 0.015;
          }
        }
      } else {
        this.owlFrameIdx = OWL_FRAME_SERENE_GLIDE;
        if (--this.owlGlideBeatCooldown <= 0) {
          this.owlSingleBeatActive = true;
          this.owlWingCycle = 0;
          this.owlGlideBeatCooldown = randomInt(55, 100);
        }
      }

      this.owlPhaseTimer--;
      const swoopRunway = Math.min(54, Math.floor(grid.cols * 0.25));
      const inSwoopZone =
        this.owlDir > 0
          ? this.owlColFloat > 4 && this.owlColFloat < grid.cols - spriteW - swoopRunway
          : this.owlColFloat < grid.cols - spriteW - 4 && this.owlColFloat > swoopRunway;
      const hasVerticalHeadroom = snowCeilingRow - this.owlRowFloat >= 10;

      if (this.owlPhaseTimer <= 0 && inSwoopZone && hasVerticalHeadroom) {
        this.owlPhase = 'swoop_tuck';
        this.owlPhaseTimer = cfg.swoopTuckFrames;
        this.owlSingleBeatActive = false;
        this.owlTargetHighRow = randomInt(
          4,
          Math.max(6, Math.min(18, Math.floor(grid.rows * 0.16))),
        );
        this.owlTargetLowRow = this.computeSafeOwlLowRow(grid, this.owlTargetHighRow, spriteH);
      }
    } else if (this.owlPhase === 'swoop_tuck') {
      // Brief tucked wrist fold pitching into the swoop dive
      this.owlFrameIdx = OWL_FRAME_WRIST_FOLD;
      this.owlVx += (this.owlDir * baseCruise * 1.25 - this.owlVx) * 0.12;
      this.owlVy += (0.3 - this.owlVy) * 0.16;
      if (--this.owlPhaseTimer <= 0) {
        this.owlPhase = 'swooping';
      }
    } else if (this.owlPhase === 'swooping') {
      // Accelerating curved steep swoop down toward the snow-capped evergreens
      this.owlFrameIdx = OWL_FRAME_STEEP_SWOOP;
      const safeTargetLow = Math.min(this.owlTargetLowRow, snowCeilingRow);
      const remRow = safeTargetLow - this.owlRowFloat;
      const diveSpan = Math.max(12, safeTargetLow - this.owlTargetHighRow);
      const diveProgress = clamp(1 - remRow / diveSpan, 0, 1);
      const speedBoost = 1.48 + Math.sin(diveProgress * Math.PI) * 0.34;
      this.owlVx += (this.owlDir * baseCruise * speedBoost - this.owlVx) * 0.08;
      const desiredVy = clamp(remRow * 0.055, 0.18, 0.85);
      this.owlVy += (desiredVy - this.owlVy) * 0.14;

      if (this.owlRowFloat >= safeTargetLow - 1.8) {
        this.owlPhase = 'flaring';
        this.owlPhaseTimer = cfg.flareFrames;
      }
    } else if (this.owlPhase === 'flaring') {
      // Bottom-of-swoop Pull-Up Flare: wide cupped air-brake wings converting dive momentum to lift
      this.owlFrameIdx = OWL_FRAME_PULL_UP_FLARE;
      this.owlVx += (this.owlDir * baseCruise * 1.15 - this.owlVx) * 0.08;
      this.owlVy += (-0.14 - this.owlVy) * 0.16;
      if (--this.owlPhaseTimer <= 0) {
        this.owlPhase = 'climbing';
        this.owlWingCycle = 0;
        this.owlClimbFlapsLeft = randomInt(3, 4);
      }
    } else {
      // Power Flapping Climb: fluid 8-frame wingbeats with coupled upward lift on downstrokes (F2–F4)
      const remClimb = this.owlRowFloat - this.owlTargetHighRow;
      const beatRate = remClimb > 16 ? 0.25 : 0.2;
      const prevFloor = Math.floor(this.owlWingCycle);
      this.owlWingCycle += beatRate;
      const curFloor = Math.floor(this.owlWingCycle);
      if (curFloor >= OWL_WINGBEAT_FRAME_COUNT) {
        this.owlWingCycle -= OWL_WINGBEAT_FRAME_COUNT;
        this.owlClimbFlapsLeft--;
      }
      this.owlFrameIdx = Math.floor(this.owlWingCycle) % OWL_WINGBEAT_FRAME_COUNT;

      const isPowerDown = this.owlFrameIdx >= 2 && this.owlFrameIdx <= 4;
      const climbTargetVy = isPowerDown ? -0.6 : -0.21;
      this.owlVy += (climbTargetVy - this.owlVy) * 0.16;
      this.owlVx += (this.owlDir * baseCruise * 0.92 - this.owlVx) * 0.06;

      if (
        (this.owlRowFloat <= this.owlTargetHighRow + 1.5 || this.owlClimbFlapsLeft <= 0) &&
        prevFloor !== curFloor &&
        this.owlFrameIdx === 1
      ) {
        this.owlPhase = 'soaring';
        this.owlPhaseTimer = randomInt(44, 76);
        this.owlGlideBeatCooldown = randomInt(55, 95);
        this.owlSingleBeatActive = false;
        this.owlFrameIdx = OWL_FRAME_SERENE_GLIDE;
      }
    }

    this.owlColFloat += this.owlVx;
    this.owlRowFloat = clamp(this.owlRowFloat + this.owlVy, 3, snowCeilingRow);

    const exited =
      this.owlDir > 0 ? this.owlColFloat > grid.cols + 4 : this.owlColFloat < -spriteW - 4;
    if (exited) {
      this.owlActive = false;
      this.owlCooldownTimer =
        cfg.repeatDelayMin + Math.floor(Math.random() * cfg.repeatDelayRange);
    }
  }

  private startGroundWalker(
    walker: GroundWalkerState,
    spriteW: number,
    spriteH: number,
    pauseFrames: number,
    grid: SceneGrid,
    layout?: DisplayLayout,
    avoidPauseCol?: number,
  ): boolean {
    if (grid.cols < spriteW + 14 || grid.rows < spriteH + 8) return false;
    // Keep headroom above deep snowdrifts
    const maxSafeFill = Math.max(0.12, Math.min(0.68, (grid.rows - (spriteH + 6)) / grid.rows));
    if (grid.getFillRatio() >= maxSafeFill) return false;

    const halfW = Math.floor(spriteW / 2);
    const zone = layout ? pickWeightedZone(layout) : null;
    const minLeft = zone ? Math.max(4, zone.safeStartCol + 2) : 6;
    const maxLeft = zone
      ? Math.min(grid.cols - spriteW - 4, zone.safeEndCol - spriteW - 2)
      : grid.cols - spriteW - 6;
    if (maxLeft <= minLeft) return false;

    let chosenPauseCol = -1;
    for (let attempt = 0; attempt < 40; attempt++) {
      const candidate = randomInt(minLeft, maxLeft);
      const centerCol = candidate + halfW;
      if (layout && isSpanNearBezel(layout, centerCol, halfW, 1)) continue;
      if (avoidPauseCol !== undefined && Math.abs(candidate - avoidPauseCol) < spriteW + 10) {
        continue;
      }
      const footRow = grid.getSurfaceRowAt(centerCol);
      if (footRow < spriteH + 3) continue;
      if (attempt < 24 && grid.getStructure(Math.max(0, Math.round(footRow) - 10), centerCol) !== null) {
        continue;
      }
      chosenPauseCol = candidate;
      break;
    }

    if (chosenPauseCol < 0) return false;

    walker.dir = Math.random() < 0.5 ? 1 : -1;
    walker.active = true;
    walker.phase = 'entering';
    walker.pauseCol = chosenPauseCol;
    walker.pauseTimer = pauseFrames;
    walker.breathCooldown = 28;
    walker.colFloat = walker.dir > 0 ? -spriteW - 1 : grid.cols + 1;
    walker.footRowFloat = grid.getSurfaceRowAt(
      clamp(Math.round(walker.colFloat) + halfW, 0, grid.cols - 1),
    );
    return true;
  }

  private stepStag(
    grid: SceneGrid,
    effectiveWind: EffectiveWindState,
    layout?: DisplayLayout,
  ): void {
    const cfg = WINTER_SCENE_TUNING.woodlandStag;
    const spriteW = WOODLAND_STAG_FRAMES[0]?.[0]?.length ?? 25;
    const spriteH = WOODLAND_STAG_FRAMES[0]?.length ?? 24;

    if (!this.stag.active) {
      if (--this.stag.cooldownTimer <= 0) {
        const started = this.startGroundWalker(
          this.stag,
          spriteW,
          spriteH,
          cfg.pauseFrames,
          grid,
          layout,
          this.foxController.getActiveCol(),
        );
        if (!started) {
          this.stag.cooldownTimer = 180;
        }
      }
      return;
    }

    const finished = this.advanceWalker(
      this.stag,
      cfg.speed,
      spriteW,
      spriteH,
      grid,
      effectiveWind,
      // Stag muzzle offset in pause frame: right-facing col +25, row +9; left-facing col -1, row +9
      this.stag.dir > 0 ? spriteW : -1,
      9,
    );
    if (finished) {
      this.stag.cooldownTimer =
        cfg.repeatDelayMin + Math.floor(Math.random() * cfg.repeatDelayRange);
    }
  }

  private advanceWalker(
    walker: GroundWalkerState,
    speed: number,
    spriteW: number,
    spriteH: number,
    grid: SceneGrid,
    effectiveWind: EffectiveWindState,
    muzzleOffsetCol: number,
    muzzleOffsetRow: number,
  ): boolean {
    if (walker.phase === 'entering') {
      walker.colFloat += walker.dir * speed;
      const reached =
        walker.dir > 0
          ? walker.colFloat >= walker.pauseCol
          : walker.colFloat <= walker.pauseCol;
      if (reached) {
        walker.colFloat = walker.pauseCol;
        walker.phase = 'pausing';
      }
    } else if (walker.phase === 'pausing') {
      if (--walker.breathCooldown <= 0) {
        walker.breathCooldown = randomInt(68, 96);
        const bottomRow = Math.max(
          spriteH,
          Math.min(grid.rows - 1, Math.round(walker.footRowFloat)),
        );
        const topRow = bottomRow - spriteH + 1;
        this.spawnFrostBreath(
          Math.round(walker.colFloat) + muzzleOffsetCol,
          topRow + muzzleOffsetRow,
          walker.dir,
          effectiveWind,
        );
      }

      if (--walker.pauseTimer <= 0) {
        walker.phase = 'leaving';
      }
    } else {
      walker.colFloat += walker.dir * speed;
      const exited =
        walker.dir > 0 ? walker.colFloat > grid.cols + 2 : walker.colFloat < -spriteW - 2;
      if (exited) {
        walker.active = false;
        return true;
      }
    }

    const centerCol = clamp(
      Math.round(walker.colFloat) + Math.floor(spriteW / 2),
      0,
      grid.cols - 1,
    );
    const targetFootRow = grid.getSurfaceRowAt(centerCol);
    walker.footRowFloat += (targetFootRow - walker.footRowFloat) * 0.16;
    return false;
  }

  private spawnFrostBreath(
    col: number,
    row: number,
    facingDir: -1 | 1,
    effectiveWind: EffectiveWindState,
  ): void {
    const count = randomInt(2, 3);
    for (let i = 0; i < count; i++) {
      this.breathPuffs.push({
        x: col + facingDir * (i * 0.45),
        y: row - i * 0.25,
        vx: facingDir * (0.045 + i * 0.014) + effectiveWind.speedColsPerFrame * 0.06,
        vy: -(0.032 + Math.random() * 0.02),
        age: 0,
        maxAge: randomInt(32, 48),
      });
    }
  }

  private stepBreathPuffs(effectiveWind: EffectiveWindState): void {
    for (let i = this.breathPuffs.length - 1; i >= 0; i--) {
      const p = this.breathPuffs[i]!;
      p.x += p.vx + effectiveWind.speedColsPerFrame * 0.04;
      p.y += p.vy;
      p.vx *= 0.98;
      p.age++;
      if (p.age >= p.maxAge) {
        this.breathPuffs.splice(i, 1);
      }
    }
  }
}

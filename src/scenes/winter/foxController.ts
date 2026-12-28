import { isSpanNearBezel, pickWeightedZone, type DisplayLayout } from '../../engine/displayLayout.ts';
import { clamp, randomInt } from '../../engine/math.ts';
import type { SceneGrid } from '../../engine/sceneGrid.ts';
import type { EffectiveWindState } from '../../engine/weather.ts';
import type { DriftAnimalSystem, ExposedDriftAnimal } from '../shared/winter/driftAnimals.ts';
import {
  ensureSnowDriftCache,
  isHillCrestUnoccludedAt,
  lookupHillCrestY,
  type SnowDriftPattern,
} from '../shared/winter/snowDrifts.ts';
import { WINTER_SCENE_TUNING } from './config.ts';
import {
  FOX_ANIMATION_IDS,
  FOX_CANVAS_HEIGHT,
  FOX_CANVAS_WIDTH,
  FOX_EASTER_EGG_IDS,
  FOX_GROUND_ROW,
  FoxSpriteCache,
  MINI_SNOW_FOX_SPRITE,
  getFoxAnimations,
  type FoxAnimationId,
} from './foxSprites.ts';

export type FoxVisitPhase = 'entering' | 'performing' | 'relocating' | 'leaving';
export type FoxPathMode = 'surface' | 'drift' | 'bottom';

export interface OwlProximityInfo {
  readonly active: boolean;
  readonly dir: -1 | 1;
  readonly phase: 'soaring' | 'swoop_tuck' | 'swooping' | 'flaring' | 'climbing';
  readonly colFloat: number;
  readonly rowFloat: number;
}

export interface FoxStateSnapshot {
  readonly active: boolean;
  readonly dir: -1 | 1;
  readonly phase: FoxVisitPhase;
  readonly pathMode: FoxPathMode;
  readonly activeDriftLayerIdx: number | null;
  readonly animationId: FoxAnimationId;
  readonly badgeLabel: string;
  readonly frameIdx: number;
  readonly colFloat: number;
  readonly footRowFloat: number;
  readonly fleeingOwl: boolean;
  readonly huntingCritter: boolean;
  readonly hasLingeringSnowFox: boolean;
}

interface LingeringSnowFox {
  readonly leftCol: number;
  readonly footRow: number;
  age: number;
  readonly maxAge: number;
}

interface SafeSpotResult {
  readonly leftCol: number;
  readonly pathMode: FoxPathMode;
  readonly driftLayerIdx: number | null;
  readonly footRow: number;
}

const FOX_HALF_WIDTH = Math.floor(FOX_CANVAS_WIDTH / 2); // 22 cols
const FOX_VISIBLE_HALF_WIDTH = 16; // Safe bezel margin around the 30px body
const OWL_SPRITE_HALF_W = 16;
const OWL_SPRITE_HEIGHT = 26;

/**
 * Intelligent multi-behavior controller for Pixel Winter's redesigned Woodland Classic Red Fox.
 *
 * Features:
 * - All 23 crisp 10-14 FPS animations (Core locomotion, Hunting, Sleep & Rest, Play & 7 Easter Eggs)
 * - Dynamic snowline & 3D snowdrift ridge-line pathing: walks along the top of the snow early on,
 *   roams smoothly along visible unoccluded snowdrift contours once drifts build up, seamlessly
 *   rejoins the top snowline where a drift terminates at snow height, and optionally descends down
 *   intersecting snowdrifts ahead
 * - Ecosystem reactivity:
 *     * Bolts away in a blazing sprint when the Great Horned White Owl swoops low nearby
 *     * Startles nearby peeking drift critters back behind their snowdrift and eagerly leaps into
 *       a Snow-Dive Mousing Faceplant right at their hideout before moving on
 * - Lingering miniature snow-fox sculpture after the Sculptor Easter Egg
 * - 1-click Dev Preview cycling across all 23 animations and all 7 Easter Eggs
 */
export class WinterFoxController {
  private pixelSize: number;
  private readonly spriteCache: FoxSpriteCache;

  private active = false;
  private dir: -1 | 1 = 1;
  private phase: FoxVisitPhase = 'entering';
  private pathMode: FoxPathMode = 'surface';
  private activeDriftLayerIdx: number | null = null;
  private driftSwitchCooldown = 0;

  private colFloat = -FOX_CANVAS_WIDTH - 2;
  private targetCol = 20;
  private footRowFloat = 0;
  private cooldownTimer = 800;

  private animationId: FoxAnimationId = 'trot';
  private frameIdx = 0;
  private frameAccum = 0;
  private loopCyclesRemaining = 0;
  private exitWithSprint = false;
  private fleeingOwl = false;
  private huntingCritter = false;
  private critterCooldown = 0;
  private actionQueue: FoxAnimationId[] = [];
  private windOffsetCols = 0;

  // Non-repeating bag of all 7 Easter Eggs for natural visits
  private easterEggBag: FoxAnimationId[] = [];
  // Deterministic cursors for Dev Preview "Next Action" & "Easter Egg" cycling
  private devActionCursor = -1;
  private devEggCursor = -1;

  // Optional lingering 9x7 miniature snow-fox left on the drift after `egg_snow_sculptor`
  private lingeringSnowFox: LingeringSnowFox | null = null;

  constructor(pixelSize: number) {
    this.pixelSize = pixelSize;
    this.spriteCache = new FoxSpriteCache(pixelSize);
  }

  public setPixelScale(nextPixelSize: number): void {
    this.pixelSize = nextPixelSize;
    this.spriteCache.setPixelScale(nextPixelSize);
  }

  public resetCycle(): void {
    const cfg = WINTER_SCENE_TUNING.redFox;
    this.active = false;
    this.pathMode = 'surface';
    this.activeDriftLayerIdx = null;
    this.driftSwitchCooldown = 0;
    this.fleeingOwl = false;
    this.huntingCritter = false;
    this.critterCooldown = 0;
    this.actionQueue = [];
    this.lingeringSnowFox = null;
    this.cooldownTimer = cfg.initialDelayMin + Math.floor(Math.random() * cfg.initialDelayRange);
  }

  public isActive(): boolean {
    return this.active;
  }

  public getActiveCol(): number | undefined {
    return this.active ? Math.round(this.targetCol) : undefined;
  }

  public getActiveBadge(): string | null {
    if (!this.active) return null;
    if (this.fleeingOwl) return 'Fox: Spooked!';
    return getFoxAnimations()[this.animationId].badgeLabel;
  }

  public getStateSnapshot(): FoxStateSnapshot {
    const def = getFoxAnimations()[this.animationId];
    return {
      active: this.active,
      dir: this.dir,
      phase: this.phase,
      pathMode: this.pathMode,
      activeDriftLayerIdx: this.activeDriftLayerIdx,
      animationId: this.animationId,
      badgeLabel: this.fleeingOwl ? 'Fox: Spooked!' : def.badgeLabel,
      frameIdx: this.frameIdx,
      colFloat: this.colFloat,
      footRowFloat: this.footRowFloat,
      fleeingOwl: this.fleeingOwl,
      huntingCritter: this.huntingCritter,
      hasLingeringSnowFox: this.lingeringSnowFox !== null,
    };
  }

  /** Triggers a natural Red Fox visit (or advances cleanly to the next action if already active). */
  public triggerVisit(
    grid: SceneGrid,
    layout?: DisplayLayout,
    avoidCol?: number,
    driftPattern?: SnowDriftPattern,
  ): string {
    if (this.active) {
      this.fleeingOwl = false;
      this.huntingCritter = false;
      if (this.phase === 'entering' || this.phase === 'relocating') {
        this.colFloat = this.targetCol;
        this.enterNextQueuedAction();
        const def = getFoxAnimations()[this.animationId];
        return `Red Fox performing: ${def.name}!`;
      }
      if (this.actionQueue.length === 0) {
        this.actionQueue = this.buildRandomVignette();
      }
      this.enterNextQueuedAction();
      const def = getFoxAnimations()[this.animationId];
      return `Red Fox switched to: ${def.name}!`;
    }

    const started = this.startNaturalVisit(grid, layout, avoidCol, driftPattern);
    if (!started) {
      return 'Snow too deep or viewport too small for Red Fox';
    }
    const firstPlanned = this.actionQueue[0] ?? 'idle';
    const def = getFoxAnimations()[firstPlanned];
    const pathDesc =
      this.pathMode === 'drift'
        ? 'along a snowdrift'
        : this.pathMode === 'bottom'
          ? 'along the snowy ground'
          : 'across the snowline';
    return `Woodland Red Fox trotting ${this.dir > 0 ? 'east' : 'west'} ${pathDesc} (${def.name})!`;
  }

  /** Dev helper: cycles cleanly through ALL 23 animations in situ! */
  public cycleNextAnimation(
    grid: SceneGrid,
    layout?: DisplayLayout,
    avoidCol?: number,
    driftPattern?: SnowDriftPattern,
  ): string {
    this.devActionCursor = (this.devActionCursor + 1) % FOX_ANIMATION_IDS.length;
    const nextId = FOX_ANIMATION_IDS[this.devActionCursor]!;
    const ok = this.triggerSpecificAnimation(nextId, grid, layout, avoidCol, driftPattern);
    if (!ok) {
      return 'Snow too deep or viewport too small for Red Fox';
    }
    const def = getFoxAnimations()[nextId];
    return `Red Fox (${this.devActionCursor + 1}/${FOX_ANIMATION_IDS.length}): ${def.name}`;
  }

  /** Dev helper: cycles directly through all 7 Easter Egg animations in situ! */
  public cycleNextEasterEgg(
    grid: SceneGrid,
    layout?: DisplayLayout,
    avoidCol?: number,
    driftPattern?: SnowDriftPattern,
  ): string {
    this.devEggCursor = (this.devEggCursor + 1) % FOX_EASTER_EGG_IDS.length;
    const eggId = FOX_EASTER_EGG_IDS[this.devEggCursor]!;
    const ok = this.triggerSpecificAnimation(eggId, grid, layout, avoidCol, driftPattern);
    if (!ok) {
      return 'Snow too deep or viewport too small for Red Fox';
    }
    const def = getFoxAnimations()[eggId];
    return `Fox Easter Egg (${this.devEggCursor + 1}/${FOX_EASTER_EGG_IDS.length}): ${def.name}!`;
  }

  /** Launches any specific Fox animation directly at a safe on-screen clearing or snowdrift. */
  public triggerSpecificAnimation(
    animId: FoxAnimationId,
    grid: SceneGrid,
    layout?: DisplayLayout,
    avoidCol?: number,
    driftPattern?: SnowDriftPattern,
  ): boolean {
    this.fleeingOwl = false;
    this.huntingCritter = false;

    if (!this.active) {
      const spot = this.findSafeSpot(grid, layout, avoidCol, driftPattern);
      if (!spot) return false;
      this.active = true;
      this.dir = Math.random() < 0.5 ? 1 : -1;
      this.colFloat = spot.leftCol;
      this.targetCol = spot.leftCol;
      this.pathMode = spot.pathMode;
      this.activeDriftLayerIdx = spot.driftLayerIdx;
      this.footRowFloat = spot.footRow;
      this.driftSwitchCooldown = 18;
    } else if (this.colFloat < 2 || this.colFloat > grid.cols - FOX_CANVAS_WIDTH - 2) {
      const spot = this.findSafeSpot(grid, layout, avoidCol, driftPattern);
      if (spot) {
        this.colFloat = spot.leftCol;
        this.targetCol = spot.leftCol;
        this.pathMode = spot.pathMode;
        this.activeDriftLayerIdx = spot.driftLayerIdx;
        this.footRowFloat = spot.footRow;
      }
    }

    if (animId === 'trot' || animId === 'sprint') {
      this.dir = this.colFloat > grid.cols * 0.5 ? -1 : 1;
      const dest =
        this.dir > 0
          ? Math.min(grid.cols - FOX_CANVAS_WIDTH - 4, this.colFloat + 64)
          : Math.max(4, this.colFloat - 64);
      this.targetCol = dest;
      this.phase = 'relocating';
      this.actionQueue = ['idle'];
      this.exitWithSprint = animId === 'sprint';
      this.startAnimation(animId, 1);
      return true;
    }

    this.phase = 'performing';
    this.actionQueue = ['idle'];
    this.exitWithSprint = false;
    this.startAnimation(animId);
    return true;
  }

  /** Forces the fox to startle and sprint away from a swooping predator at `owlCenterCol`. */
  public spookByOwl(owlCenterCol: number, owlDir: -1 | 1): boolean {
    if (!this.active || this.fleeingOwl) return false;
    const foxCenterCol = this.colFloat + FOX_HALF_WIDTH;
    const dx = foxCenterCol - owlCenterCol;
    this.dir = Math.abs(dx) >= 6 ? (dx >= 0 ? 1 : -1) : owlDir;
    this.fleeingOwl = true;
    this.huntingCritter = false;
    this.actionQueue = [];
    this.exitWithSprint = true;
    this.phase = 'leaving';
    this.startAnimation('sprint');
    return true;
  }

  public step(
    grid: SceneGrid,
    effectiveWind: EffectiveWindState,
    layout?: DisplayLayout,
    avoidCol?: number,
    driftPattern?: SnowDriftPattern,
    owlInfo?: OwlProximityInfo,
    driftAnimals?: DriftAnimalSystem,
  ): void {
    // Age lingering miniature snow-fox sculpture even after the fox trots away
    if (this.lingeringSnowFox) {
      this.lingeringSnowFox.age++;
      if (this.lingeringSnowFox.age >= this.lingeringSnowFox.maxAge) {
        this.lingeringSnowFox = null;
      }
    }

    if (this.driftSwitchCooldown > 0) this.driftSwitchCooldown--;
    if (this.critterCooldown > 0) this.critterCooldown--;

    const cfg = WINTER_SCENE_TUNING.redFox;
    if (!this.active) {
      if (--this.cooldownTimer <= 0) {
        const started = this.startNaturalVisit(grid, layout, avoidCol, driftPattern);
        if (!started) {
          this.cooldownTimer = 180;
        }
      }
      return;
    }

    // Ecosystem Reaction #1: Great Horned White Owl swoops low near the fox -> sprint away!
    if (owlInfo && owlInfo.active && !this.fleeingOwl) {
      this.checkOwlThreat(grid, owlInfo);
    }

    // Ecosystem Reaction #2: Peeking drift animal pops up nearby -> critter ducks down & fox snow-dives!
    if (driftAnimals && !this.fleeingOwl && !this.huntingCritter && this.critterCooldown <= 0) {
      this.checkDriftAnimalInteraction(grid, driftAnimals, driftPattern);
    }

    // Track gentle wind drift for airborne vapor/snow FX pixels
    this.windOffsetCols = clamp(effectiveWind.speedColsPerFrame * 2.4, -2.5, 2.5);

    const animDef = getFoxAnimations()[this.animationId];
    const prevFrameIdx = this.frameIdx;

    // Advance animation frame at exact animation FPS on the 60Hz fixed timestep!
    this.frameAccum += animDef.fps / 60;
    let animationCompleted = false;
    while (this.frameAccum >= 1) {
      this.frameAccum -= 1;
      animationCompleted = this.advanceAnimationFrame(animDef) || animationCompleted;
    }

    let isMovingHorizontally = false;

    // Horizontal motion per phase/animation
    if (this.phase === 'entering' || this.phase === 'relocating') {
      isMovingHorizontally = true;
      const moveSpeed = this.animationId === 'sprint' ? cfg.sprintSpeed : cfg.trotSpeed;
      this.colFloat += this.dir * moveSpeed;
      const reached =
        this.dir > 0 ? this.colFloat >= this.targetCol : this.colFloat <= this.targetCol;
      if (reached) {
        this.colFloat = this.targetCol;
        this.enterNextQueuedAction();
      }
    } else if (this.phase === 'performing') {
      if (this.animationId === 'jump' && this.frameIdx >= 1 && this.frameIdx <= 5) {
        isMovingHorizontally = true;
        const nextCol = this.colFloat + this.dir * cfg.jumpForwardSpeed;
        const minSafe = 2;
        const maxSafe = Math.max(minSafe, grid.cols - FOX_CANVAS_WIDTH - 2);
        this.colFloat = clamp(nextCol, minSafe, maxSafe);
      }

      if (
        this.animationId === 'egg_snow_sculptor' &&
        prevFrameIdx !== this.frameIdx &&
        this.frameIdx === animDef.frames.length - 1
      ) {
        this.spawnLingeringSnowFox();
      }

      if (animationCompleted) {
        if (this.huntingCritter && this.animationId === 'egg_snow_dive') {
          this.huntingCritter = false;
          this.critterCooldown = 140; // Brief cooldown after diving before chasing another critter
        }

        if (this.actionQueue.length > 0) {
          const nextQueued = this.actionQueue[0];
          const shouldStayForSmoothChain =
            nextQueued === 'idle' ||
            nextQueued === 'yawn' ||
            nextQueued === 'sleep_curl' ||
            nextQueued === 'sleep_belly' ||
            nextQueued === 'egg_snow_dive' ||
            nextQueued === 'egg_sneeze';

          if (!shouldStayForSmoothChain && Math.random() < 0.35) {
            const nextSpot = this.findNearbyRelocateCol(grid, layout, avoidCol);
            if (nextSpot !== null) {
              this.dir = nextSpot >= this.colFloat ? 1 : -1;
              this.targetCol = nextSpot;
              this.phase = 'relocating';
              this.startAnimation(Math.random() < 0.25 ? 'sprint' : 'trot');
            } else {
              this.enterNextQueuedAction();
            }
          } else {
            this.enterNextQueuedAction();
          }
        } else {
          this.beginExit();
        }
      }
    } else {
      // Leaving screen smoothly via trot or blazing sprint (extra urgency if spooked by owl!)
      isMovingHorizontally = true;
      const baseSpeed = this.animationId === 'sprint' ? cfg.sprintSpeed : cfg.trotSpeed;
      const exitSpeed = this.fleeingOwl ? baseSpeed * 1.18 : baseSpeed;
      this.colFloat += this.dir * exitSpeed;
      const exited =
        this.dir > 0
          ? this.colFloat > grid.cols + 4
          : this.colFloat < -FOX_CANVAS_WIDTH - 4;
      if (exited) {
        this.active = false;
        this.fleeingOwl = false;
        this.huntingCritter = false;
        this.pathMode = 'surface';
        this.activeDriftLayerIdx = null;
        this.cooldownTimer =
          cfg.repeatDelayMin + Math.floor(Math.random() * cfg.repeatDelayRange);
        return;
      }
    }

    // Smoothly track either the top snowline OR the active 3D snowdrift ridge contour!
    const targetFootRow = this.resolveTargetFootRow(grid, driftPattern, isMovingHorizontally);
    this.footRowFloat += (targetFootRow - this.footRowFloat) * 0.2;
  }

  public render(ctx: CanvasRenderingContext2D, grid: SceneGrid): void {
    const ps = this.pixelSize;
    const cols = grid.cols;
    const rows = grid.rows;

    // 1. Render lingering miniature snow-fox sculpture if present (behind village & trees)
    if (
      this.lingeringSnowFox &&
      (!this.active || this.animationId !== 'egg_snow_sculptor')
    ) {
      const miniCanvas = this.spriteCache.getMiniSnowFoxCanvas();
      if (miniCanvas) {
        const life = this.lingeringSnowFox.age / this.lingeringSnowFox.maxAge;
        const alpha = life > 0.72 ? clamp(1 - (life - 0.72) / 0.28, 0, 1) : 1;
        const miniW = MINI_SNOW_FOX_SPRITE[0]?.length ?? 9;
        const miniH = MINI_SNOW_FOX_SPRITE.length;
        const topRow = this.lingeringSnowFox.footRow - miniH + 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(miniCanvas, this.lingeringSnowFox.leftCol * ps, topRow * ps);
        ctx.restore();
        grid.drawStructuresOverRect(
          ctx,
          this.lingeringSnowFox.leftCol,
          topRow,
          this.lingeringSnowFox.leftCol + miniW - 1,
          this.lingeringSnowFox.footRow,
        );
      }
    }

    if (!this.active) return;

    const canvas = this.spriteCache.getFrameCanvas(this.animationId, this.dir, this.frameIdx);
    if (!canvas) return;

    const leftCol = Math.round(this.colFloat);
    const bottomRow = clamp(Math.round(this.footRowFloat), FOX_GROUND_ROW, rows - 1);
    const topRow = bottomRow - FOX_GROUND_ROW;

    ctx.drawImage(canvas, leftCol * ps, topRow * ps);

    let maskMinC = leftCol;
    let maskMaxC = leftCol + FOX_CANVAS_WIDTH - 1;
    let maskMinR = topRow;
    let maskMaxR = topRow + FOX_CANVAS_HEIGHT - 1;

    // 2. Render frame's translucent pixel FX overlay (Zzz, breath, digging snow, cigar smoke, cocoa steam, dizzy stars)
    const def = getFoxAnimations()[this.animationId];
    const frame = def.frames[this.frameIdx];
    if (frame && frame.fx.length > 0) {
      const flipX = this.dir < 0;
      ctx.save();
      for (let i = 0; i < frame.fx.length; i++) {
        const fx = frame.fx[i]!;
        const fxW = fx.w ?? 1;
        const fxH = fx.h ?? 1;
        const localCol = flipX ? FOX_CANVAS_WIDTH - Math.round(fx.c) - fxW : Math.round(fx.c);
        const windShift = fx.windDrift
          ? Math.round(this.windOffsetCols * ((FOX_GROUND_ROW - fx.r) / 18))
          : 0;
        const gc = leftCol + localCol + windShift;
        const gr = topRow + Math.round(fx.r);
        if (gc + fxW <= 0 || gc >= cols || gr + fxH <= 0 || gr >= rows) continue;
        ctx.globalAlpha = fx.a;
        ctx.fillStyle = fx.color;
        ctx.fillRect(gc * ps, gr * ps, fxW * ps, fxH * ps);
        if (gc < maskMinC) maskMinC = gc;
        if (gc + fxW - 1 > maskMaxC) maskMaxC = gc + fxW - 1;
        if (gr < maskMinR) maskMinR = gr;
        if (gr + fxH - 1 > maskMaxR) maskMaxR = gr + fxH - 1;
      }
      ctx.restore();
    }

    // 3. Re-paint overlapping village & tree structures so the Fox passes cleanly behind them
    grid.drawStructuresOverRect(ctx, maskMinC, maskMinR, maskMaxC, maskMaxR);
  }

  // --- Ecosystem Interaction Checks ---

  private checkOwlThreat(grid: SceneGrid, owl: OwlProximityInfo): void {
    const isThreatPhase =
      owl.phase === 'swooping' ||
      owl.phase === 'flaring' ||
      owl.phase === 'swoop_tuck' ||
      (owl.phase === 'climbing' && owl.rowFloat > grid.rows * 0.22);
    if (!isThreatPhase) return;

    const owlCenterCol = owl.colFloat + OWL_SPRITE_HALF_W;
    const owlBottomRow = owl.rowFloat + OWL_SPRITE_HEIGHT;
    const foxCenterCol = this.colFloat + FOX_HALF_WIDTH;
    const foxTopRow = this.footRowFloat - 20;

    // Trigger whenever the swooping owl gets close horizontally and drops down near the fox
    if (Math.abs(owlCenterCol - foxCenterCol) <= 46 && owlBottomRow >= foxTopRow - 34) {
      this.spookByOwl(owlCenterCol, owl.dir);
    }
  }

  private checkDriftAnimalInteraction(
    grid: SceneGrid,
    driftAnimals: DriftAnimalSystem,
    driftPattern?: SnowDriftPattern,
  ): void {
    // Don't interrupt an active snow-dive already in progress
    if (this.phase === 'performing' && this.animationId === 'egg_snow_dive') return;

    const exposed = driftAnimals.getExposedAnimals();
    if (exposed.length === 0) return;

    const foxCenterCol = this.colFloat + FOX_HALF_WIDTH;
    const foxFootRow = this.footRowFloat;

    let nearest: ExposedDriftAnimal | null = null;
    let bestDist = Infinity;

    for (const animal of exposed) {
      const dx = Math.abs(animal.centerCol - foxCenterCol);
      const dy = Math.abs(animal.anchorCrestRow - foxFootRow);
      if (dx <= 38 && dy <= 24) {
        const dist = dx + dy * 1.25;
        if (dist < bestDist) {
          bestDist = dist;
          nearest = animal;
        }
      }
    }

    if (!nearest) return;

    // 1. Startle the cute animal so it ducks briskly back behind its snowdrift!
    const scared = driftAnimals.scareAnimalById(nearest.id);
    if (!scared) return;

    // 2. Fox locks onto the critter's snowdrift spot and performs his head-first snow dive!
    this.huntingCritter = true;
    const approachDir: -1 | 1 = nearest.centerCol >= foxCenterCol ? 1 : -1;
    this.dir = approachDir;

    // Align the fox's snow-dive plunge center directly onto the critter's snowdrift hideout
    const plungeLocalCenter = approachDir > 0 ? 23 : 20;
    const diveLeftCol = clamp(
      Math.round(nearest.centerCol - plungeLocalCenter),
      2,
      Math.max(2, grid.cols - FOX_CANVAS_WIDTH - 2),
    );

    // Track the critter's visible snowdrift ridge line so paws rest right along that drift!
    if (driftPattern && nearest.layerIdx >= 0 && nearest.layerIdx < driftPattern.layers.length) {
      this.pathMode = 'drift';
      this.activeDriftLayerIdx = nearest.layerIdx;
      this.driftSwitchCooldown = 45;
    }

    // Keep at most 1 follow-up move (or clean exit) after diving so he moves on naturally afterward
    const remainingAfterDive = this.actionQueue.filter((id) => id !== 'egg_snow_dive').slice(0, 1);

    if (Math.abs(this.colFloat - diveLeftCol) <= 3) {
      this.targetCol = this.colFloat;
      this.phase = 'performing';
      this.actionQueue = remainingAfterDive;
      this.startAnimation('egg_snow_dive');
    } else {
      this.targetCol = diveLeftCol;
      this.phase = 'relocating';
      this.actionQueue = ['egg_snow_dive', ...remainingAfterDive];
      this.startAnimation('sprint');
    }
  }

  // --- Snowline + 3D Snow Drift Ridge Pathing ---

  private resolveTargetFootRow(
    grid: SceneGrid,
    driftPattern: SnowDriftPattern | undefined,
    isMoving: boolean,
  ): number {
    const centerCol = clamp(Math.round(this.colFloat) + FOX_HALF_WIDTH, 0, grid.cols - 1);
    const surfaceRow = grid.getSurfaceRowAt(centerCol, 5);
    const bottomFloor = grid.rows - 1;
    const isOnScreen = centerCol >= 4 && centerCol <= grid.cols - 5;

    if (!driftPattern || driftPattern.layers.length === 0) {
      this.pathMode = 'surface';
      this.activeDriftLayerIdx = null;
      return surfaceRow;
    }

    // Mode A: Currently following a visible snowdrift ridge line
    if (this.pathMode === 'drift' && this.activeDriftLayerIdx !== null) {
      const k = this.activeDriftLayerIdx;
      if (k < 0 || k >= driftPattern.layers.length) {
        this.pathMode = 'surface';
        this.activeDriftLayerIdx = null;
        return surfaceRow;
      }

      const driftRow = bottomFloor - lookupHillCrestY(driftPattern, k, centerCol);
      const nextCol = clamp(centerCol + this.dir * 8, 0, grid.cols - 1);
      const nextDriftRow = bottomFloor - lookupHillCrestY(driftPattern, k, nextCol);

      // 1. If the snow drift stops/meets the top height of the snow, smoothly continue along the top snowline
      //    (unless the fox just entered this drift and is actively descending below the snowline ahead).
      if (driftRow <= surfaceRow + 1.0) {
        const surfaceNext = grid.getSurfaceRowAt(nextCol, 4);
        const descendingOntoDrift =
          isMoving &&
          driftRow >= surfaceRow - 2.0 &&
          nextDriftRow > surfaceNext + 1.5 &&
          nextDriftRow > driftRow + 0.4;
        if (descendingOntoDrift) {
          return clamp(Math.max(surfaceRow, driftRow), FOX_GROUND_ROW + 1, bottomFloor);
        }
        this.pathMode = 'surface';
        this.activeDriftLayerIdx = null;
        this.driftSwitchCooldown = 18;
        return surfaceRow;
      }

      // 2. If the drift reaches or dips below the bottom of the screen, smoothly transition to walking
      //    along the bottom of the screen (never bouncing/clipping up to a higher drift!), unless the
      //    fox just started climbing UP this rising drift from the bottom edge.
      if (driftRow >= bottomFloor - 0.5) {
        const climbingFromBottom =
          isMoving &&
          driftRow <= bottomFloor + 2.5 &&
          nextDriftRow < driftRow - 0.5 &&
          nextDriftRow < bottomFloor - 0.5;
        if (climbingFromBottom) {
          return clamp(driftRow, FOX_GROUND_ROW + 1, bottomFloor);
        }
        this.pathMode = 'bottom';
        this.activeDriftLayerIdx = null;
        this.driftSwitchCooldown = 18;
        return bottomFloor;
      }

      // 3. If this drift goes behind a closer foreground hill, only transfer onto that foreground hill
      //    when the two contour lines actually meet vertically (<= 3 rows apart), preventing upward clips.
      if (!isHillCrestUnoccludedAt(driftPattern, k, centerCol)) {
        const cache = ensureSnowDriftCache(driftPattern, centerCol + 1);
        const fgIdx = cache.fgMaxLayerIdx[k * cache.cols + centerCol]!;
        const fgRow = bottomFloor - lookupHillCrestY(driftPattern, fgIdx, centerCol);
        if (Math.abs(fgRow - driftRow) <= 3.0) {
          if (fgRow <= surfaceRow + 1.5) {
            this.pathMode = 'surface';
            this.activeDriftLayerIdx = null;
            this.driftSwitchCooldown = 18;
            return surfaceRow;
          }
          if (fgRow >= bottomFloor - 0.5) {
            this.pathMode = 'bottom';
            this.activeDriftLayerIdx = null;
            this.driftSwitchCooldown = 18;
            return bottomFloor;
          }
          if (fgIdx !== k) {
            this.activeDriftLayerIdx = fgIdx;
            return clamp(fgRow, FOX_GROUND_ROW + 1, bottomFloor);
          }
        }
        return clamp(driftRow, Math.max(FOX_GROUND_ROW + 1, surfaceRow), bottomFloor);
      }

      return clamp(driftRow, FOX_GROUND_ROW + 1, bottomFloor);
    }

    // Mode B: Currently walking smoothly along the bottom of the screen -> may optionally climb UP a rising snowdrift!
    if (this.pathMode === 'bottom') {
      // If snow hasn't accumulated above the bottom edge yet, bottom and top snowline are identical
      if (surfaceRow >= bottomFloor - 1.5) {
        this.pathMode = 'surface';
        this.activeDriftLayerIdx = null;
        return surfaceRow;
      }

      if (isMoving && isOnScreen && this.driftSwitchCooldown <= 0 && !this.fleeingOwl) {
        const cAhead = clamp(centerCol + this.dir * 12, 0, grid.cols - 1);
        if (Math.abs(cAhead - centerCol) >= 6) {
          const surfaceAhead = grid.getSurfaceRowAt(cAhead, 4);

          for (let k = 0; k < driftPattern.layers.length; k++) {
            const layer = driftPattern.layers[k]!;
            if (layer.maxY < 2 || layer.minY > 6) continue;

            const rowHere = bottomFloor - lookupHillCrestY(driftPattern, k, centerCol);
            if (Math.abs(rowHere - bottomFloor) > 2.2) continue;

            const rowAhead = bottomFloor - lookupHillCrestY(driftPattern, k, cAhead);
            if (
              rowAhead < rowHere - 1.2 &&
              rowAhead < bottomFloor - 1.5 &&
              rowAhead > surfaceAhead + 1.0 &&
              rowAhead >= FOX_GROUND_ROW + 2 &&
              isHillCrestUnoccludedAt(driftPattern, k, cAhead)
            ) {
              // ~55% chance to climb up this rising snowdrift; ~45% chance to keep walking along the bottom
              if (Math.random() < 0.55) {
                this.pathMode = 'drift';
                this.activeDriftLayerIdx = k;
                this.driftSwitchCooldown = 36;
                return clamp(rowHere, FOX_GROUND_ROW + 1, bottomFloor);
              }
              this.driftSwitchCooldown = 60;
              break;
            }
          }
        }
      }

      return bottomFloor;
    }

    // Mode C: Currently walking along the top of the snowline -> may optionally peel down an intersecting snowdrift!
    if (isMoving && isOnScreen && this.driftSwitchCooldown <= 0 && !this.fleeingOwl) {
      const cAhead = clamp(centerCol + this.dir * 10, 0, grid.cols - 1);
      const surfaceAhead = grid.getSurfaceRowAt(cAhead, 4);

      for (let k = 0; k < driftPattern.layers.length; k++) {
        const layer = driftPattern.layers[k]!;
        const approxY = bottomFloor - surfaceRow;
        if (layer.maxY < approxY - 6 || layer.minY > approxY + 6) continue;

        const rowHere = bottomFloor - lookupHillCrestY(driftPattern, k, centerCol);
        if (Math.abs(rowHere - surfaceRow) > 2.4) continue;

        const rowAhead = bottomFloor - lookupHillCrestY(driftPattern, k, cAhead);
        if (
          rowAhead > surfaceAhead + 2.0 &&
          rowAhead > rowHere + 1.0 &&
          rowAhead <= bottomFloor - 1 &&
          rowAhead >= FOX_GROUND_ROW + 2 &&
          isHillCrestUnoccludedAt(driftPattern, k, cAhead)
        ) {
          // ~55% chance to walk down this visible snowdrift; ~45% chance to stay along the top snowline!
          if (Math.random() < 0.55) {
            this.pathMode = 'drift';
            this.activeDriftLayerIdx = k;
            this.driftSwitchCooldown = 36;
            return clamp(Math.max(surfaceRow, rowHere), FOX_GROUND_ROW + 1, bottomFloor);
          }
          // Declined this junction — clear the crossing zone before considering another drift
          this.driftSwitchCooldown = 60;
          break;
        }
      }
    }

    return surfaceRow;
  }

  private findVisibleDriftLayersAt(
    grid: SceneGrid,
    pattern: SnowDriftPattern,
    col: number,
    surfaceRow: number,
  ): number[] {
    const c = clamp(Math.round(col), 0, grid.cols - 1);
    const minRow = Math.max(FOX_GROUND_ROW + 2, surfaceRow + 2);
    const maxRow = grid.rows - 2;
    if (maxRow < minRow) return [];

    const out: number[] = [];
    for (let k = 0; k < pattern.layers.length; k++) {
      const row = grid.rows - 1 - lookupHillCrestY(pattern, k, c);
      if (row >= minRow && row <= maxRow && isHillCrestUnoccludedAt(pattern, k, c)) {
        out.push(k);
      }
    }
    return out;
  }

  // --- Animation & Visit Lifecycle ---

  private advanceAnimationFrame(def: ReturnType<typeof getFoxAnimations>[FoxAnimationId]): boolean {
    const lastIdx = def.frames.length - 1;

    if (
      def.loopStartFrame !== undefined &&
      def.loopEndFrame !== undefined &&
      this.frameIdx === def.loopEndFrame &&
      this.loopCyclesRemaining > 0
    ) {
      this.loopCyclesRemaining--;
      this.frameIdx = def.loopStartFrame;
      return false;
    }

    if (this.frameIdx < lastIdx) {
      this.frameIdx++;
      return false;
    }

    if (this.phase === 'entering' || this.phase === 'relocating' || this.phase === 'leaving') {
      this.frameIdx = 0;
      return false;
    }

    if (this.loopCyclesRemaining > 0 && def.loopStartFrame === undefined) {
      this.loopCyclesRemaining--;
      this.frameIdx = 0;
      return false;
    }

    return true;
  }

  private startAnimation(animId: FoxAnimationId, overrideCycles?: number): void {
    const def = getFoxAnimations()[animId];
    this.animationId = animId;
    this.frameIdx = 0;
    this.frameAccum = 0;
    const baseCycles = overrideCycles ?? def.defaultLoopCycles ?? 1;
    this.loopCyclesRemaining = Math.max(0, baseCycles - 1);
  }

  private enterNextQueuedAction(): void {
    const next = this.actionQueue.shift();
    if (!next) {
      this.beginExit();
      return;
    }
    this.phase = 'performing';
    this.startAnimation(next);
  }

  private beginExit(): void {
    this.phase = 'leaving';
    const exitAnim: FoxAnimationId =
      this.exitWithSprint || Math.random() < 0.22 ? 'sprint' : 'trot';
    this.startAnimation(exitAnim);
  }

  private startNaturalVisit(
    grid: SceneGrid,
    layout?: DisplayLayout,
    avoidCol?: number,
    driftPattern?: SnowDriftPattern,
  ): boolean {
    const spot = this.findSafeSpot(grid, layout, avoidCol, driftPattern);
    if (!spot) return false;

    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.active = true;
    this.fleeingOwl = false;
    this.huntingCritter = false;
    this.phase = 'entering';
    this.targetCol = spot.leftCol;
    this.colFloat = this.dir > 0 ? -FOX_CANVAS_WIDTH - 1 : grid.cols + 1;

    // Pick entry path mode: if the target spot is on a snowdrift ridge and that ridge is visible
    // at the screen edge, enter smoothly along it; otherwise start on top of the snowline!
    const edgeCol = this.dir > 0 ? 0 : grid.cols - 1;
    const edgeSurface = grid.getSurfaceRowAt(edgeCol, 4);
    const bottomFloor = grid.rows - 1;
    if (
      spot.pathMode === 'drift' &&
      spot.driftLayerIdx !== null &&
      driftPattern
    ) {
      const edgeDriftRow = bottomFloor - lookupHillCrestY(driftPattern, spot.driftLayerIdx, edgeCol);
      if (
        edgeDriftRow > edgeSurface + 1 &&
        edgeDriftRow <= bottomFloor &&
        isHillCrestUnoccludedAt(driftPattern, spot.driftLayerIdx, edgeCol)
      ) {
        this.pathMode = 'drift';
        this.activeDriftLayerIdx = spot.driftLayerIdx;
        this.footRowFloat = clamp(edgeDriftRow, FOX_GROUND_ROW + 1, bottomFloor);
      } else if (edgeDriftRow > bottomFloor && edgeSurface < bottomFloor - 1.5) {
        // Target drift rises from below the bottom edge -> enter smoothly along the bottom of the screen!
        this.pathMode = 'bottom';
        this.activeDriftLayerIdx = null;
        this.footRowFloat = bottomFloor;
      } else {
        // Drift begins/intersects the top snowline further inward -> enter on the top snowline!
        this.pathMode = 'surface';
        this.activeDriftLayerIdx = null;
        this.footRowFloat = edgeSurface;
      }
    } else {
      this.pathMode = 'surface';
      this.activeDriftLayerIdx = null;
      this.footRowFloat = edgeSurface;
    }

    this.driftSwitchCooldown = 10;
    this.actionQueue = this.buildRandomVignette();
    this.exitWithSprint =
      this.actionQueue.includes('play_bow') ||
      this.actionQueue.includes('run_circles') ||
      this.actionQueue.includes('jump');

    const enterWithSprint = Math.random() < 0.18;
    this.startAnimation(enterWithSprint ? 'sprint' : 'trot');
    return true;
  }

  private buildRandomVignette(): FoxAnimationId[] {
    const roll = Math.random();

    if (roll < 0.22) {
      const egg = this.drawNextEasterEgg();
      if (egg === 'egg_sneeze') return ['sit_rest', 'egg_sneeze'];
      if (egg === 'egg_snow_dive') return ['sniff_ground', 'egg_snow_dive'];
      return ['idle', egg];
    }

    if (roll < 0.52) {
      const huntingScripts: readonly (readonly FoxAnimationId[])[] = [
        ['sniff_ground', 'paw_ground', 'dig_snow', 'sniff_air'],
        ['sniff_air', 'sniff_ground', 'dig_snow', 'idle'],
        ['sniff_ground', 'lash_tail', 'paw_ground', 'sniff_air'],
        ['sniff_air', 'lash_tail', 'jump'],
      ];
      return [...huntingScripts[Math.floor(Math.random() * huntingScripts.length)]!];
    }

    if (roll < 0.77) {
      const playScripts: readonly (readonly FoxAnimationId[])[] = [
        ['play_bow', 'jump', 'run_circles'],
        ['stand_hind', 'play_bow', 'jump'],
        ['idle', 'run_circles', 'stand_hind'],
        ['play_bow', 'stand_hind', 'idle'],
      ];
      return [...playScripts[Math.floor(Math.random() * playScripts.length)]!];
    }

    const sleepScripts: readonly (readonly FoxAnimationId[])[] = [
      ['sit_rest', 'yawn', 'sleep_curl', 'idle'],
      ['sit_rest', 'yawn', 'sleep_belly', 'idle'],
      ['sniff_air', 'sit_rest', 'yawn', 'sleep_curl'],
    ];
    return [...sleepScripts[Math.floor(Math.random() * sleepScripts.length)]!];
  }

  private drawNextEasterEgg(): FoxAnimationId {
    if (this.easterEggBag.length === 0) {
      this.easterEggBag = [...FOX_EASTER_EGG_IDS];
      for (let i = this.easterEggBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = this.easterEggBag[i]!;
        this.easterEggBag[i] = this.easterEggBag[j]!;
        this.easterEggBag[j] = tmp;
      }
    }
    return this.easterEggBag.pop()!;
  }

  private findSafeSpot(
    grid: SceneGrid,
    layout?: DisplayLayout,
    avoidCol?: number,
    driftPattern?: SnowDriftPattern,
  ): SafeSpotResult | null {
    if (grid.cols < FOX_CANVAS_WIDTH + 8 || grid.rows < FOX_CANVAS_HEIGHT + 6) {
      return null;
    }

    // Even when snow reaches 75%, lower visible snowdrift ridges can still host the fox safely!
    const fillRatio = grid.getFillRatio();
    const maxAbsoluteFill = driftPattern ? 0.8 : 0.68;
    if (fillRatio >= maxAbsoluteFill) return null;

    const zone = layout ? pickWeightedZone(layout) : null;
    const minLeft = zone ? Math.max(2, zone.safeStartCol) : 4;
    const maxLeft = zone
      ? Math.min(grid.cols - FOX_CANVAS_WIDTH - 2, zone.safeEndCol - FOX_CANVAS_WIDTH)
      : grid.cols - FOX_CANVAS_WIDTH - 4;
    if (maxLeft <= minLeft) return null;

    const preferDrift = Boolean(driftPattern && fillRatio >= 0.08 && Math.random() < 0.6);

    for (let attempt = 0; attempt < 40; attempt++) {
      const candidate = randomInt(minLeft, maxLeft);
      const centerCol = candidate + FOX_HALF_WIDTH;
      if (layout && isSpanNearBezel(layout, centerCol, FOX_VISIBLE_HALF_WIDTH, 1)) {
        continue;
      }
      if (avoidCol !== undefined && Math.abs(centerCol - avoidCol) < 36) {
        continue;
      }

      const surfaceRow = grid.getSurfaceRowAt(centerCol, 5);
      const surfaceFits = surfaceRow >= FOX_GROUND_ROW + 2;

      if (driftPattern && (preferDrift || !surfaceFits)) {
        const visibleLayers = this.findVisibleDriftLayersAt(grid, driftPattern, centerCol, surfaceRow);
        if (visibleLayers.length > 0) {
          const chosenLayer = visibleLayers[Math.floor(Math.random() * visibleLayers.length)]!;
          const driftRow = clamp(
            grid.rows - 1 - lookupHillCrestY(driftPattern, chosenLayer, centerCol),
            FOX_GROUND_ROW + 1,
            grid.rows - 1,
          );
          if (attempt < 24 && grid.getStructure(Math.max(0, Math.round(driftRow) - 10), centerCol) !== null) {
            continue;
          }
          return {
            leftCol: candidate,
            pathMode: 'drift',
            driftLayerIdx: chosenLayer,
            footRow: driftRow,
          };
        }
      }

      if (surfaceFits) {
        if (attempt < 24 && grid.getStructure(Math.max(0, Math.round(surfaceRow) - 10), centerCol) !== null) {
          continue;
        }
        return {
          leftCol: candidate,
          pathMode: 'surface',
          driftLayerIdx: null,
          footRow: surfaceRow,
        };
      }
    }

    return null;
  }

  private findNearbyRelocateCol(
    grid: SceneGrid,
    layout?: DisplayLayout,
    avoidCol?: number,
  ): number | null {
    const minLeft = 4;
    const maxLeft = grid.cols - FOX_CANVAS_WIDTH - 4;
    if (maxLeft <= minLeft) return null;

    for (let attempt = 0; attempt < 12; attempt++) {
      const offset = (Math.random() < 0.5 ? -1 : 1) * randomInt(16, 30);
      const candidate = clamp(Math.round(this.colFloat + offset), minLeft, maxLeft);
      if (Math.abs(candidate - this.colFloat) < 12) continue;
      const centerCol = candidate + FOX_HALF_WIDTH;
      if (layout && isSpanNearBezel(layout, centerCol, FOX_VISIBLE_HALF_WIDTH, 1)) continue;
      if (avoidCol !== undefined && Math.abs(centerCol - avoidCol) < 30) continue;
      const footRow = grid.getSurfaceRowAt(centerCol);
      if (this.pathMode === 'surface' && footRow < FOX_GROUND_ROW + 2) continue;
      return candidate;
    }
    return null;
  }

  private spawnLingeringSnowFox(): void {
    const miniW = MINI_SNOW_FOX_SPRITE[0]?.length ?? 9;
    const localCol = this.dir > 0 ? 33 : FOX_CANVAS_WIDTH - 33 - miniW;
    this.lingeringSnowFox = {
      leftCol: Math.round(this.colFloat) + localCol,
      footRow: Math.round(this.footRowFloat),
      age: 0,
      maxAge: 360,
    };
  }
}

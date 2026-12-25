import { isSpanNearBezel, type DisplayLayout } from '../engine/displayLayout.ts';
import { clamp, randomChoice, randomInt } from '../engine/math.ts';
import {
  bakeMidnightRpgSpeechBubble,
  computeSpeechBubblePlacement,
  renderMidnightRpgSpeechBubble,
  type SpeechBubblePlacement,
} from '../engine/pixelSpeech.ts';
import type { SceneGrid } from '../engine/sceneGrid.ts';
import type { ColorPalette } from '../engine/types.ts';
import type { EffectiveWindState } from '../engine/weather.ts';
import { SCENE_TUNING, type ChristmasUserSettings } from './config.ts';
import { sampleSnowDriftColor, type SnowDriftPattern } from './snowDrifts.ts';
import {
  PRESENT_PALETTES,
  PRESENT_SPRITE,
  SANTA_SPRITE_FRAMES,
  SNOW_COLORS,
  YETI_SPRITE_FRAMES,
  type BakedChristmasSprites,
} from './sprites.ts';
import { YetiSpeechDeck, type YetiSpeechEntry } from './yetiSpeech.ts';

interface FallingPresent {
  originCol: number;
  col: number;
  colFloat: number;
  rowFloat: number;
  vx: number;
  vy: number;
  swayPhase: number;
  paletteIdx: number;
  palette: ColorPalette;
  fallOffScreen: boolean;
}

export interface SafePresentLanding {
  readonly col: number;
  readonly bottomRow: number;
}

export interface SantaWakeInfo {
  active: boolean;
  flightId: number;
  colFloat: number;
  widthCols: number;
  centerRow: number;
}

/**
 * Pure simulation helper (ported from the Autumn fork's pumpkin landing check):
 * determines which bottom row a 9x9 present dropped at `centerCol` would rest on.
 */
export function simulatePresentBottomRow(
  grid: SceneGrid,
  centerCol: number,
  startTopRow: number,
): number {
  const pHeight = PRESENT_SPRITE.length;
  let topRow = Math.max(3, startTopRow);

  while (topRow + pHeight - 1 < grid.rows - 1) {
    const bottomRow = topRow + pHeight - 1;
    let contactCount = 0;

    for (let dc = -3; dc <= 3; dc++) {
      const checkCol = centerCol + dc;
      if (checkCol >= 0 && checkCol < grid.cols) {
        if (bottomRow + 1 >= grid.rows || grid.getAccumulation(bottomRow + 1, checkCol) !== null) {
          contactCount++;
        }
      }
    }

    if (contactCount >= 3) {
      const hasSnowBelow =
        bottomRow + 1 < grid.rows && grid.getAccumulation(bottomRow + 1, centerCol) !== null;
      return Math.min(grid.rows - 1, hasSnowBelow ? bottomRow + 1 : bottomRow);
    }

    topRow++;
  }

  return grid.rows - 1;
}

/**
 * Verifies that dropping a present at `centerCol` will not cover/overwrite
 * any tree, snowman, or the log cabin unless snow drifts have safely risen above them.
 */
export function canDropPresentAt(
  grid: SceneGrid,
  centerCol: number,
  startTopRow: number,
  layout?: DisplayLayout,
): boolean {
  const pHeight = PRESENT_SPRITE.length;
  const pWidth = PRESENT_SPRITE[0]?.length ?? 9;
  const halfW = Math.floor(pWidth / 2);

  if (centerCol - halfW - 1 < 2 || centerCol + halfW + 1 >= grid.cols - 2) {
    return false;
  }

  // Keep landed presents off physical monitor bezel seams on spanned multi-monitor setups
  if (layout && isSpanNearBezel(layout, centerCol, halfW, 1)) {
    return false;
  }

  const finalBottomRow = simulatePresentBottomRow(grid, centerCol, startTopRow);
  const topRow = finalBottomRow - pHeight + 1;
  if (topRow < 4) return false;

  const highestStructureRow = grid.getHighestStructureRowInSpan(
    centerCol - halfW - 1,
    centerCol + halfW + 1,
  );
  if (highestStructureRow < Infinity) {
    const ambientSnowRow = grid.getAmbientGroundLineRow();
    if (ambientSnowRow > highestStructureRow - 2 || finalBottomRow > highestStructureRow - 2) {
      return false;
    }
  }

  return true;
}

/**
 * Resolves a guaranteed safe, grounded, bezel-clear landing spot for a falling present
 * without ever teleporting it upward into mid-air over an uncovered structure or splitting a bezel.
 * Searches the exact landing column first, then gentle +/-1..3 col nudges along adjacent snow.
 */
export function resolveSafePresentLanding(
  grid: SceneGrid,
  centerCol: number,
  contactBottomRow: number,
  layout?: DisplayLayout,
  preferredDir: -1 | 0 | 1 = 0,
): SafePresentLanding | null {
  const pHeight = PRESENT_SPRITE.length;
  const pWidth = PRESENT_SPRITE[0]?.length ?? 9;
  const halfW = Math.floor(pWidth / 2);

  const offsets =
    preferredDir < 0
      ? [0, -1, 1, -2, 2, -3, 3]
      : [0, 1, -1, 2, -2, 3, -3];

  for (const offset of offsets) {
    const col = centerCol + offset;
    if (col - halfW - 1 < 2 || col + halfW + 1 >= grid.cols - 2) continue;
    if (layout && isSpanNearBezel(layout, col, halfW, 1)) continue;

    let finalBottom: number;
    if (offset === 0) {
      const hasSnowBelow =
        contactBottomRow + 1 < grid.rows &&
        grid.getAccumulation(contactBottomRow + 1, col) !== null;
      finalBottom = Math.min(grid.rows - 1, hasSnowBelow ? contactBottomRow + 1 : contactBottomRow);
    } else {
      finalBottom = simulatePresentBottomRow(
        grid,
        col,
        Math.max(4, contactBottomRow - pHeight - 1),
      );
      if (Math.abs(finalBottom - contactBottomRow) > 3) continue;
    }

    if (finalBottom - pHeight + 1 < 4) continue;

    // Require genuine structure clearance at the natural snow/ground level (never teleport upward)
    const highestStructure = grid.getHighestStructureRowInSpan(col - halfW - 1, col + halfW + 1);
    if (highestStructure < Infinity) {
      const ambientSnowRow = grid.getAmbientGroundLineRow();
      if (ambientSnowRow > highestStructure - 2 || finalBottom > highestStructure - 2) {
        continue;
      }
    }

    return { col, bottomRow: finalBottom };
  }

  return null;
}

/**
 * Manages animated seasonal characters:
 * - Santa & Rudolph sleigh flyover + safe present drops + Shooting Star shake easter egg
 * - SkiFree Abominable Snowman (Yeti) walking across the live O(1) snowdrift heightmap
 */
export class CharacterSystem {
  private pixelSize: number;
  private sprites: BakedChristmasSprites | null;

  // Santa & presents state
  private santaActive = false;
  private santaColFloat = -82;
  private santaBaseRow = 6;
  private santaShakeTimer = 0;
  private santaFlightsThisCycle = 0;
  private presentsDroppedThisCycle = 0;
  private santaNextFlightTimer = 600;
  private dropQueue: number[] = [];
  private fallingPresents: FallingPresent[] = [];

  // SkiFree Yeti state
  private yetiActive = false;
  private yetiAppearancesThisCycle = 0;
  private yetiTargetFillRatios: [number, number] = [0.18, 0.42];
  private yetiCooldownTimer = 1500;
  private yetiSide: 'left' | 'right' = 'left';
  private yetiPhase: 'entering' | 'pausing' | 'leaving' = 'entering';
  private yetiColFloat = -30;
  private yetiTargetCol = 8;
  private yetiPauseTimer = 0;
  private yetiPauseTotalFrames: number = SCENE_TUNING.yeti.pauseFrames;
  private yetiFootRowFloat = 0;
  private readonly yetiSpeechDeck = new YetiSpeechDeck();
  private yetiSpeechEntry: YetiSpeechEntry | null = null;
  private yetiBubbleCacheKey = '';
  private yetiBubbleCanvas: HTMLCanvasElement | null = null;

  constructor(pixelSize: number, sprites: BakedChristmasSprites | null) {
    this.pixelSize = pixelSize;
    this.sprites = sprites;
  }

  public setPixelScale(pixelSize: number, sprites: BakedChristmasSprites | null): void {
    this.pixelSize = pixelSize;
    this.sprites = sprites;
    this.invalidateYetiSpeechCache();
  }

  public resetCycle(rows: number): void {
    this.resetSantaCycle();
    this.resetYetiCycle(rows);
  }

  public getSantaWakeInfo(): SantaWakeInfo {
    const bob = Math.round(Math.sin(this.santaColFloat * 0.12));
    const spriteW = SANTA_SPRITE_FRAMES[0]?.[0]?.length ?? 78;
    const spriteH = SANTA_SPRITE_FRAMES[0]?.length ?? 26;
    return {
      active: this.santaActive,
      flightId: this.santaFlightsThisCycle,
      colFloat: this.santaColFloat,
      widthCols: spriteW,
      centerRow: this.santaBaseRow + bob + Math.floor(spriteH / 2),
    };
  }

  public isSantaActive(): boolean {
    return this.santaActive;
  }

  public isYetiActive(): boolean {
    return this.yetiActive;
  }

  public getActiveYetiSpeech(): {
    entry: YetiSpeechEntry;
    visible: boolean;
    punchlineVisible: boolean;
    alpha: number;
  } | null {
    if (!this.yetiActive || !this.yetiSpeechEntry) return null;
    const state = this.getYetiSpeechRenderState();
    return {
      entry: this.yetiSpeechEntry,
      visible: state.visible,
      punchlineVisible: state.showPunchline,
      alpha: state.alpha,
    };
  }

  /** Predicts Santa's sleigh center coordinate `framesAhead` ticks from now (for aiming star easter egg). */
  public predictSantaTarget(framesAhead: number): { x: number; y: number } | null {
    if (!this.santaActive) return null;
    const futureCol = this.santaColFloat + SCENE_TUNING.santa.speed * framesAhead;
    const futureRow = this.santaBaseRow + Math.round(Math.sin(futureCol * 0.12));
    return {
      x: Math.round(futureCol + 30),
      y: futureRow + 13,
    };
  }

  /**
   * Immediately launches Santa & Rudolph (bypassing cycle limit & timer).
   * If already mid-flight, queues an extra safe present drop ahead of his sleigh.
   */
  public triggerSanta(grid: SceneGrid, layout?: DisplayLayout, startAtCol?: number): string {
    if (grid.cols < 30) return 'Viewport too narrow for Santa';

    if (this.santaActive) {
      const aheadStart = Math.floor(this.santaColFloat) + 26;
      if (aheadStart < grid.cols - 12) {
        for (let attempt = 0; attempt < 60; attempt++) {
          const candidate = randomInt(aheadStart, Math.max(aheadStart, grid.cols - 11));
          if (canDropPresentAt(grid, candidate, this.santaBaseRow + 21, layout)) {
            this.dropQueue.push(candidate);
            this.dropQueue.sort((a, b) => a - b);
            return 'Queued extra present drop';
          }
        }
      }
      return 'Santa is already flying';
    }

    const santaW = SANTA_SPRITE_FRAMES[0]?.[0]?.length ?? 78;
    this.santaActive = true;
    this.santaShakeTimer = 0;
    this.santaColFloat = startAtCol !== undefined ? startAtCol : -santaW - 2;
    this.santaBaseRow = Math.max(
      3,
      Math.min(12, Math.floor(grid.rows * (0.06 + Math.random() * 0.06))),
    );

    const dropCount = randomInt(1, SCENE_TUNING.santa.maxPresentsPerPass);
    this.dropQueue = this.pickPresentDropColumns(grid, dropCount, this.santaBaseRow + 21, layout);
    return this.dropQueue.length > 0
      ? `Santa launched (${this.dropQueue.length} present${this.dropQueue.length > 1 ? 's' : ''})`
      : 'Santa launched';
  }

  /**
   * Immediately triggers a SkiFree Yeti walk-in (bypassing cycle limit & cooldown).
   * If the Yeti is already on screen, cycles to the next Christmas joke or song lyric!
   */
  public triggerYeti(grid: SceneGrid, layout?: DisplayLayout): string {
    if (this.yetiActive) {
      this.assignNextYetiSpeech();
      this.yetiPauseTimer = this.yetiPauseTotalFrames;
      if (this.yetiPhase === 'leaving') {
        this.yetiPhase = 'entering';
      }
      const kindLabel =
        this.yetiSpeechEntry?.kind === 'lyric'
          ? 'lyric'
          : this.yetiSpeechEntry?.kind === 'skifree'
            ? 'SkiFree quip'
            : 'joke';
      return `Yeti next ${kindLabel} queued`;
    }

    const spriteW = YETI_SPRITE_FRAMES[0]?.[0]?.length ?? 29;
    const spriteH = YETI_SPRITE_FRAMES[0]?.length ?? 37;
    if (grid.cols < spriteW + 16 || grid.rows < spriteH + 6) {
      return 'Viewport too small for Yeti';
    }

    const started = this.startYetiWalk(grid, layout);
    return started ? `Yeti walking in (${this.yetiSide})` : 'Snow too deep for Yeti headroom';
  }

  /** Easter egg: if a shooting star bursts near Santa, shake his sleigh & spill 3 presents off-screen. */
  public handleShootingStarBurst(burstX: number, burstY: number, cols: number): void {
    if (!this.santaActive) return;

    const spriteW = SANTA_SPRITE_FRAMES[0]?.[0]?.length ?? 78;
    const spriteH = SANTA_SPRITE_FRAMES[0]?.length ?? 26;
    const santaLeft = Math.floor(this.santaColFloat);
    const santaTop = this.santaBaseRow + Math.round(Math.sin(this.santaColFloat * 0.12));
    const margin = SCENE_TUNING.santa.nearBurstMarginCols;

    const isNearSanta =
      burstX >= santaLeft - margin &&
      burstX <= santaLeft + spriteW + margin &&
      burstY >= santaTop - margin &&
      burstY <= santaTop + spriteH + margin;

    if (!isNearSanta) return;

    this.santaShakeTimer = SCENE_TUNING.santa.shakeFrames;
    const sleighCenter = santaLeft + 18;

    for (let i = 0; i < 3; i++) {
      const startCol = Math.max(4, Math.min(cols - 5, sleighCenter + (i - 1) * 5));
      const paletteIdx = Math.floor(Math.random() * PRESENT_PALETTES.length);
      this.fallingPresents.push({
        originCol: startCol,
        col: startCol,
        colFloat: startCol,
        rowFloat: santaTop + 17 + (i % 2) * 2,
        vx: (i - 1) * 0.06 + (Math.random() - 0.5) * 0.03,
        vy: 0.3 + Math.random() * 0.07,
        swayPhase: Math.random() * Math.PI * 2,
        paletteIdx,
        palette: PRESENT_PALETTES[paletteIdx]!,
        fallOffScreen: true,
      });
    }
  }

  public step(
    grid: SceneGrid,
    settings: ChristmasUserSettings,
    effectiveWind: EffectiveWindState,
    layout?: DisplayLayout,
    driftPattern?: SnowDriftPattern,
  ): void {
    this.stepYeti(grid, layout);
    this.stepSantaAndPresents(grid, settings, effectiveWind, layout, driftPattern);
  }

  public renderYeti(
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    twinkleTime: number,
    layout?: DisplayLayout,
  ): void {
    if (!this.yetiActive) return;

    const spriteH = YETI_SPRITE_FRAMES[0]?.length ?? 37;
    const leftCol = Math.round(this.yetiColFloat);
    const bottomRow = Math.max(spriteH, Math.min(rows - 1, Math.round(this.yetiFootRowFloat)));
    const topRow = bottomRow - spriteH + 1;

    if (this.sprites) {
      const animDivisor = this.yetiPhase === 'pausing' ? 16 : 9;
      const frameIdx = Math.floor(twinkleTime / animDivisor) % YETI_SPRITE_FRAMES.length;
      const movingRight =
        (this.yetiSide === 'left' && this.yetiPhase !== 'leaving') ||
        (this.yetiSide === 'right' && this.yetiPhase === 'leaving');

      const canvas = movingRight
        ? this.sprites.yetiRightFrames[frameIdx]!
        : this.sprites.yetiLeftFrames[frameIdx]!;
      ctx.drawImage(canvas, leftCol * this.pixelSize, topRow * this.pixelSize);
    }

    this.renderYetiSpeechBubble(ctx, leftCol, topRow, cols, layout);
  }

  public renderSantaAndPresents(ctx: CanvasRenderingContext2D, twinkleTime: number): void {
    if (!this.sprites) return;
    const ps = this.pixelSize;

    if (this.santaActive) {
      let shakeCol = 0;
      let shakeRow = 0;
      if (this.santaShakeTimer > 0) {
        shakeCol =
          (this.santaShakeTimer % 2 === 0 ? 1 : -1) * (this.santaShakeTimer > 20 ? 2 : 1);
        shakeRow = Math.floor(this.santaShakeTimer / 2) % 2 === 0 ? 1 : -1;
      }

      const drawCol = Math.floor(this.santaColFloat) + shakeCol;
      const drawRow =
        this.santaBaseRow + Math.round(Math.sin(this.santaColFloat * 0.12)) + shakeRow;
      const animDivisor = this.santaShakeTimer > 0 ? 4 : 7;
      const frameIdx = Math.floor(twinkleTime / animDivisor) % SANTA_SPRITE_FRAMES.length;

      ctx.drawImage(this.sprites.santaFrames[frameIdx]!, drawCol * ps, drawRow * ps);
    }

    const pW = PRESENT_SPRITE[0]?.length ?? 9;
    const halfW = Math.floor(pW / 2);

    for (const p of this.fallingPresents) {
      const topRow = Math.floor(p.rowFloat);
      const sway = Math.round(Math.sin(twinkleTime * 0.08 + p.swayPhase) * 0.6);
      const spriteCanvas = this.sprites.presentPalettes[p.paletteIdx]!;
      ctx.drawImage(spriteCanvas, (p.col - halfW + sway) * ps, topRow * ps);
    }
  }

  private resetSantaCycle(): void {
    const cfg = SCENE_TUNING.santa;
    this.fallingPresents = [];
    this.santaActive = false;
    this.santaShakeTimer = 0;
    this.santaFlightsThisCycle = 0;
    this.presentsDroppedThisCycle = 0;
    this.santaNextFlightTimer =
      cfg.initialDelayMin + Math.floor(Math.random() * cfg.initialDelayRange);
    this.dropQueue = [];
  }

  private pickPresentDropColumns(
    grid: SceneGrid,
    count: number,
    startTopRow: number,
    layout?: DisplayLayout,
  ): number[] {
    const margin = 10;
    const minSpacing = 11;
    const chosen: number[] = [];

    let attempts = 0;
    while (chosen.length < count && attempts < 240) {
      attempts++;
      const candidate = margin + Math.floor(Math.random() * Math.max(1, grid.cols - margin * 2));
      if (chosen.some((existing) => Math.abs(existing - candidate) < minSpacing)) continue;
      if (!canDropPresentAt(grid, candidate, startTopRow, layout)) continue;
      chosen.push(candidate);
    }

    return chosen.sort((a, b) => a - b);
  }

  private startSantaFlight(grid: SceneGrid, layout?: DisplayLayout): void {
    const cfg = SCENE_TUNING.santa;
    if (
      this.santaActive ||
      this.santaFlightsThisCycle >= cfg.maxFlightsPerCycle ||
      grid.cols < 30
    ) {
      return;
    }

    const santaW = SANTA_SPRITE_FRAMES[0]?.[0]?.length ?? 78;
    this.santaActive = true;
    this.santaShakeTimer = 0;
    this.santaColFloat = -santaW - 2;
    this.santaBaseRow = Math.max(
      3,
      Math.min(12, Math.floor(grid.rows * (0.06 + Math.random() * 0.06))),
    );

    const remaining = cfg.maxPresentsPerCycle - this.presentsDroppedThisCycle;
    if (remaining > 0) {
      const numPresents = randomInt(0, Math.min(cfg.maxPresentsPerPass, remaining));
      this.dropQueue =
        numPresents > 0
          ? this.pickPresentDropColumns(grid, numPresents, this.santaBaseRow + 21, layout)
          : [];
      this.presentsDroppedThisCycle += this.dropQueue.length;
    } else {
      this.dropQueue = [];
    }
  }

  private settleLandedPresent(
    grid: SceneGrid,
    centerCol: number,
    bottomRow: number,
    palette: ColorPalette,
    driftPattern?: SnowDriftPattern,
  ): void {
    const pH = PRESENT_SPRITE.length;
    const pW = PRESENT_SPRITE[0]?.length ?? 9;
    const leftCol = centerCol - Math.floor(pW / 2);
    const topRow = bottomRow - pH + 1;

    // Backfill only tiny local drift dips directly under the box base (<= 4 rows) so it sits flush
    const maxBackfillRow = Math.min(grid.rows - 1, bottomRow + 4);
    for (let c = centerCol - 3; c <= centerCol + 3; c++) {
      if (c < 0 || c >= grid.cols) continue;
      for (let r = bottomRow + 1; r <= maxBackfillRow; r++) {
        if (grid.getStructure(r, c) !== null || grid.getAccumulation(r, c) !== null) {
          break;
        }
        const backfillColor = driftPattern
          ? sampleSnowDriftColor(driftPattern, r, c, grid.rows, 2)
          : randomChoice(SNOW_COLORS);
        grid.setAccumulationCell(r, c, backfillColor);
      }
    }

    grid.stampSprite(PRESENT_SPRITE, palette, leftCol, topRow, {
      snowyBaseRows: 2,
      clearAccumulation: true,
      preserveExistingStructures: true,
    });
    grid.refreshSurfaceLedges(topRow, topRow + pH - 1, leftCol, leftCol + pW - 1);
    grid.occupiedIntervals.push({ start: leftCol - 2, end: leftCol + pW + 1 });
  }

  private stepSantaAndPresents(
    grid: SceneGrid,
    settings: ChristmasUserSettings,
    effectiveWind: EffectiveWindState,
    layout?: DisplayLayout,
    driftPattern?: SnowDriftPattern,
  ): void {
    const cfg = SCENE_TUNING.santa;
    const fillRatio = grid.getFillRatio();

    if (!this.santaActive && this.santaFlightsThisCycle < cfg.maxFlightsPerCycle) {
      this.santaNextFlightTimer--;
      const guaranteeFirst =
        this.santaFlightsThisCycle === 0 && fillRatio >= 0.22 && fillRatio < 0.45;
      const timerReady = this.santaNextFlightTimer <= 0 && fillRatio < 0.78;
      if (guaranteeFirst || timerReady) {
        this.startSantaFlight(grid, layout);
      }
    }

    if (this.santaActive) {
      this.santaColFloat += cfg.speed;
      if (this.santaShakeTimer > 0) this.santaShakeTimer--;

      const currentCol = Math.floor(this.santaColFloat);
      const sleighDropCol = currentCol + 19;
      const drawRow = this.santaBaseRow + Math.round(Math.sin(this.santaColFloat * 0.12));

      while (this.dropQueue.length > 0 && sleighDropCol >= this.dropQueue[0]!) {
        const dropCol = this.dropQueue.shift()!;
        if (!canDropPresentAt(grid, dropCol, drawRow + 21, layout)) continue;
        const paletteIdx = Math.floor(Math.random() * PRESENT_PALETTES.length);
        this.fallingPresents.push({
          originCol: dropCol,
          col: dropCol,
          colFloat: dropCol,
          rowFloat: drawRow + 21,
          vx: 0,
          vy: 0.24 + Math.random() * 0.06,
          swayPhase: Math.random() * Math.PI * 2,
          paletteIdx,
          palette: PRESENT_PALETTES[paletteIdx]!,
          fallOffScreen: false,
        });
      }

      if (currentCol > grid.cols + 6) {
        this.santaActive = false;
        this.santaShakeTimer = 0;
        this.santaFlightsThisCycle++;
        this.santaNextFlightTimer =
          cfg.returnDelayMin + Math.floor(Math.random() * cfg.returnDelayRange);
      }
    }

    const pH = PRESENT_SPRITE.length;
    const pW = PRESENT_SPRITE[0]?.length ?? 9;
    const halfW = Math.floor(pW / 2);

    const presentWindDrift = clamp(effectiveWind.speedColsPerFrame * 0.12, -0.22, 0.22);
    const maxLandableDriftCols = 8;

    for (let i = this.fallingPresents.length - 1; i >= 0; i--) {
      const p = this.fallingPresents[i]!;
      p.rowFloat += p.vy * Math.max(0.6, settings.fallSpeedMultiplier * 0.65);

      const horizontalStep = p.vx + presentWindDrift;
      if (horizontalStep !== 0) {
        if (p.fallOffScreen) {
          p.colFloat += horizontalStep;
          p.col = Math.round(p.colFloat);
        } else {
          const minAllowed = Math.max(halfW + 2, p.originCol - maxLandableDriftCols);
          const maxAllowed = Math.min(
            Math.max(halfW + 2, grid.cols - halfW - 3),
            p.originCol + maxLandableDriftCols,
          );
          const candidateFloat = clamp(p.colFloat + horizontalStep, minAllowed, maxAllowed);
          const candidateCol = Math.round(candidateFloat);
          // Prevent wind drift from pushing a landable present onto a physical monitor bezel seam
          if (!layout || !isSpanNearBezel(layout, candidateCol, halfW, 1)) {
            p.colFloat = candidateFloat;
            p.col = candidateCol;
          }
        }
      }

      const topRow = Math.floor(p.rowFloat);
      const bottomRow = topRow + pH - 1;

      if (p.fallOffScreen) {
        if (topRow >= grid.rows + 1) {
          this.fallingPresents.splice(i, 1);
        }
        continue;
      }

      let contactCount = 0;
      for (let dc = -3; dc <= 3; dc++) {
        const cc = p.col + dc;
        if (
          cc >= 0 &&
          cc < grid.cols &&
          (bottomRow + 1 >= grid.rows || grid.getAccumulation(bottomRow + 1, cc) !== null)
        ) {
          contactCount++;
        }
      }

      if (bottomRow >= grid.rows - 1 || contactCount >= 3) {
        const safeLanding = resolveSafePresentLanding(
          grid,
          p.col,
          bottomRow,
          layout,
          effectiveWind.direction,
        );
        if (safeLanding) {
          this.settleLandedPresent(
            grid,
            safeLanding.col,
            safeLanding.bottomRow,
            p.palette,
            driftPattern,
          );
        }

        this.fallingPresents.splice(i, 1);
      }
    }
  }

  private getMaxSafeYetiFillRatio(rows: number): number {
    const spriteH = YETI_SPRITE_FRAMES[0]?.length ?? 37;
    if (!rows || rows <= spriteH + 8) return 0;
    return Math.max(0.12, Math.min(0.65, (rows - (spriteH + 5)) / rows));
  }

  private resetYetiCycle(rows: number): void {
    const cfg = SCENE_TUNING.yeti;
    this.yetiActive = false;
    this.yetiAppearancesThisCycle = 0;
    this.yetiPhase = 'entering';
    this.yetiPauseTimer = 0;
    this.yetiPauseTotalFrames = cfg.pauseFrames;
    this.yetiSpeechEntry = null;
    this.invalidateYetiSpeechCache();

    const maxSafeFill = this.getMaxSafeYetiFillRatio(rows);
    const minFill = Math.min(0.06, maxSafeFill * 0.2);
    const usableSpan = Math.max(0.08, maxSafeFill * 0.9 - minFill);

    let r1 = minFill + Math.random() * usableSpan;
    let r2 = minFill + Math.random() * usableSpan;
    if (r1 > r2) [r1, r2] = [r2, r1];

    const minGap = usableSpan * 0.22;
    if (r2 - r1 < minGap) {
      r1 = Math.max(minFill, (r1 + r2) / 2 - minGap / 2);
      r2 = Math.min(minFill + usableSpan, r1 + minGap);
    }

    this.yetiTargetFillRatios = [r1, r2];
    this.yetiCooldownTimer =
      cfg.initialCooldownMin + Math.floor(Math.random() * cfg.initialCooldownRange);
  }

  private startYetiWalk(grid: SceneGrid, layout?: DisplayLayout): boolean {
    const spriteW = YETI_SPRITE_FRAMES[0]?.[0]?.length ?? 29;
    const spriteH = YETI_SPRITE_FRAMES[0]?.length ?? 37;
    if (grid.cols < spriteW + 16 || grid.rows < spriteH + 6) return false;

    const firstZone = layout?.zones[0];
    const lastZone = layout?.zones[layout.zones.length - 1];

    // Clamp walk-in depth safely inside the outermost monitor zone so Yeti never stops on a bezel seam
    const maxLeftMargin = firstZone ? Math.max(4, firstZone.safeEndCol - spriteW - 2) : 14;
    const maxRightMargin = lastZone
      ? Math.max(4, grid.cols - lastZone.safeStartCol - spriteW - 2)
      : 14;

    const leftTarget = Math.min(randomInt(8, 14), maxLeftMargin);
    const rightTarget = grid.cols - spriteW - Math.min(randomInt(8, 14), maxRightMargin);
    const leftFoot = grid.getSurfaceRowAt(leftTarget + Math.floor(spriteW / 2));
    const rightFoot = grid.getSurfaceRowAt(rightTarget + Math.floor(spriteW / 2));

    const validSides: ('left' | 'right')[] = [];
    if (leftFoot >= spriteH + 2 && (!firstZone || leftTarget + spriteW <= firstZone.endCol)) {
      validSides.push('left');
    }
    if (rightFoot >= spriteH + 2 && (!lastZone || rightTarget >= lastZone.startCol)) {
      validSides.push('right');
    }
    if (validSides.length === 0) return false;

    this.yetiSide = randomChoice(validSides);
    this.yetiActive = true;
    this.yetiAppearancesThisCycle++;
    this.yetiPhase = 'entering';
    this.assignNextYetiSpeech();
    this.yetiPauseTimer = this.yetiPauseTotalFrames;

    if (this.yetiSide === 'left') {
      this.yetiColFloat = -spriteW;
      this.yetiTargetCol = leftTarget;
      this.yetiFootRowFloat = leftFoot;
    } else {
      this.yetiColFloat = grid.cols;
      this.yetiTargetCol = rightTarget;
      this.yetiFootRowFloat = rightFoot;
    }

    return true;
  }

  private stepYeti(grid: SceneGrid, layout?: DisplayLayout): void {
    const cfg = SCENE_TUNING.yeti;
    const spriteW = YETI_SPRITE_FRAMES[0]?.[0]?.length ?? 29;

    if (!this.yetiActive) {
      if (this.yetiAppearancesThisCycle >= cfg.maxAppearancesPerCycle) return;
      if (this.yetiCooldownTimer > 0) this.yetiCooldownTimer--;

      const fillRatio = grid.getFillRatio();
      if (fillRatio >= this.getMaxSafeYetiFillRatio(grid.rows)) return;

      const targetFill = this.yetiTargetFillRatios[this.yetiAppearancesThisCycle] ?? 0.25;
      if (this.yetiCooldownTimer <= 0 && fillRatio >= targetFill) {
        this.startYetiWalk(grid, layout);
      }
      return;
    }

    const isLeft = this.yetiSide === 'left';
    if (this.yetiPhase === 'entering') {
      this.yetiColFloat += isLeft ? cfg.speed : -cfg.speed;
      const reached = isLeft
        ? this.yetiColFloat >= this.yetiTargetCol
        : this.yetiColFloat <= this.yetiTargetCol;
      if (reached) {
        this.yetiColFloat = this.yetiTargetCol;
        this.yetiPhase = 'pausing';
      }
    } else if (this.yetiPhase === 'pausing') {
      if (--this.yetiPauseTimer <= 0) this.yetiPhase = 'leaving';
    } else {
      this.yetiColFloat += isLeft ? -cfg.speed : cfg.speed;
      const exited = isLeft
        ? this.yetiColFloat < -spriteW - 1
        : this.yetiColFloat > grid.cols + 1;
      if (exited) {
        this.yetiActive = false;
        this.yetiSpeechEntry = null;
        this.invalidateYetiSpeechCache();
        this.yetiCooldownTimer =
          cfg.repeatCooldownMin + Math.floor(Math.random() * cfg.repeatCooldownRange);
        return;
      }
    }

    const leftCol = Math.round(this.yetiColFloat);
    const targetFootRow = grid.getSurfaceRowAt(leftCol + Math.floor(spriteW / 2));
    this.yetiFootRowFloat += (targetFootRow - this.yetiFootRowFloat) * 0.15;
  }

  private assignNextYetiSpeech(): void {
    const entry = this.yetiSpeechDeck.next();
    this.yetiSpeechEntry = entry;
    this.yetiPauseTotalFrames =
      entry.kind === 'lyric'
        ? SCENE_TUNING.yeti.lyricPauseFrames
        : SCENE_TUNING.yeti.pauseFrames;
    this.invalidateYetiSpeechCache();
  }

  private invalidateYetiSpeechCache(): void {
    this.yetiBubbleCacheKey = '';
    this.yetiBubbleCanvas = null;
  }

  private getYetiSpeechRenderState(): {
    visible: boolean;
    showPunchline: boolean;
    alpha: number;
  } {
    if (!this.yetiActive || !this.yetiSpeechEntry || this.yetiPhase !== 'pausing') {
      return { visible: false, showPunchline: false, alpha: 0 };
    }

    const cfg = SCENE_TUNING.yeti;
    const elapsed = Math.max(0, this.yetiPauseTotalFrames - this.yetiPauseTimer);
    const remaining = Math.max(0, this.yetiPauseTimer);
    const fade = Math.max(1, cfg.speechFadeFrames);
    const alpha = Math.min(1, elapsed / fade, remaining / fade);

    const hasPunchline = Boolean(this.yetiSpeechEntry.punchline);
    const showPunchline = !hasPunchline || elapsed >= cfg.punchlineDelayFrames;

    return {
      visible: alpha > 0.01,
      showPunchline,
      alpha,
    };
  }

  private computeActiveYetiSpeechPlacement(
    leftCol: number,
    topRow: number,
    cols: number,
    showPunchline: boolean,
    layout?: DisplayLayout,
  ): SpeechBubblePlacement | null {
    if (!this.yetiSpeechEntry) return null;

    const ps = this.pixelSize;
    // Head sits slightly right-of-left in the unflipped 29-col sprite (cols 7..17 -> center 13),
    // and mirrored when entering from the right (cols 11..21 -> center 16).
    const headCenterOffsetCols = this.yetiSide === 'left' ? 13 : 16;
    const speakerAnchorX = (leftCol + headCenterOffsetCols) * ps;
    const speakerHeadTopY = (topRow + 2) * ps;

    return computeSpeechBubblePlacement({
      setup: this.yetiSpeechEntry.setup,
      punchline: this.yetiSpeechEntry.punchline,
      isLyric: this.yetiSpeechEntry.kind === 'lyric',
      showPunchline,
      pixelSize: ps,
      speakerAnchorX,
      speakerHeadTopY,
      side: this.yetiSide,
      viewportWidth: cols * ps,
      layout,
    });
  }

  private renderYetiSpeechBubble(
    ctx: CanvasRenderingContext2D,
    leftCol: number,
    topRow: number,
    cols: number,
    layout?: DisplayLayout,
  ): void {
    const state = this.getYetiSpeechRenderState();
    if (!state.visible || !this.yetiSpeechEntry) return;

    const placement = this.computeActiveYetiSpeechPlacement(
      leftCol,
      topRow,
      cols,
      state.showPunchline,
      layout,
    );
    if (!placement) return;

    const cacheKey = `${this.yetiSpeechEntry.id}|${state.showPunchline ? 1 : 0}|${placement.tailSide}|${placement.boxW}x${placement.boxH}|${placement.tailX - placement.boxX}|${placement.dot}`;
    if (cacheKey !== this.yetiBubbleCacheKey) {
      this.yetiBubbleCacheKey = cacheKey;
      this.yetiBubbleCanvas = bakeMidnightRpgSpeechBubble(placement);
    }

    if (this.yetiBubbleCanvas) {
      const prevAlpha = ctx.globalAlpha;
      const canRestoreAlpha = typeof prevAlpha === 'number';
      if (canRestoreAlpha && state.alpha < 0.999) {
        ctx.globalAlpha = prevAlpha * state.alpha;
      }
      ctx.drawImage(this.yetiBubbleCanvas, placement.boxX, placement.boxY);
      if (canRestoreAlpha && state.alpha < 0.999) {
        ctx.globalAlpha = prevAlpha;
      }
      return;
    }

    // Direct draw fallback (used in headless/Node unit tests without DOM canvas creation)
    renderMidnightRpgSpeechBubble(ctx, placement, state.alpha);
  }
}

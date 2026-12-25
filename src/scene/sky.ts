import { pickWeightedZone, type DisplayLayout } from '../engine/displayLayout.ts';
import { clamp, randomInt } from '../engine/math.ts';
import type { MultiScreenManager } from '../engine/multiScreen.ts';
import { drawGridPixel } from '../engine/spriteBaker.ts';
import { SCENE_TUNING } from './config.ts';
import {
  bakeMountainsCanvas,
  createMountainOcclusionMask,
  generateDistantMountainSpecs,
  sampleDwarvenDoorOffset,
  selectMountainIndexForDwarvenDoor,
  type DistantMountainSpec,
} from './mountains.ts';
import {
  AURORA_RIBBONS,
  SHOOTING_STAR_HEAD,
  SHOOTING_STAR_PALETTES,
  type BakedChristmasSprites,
  type ShootingStarPalette,
} from './sprites.ts';

interface Star {
  c: number;
  r: number;
  phase: number;
  speed: number;
}

interface PinprickStar {
  c: number;
  r: number;
  phase: number;
  speed: number;
  warm: boolean;
}

interface TrailNode {
  c: number;
  r: number;
  alpha: number;
}

interface BurstTendril {
  x: number;
  y: number;
  vx: number;
  vy: number;
  curl: number;
  age: number;
  maxAge: number;
  nodes: { c: number; r: number }[];
}

const AURORA_ALPHA_STEPS = SCENE_TUNING.aurora.alphaSteps;
const AURORA_ALPHA_STRIDE = AURORA_ALPHA_STEPS + 1;

// Deduplicate Aurora RGB strings and precompute static rgba(...) lookup table once at load
const AURORA_UNIQUE_RGBS: string[] = [];
const AURORA_RIBBON_COLOR_INDICES: readonly (readonly number[])[] = AURORA_RIBBONS.map((ribbon) =>
  ribbon.colors.map((rgb) => {
    let idx = AURORA_UNIQUE_RGBS.indexOf(rgb);
    if (idx < 0) {
      idx = AURORA_UNIQUE_RGBS.length;
      AURORA_UNIQUE_RGBS.push(rgb);
    }
    return idx;
  }),
);

const AURORA_RGBA_LUT: readonly string[] = (() => {
  const lut: string[] = new Array<string>(AURORA_UNIQUE_RGBS.length * AURORA_ALPHA_STRIDE);
  for (let cIdx = 0; cIdx < AURORA_UNIQUE_RGBS.length; cIdx++) {
    const rgb = AURORA_UNIQUE_RGBS[cIdx]!;
    for (let step = 0; step <= AURORA_ALPHA_STEPS; step++) {
      const alpha = step / AURORA_ALPHA_STEPS;
      lut[cIdx * AURORA_ALPHA_STRIDE + step] = `rgba(${rgb}, ${alpha.toFixed(3)})`;
    }
  }
  return lut;
})();

const TRAIL_ALPHA_STEPS = 32;
const SHOOTING_STAR_TRAIL_LUTS: readonly (readonly string[])[] = SHOOTING_STAR_PALETTES.map(
  (palette) =>
    Array.from(
      { length: TRAIL_ALPHA_STEPS + 1 },
      (_, step) => `rgba(${palette.trailRgb}, ${(step / TRAIL_ALPHA_STEPS).toFixed(3)})`,
    ),
);

const PINPRICK_COLORS: readonly string[] = [
  '#9c9274', // 0: warm bright
  '#635d4b', // 1: warm mid
  '#3a372e', // 2: warm dim
  '#8e9eb3', // 3: cool bright
  '#526075', // 4: cool mid
  '#2d3748', // 5: cool dim
];

/**
 * Manages all celestial sky layers:
 * - Undulating Aurora Borealis curtains (zero per-frame Map allocation)
 * - 5-pixel twinkling yellow cross stars
 * - Multi-screen synchronized drifting Pixel Moon (pre-baked canvas)
 * - Shooting stars with feathered ribbon trails, terminal bursts & tendrils
 */
export class SkySystem {
  private pixelSize: number;
  private sprites: BakedChristmasSprites | null;

  private stars: Star[] = [];
  private pinprickStars: PinprickStar[] = [];
  private mountainSpecs: DistantMountainSpec[] = [];
  private mountainsCanvas: HTMLCanvasElement | null = null;
  private auroraPhase = Math.random() * 100;

  private moonColFloat = 6;
  public currentMoonBaseCol = 6;

  // Shooting star & terminal burst state
  private starActive = false;
  private starFadingOnly = false;
  private starTimer = 240;
  private starX = 0;
  private starY = 0;
  private starVx = 0;
  private starVy = 0;
  private starGravity = 0.0028;
  private starSteps = 0;
  private starMaxSteps = 55;
  private starPaletteIdx = -1;
  private starPalette: ShootingStarPalette = SHOOTING_STAR_PALETTES[0]!;
  private starTrail: TrailNode[] = [];
  private burstX = 0;
  private burstY = 0;
  private burstTimer = 0;
  private tendrils: BurstTendril[] = [];

  // Persistent flat typed buffers & color buckets reused across frames (zero GC churn)
  private auroraCapacity = 0;
  private auroraAlphaStepsBuf = new Uint8Array(0);
  private auroraColorIdxBuf = new Uint8Array(0);
  private auroraDirtyKeys = new Int32Array(0);
  private readonly auroraBuckets: number[][] = Array.from(
    { length: AURORA_RGBA_LUT.length },
    () => [],
  );
  private readonly auroraUsedBuckets: number[] = [];
  private readonly pinprickBuckets: PinprickStar[][] = Array.from(
    { length: PINPRICK_COLORS.length },
    () => [],
  );
  private readonly trailPixelBuffer = new Map<number, number>();
  private readonly trailBuckets: number[][] = Array.from(
    { length: TRAIL_ALPHA_STEPS + 1 },
    () => [],
  );
  private readonly trailUsedBuckets: number[] = [];

  constructor(pixelSize: number, sprites: BakedChristmasSprites | null) {
    this.pixelSize = pixelSize;
    this.sprites = sprites;
  }

  public setPixelScale(pixelSize: number, sprites: BakedChristmasSprites | null): void {
    this.pixelSize = pixelSize;
    this.sprites = sprites;
  }

  public getMoonCenterCol(): number {
    return this.currentMoonBaseCol + 7;
  }

  public isShootingStarActive(): boolean {
    return this.starActive;
  }

  /**
   * Immediately launches a shooting star for preview/testing.
   * When `targetBurst` is provided, aims a ~45-frame arc to burst right at that coordinate
   * (used to reliably preview the Santa sleigh-shake easter egg).
   */
  public triggerShootingStar(
    layout: DisplayLayout,
    targetBurst?: { x: number; y: number },
  ): boolean {
    const { cols, rows } = layout;
    if (cols < 30 || rows < 20) return false;

    if (!targetBurst) {
      this.startShootingStar(layout);
      return this.starActive;
    }

    let nextIdx = Math.floor(Math.random() * SHOOTING_STAR_PALETTES.length);
    if (SHOOTING_STAR_PALETTES.length > 1 && nextIdx === this.starPaletteIdx) {
      nextIdx =
        (nextIdx + 1 + Math.floor(Math.random() * (SHOOTING_STAR_PALETTES.length - 1))) %
        SHOOTING_STAR_PALETTES.length;
    }
    this.starPaletteIdx = nextIdx;
    this.starPalette = SHOOTING_STAR_PALETTES[nextIdx]!;

    const flightSteps = 42;
    const gravity = 0.0012;
    const clampedTargetX = Math.max(12, Math.min(cols - 12, targetBurst.x));
    const clampedTargetY = Math.max(5, Math.min(Math.floor(rows * 0.5), targetBurst.y));

    // Approach from whichever side has more runway
    const fromRight = clampedTargetX < cols - 48;
    const startX = fromRight
      ? Math.min(cols - 8, clampedTargetX + 38)
      : Math.max(8, clampedTargetX - 38);
    const startY = Math.max(2, clampedTargetY - 5);

    this.starX = startX;
    this.starY = startY;
    this.starVx = (clampedTargetX - startX) / flightSteps;
    // Solve y(N) = y0 + N*vy + 0.5*g*N*(N-1) => vy = (targetY - startY)/N - 0.5*g*(N-1)
    this.starVy = (clampedTargetY - startY) / flightSteps - 0.5 * gravity * (flightSteps - 1);
    this.starGravity = gravity;
    this.starSteps = 0;
    this.starMaxSteps = flightSteps;
    this.starTrail = [];
    this.tendrils = [];
    this.burstTimer = 0;
    this.starActive = true;
    this.starFadingOnly = false;
    return true;
  }

  public generateStars(layout: DisplayLayout): void {
    const { cols, rows, zones } = layout;
    this.stars = [];
    this.pinprickStars = [];

    // Generate distant nighttime mountains FIRST so all stars strictly avoid forming on,
    // between the edges of, or below any mountain silhouette.
    this.mountainSpecs = generateDistantMountainSpecs(cols, rows, layout);
    this.mountainsCanvas = bakeMountainsCanvas(this.mountainSpecs, cols, rows, this.pixelSize);
    const mountainMask = createMountainOcclusionMask(this.mountainSpecs);

    // Cap the entire starry sky strictly to the upper half of the screen.
    const maxStarRowExclusive = Math.floor(rows * SCENE_TUNING.stars.maxPinprickRowRatio);
    const maxCrossCenterRow = Math.min(
      maxStarRowExclusive - 2,
      Math.floor(rows * SCENE_TUNING.stars.maxSkyRowRatio),
    );
    const maxPinRow = maxStarRowExclusive - 1;

    for (const zone of zones) {
      const startCol = zone.safeStartCol;
      const endCol = zone.safeEndCol;
      const spanCols = endCol - startCol;
      if (spanCols < 10) continue;

      // Scale star counts proportionally for narrow portrait vs standard vs ultrawide screens
      if (maxCrossCenterRow >= 3) {
        const minStars = Math.max(2, Math.round(SCENE_TUNING.stars.minPerScreen * zone.widthScale));
        const maxStars = Math.max(
          minStars,
          Math.round(SCENE_TUNING.stars.maxPerScreen * zone.widthScale),
        );
        const targetCount = randomInt(minStars, maxStars);
        let placed = 0;
        let attempts = 0;

        while (placed < targetCount && attempts < 240) {
          attempts++;
          const c = startCol + 2 + Math.floor(Math.random() * Math.max(1, spanCols - 4));
          const r = 3 + Math.floor(Math.random() * Math.max(1, maxCrossCenterRow - 2));

          // Keep the entire 5-pixel cross + a 1-cell breathing margin strictly clear of mountains
          if (mountainMask.isOccluded(c, r, 2, 2)) continue;

          const tooClose = this.stars.some(
            (st) => Math.abs(st.c - c) < 6 && Math.abs(st.r - r) < 5,
          );
          if (!tooClose) {
            this.stars.push({
              c,
              r,
              phase: Math.random() * Math.PI * 2,
              speed: 0.015 + Math.random() * 0.018,
            });
            placed++;
          }
        }
      }

      // Subtle sprinkle of tiny 1-pixel distant background stars strictly in the open upper-half sky
      if (maxPinRow >= 1) {
        const pinMin = Math.max(6, Math.round(14 * zone.widthScale));
        const pinMax = Math.max(pinMin + 2, Math.round(24 * zone.widthScale));
        const pinTarget = randomInt(pinMin, pinMax);
        let pinPlaced = 0;
        let pinAttempts = 0;

        while (pinPlaced < pinTarget && pinAttempts < 320) {
          pinAttempts++;
          const c =
            zone.startCol + 2 + Math.floor(Math.random() * Math.max(1, zone.spanCols - 4));
          const r = 1 + Math.floor(Math.random() * Math.max(1, maxPinRow));

          if (mountainMask.isOccluded(c, r, 1, 0)) continue;

          const hitsCrossStar = this.stars.some(
            (st) => Math.abs(st.c - c) <= 3 && Math.abs(st.r - r) <= 3,
          );
          const hitsPinStar = this.pinprickStars.some(
            (ps) => Math.abs(ps.c - c) <= 3 && Math.abs(ps.r - r) <= 2,
          );
          if (!hitsCrossStar && !hitsPinStar) {
            this.pinprickStars.push({
              c,
              r,
              phase: Math.random() * Math.PI * 2,
              speed: 0.008 + Math.random() * 0.014,
              warm: Math.random() < 0.32,
            });
            pinPlaced++;
          }
        }
      }
    }
  }

  public getCrossStars(): readonly { readonly c: number; readonly r: number }[] {
    return this.stars;
  }

  public getSmallStars(): readonly { readonly c: number; readonly r: number }[] {
    return this.pinprickStars;
  }

  public getMountainSpecs(): readonly DistantMountainSpec[] {
    return this.mountainSpecs;
  }

  public hasDwarvenDoor(): boolean {
    return this.mountainSpecs.some((m) => m.hasDwarvenDoor);
  }

  /**
   * Toggles the faint Dwarven door on 1 eligible distant mountain for Dev Panel preview,
   * re-baking the off-screen mountains canvas in place without resetting snow or structures.
   */
  public toggleDwarvenDoor(layout: DisplayLayout): string {
    if (this.mountainSpecs.length === 0) {
      return 'No distant mountains on current viewport';
    }

    if (this.hasDwarvenDoor()) {
      this.mountainSpecs = this.mountainSpecs.map((m) =>
        m.hasDwarvenDoor ? { ...m, hasDwarvenDoor: false } : m,
      );
      this.mountainsCanvas = bakeMountainsCanvas(
        this.mountainSpecs,
        layout.cols,
        layout.rows,
        this.pixelSize,
      );
      return 'Dwarven door hidden from mountain';
    }

    const targetIdx = selectMountainIndexForDwarvenDoor(
      this.mountainSpecs,
      layout.cols,
      layout.rows,
    );
    if (targetIdx < 0) {
      return 'Mountains too small for Dwarven door';
    }

    this.mountainSpecs = this.mountainSpecs.map((m, idx) =>
      idx === targetIdx
        ? { ...m, hasDwarvenDoor: true, dwarvenDoorOffset: sampleDwarvenDoorOffset() }
        : { ...m, hasDwarvenDoor: false },
    );
    this.mountainsCanvas = bakeMountainsCanvas(
      this.mountainSpecs,
      layout.cols,
      layout.rows,
      this.pixelSize,
    );
    return 'Dwarven door & mountain path carved!';
  }

  public resetShootingStar(): void {
    const cfg = SCENE_TUNING.shootingStar;
    this.starActive = false;
    this.starFadingOnly = false;
    this.starTrail = [];
    this.tendrils = [];
    this.burstTimer = 0;
    this.starTimer = cfg.initialDelayMin + Math.floor(Math.random() * cfg.initialDelayRange);
  }

  public step(
    layout: DisplayLayout,
    multiScreen: MultiScreenManager,
    onShootingStarBurst?: (burstX: number, burstY: number) => void,
  ): void {
    this.auroraPhase += SCENE_TUNING.aurora.phaseStep;
    this.stepMoon(layout.cols, multiScreen);
    this.stepShootingStar(layout, onShootingStarBurst);
  }

  public render(
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    twinkleTime: number,
  ): void {
    this.renderPinprickStars(ctx, cols, rows, twinkleTime);
    this.renderAurora(ctx, cols, rows);
    this.renderStars(ctx, cols, rows, twinkleTime);
    this.renderShootingStar(ctx, cols, rows);
    this.renderMoon(ctx);
    this.renderMountains(ctx);
  }

  private renderMountains(ctx: CanvasRenderingContext2D): void {
    if (this.mountainsCanvas) {
      ctx.drawImage(this.mountainsCanvas, 0, 0);
    }
  }

  private renderPinprickStars(
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    twinkleTime: number,
  ): void {
    if (this.pinprickStars.length === 0) return;
    const ps = this.pixelSize;

    for (let i = 0; i < this.pinprickStars.length; i++) {
      const st = this.pinprickStars[i]!;
      if (st.c < 0 || st.c >= cols || st.r < 0 || st.r >= rows) continue;
      const wave = Math.sin(twinkleTime * st.speed + st.phase);
      const baseOffset = st.warm ? 0 : 3;
      const shadeIdx = wave > 0.55 ? 0 : wave < -0.45 ? 2 : 1;
      this.pinprickBuckets[baseOffset + shadeIdx]!.push(st);
    }

    for (let b = 0; b < PINPRICK_COLORS.length; b++) {
      const bucket = this.pinprickBuckets[b]!;
      if (bucket.length === 0) continue;
      ctx.fillStyle = PINPRICK_COLORS[b]!;
      for (let i = 0; i < bucket.length; i++) {
        const st = bucket[i]!;
        ctx.fillRect(st.c * ps, st.r * ps, ps, ps);
      }
      bucket.length = 0;
    }
  }

  private stepMoon(cols: number, multiScreen: MultiScreenManager): void {
    const windows = multiScreen.getSortedWindows();

    if (windows.length > 1) {
      let totalCols = 0;
      let myColOffset = 0;
      for (const w of windows) {
        if (w.id === multiScreen.instanceId) myColOffset = totalCols;
        totalCols += w.cols;
      }
      const globalCol =
        ((Date.now() * SCENE_TUNING.moon.multiScreenSpeed) % (totalCols + 18)) - 16;
      this.currentMoonBaseCol = Math.floor(globalCol - myColOffset);
    } else {
      this.moonColFloat += SCENE_TUNING.moon.speedColsPerFrame;
      if (this.moonColFloat > cols + 2) this.moonColFloat = -16;
      this.currentMoonBaseCol = Math.floor(this.moonColFloat);
    }
  }

  private renderMoon(ctx: CanvasRenderingContext2D): void {
    if (!this.sprites) return;
    ctx.drawImage(
      this.sprites.moon,
      this.currentMoonBaseCol * this.pixelSize,
      SCENE_TUNING.moon.row * this.pixelSize,
    );
  }

  private ensureAuroraBuffers(requiredCells: number): void {
    if (requiredCells <= this.auroraCapacity) return;
    this.auroraCapacity = requiredCells;
    this.auroraAlphaStepsBuf = new Uint8Array(requiredCells);
    this.auroraColorIdxBuf = new Uint8Array(requiredCells);
    this.auroraDirtyKeys = new Int32Array(requiredCells);
  }

  private renderAurora(ctx: CanvasRenderingContext2D, cols: number, rows: number): void {
    if (rows < 18 || cols < 20) return;

    const maxAuroraRow = Math.floor(rows * SCENE_TUNING.aurora.maxSkyRowRatio);
    const requiredCells = (maxAuroraRow + 2) * cols;
    this.ensureAuroraBuffers(requiredCells);

    const alphaSteps = AURORA_ALPHA_STEPS;
    const minAlphaStep = Math.max(1, Math.ceil(0.025 * alphaSteps));
    const globalBreath = 0.78 + 0.22 * Math.sin(this.auroraPhase * 0.35);

    const alphaBuf = this.auroraAlphaStepsBuf;
    const colorBuf = this.auroraColorIdxBuf;
    const dirtyKeys = this.auroraDirtyKeys;
    let dirtyCount = 0;

    for (let idx = 0; idx < AURORA_RIBBONS.length; idx++) {
      const ribbon = AURORA_RIBBONS[idx]!;
      const colorIndices = AURORA_RIBBON_COLOR_INDICES[idx]!;
      const numRibbonColors = colorIndices.length;
      const centerRow = Math.max(6, Math.floor(rows * ribbon.baseRowRatio));
      const intensity = ribbon.baseIntensity * globalBreath;

      for (let c = 0; c < cols; c++) {
        const envWave =
          Math.sin(c * 0.018 + this.auroraPhase * 0.25 + idx * 2.1) * 0.55 +
          Math.cos(c * 0.034 - this.auroraPhase * 0.18 + idx * 1.3) * 0.45;
        const envelope = Math.max(0, Math.min(1, (envWave + 0.55) / 1.35));
        if (envelope <= 0.06) continue;

        const waveOffset =
          Math.sin(c * ribbon.freq1 + this.auroraPhase * ribbon.speed1) * ribbon.amp1 +
          Math.cos(c * ribbon.freq2 + this.auroraPhase * ribbon.speed2) * ribbon.amp2 +
          Math.sin(c * 0.11 + this.auroraPhase * 1.6 + idx) * 0.7;

        const bottomRow = Math.min(maxAuroraRow, Math.max(4, Math.round(centerRow + waveOffset)));
        const rayWave =
          0.5 +
          0.3 * Math.sin(c * 0.42 + this.auroraPhase * 2.4 + idx * 1.7) +
          0.2 * Math.cos(c * 0.23 - this.auroraPhase * 1.9);

        const rayHeight = Math.max(
          3,
          Math.round((3 + rayWave * (ribbon.maxHeight - 3)) * (0.55 + 0.45 * envelope)),
        );
        const peakAlpha = intensity * envelope * (0.65 + 0.35 * rayWave);

        if (bottomRow + 1 <= maxAuroraRow && peakAlpha > 0.07) {
          const fringeStep = Math.min(alphaSteps, Math.round(peakAlpha * 0.38 * alphaSteps));
          if (fringeStep >= minAlphaStep) {
            const key = (bottomRow + 1) * cols + c;
            const prevStep = alphaBuf[key]!;
            if (prevStep === 0) {
              dirtyKeys[dirtyCount++] = key;
              alphaBuf[key] = fringeStep;
              colorBuf[key] = colorIndices[0]!;
            } else if (fringeStep > prevStep) {
              alphaBuf[key] = fringeStep;
              colorBuf[key] = colorIndices[0]!;
            }
          }
        }

        const invMaxH = 1 / Math.max(1, rayHeight - 1);
        for (let h = 0; h < rayHeight; h++) {
          const r = bottomRow - h;
          if (r < 1) break;

          const heightFrac = h * invMaxH;
          const profile = h === 0 ? 0.88 : h === 1 ? 1.0 : Math.pow(1 - heightFrac, 1.35);
          const step = Math.min(alphaSteps, Math.round(peakAlpha * profile * alphaSteps));
          if (step < minAlphaStep) continue;

          const colorIdx =
            colorIndices[Math.min(numRibbonColors - 1, Math.floor(heightFrac * numRibbonColors))]!;
          const key = r * cols + c;
          const prevStep = alphaBuf[key]!;
          if (prevStep === 0) {
            dirtyKeys[dirtyCount++] = key;
            alphaBuf[key] = step;
            colorBuf[key] = colorIdx;
          } else if (step > prevStep) {
            alphaBuf[key] = step;
            colorBuf[key] = colorIdx;
          }
        }
      }
    }

    if (dirtyCount === 0) return;

    const buckets = this.auroraBuckets;
    const usedBuckets = this.auroraUsedBuckets;

    for (let i = 0; i < dirtyCount; i++) {
      const key = dirtyKeys[i]!;
      const step = alphaBuf[key]!;
      const cIdx = colorBuf[key]!;
      alphaBuf[key] = 0; // Reset cleanly for next frame

      const bucketId = cIdx * AURORA_ALPHA_STRIDE + step;
      const bucket = buckets[bucketId]!;
      if (bucket.length === 0) {
        usedBuckets.push(bucketId);
      }
      bucket.push(key);
    }

    const ps = this.pixelSize;
    for (let u = 0; u < usedBuckets.length; u++) {
      const bucketId = usedBuckets[u]!;
      const bucket = buckets[bucketId]!;
      ctx.fillStyle = AURORA_RGBA_LUT[bucketId]!;
      for (let i = 0; i < bucket.length; i++) {
        const key = bucket[i]!;
        const c = key % cols;
        const r = (key - c) / cols;
        ctx.fillRect(c * ps, r * ps, ps, ps);
      }
      bucket.length = 0;
    }
    usedBuckets.length = 0;
  }

  private renderStars(
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    twinkleTime: number,
  ): void {
    const ps = this.pixelSize;
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i]!;
      const wave = Math.sin(twinkleTime * st.speed + st.phase);
      let centerColor = '#f2c12e';
      let armColor = '#f2c12e';

      if (wave > 0.62) {
        centerColor = '#fff6b3';
        armColor = '#fae06b';
      } else if (wave > 0.3) {
        centerColor = '#fce57e';
      } else if (wave < -0.6) {
        centerColor = '#d9ab24';
        armColor = '#b38612';
      }

      const c = st.c;
      const r = st.r;
      ctx.fillStyle = armColor;
      if (r >= 0 && r < rows) {
        if (c - 1 >= 0 && c - 1 < cols) ctx.fillRect((c - 1) * ps, r * ps, ps, ps);
        if (c + 1 >= 0 && c + 1 < cols) ctx.fillRect((c + 1) * ps, r * ps, ps, ps);
      }
      if (c >= 0 && c < cols) {
        if (r - 1 >= 0 && r - 1 < rows) ctx.fillRect(c * ps, (r - 1) * ps, ps, ps);
        if (r + 1 >= 0 && r + 1 < rows) ctx.fillRect(c * ps, (r + 1) * ps, ps, ps);
        if (r >= 0 && r < rows) {
          if (centerColor !== armColor) ctx.fillStyle = centerColor;
          ctx.fillRect(c * ps, r * ps, ps, ps);
        }
      }
    }
  }

  private startShootingStar(layout: DisplayLayout): void {
    const { cols, rows } = layout;
    if (cols < 30 || rows < 20) return;

    let nextIdx = Math.floor(Math.random() * SHOOTING_STAR_PALETTES.length);
    if (SHOOTING_STAR_PALETTES.length > 1 && nextIdx === this.starPaletteIdx) {
      nextIdx =
        (nextIdx + 1 + Math.floor(Math.random() * (SHOOTING_STAR_PALETTES.length - 1))) %
        SHOOTING_STAR_PALETTES.length;
    }
    this.starPaletteIdx = nextIdx;
    this.starPalette = SHOOTING_STAR_PALETTES[nextIdx]!;

    // Pick a display zone proportionally so every monitor in multi-screen arrays gets balanced stars
    const zone = pickWeightedZone(layout);
    const rightToLeft = Math.random() < 0.75;
    const dir = rightToLeft ? -1 : 1;

    const rawStartX = rightToLeft
      ? Math.floor(zone.startCol + zone.spanCols * (0.72 + Math.random() * 0.24))
      : Math.floor(zone.startCol + zone.spanCols * (0.04 + Math.random() * 0.24));

    this.starX = clamp(rawStartX, 7, Math.max(7, cols - 7));
    this.starY = 3 + Math.random() * Math.max(4, Math.floor(rows * 0.1));
    this.starVx = dir * (0.8 + Math.random() * 0.25);
    this.starVy = 0.08 + Math.random() * 0.06;
    this.starGravity = 0.001 + Math.random() * 0.0007;
    this.starSteps = 0;
    this.starMaxSteps = Math.floor(
      Math.min(cols * 0.85, Math.max(45, zone.spanCols * 0.65) + Math.random() * 55),
    );
    this.starTrail = [];
    this.tendrils = [];
    this.burstTimer = 0;
    this.starActive = true;
    this.starFadingOnly = false;
  }

  private triggerShootingStarBurst(
    onShootingStarBurst?: (burstX: number, burstY: number) => void,
  ): void {
    this.starFadingOnly = true;
    this.burstX = Math.round(this.starX);
    this.burstY = Math.round(this.starY);
    this.burstTimer = 0;
    this.tendrils = [];

    const tendrilCount = randomInt(4, 6);
    const baseAngle = Math.random() * Math.PI * 2;

    for (let i = 0; i < tendrilCount; i++) {
      const angle =
        baseAngle + (i * Math.PI * 2) / tendrilCount + (Math.random() - 0.5) * 0.45;
      const speed = 0.28 + Math.random() * 0.22;
      this.tendrils.push({
        x: this.starX,
        y: this.starY,
        vx: Math.cos(angle) * speed + this.starVx * 0.12,
        vy: Math.sin(angle) * speed + this.starVy * 0.12,
        curl: (Math.random() - 0.5) * 0.06,
        age: 0,
        maxAge: randomInt(20, 33),
        nodes: [{ c: this.burstX, r: this.burstY }],
      });
    }

    onShootingStarBurst?.(this.burstX, this.burstY);
  }

  private stepShootingStar(
    layout: DisplayLayout,
    onShootingStarBurst?: (burstX: number, burstY: number) => void,
  ): void {
    const { cols, rows } = layout;
    if (!this.starActive) {
      if (--this.starTimer <= 0) {
        this.startShootingStar(layout);
      }
      return;
    }

    if (!this.starFadingOnly) {
      const prevX = this.starX;
      const prevY = this.starY;
      this.starX += this.starVx;
      this.starY += this.starVy;
      this.starVy += this.starGravity;
      this.starSteps++;

      const dist = Math.max(1, Math.ceil(Math.hypot(this.starX - prevX, this.starY - prevY) * 2));
      for (let i = 1; i <= dist; i++) {
        const t = i / dist;
        const tc = Math.round(prevX + (this.starX - prevX) * t);
        const tr = Math.round(prevY + (this.starY - prevY) * t);
        const last = this.starTrail[this.starTrail.length - 1];
        if (!last || last.c !== tc || last.r !== tr) {
          this.starTrail.push({ c: tc, r: tr, alpha: 1.0 });
        }
      }

      if (
        this.starSteps >= this.starMaxSteps ||
        this.starX < 6 ||
        this.starX >= cols - 6 ||
        this.starY >= Math.floor(rows * 0.68)
      ) {
        this.triggerShootingStarBurst(onShootingStarBurst);
      }
    }

    const fadeRate = this.starFadingOnly ? 0.028 : 0.0072;
    for (let i = this.starTrail.length - 1; i >= 0; i--) {
      const node = this.starTrail[i]!;
      node.alpha -= fadeRate;
      if (node.alpha <= 0) this.starTrail.splice(i, 1);
    }

    if (!this.starFadingOnly) return;

    this.burstTimer++;

    for (let i = this.tendrils.length - 1; i >= 0; i--) {
      const td = this.tendrils[i]!;
      if (++td.age >= td.maxAge) {
        this.tendrils.splice(i, 1);
        continue;
      }

      const cosC = Math.cos(td.curl);
      const sinC = Math.sin(td.curl);
      const nextVx = (td.vx * cosC - td.vy * sinC) * 0.94;
      const nextVy = (td.vx * sinC + td.vy * cosC) * 0.94 + 0.007;
      td.vx = nextVx;
      td.vy = nextVy;
      td.x += td.vx;
      td.y += td.vy;

      const curC = Math.round(td.x);
      const curR = Math.round(td.y);
      const last = td.nodes[td.nodes.length - 1];
      if (!last || last.c !== curC || last.r !== curR) {
        td.nodes.push({ c: curC, r: curR });
        if (td.nodes.length > 5) td.nodes.shift();
      }
    }

    if (
      this.starTrail.length === 0 &&
      this.tendrils.length === 0 &&
      this.burstTimer >= SCENE_TUNING.shootingStar.maxBurstFrames
    ) {
      this.starActive = false;
      this.starFadingOnly = false;
      this.starTimer =
        SCENE_TUNING.shootingStar.repeatDelayMin +
        Math.floor(Math.random() * SCENE_TUNING.shootingStar.repeatDelayRange);
    }
  }

  private renderShootingStar(ctx: CanvasRenderingContext2D, cols: number, rows: number): void {
    if (!this.starActive) return;

    const ps = this.pixelSize;
    const palette = this.starPalette;
    const trailLut = SHOOTING_STAR_TRAIL_LUTS[Math.max(0, this.starPaletteIdx)] ?? SHOOTING_STAR_TRAIL_LUTS[0]!;

    // 1. Feathered ribbon trail batched by quantized alpha LUT (zero string allocations)
    this.trailPixelBuffer.clear();
    const addTrail = (c: number, r: number, a: number): void => {
      if (c < 0 || c >= cols || r < 0 || r >= rows || a <= 0.02) return;
      const step = Math.min(TRAIL_ALPHA_STEPS, Math.max(1, Math.round(a * TRAIL_ALPHA_STEPS)));
      const key = r * cols + c;
      if (step > (this.trailPixelBuffer.get(key) ?? 0)) {
        this.trailPixelBuffer.set(key, step);
      }
    };

    const totalNodes = this.starTrail.length;
    for (let i = 0; i < totalNodes; i++) {
      const pt = this.starTrail[i]!;
      const progress = (i + 1) / Math.max(1, totalNodes);
      const strength = pt.alpha * (0.25 + 0.75 * progress);
      addTrail(pt.c, pt.r, strength * 0.46);
      addTrail(pt.c, pt.r - 1, strength * 0.36);
      if (progress > 0.25) {
        addTrail(pt.c, pt.r + 1, strength * 0.18);
        addTrail(pt.c, pt.r - 2, strength * 0.14);
      }
    }

    for (const [key, step] of this.trailPixelBuffer.entries()) {
      const bucket = this.trailBuckets[step]!;
      if (bucket.length === 0) this.trailUsedBuckets.push(step);
      bucket.push(key);
    }

    for (let u = 0; u < this.trailUsedBuckets.length; u++) {
      const step = this.trailUsedBuckets[u]!;
      const bucket = this.trailBuckets[step]!;
      ctx.fillStyle = trailLut[step]!;
      for (let i = 0; i < bucket.length; i++) {
        const key = bucket[i]!;
        const c = key % cols;
        const r = (key - c) / cols;
        ctx.fillRect(c * ps, r * ps, ps, ps);
      }
      bucket.length = 0;
    }
    this.trailUsedBuckets.length = 0;

    // 2. Pre-baked 9x9 star head while flying
    if (!this.starFadingOnly) {
      const half = Math.floor(SHOOTING_STAR_HEAD.length / 2);
      const bakedHead = this.sprites?.shootingStarHeads[this.starPaletteIdx];
      if (bakedHead) {
        ctx.drawImage(
          bakedHead,
          (Math.round(this.starX) - half) * ps,
          (Math.round(this.starY) - half) * ps,
        );
      }
      return;
    }

    // 3. Terminal pop & outward-curling tendrils
    const headColors = palette.head;
    if (this.burstTimer <= 12) {
      const p = this.burstTimer;
      drawGridPixel(ctx, this.burstX, this.burstY, p <= 6 ? headColors.W : headColors.c, ps, cols, rows);
      if (p <= 8) {
        const arm = p <= 4 ? headColors.c : headColors.d;
        drawGridPixel(ctx, this.burstX - 1, this.burstY, arm, ps, cols, rows);
        drawGridPixel(ctx, this.burstX + 1, this.burstY, arm, ps, cols, rows);
        drawGridPixel(ctx, this.burstX, this.burstY - 1, arm, ps, cols, rows);
        drawGridPixel(ctx, this.burstX, this.burstY + 1, arm, ps, cols, rows);
      }
      if (p >= 2 && p <= 6) {
        drawGridPixel(ctx, this.burstX - 1, this.burstY - 1, headColors.t, ps, cols, rows);
        drawGridPixel(ctx, this.burstX + 1, this.burstY - 1, headColors.t, ps, cols, rows);
        drawGridPixel(ctx, this.burstX - 1, this.burstY + 1, headColors.t, ps, cols, rows);
        drawGridPixel(ctx, this.burstX + 1, this.burstY + 1, headColors.t, ps, cols, rows);
      }
    }

    for (const td of this.tendrils) {
      const lifeLeft = 1 - td.age / td.maxAge;
      for (let n = 0; n < td.nodes.length - 1; n++) {
        const node = td.nodes[n]!;
        const alpha = lifeLeft * ((n + 1) / td.nodes.length) * 0.65;
        if (alpha > 0.04) {
          const step = Math.min(TRAIL_ALPHA_STEPS, Math.max(1, Math.round(alpha * TRAIL_ALPHA_STEPS)));
          drawGridPixel(ctx, node.c, node.r, trailLut[step]!, ps, cols, rows);
        }
      }
      const tip = td.nodes[td.nodes.length - 1];
      if (tip) {
        const tipColor =
          lifeLeft > 0.55 ? headColors.c : lifeLeft > 0.25 ? headColors.d : headColors.t;
        drawGridPixel(ctx, tip.c, tip.r, tipColor, ps, cols, rows);
      }
    }
  }
}

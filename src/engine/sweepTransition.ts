import { clamp, hash2D } from './math.ts';

export interface SweepTransitionPalette {
  /** 4 opaque core shades cycled via horizontal wind-streak turbulence to avoid a flat wall. */
  readonly coreShades: readonly [string, string, string, string];
  /** RGB triplet (e.g. "248, 252, 255") for soft inner mist shoulders. */
  readonly mistRgb: string;
  /** RGB triplet (e.g. "219, 236, 252") for outer powdery gusts & trailing flurries. */
  readonly outerRgb: string;
  /** Streak colors for fast kinetic wind-whipped pixel particles. */
  readonly streakBright: string;
  readonly streakIce: string;
  readonly streakSoft: string;
}

/** Cozy 90s winter pixel-art blizzard palette (reusable across Christmas & Winter forks). */
export const BLIZZARD_SWEEP_PALETTE: SweepTransitionPalette = {
  coreShades: ['#ffffff', '#f8fbfe', '#eff6fc', '#e7f1fa'],
  mistRgb: '245, 250, 255',
  outerRgb: '219, 236, 252',
  streakBright: '#ffffff',
  streakIce: '#e0f2fe',
  streakSoft: 'rgba(241, 248, 255, 0.72)',
};

const ALPHA_STEPS = 20;
const ALPHA_STRIDE = ALPHA_STEPS + 1;

interface SweepLut {
  readonly mistLut: readonly string[];
  readonly outerLut: readonly string[];
}

function buildSweepLut(palette: SweepTransitionPalette): SweepLut {
  const mistLut = Array.from(
    { length: ALPHA_STRIDE },
    (_, step) => `rgba(${palette.mistRgb}, ${(step / ALPHA_STEPS).toFixed(3)})`,
  );
  const outerLut = Array.from(
    { length: ALPHA_STRIDE },
    (_, step) => `rgba(${palette.outerRgb}, ${(step / ALPHA_STEPS).toFixed(3)})`,
  );
  return { mistLut, outerLut };
}

interface GustStreak {
  /** Offset in columns relative to the moving squall front center. */
  relCol: number;
  row: number;
  speed: number;
  vy: number;
  length: 1 | 2 | 3;
  tone: 0 | 1 | 2;
}

/**
 * Season-agnostic 1:1 pixel-art sweeping storm/gust transition for seamless scene resets.
 *
 * How it works:
 * 1. Captures the outgoing scene onto a reusable offscreen snapshot canvas (zero GPU readback).
 * 2. Swaps immediately to the freshly regenerated incoming scene so new aurora, stars, cabin,
 *    and falling particles are already alive as they emerge behind the passing gust.
 * 3. Clips the outgoing snapshot cleanly along the undulating diagonal squall center spine
 *    (strictly hidden inside the 100%-opaque whiteout core) and draws a multi-layered,
 *    color-batched pixel blizzard wave with feathered powdery edges and rushing wind streaks.
 */
export class SceneSweepTransition {
  private pixelSize: number;
  private readonly palette: SweepTransitionPalette;
  private readonly lut: SweepLut;

  private active = false;
  private pendingSnapshot = false;
  private pendingFramesWaited = 0;
  private direction: -1 | 1 = 1;

  private frame = 0;
  private totalFrames = 165;
  private animPhase = 0;

  private cols = 0;
  private rows = 0;
  private canvasWidth = 0;
  private canvasHeight = 0;

  // Derived per-sweep geometry (computed on start for current viewport)
  private coreHalfCols = 18;
  private leadFeatherCols = 28;
  private trailFeatherCols = 36;
  private slantCols = 14;
  private startCenterCol = 0;
  private endCenterCol = 0;

  // Reusable per-row front center array & color-batched render buckets (zero per-frame GC)
  private frontCols = new Float32Array(0);
  private readonly coreBuckets: number[][] = [[], [], [], []];
  private readonly mistBuckets: number[][] = Array.from({ length: ALPHA_STRIDE }, () => []);
  private readonly outerBuckets: number[][] = Array.from({ length: ALPHA_STRIDE }, () => []);
  private readonly mistUsed: number[] = [];
  private readonly outerUsed: number[] = [];
  private readonly streaks: GustStreak[] = [];

  private oldFrameCanvas: HTMLCanvasElement | null = null;
  private oldFrameCtx: CanvasRenderingContext2D | null = null;
  private hasSnapshot = false;

  constructor(pixelSize: number, palette: SweepTransitionPalette = BLIZZARD_SWEEP_PALETTE) {
    this.pixelSize = pixelSize;
    this.palette = palette;
    this.lut = buildSweepLut(palette);
  }

  public setPixelScale(pixelSize: number): void {
    this.pixelSize = pixelSize;
  }

  public isActive(): boolean {
    return this.active || this.pendingSnapshot;
  }

  public isPendingSnapshot(): boolean {
    return this.pendingSnapshot;
  }

  /** Normalized transition progress in [0, 1] while active, or 0 when idle. */
  public getProgress(): number {
    if (!this.active || this.totalFrames <= 0) return 0;
    return clamp(this.frame / this.totalFrames, 0, 1);
  }

  /**
   * Gentle temporary downwind boost (cols/frame) while the blizzard sweeps across,
   * so newly emerging falling snow & smoke smoothly settle back to calm as it departs.
   */
  public getWindBoost(): number {
    if (!this.active) return 0;
    const p = this.getProgress();
    const bell = Math.sin(p * Math.PI);
    return this.direction * bell * bell * 0.72;
  }

  /**
   * Requests a smooth sweeping reset transition.
   * When `canCaptureSnapshot` is true (browser / WebView2), waits for the next `render()`
   * frame to capture the outgoing scene before swapping; in headless environments, starts immediately.
   */
  public begin(
    cols: number,
    rows: number,
    canvasWidth: number,
    canvasHeight: number,
    direction: -1 | 0 | 1,
    canCaptureSnapshot: boolean,
  ): boolean {
    if (this.active || this.pendingSnapshot) return false;
    if (cols < 8 || rows < 8) return false;

    this.cols = cols;
    this.rows = rows;
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;
    this.direction = direction < 0 ? -1 : 1;

    this.configureGeometry(cols, rows);
    this.hasSnapshot = false;

    if (canCaptureSnapshot && typeof document !== 'undefined') {
      this.pendingSnapshot = true;
      this.pendingFramesWaited = 0;
      return true;
    }

    this.activateSweep();
    return true;
  }

  /**
   * Called from `render()` when `isPendingSnapshot()` is true:
   * renders the outgoing scene into the offscreen snapshot canvas, invokes `onSwapScene()`
   * to regenerate the fresh incoming scene, and begins the sweep seamlessly on frame 0.
   */
  public captureSnapshotAndSwap(
    renderOutgoingScene: (snapshotCtx: CanvasRenderingContext2D) => void,
    onSwapScene: () => void,
  ): void {
    if (!this.pendingSnapshot) return;

    const snapCtx = this.ensureSnapshotContext(this.canvasWidth, this.canvasHeight);
    if (snapCtx) {
      snapCtx.imageSmoothingEnabled = false;
      renderOutgoingScene(snapCtx);
      this.hasSnapshot = true;
    } else {
      this.hasSnapshot = false;
    }

    this.pendingSnapshot = false;
    onSwapScene();
    this.activateSweep();
  }

  /**
   * Advances the transition by one 60Hz fixed step.
   * If a snapshot was requested in a headless loop where `render()` isn't invoked,
   * falls back safely after a few ticks and calls `onFallbackSwapScene()`.
   */
  public step(onFallbackSwapScene?: () => void): void {
    if (this.pendingSnapshot) {
      this.pendingFramesWaited++;
      if (this.pendingFramesWaited >= 4) {
        this.pendingSnapshot = false;
        this.hasSnapshot = false;
        onFallbackSwapScene?.();
        this.activateSweep();
      }
      return;
    }

    if (!this.active) return;

    this.frame++;
    this.animPhase += 0.085;

    // Advance fast kinetic wind-whipped snow streaks inside the blizzard band
    const minRel = -(this.coreHalfCols + this.trailFeatherCols);
    const maxRel = this.coreHalfCols + this.leadFeatherCols;
    const spanRel = Math.max(8, maxRel - minRel);

    for (let i = 0; i < this.streaks.length; i++) {
      const s = this.streaks[i]!;
      s.relCol += s.speed;
      s.row += s.vy;

      if (s.relCol > maxRel) {
        s.relCol -= spanRel;
        s.row = Math.random() * this.rows;
      } else if (s.relCol < minRel) {
        s.relCol += spanRel;
        s.row = Math.random() * this.rows;
      }
      if (s.row >= this.rows) s.row -= this.rows;
      else if (s.row < 0) s.row += this.rows;
    }

    if (this.frame >= this.totalFrames) {
      this.cancel();
    }
  }

  /** Cancels any active or pending sweep cleanly (e.g. on resize or manual reset). */
  public cancel(): void {
    this.active = false;
    this.pendingSnapshot = false;
    this.pendingFramesWaited = 0;
    this.hasSnapshot = false;
    this.frame = 0;
    this.streaks.length = 0;
  }

  /**
   * Renders the clipped outgoing scene ahead of the squall center and the multi-layered
   * 1:1 pixel-art soft blizzard curtain + kinetic streaks directly on top of the live incoming scene.
   */
  public renderOverlay(ctx: CanvasRenderingContext2D): void {
    if (!this.active || this.cols <= 0 || this.rows <= 0) return;

    const cols = this.cols;
    const rows = this.rows;
    const ps = this.pixelSize;
    const dir = this.direction;

    const rawT = clamp(this.frame / Math.max(1, this.totalFrames), 0, 1);
    const smoothT = rawT * rawT * (3 - 2 * rawT);
    // Blend linear + smoothstep so the gust eases gently at screen entry/exit while sweeping steadily
    const easedT = rawT * 0.65 + smoothT * 0.35;
    const centerCol = this.startCenterCol + (this.endCenterCol - this.startCenterCol) * easedT;

    if (this.frontCols.length < rows) {
      this.frontCols = new Float32Array(rows);
    }

    const invMaxRow = 1 / Math.max(1, rows - 1);
    const phase = this.animPhase;
    for (let r = 0; r < rows; r++) {
      const v = r * invMaxRow;
      const slant = dir * (0.5 - v) * this.slantCols;
      const billow =
        Math.sin(r * 0.11 + phase * 1.15) * 3.6 +
        Math.cos(r * 0.23 - phase * 0.85) * 2.1 +
        Math.sin(r * 0.41 + phase * 1.75) * 0.9;
      this.frontCols[r] = centerCol + slant + billow;
    }

    // 1. Draw the captured outgoing scene strictly AHEAD of the blizzard center spine
    //    (seam sits completely buried inside the 100%-opaque whiteout core!)
    if (this.hasSnapshot && this.oldFrameCanvas && typeof ctx.clip === 'function') {
      ctx.save();
      ctx.beginPath();
      if (dir > 0) {
        // Sweeping left -> right: outgoing scene remains to the RIGHT of frontCols[r]
        ctx.moveTo(this.canvasWidth, 0);
        for (let r = 0; r < rows; r++) {
          const x = Math.round(this.frontCols[r]!) * ps;
          const nextY = r === rows - 1 ? this.canvasHeight : (r + 1) * ps;
          ctx.lineTo(x, r * ps);
          ctx.lineTo(x, nextY);
        }
        ctx.lineTo(this.canvasWidth, this.canvasHeight);
      } else {
        // Sweeping right -> left: outgoing scene remains to the LEFT of frontCols[r]
        ctx.moveTo(0, 0);
        for (let r = 0; r < rows; r++) {
          const x = Math.round(this.frontCols[r]!) * ps;
          const nextY = r === rows - 1 ? this.canvasHeight : (r + 1) * ps;
          ctx.lineTo(x, r * ps);
          ctx.lineTo(x, nextY);
        }
        ctx.lineTo(0, this.canvasHeight);
      }
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(this.oldFrameCanvas, 0, 0);
      ctx.restore();
    }

    // 2. Rasterize the billowing pixel-art blizzard cloud into color-batched buckets
    const coreHalf = this.coreHalfCols;
    const leadFeather = this.leadFeatherCols;
    const trailFeather = this.trailFeatherCols;
    const maxLead = coreHalf + leadFeather;
    const maxTrail = coreHalf + trailFeather;
    const windScroll = Math.floor(phase * 11) * dir;

    const coreBuckets = this.coreBuckets;
    const mistBuckets = this.mistBuckets;
    const outerBuckets = this.outerBuckets;
    const mistUsed = this.mistUsed;
    const outerUsed = this.outerUsed;

    for (let r = 0; r < rows; r++) {
      const fCol = this.frontCols[r]!;
      const minC = Math.max(0, Math.floor(dir > 0 ? fCol - maxTrail : fCol - maxLead));
      const maxC = Math.min(cols - 1, Math.ceil(dir > 0 ? fCol + maxLead : fCol + maxTrail));
      if (minC > maxC) continue;

      const rowOffset = r * cols;
      const rowRibbonWave = Math.sin(r * 0.29 - phase * 2.3) * 0.12;

      for (let c = minC; c <= maxC; c++) {
        const signedDist = (c - fCol) * dir;
        const absDist = Math.abs(signedDist);

        // Animated powdery streak noise scrolled downwind so snow visibly rushes through the cloud
        const scrolledC = c - windScroll;
        const grain = hash2D(r, scrolledC, 127.1, 311.7);
        const streakGrain = hash2D(r, scrolledC >> 1, 269.5, 183.3);
        const localCoreHalf = Math.max(
          3,
          coreHalf + Math.sin(r * 0.21 + phase * 1.55) * 2.4 + (streakGrain - 0.5) * 2.4,
        );

        if (absDist <= localCoreHalf) {
          // 100%-opaque whiteout core hiding the transition seam completely
          const shadeVal = streakGrain * 0.72 + grain * 0.28 + rowRibbonWave;
          const shadeIdx = shadeVal > 0.76 ? 0 : shadeVal > 0.44 ? 1 : shadeVal > 0.18 ? 2 : 3;
          coreBuckets[shadeIdx]!.push(rowOffset + c);
          continue;
        }

        const isLeading = signedDist > 0;
        const featherSpan = isLeading ? leadFeather : trailFeather;
        const distPastCore = absDist - localCoreHalf;
        if (distPastCore >= featherSpan) continue;

        const u = distPastCore / featherSpan; // 0 right outside core -> 1 outer edge
        // Soft curved density profile with wind-streaked feathery billows
        const baseDensity = Math.pow(1 - u, 1.55);
        const wispNoise = (streakGrain - 0.5) * 0.34 + (grain - 0.5) * 0.24 + rowRibbonWave;
        const density = baseDensity + wispNoise * (0.4 + 0.6 * (1 - u));

        if (density <= 0.04) continue;

        // Outer feathery edge dissolves into powdery dithered pixels & wispy streamers
        if (u > 0.42 && grain > baseDensity * 1.45 + 0.14) {
          continue;
        }

        const alphaStep = clamp(Math.round(density * ALPHA_STEPS), 1, ALPHA_STEPS);
        const key = rowOffset + c;

        // Inner mist stays crisp bright white-frost; outer trailing/leading wisps tint gently icy
        if (u < 0.45 && streakGrain > 0.32) {
          const bucket = mistBuckets[alphaStep]!;
          if (bucket.length === 0) mistUsed.push(alphaStep);
          bucket.push(key);
        } else {
          const bucket = outerBuckets[alphaStep]!;
          if (bucket.length === 0) outerUsed.push(alphaStep);
          bucket.push(key);
        }
      }
    }

    // Flush opaque whiteout core (at most 4 fillStyle switches)
    for (let s = 0; s < 4; s++) {
      const bucket = coreBuckets[s]!;
      if (bucket.length === 0) continue;
      ctx.fillStyle = this.palette.coreShades[s]!;
      for (let i = 0; i < bucket.length; i++) {
        const key = bucket[i]!;
        const c = key % cols;
        const r = (key - c) / cols;
        ctx.fillRect(c * ps, r * ps, ps, ps);
      }
      bucket.length = 0;
    }

    // Flush inner mist buckets
    for (let u = 0; u < mistUsed.length; u++) {
      const step = mistUsed[u]!;
      const bucket = mistBuckets[step]!;
      ctx.fillStyle = this.lut.mistLut[step]!;
      for (let i = 0; i < bucket.length; i++) {
        const key = bucket[i]!;
        const c = key % cols;
        const r = (key - c) / cols;
        ctx.fillRect(c * ps, r * ps, ps, ps);
      }
      bucket.length = 0;
    }
    mistUsed.length = 0;

    // Flush outer powdery frost buckets
    for (let u = 0; u < outerUsed.length; u++) {
      const step = outerUsed[u]!;
      const bucket = outerBuckets[step]!;
      ctx.fillStyle = this.lut.outerLut[step]!;
      for (let i = 0; i < bucket.length; i++) {
        const key = bucket[i]!;
        const c = key % cols;
        const r = (key - c) / cols;
        ctx.fillRect(c * ps, r * ps, ps, ps);
      }
      bucket.length = 0;
    }
    outerUsed.length = 0;

    // 3. Draw fast wind-whipped pixel snow streaks batched across 3 tones
    const streakColors: readonly [string, string, string] = [
      this.palette.streakBright,
      this.palette.streakIce,
      this.palette.streakSoft,
    ];
    for (let tone = 0; tone < 3; tone++) {
      ctx.fillStyle = streakColors[tone]!;
      for (let i = 0; i < this.streaks.length; i++) {
        const s = this.streaks[i]!;
        if (s.tone !== tone) continue;
        const gr = clamp(Math.floor(s.row), 0, rows - 1);
        const gc = Math.round(this.frontCols[gr]! + s.relCol * dir);
        if (gc + s.length <= 0 || gc >= cols) continue;
        const drawC = Math.max(0, gc);
        const drawW = Math.min(cols - drawC, gc + s.length - drawC);
        if (drawW > 0) {
          ctx.fillRect(drawC * ps, gr * ps, drawW * ps, ps);
        }
      }
    }
  }

  private configureGeometry(cols: number, rows: number): void {
    // Scale band width & sweep duration cleanly from miniature preview panes up to 4K / dual-1080p
    this.coreHalfCols = clamp(Math.round(cols * 0.085), 5, 36);
    this.leadFeatherCols = clamp(Math.round(cols * 0.14), 7, 58);
    this.trailFeatherCols = clamp(Math.round(cols * 0.18), 9, 74);
    this.slantCols = clamp(Math.round(rows * 0.13), 4, 22);
    this.totalFrames = clamp(Math.round(135 + cols * 0.11), 145, 215);

    const enterPad = this.coreHalfCols + this.leadFeatherCols + this.slantCols + 8;
    const exitPad = this.coreHalfCols + this.trailFeatherCols + this.slantCols + 8;

    if (this.direction > 0) {
      this.startCenterCol = -enterPad;
      this.endCenterCol = cols + exitPad;
    } else {
      this.startCenterCol = cols + enterPad;
      this.endCenterCol = -exitPad;
    }
  }

  private activateSweep(): void {
    this.active = true;
    this.frame = 0;
    this.animPhase = Math.random() * 100;
    this.streaks.length = 0;

    const minRel = -(this.coreHalfCols + this.trailFeatherCols);
    const maxRel = this.coreHalfCols + this.leadFeatherCols;
    const count = clamp(Math.round(this.cols * 0.45), 40, 200);

    for (let i = 0; i < count; i++) {
      const lengthRoll = Math.random();
      const length: 1 | 2 | 3 = lengthRoll > 0.78 ? 3 : lengthRoll > 0.35 ? 2 : 1;
      const toneRoll = Math.random();
      const tone: 0 | 1 | 2 = toneRoll < 0.48 ? 0 : toneRoll < 0.78 ? 1 : 2;
      this.streaks.push({
        relCol: minRel + Math.random() * (maxRel - minRel),
        row: Math.random() * this.rows,
        speed: 0.95 + Math.random() * 1.45,
        vy: 0.05 + Math.random() * 0.18,
        length,
        tone,
      });
    }
  }

  private ensureSnapshotContext(width: number, height: number): CanvasRenderingContext2D | null {
    if (typeof document === 'undefined' || width <= 0 || height <= 0) return null;
    if (!this.oldFrameCanvas) {
      this.oldFrameCanvas = document.createElement('canvas');
      this.oldFrameCtx = this.oldFrameCanvas.getContext('2d', { alpha: false });
    }
    if (this.oldFrameCanvas.width !== width || this.oldFrameCanvas.height !== height) {
      this.oldFrameCanvas.width = width;
      this.oldFrameCanvas.height = height;
    }
    return this.oldFrameCtx;
  }
}

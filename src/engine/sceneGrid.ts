import type { ColorPalette, GroundInterval, SpriteMatrix } from './types.ts';

export interface StampSpriteOptions {
  /** Number of bottom rows where accumulation (snow/leaves) may pile up in front of the structure (default 0: full sprite stays visible). */
  snowyBaseRows?: number;
  /** Whether to clear any existing accumulation cells occupied by the sprite. */
  clearAccumulation?: boolean;
  /** When true, skips pixels that would overwrite an already-stamped structure pixel. */
  preserveExistingStructures?: boolean;
  /** Optional per-pixel hook for registering animated lights, windows, or eyes. */
  onPixel?: (ch: string, localR: number, localC: number, gridR: number, gridC: number) => void;
}

/**
 * Season-agnostic 2D pixel grid & off-screen SceneCache manager.
 *
 * Maintains:
 * - Static structures layer (trees, buildings, landed props)
 * - Accumulated particle layer (snowdrifts, leaf piles, petals)
 * - Upward-facing surface ledges (1-pixel dusting on roofs/branches)
 * - Foreground visibility mask (keeps upper structure details visible above ground drifts)
 * - O(1) column heightmap (`groundPileRow`), O(1) fill ratio (`totalAccumulatedPixels`),
 *   and O(1) reset-threshold coverage counter (`thresholdRowFilledCols`)
 * - Optional off-screen canvas cache drawn in a single `drawImage()` call per frame
 */
export class SceneGrid {
  public cols = 0;
  public rows = 0;
  public pixelSize: number;
  public readonly resetThresholdRow: number;

  public accumulation: (string | null)[][] = [];
  public structures: (string | null)[][] = [];
  public surfaceLedges: boolean[][] = [];
  public foregroundMask: boolean[][] = [];
  public occupiedIntervals: GroundInterval[] = [];

  private groundPileRow: Int16Array = new Int16Array(0);
  private minAccumulatedRow = 0;
  private totalAccumulatedPixels = 0;
  private thresholdRowFilledCols = 0;

  private readonly cacheCanvas: HTMLCanvasElement | null;
  private readonly cacheCtx: CanvasRenderingContext2D | null;

  constructor(pixelSize: number, resetThresholdRow = 4, enableOffscreenCache = true) {
    this.pixelSize = pixelSize;
    this.resetThresholdRow = resetThresholdRow;

    if (enableOffscreenCache && typeof document !== 'undefined') {
      this.cacheCanvas = document.createElement('canvas');
      this.cacheCtx = this.cacheCanvas.getContext('2d');
    } else {
      this.cacheCanvas = null;
      this.cacheCtx = null;
    }
  }

  public resize(
    cols: number,
    rows: number,
    canvasWidth?: number,
    canvasHeight?: number,
    nextPixelSize?: number,
  ): void {
    if (nextPixelSize !== undefined && nextPixelSize > 0) {
      this.pixelSize = nextPixelSize;
    }
    this.cols = Math.max(1, cols);
    this.rows = Math.max(1, rows);

    if (this.cacheCanvas) {
      this.cacheCanvas.width = canvasWidth ?? this.cols * this.pixelSize;
      this.cacheCanvas.height = canvasHeight ?? this.rows * this.pixelSize;
    }

    this.clearAll();
  }

  public clearAll(): void {
    this.clearAccumulation();
    this.structures = this.createGrid<string | null>(null);
    this.surfaceLedges = this.createGrid<boolean>(false);
    this.foregroundMask = this.createGrid<boolean>(false);
    this.occupiedIntervals = [];
    if (this.cacheCtx && this.cacheCanvas) {
      this.cacheCtx.clearRect(0, 0, this.cacheCanvas.width, this.cacheCanvas.height);
    }
  }

  public clearAccumulation(): void {
    this.accumulation = this.createGrid<string | null>(null);
    this.minAccumulatedRow = this.rows;
    this.totalAccumulatedPixels = 0;
    this.thresholdRowFilledCols = 0;
    this.groundPileRow = new Int16Array(this.cols);
    this.groundPileRow.fill(Math.max(0, this.rows - 1));
  }

  /** O(1) lower bound on the highest (smallest-index) row containing any accumulated particle. */
  public getMinAccumulatedRow(): number {
    return this.minAccumulatedRow;
  }

  public inBounds(r: number, c: number): boolean {
    return r >= 0 && r < this.rows && c >= 0 && c < this.cols;
  }

  public getAccumulation(r: number, c: number): string | null {
    if (!this.inBounds(r, c)) return null;
    return this.accumulation[r]?.[c] ?? null;
  }

  public getStructure(r: number, c: number): string | null {
    if (!this.inBounds(r, c)) return null;
    return this.structures[r]?.[c] ?? null;
  }

  public isForeground(r: number, c: number): boolean {
    if (!this.inBounds(r, c)) return false;
    return this.foregroundMask[r]?.[c] ?? false;
  }

  public isSurfaceLedge(r: number, c: number): boolean {
    if (!this.inBounds(r, c)) return false;
    return this.surfaceLedges[r]?.[c] ?? false;
  }

  /**
   * Sets or clears a settled accumulation pixel while keeping total pixel counts,
   * reset-row coverage, O(1) ground heightmap, and off-screen SceneCache in sync.
   */
  public setAccumulationCell(r: number, c: number, colorHex: string | null): void {
    if (!this.inBounds(r, c)) return;
    const rowArr = this.accumulation[r]!;
    const prev = rowArr[c] ?? null;
    if (prev === colorHex) return;

    if (prev === null && colorHex !== null) {
      this.totalAccumulatedPixels++;
      if (r < this.minAccumulatedRow) this.minAccumulatedRow = r;
      if (r === this.resetThresholdRow) this.thresholdRowFilledCols++;
    } else if (prev !== null && colorHex === null) {
      this.totalAccumulatedPixels = Math.max(0, this.totalAccumulatedPixels - 1);
      if (r === this.resetThresholdRow) {
        this.thresholdRowFilledCols = Math.max(0, this.thresholdRowFilledCols - 1);
      }
    }

    rowArr[c] = colorHex;

    // Maintain O(1) contiguous ground pile heightmap per column
    const minTrackRow = this.resetThresholdRow;
    if (colorHex !== null) {
      let top = this.groundPileRow[c] ?? this.rows - 1;
      while (top > minTrackRow && this.accumulation[top]?.[c] !== null) {
        top--;
      }
      this.groundPileRow[c] = top;
    } else if (r >= (this.groundPileRow[c] ?? this.rows - 1)) {
      let gr = this.rows - 1;
      while (gr > minTrackRow && this.accumulation[gr]?.[c] !== null) {
        gr--;
      }
      this.groundPileRow[c] = gr;
    }

    this.updateCacheCell(r, c);
  }

  /** Sets a structure pixel and optionally marks it as foreground-visible. */
  public setStructureCell(
    r: number,
    c: number,
    colorHex: string | null,
    isForeground?: boolean,
  ): void {
    if (!this.inBounds(r, c)) return;
    this.structures[r]![c] = colorHex;
    if (isForeground !== undefined) {
      this.foregroundMask[r]![c] = isForeground;
    }
    this.updateCacheCell(r, c);
  }

  /** Fast dirty update for animated structure pixels (twinkling baubles, windows, snowman eyes). */
  public updateStructureColor(r: number, c: number, colorHex: string): void {
    if (!this.inBounds(r, c)) return;
    const rowArr = this.structures[r]!;
    if (rowArr[c] === colorHex) return;
    rowArr[c] = colorHex;
    this.updateCacheCell(r, c);
  }

  /** Stamps an ASCII pixel sprite into the structure layer. */
  public stampSprite(
    sprite: SpriteMatrix,
    palette: ColorPalette,
    leftCol: number,
    topRow: number,
    options: StampSpriteOptions = {},
  ): void {
    const {
      snowyBaseRows = 0,
      clearAccumulation = false,
      preserveExistingStructures = false,
      onPixel,
    } = options;
    const clampedBaseRows = Math.max(0, snowyBaseRows);

    const height = sprite.length;
    const width = sprite[0]?.length ?? 0;

    for (let r = 0; r < height; r++) {
      const rowStr = sprite[r];
      if (!rowStr) continue;

      for (let c = 0; c < width; c++) {
        const ch = rowStr[c];
        if (!ch || ch === '.') continue;
        const color = palette[ch];
        if (!color) continue;

        const gr = topRow + r;
        const gc = leftCol + c;
        if (!this.inBounds(gr, gc)) continue;
        if (preserveExistingStructures && this.structures[gr]![gc] !== null) continue;

        this.structures[gr]![gc] = color;
        if (r < height - clampedBaseRows) {
          this.foregroundMask[gr]![gc] = true;
        }
        if (clearAccumulation) {
          this.setAccumulationCell(gr, gc, null);
        }
        // Always repaint the cache cell because structures[gr][gc] changed,
        // even when accumulation[gr][gc] was already null and setAccumulationCell returned early.
        this.updateCacheCell(gr, gc);

        if (onPixel) {
          onPixel(ch, r, c, gr, gc);
        }
      }
    }
  }

  /** Marks upward-facing structure edges that can catch a 1-pixel dusting of snow/leaves. */
  public refreshSurfaceLedges(
    minR = 1,
    maxR = this.rows - 1,
    minC = 0,
    maxC = this.cols - 1,
  ): void {
    const rStart = Math.max(1, minR);
    const rEnd = Math.min(this.rows - 1, maxR);
    const cStart = Math.max(0, minC);
    const cEnd = Math.min(this.cols - 1, maxC);

    for (let r = rStart; r <= rEnd; r++) {
      const curr = this.structures[r]!;
      const above = this.structures[r - 1]!;
      const ledges = this.surfaceLedges[r]!;
      for (let c = cStart; c <= cEnd; c++) {
        if (curr[c] !== null && above[c] === null) {
          ledges[c] = true;
        }
      }
    }
  }

  /** Returns true if cell (r, c) blocks falling particles as a solid surface. */
  public isSolidSurface(r: number, c: number, ignoreStructures = false): boolean {
    if (r >= this.rows) return true;
    if (r < 0 || c < 0 || c >= this.cols) return false;
    if (this.accumulation[r]![c] !== null) return true;
    return (
      !ignoreStructures &&
      this.surfaceLedges[r]![c] === true &&
      (r - 1 < 0 || this.accumulation[r - 1]![c] === null)
    );
  }

  /** O(1) fraction of grid cells currently filled with accumulated particles. */
  public getFillRatio(): number {
    const totalCells = this.rows * this.cols;
    if (totalCells <= 0) return 0;
    return this.totalAccumulatedPixels / totalCells;
  }

  /** O(1) check whether accumulation reached full-reset coverage at `resetThresholdRow`. */
  public isResetThresholdReached(coverageRatio: number): boolean {
    if (this.rows <= this.resetThresholdRow || this.cols <= 0) return false;
    return this.thresholdRowFilledCols >= this.cols * coverageRatio;
  }

  /** O(1) average ground accumulation surface row around `centerCol`. */
  public getSurfaceRowAt(centerCol: number, radius = 5): number {
    if (this.cols <= 0) return Math.max(0, this.rows - 1);
    const clamped = Math.max(2, Math.min(this.cols - 3, Math.round(centerCol)));
    let totalRow = 0;
    let count = 0;

    for (let dc = -radius; dc <= radius; dc++) {
      const c = clamped + dc;
      if (c >= 0 && c < this.cols) {
        totalRow += this.groundPileRow[c] ?? this.rows - 1;
        count++;
      }
    }

    return count > 0 ? Math.round(totalRow / count) : Math.max(0, this.rows - 1);
  }

  /** Finds the highest (smallest row index) structure pixel within [minCol, maxCol]. */
  public getHighestStructureRowInSpan(minCol: number, maxCol: number): number {
    let highestRow = Infinity;
    const startC = Math.max(0, minCol);
    const endC = Math.min(this.cols - 1, maxCol);

    for (let c = startC; c <= endC; c++) {
      for (let r = 0; r < this.rows; r++) {
        if (this.structures[r]![c] !== null) {
          if (r < highestRow) highestRow = r;
          break;
        }
      }
    }

    return highestRow;
  }

  /** Measures average ground accumulation row across open columns between ground structures. */
  public getAmbientGroundLineRow(): number {
    let totalRow = 0;
    let openSamples = 0;

    for (let c = 2; c < this.cols - 2; c += 2) {
      const isOccupied = this.occupiedIntervals.some((iv) => c >= iv.start && c <= iv.end);
      if (isOccupied) continue;
      totalRow += this.groundPileRow[c] ?? this.rows - 1;
      openSamples++;
    }

    if (openSamples === 0) {
      return this.rows - 1 - Math.floor(this.getFillRatio() * this.rows);
    }

    return Math.round(totalRow / openSamples);
  }

  /** Rebuilds the entire off-screen SceneCache canvas (only needed on init/reset). */
  public rebuildCache(): void {
    if (!this.cacheCtx || !this.cacheCanvas) return;
    this.cacheCtx.clearRect(0, 0, this.cacheCanvas.width, this.cacheCanvas.height);

    let lastColor = '';
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const color = this.resolveCellRenderColor(r, c);
        if (color !== null) {
          if (color !== lastColor) {
            this.cacheCtx.fillStyle = color;
            lastColor = color;
          }
          this.cacheCtx.fillRect(
            c * this.pixelSize,
            r * this.pixelSize,
            this.pixelSize,
            this.pixelSize,
          );
        }
      }
    }
  }

  /** Draws the entire cached structure + accumulation layer in a single drawImage call. */
  public drawCacheTo(ctx: CanvasRenderingContext2D): void {
    if (this.cacheCanvas && this.cacheCanvas.width > 0 && this.cacheCanvas.height > 0) {
      ctx.drawImage(this.cacheCanvas, 0, 0);
      return;
    }

    // Headless fallback if cache is disabled
    let lastColor = '';
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const color = this.resolveCellRenderColor(r, c);
        if (color !== null) {
          if (color !== lastColor) {
            ctx.fillStyle = color;
            lastColor = color;
          }
          ctx.fillRect(c * this.pixelSize, r * this.pixelSize, this.pixelSize, this.pixelSize);
        }
      }
    }
  }

  /**
   * Re-draws visible village & tree structure pixels (plus 1-pixel snow dustings sitting directly
   * on foreground roofs/branches) inside `[minC..maxC, minR..maxR]` so ground wildlife like the
   * Red Fox and Woodland Stag walk seamlessly behind the village & trees while staying cleanly
   * visible on top of open snowdrifts.
   */
  public drawStructuresOverRect(
    ctx: CanvasRenderingContext2D,
    minC: number,
    minR: number,
    maxC: number,
    maxR: number,
  ): void {
    const cStart = Math.max(0, Math.floor(minC));
    const cEnd = Math.min(this.cols - 1, Math.ceil(maxC));
    const rStart = Math.max(0, Math.floor(minR));
    const rEnd = Math.min(this.rows - 1, Math.ceil(maxR));
    if (cStart > cEnd || rStart > rEnd) return;

    const ps = this.pixelSize;
    let lastColor = '';

    for (let r = rStart; r <= rEnd; r++) {
      const structRow = this.structures[r]!;
      const accRow = this.accumulation[r]!;
      const fgRow = this.foregroundMask[r]!;
      const aboveAccRow = r > 0 ? this.accumulation[r - 1]! : null;
      const belowStructRow = r + 1 < this.rows ? this.structures[r + 1]! : null;
      const belowFgRow = r + 1 < this.rows ? this.foregroundMask[r + 1]! : null;

      for (let c = cStart; c <= cEnd; c++) {
        let color: string | null = null;
        const sColor = structRow[c] ?? null;
        const aColor = accRow[c] ?? null;

        if (sColor !== null) {
          // Village/tree structure pixel (or snow hugging its bottom snowyBaseRows)
          color = aColor !== null && fgRow[c] !== true ? aColor : sColor;
        } else if (
          aColor !== null &&
          (aboveAccRow === null || aboveAccRow[c] === null) &&
          belowStructRow !== null &&
          belowFgRow !== null &&
          belowStructRow[c] !== null &&
          belowFgRow[c] === true
        ) {
          // 1-pixel snow dusting perched directly atop an exposed foreground roof or tree branch
          color = aColor;
        }

        if (color !== null) {
          if (color !== lastColor) {
            ctx.fillStyle = color;
            lastColor = color;
          }
          ctx.fillRect(c * ps, r * ps, ps, ps);
        }
      }
    }
  }

  public resolveCellRenderColor(r: number, c: number): string | null {
    const accColor = this.accumulation[r]?.[c] ?? null;
    if (accColor !== null && !this.foregroundMask[r]?.[c]) {
      return accColor;
    }
    return this.structures[r]?.[c] ?? null;
  }

  private updateCacheCell(r: number, c: number): void {
    if (!this.cacheCtx) return;
    const color = this.resolveCellRenderColor(r, c);
    if (color !== null) {
      this.cacheCtx.fillStyle = color;
      this.cacheCtx.fillRect(
        c * this.pixelSize,
        r * this.pixelSize,
        this.pixelSize,
        this.pixelSize,
      );
    } else {
      this.cacheCtx.clearRect(
        c * this.pixelSize,
        r * this.pixelSize,
        this.pixelSize,
        this.pixelSize,
      );
    }
  }

  private createGrid<T>(defaultValue: T): T[][] {
    return Array.from({ length: this.rows }, () => new Array<T>(this.cols).fill(defaultValue));
  }
}

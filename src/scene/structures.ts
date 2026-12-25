import {
  pickWeightedZone,
  type DisplayLayout,
  type DisplayZone,
} from '../engine/displayLayout.ts';
import { randomChoice, randomInt, shuffledCopy } from '../engine/math.ts';
import type { SceneGrid } from '../engine/sceneGrid.ts';
import { drawGridPixel } from '../engine/spriteBaker.ts';
import type { Footprint, GridCoord } from '../engine/types.ts';
import type { EffectiveWindState } from '../engine/weather.ts';
import { SCENE_TUNING, type ChristmasUserSettings } from './config.ts';
import {
  CABIN_COLORS,
  CABIN_SPRITE,
  SNOWMAN_COLORS,
  SNOWMAN_SPRITE,
  TREE_FOLIAGE_SHADES,
  TREE_ORNAMENT_STYLES,
  TREE_TEMPLATES,
  type OrnamentStyle,
  type TreeTemplate,
} from './sprites.ts';

interface TwinklingBauble extends OrnamentStyle {
  r: number;
  c: number;
  phase: number;
  speed: number;
  lastColor: string;
}

interface CabinWindowPixel {
  r: number;
  c: number;
  groupPhase: number;
  pixelOffset: number;
  speed: number;
  lastColor: string;
}

interface CabinDoorState {
  originCol: number;
  originRow: number;
  phase: 'closed' | 'opening' | 'open' | 'closing';
  timer: number;
}

interface SnowmanActor {
  leftEye: GridCoord;
  rightEye: GridCoord;
  neckRow: number;
  leftShoulderCol: number;
  rightShoulderCol: number;
  scarfPhase: number;
  winking: boolean;
  winkSide: 'left' | 'right';
  timer: number;
}

const SMOKE_ALPHA_STEPS = 24;
const SMOKE_STRIDE = SMOKE_ALPHA_STEPS + 1;
const SMOKE_RGBA_LUT: readonly string[] = [
  ...Array.from(
    { length: SMOKE_STRIDE },
    (_, step) => `rgba(226, 232, 240, ${(step / SMOKE_ALPHA_STEPS).toFixed(3)})`,
  ),
  ...Array.from(
    { length: SMOKE_STRIDE },
    (_, step) => `rgba(216, 180, 254, ${(step / SMOKE_ALPHA_STEPS).toFixed(3)})`,
  ),
];

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  isLavender: boolean;
  phase: number;
}

/**
 * Generates and animates all ground structures for the Christmas village:
 * - 1 Cozy Log Cabin with hearth-flickering windows & continuous rising chimney smoke
 * - 1 Guaranteed Winking Snowman per screen zone
 * - Procedural Christmas Trees (12 silhouettes, twinkling baubles, 5-pixel star toppers)
 *
 * Uses dirty-only SceneCache cell updates so static scenes cost near-zero CPU at 4K.
 */
export class GroundStructureSystem {
  private pixelSize: number;

  private twinklingBaubles: TwinklingBauble[] = [];
  private cabinWindowPixels: CabinWindowPixel[] = [];
  private cabinDoor: CabinDoorState | null = null;
  private snowmen: SnowmanActor[] = [];
  private hearthMasterPhase = Math.random() * Math.PI * 2;

  private smokeOrigin: { col: number; row: number } | null = null;
  private smokePuffs: SmokePuff[] = [];
  private smokeSpawnTimer = 0;

  // Persistent buffer & color buckets reused each frame to eliminate smoke GC/string churn
  private readonly smokePixelBuffer = new Map<number, number>();
  private readonly smokeBuckets: number[][] = Array.from(
    { length: SMOKE_RGBA_LUT.length },
    () => [],
  );
  private readonly smokeUsedBuckets: number[] = [];

  constructor(pixelSize: number) {
    this.pixelSize = pixelSize;
  }

  public setPixelScale(pixelSize: number): void {
    this.pixelSize = pixelSize;
  }

  public generate(grid: SceneGrid, layout: DisplayLayout): void {
    this.twinklingBaubles = [];
    this.cabinWindowPixels = [];
    this.cabinDoor = null;
    this.snowmen = [];
    this.smokeOrigin = null;
    this.smokePuffs = [];
    this.smokeSpawnTimer = 0;

    const placedFootprints: Footprint[] = [];

    this.placeCabin(grid, layout, placedFootprints);

    const fittingTemplates = TREE_TEMPLATES.filter(
      (t) => t.trunkRows + t.foliageWidths.length + 4 <= grid.rows,
    );

    for (const zone of layout.zones) {
      // Scale tree+snowman count cleanly for narrow portrait vs 1080p vs ultrawide displays
      const scaledMin = Math.max(
        2,
        Math.round(SCENE_TUNING.trees.minPerScreen * zone.widthScale),
      );
      const scaledMax = Math.max(
        scaledMin,
        Math.round(SCENE_TUNING.trees.maxPerScreen * zone.widthScale),
      );
      const targetObjects = randomInt(scaledMin, scaledMax);
      const templateOrder = shuffledCopy(fittingTemplates);

      let placedOnZone = this.placeSnowman(grid, zone, placedFootprints) ? 1 : 0;
      if (fittingTemplates.length === 0) continue;

      let attempts = 0;

      while (placedOnZone < targetObjects && attempts < 240) {
        attempts++;
        const template =
          attempts <= templateOrder.length
            ? templateOrder[placedOnZone % templateOrder.length]!
            : randomChoice(fittingTemplates);

        const maxHalfW = Math.floor((Math.max(...template.foliageWidths) + 2) / 2);
        const minCol = zone.safeStartCol + maxHalfW + 1;
        const maxCol = zone.safeEndCol - maxHalfW - 2;
        if (maxCol <= minCol) break;

        const centerCol = randomInt(minCol, maxCol);
        const overlaps = placedFootprints.some(
          (t) => Math.abs(t.col - centerCol) < t.halfWidth + maxHalfW + 4,
        );
        if (overlaps) continue;

        placedFootprints.push({ col: centerCol, halfWidth: maxHalfW });
        grid.occupiedIntervals.push({
          start: centerCol - maxHalfW - 1,
          end: centerCol + maxHalfW + 1,
        });
        this.buildTree(grid, centerCol, template);
        placedOnZone++;
      }
    }

    grid.refreshSurfaceLedges();
  }

  public isCabinDoorOpen(): boolean {
    return this.cabinDoor !== null && this.cabinDoor.phase !== 'closed';
  }

  /** Immediately triggers the Cozy Cabin Door warm-light easter egg at any point in the scene. */
  public triggerCabinDoor(): string {
    if (!this.cabinDoor) return 'No cabin placed on current viewport';
    if (this.cabinDoor.phase !== 'closed') return 'Cabin door is already open';

    this.cabinDoor.phase = 'opening';
    this.cabinDoor.timer = 22;
    return 'Cabin door cracked open (hearth light!)';
  }

  /** Updates twinkling baubles, gentle deep-hearth cabin windows, cabin door, snowman winks, and smoke. */
  public step(
    grid: SceneGrid,
    twinkleTime: number,
    ambientAirPhase: number,
    settings: ChristmasUserSettings,
    effectiveWind: EffectiveWindState,
  ): void {
    // 1. Twinkling Christmas tree lights (dirty-only cache update)
    for (const b of this.twinklingBaubles) {
      const wave = Math.sin(twinkleTime * b.speed + b.phase);
      const nextColor =
        wave > 0.72 ? b.glow : wave > 0.28 ? b.bright : wave < -0.55 ? b.dim : b.base;
      if (nextColor !== b.lastColor) {
        b.lastColor = nextColor;
        grid.updateStructureColor(b.r, b.c, nextColor);
      }
    }

    // 2. Gentle deep-hearth yellow-tinted cabin window glow (calm, slow, warm — never blazing)
    const masterT = twinkleTime * 0.012 + this.hearthMasterPhase;
    const masterGlow =
      Math.sin(masterT) * 0.62 +
      Math.sin(masterT * 1.9 + 1.1) * 0.25 +
      Math.cos(masterT * 3.1 + 0.5) * 0.13;

    for (const wp of this.cabinWindowPixels) {
      const localT = twinkleTime * wp.speed + wp.groupPhase + wp.pixelOffset;
      const wave = masterGlow * 0.72 + Math.sin(localT) * 0.28;
      const nextColor =
        wave > 0.74
          ? '#fce8a6' // Rare quiet warm cream-yellow highlight
          : wave > 0.32
            ? '#f8df8c' // Gentle bright yellow swell
            : wave < -0.78
              ? '#d8b14a' // Brief subtle muted yellow-amber dip
              : wave < -0.36
                ? '#e6c25c' // Soft warm dip
                : '#f2d472'; // Cosy yellow-tinted steady base glow

      if (nextColor !== wp.lastColor) {
        wp.lastColor = nextColor;
        grid.updateStructureColor(wp.r, wp.c, nextColor);
      }
    }

    // 3. Cozy Cabin Door Easter Egg state machine (active throughout the entire scene)
    this.stepCabinDoor();

    // 4. Snowman periodic single-pixel eye wink
    for (const sm of this.snowmen) {
      if (--sm.timer <= 0) {
        sm.winking = !sm.winking;
        sm.winkSide = Math.random() < 0.7 ? 'right' : 'left';
        sm.timer = sm.winking ? randomInt(60, 85) : randomInt(420, 899);
      }
      const leftColor = sm.winking && sm.winkSide === 'left' ? SNOWMAN_COLORS.W : SNOWMAN_COLORS.C;
      const rightColor =
        sm.winking && sm.winkSide === 'right' ? SNOWMAN_COLORS.W : SNOWMAN_COLORS.C;
      grid.updateStructureColor(sm.leftEye.r, sm.leftEye.c, leftColor);
      grid.updateStructureColor(sm.rightEye.r, sm.rightEye.c, rightColor);
    }

    // 5. Rising chimney smoke puffs
    this.stepChimneySmoke(ambientAirPhase, settings, effectiveWind);
  }

  /** Renders dynamic foreground structure accents: cracked cabin door hearth spill & windy scarf flutter. */
  public renderStructureOverlays(
    ctx: CanvasRenderingContext2D,
    grid: SceneGrid,
    twinkleTime: number,
    effectiveWind: EffectiveWindState,
  ): void {
    this.renderCabinDoorOverlay(ctx, grid, twinkleTime);
    this.renderSnowmanScarfFlutter(ctx, grid, twinkleTime, effectiveWind);
  }

  public renderChimneySmoke(ctx: CanvasRenderingContext2D, cols: number, rows: number): void {
    if (!this.smokeOrigin || this.smokePuffs.length === 0) return;

    this.smokePixelBuffer.clear();
    const addSmoke = (c: number, r: number, isLavender: boolean, a: number): void => {
      if (c < 0 || c >= cols || r < 0 || r >= rows || a <= 0.02) return;
      const step = Math.min(SMOKE_ALPHA_STEPS, Math.max(1, Math.round(a * SMOKE_ALPHA_STEPS)));
      const key = r * cols + c;
      const prev = this.smokePixelBuffer.get(key) ?? 0;
      if (step > Math.abs(prev)) {
        this.smokePixelBuffer.set(key, isLavender ? step : -step);
      }
    };

    for (let i = 0; i < this.smokePuffs.length; i++) {
      const p = this.smokePuffs[i]!;
      const lifeRatio = p.age / p.maxAge;
      const baseAlpha = Math.min(1, p.age / 8) * Math.pow(1 - lifeRatio, 0.75) * 0.65;
      const gc = Math.round(p.x);
      const gr = Math.round(p.y);

      addSmoke(gc, gr, p.isLavender, baseAlpha);
      if (lifeRatio > 0.25) {
        const sideDir = Math.sin(p.phase + p.age * 0.06) >= 0 ? 1 : -1;
        addSmoke(gc + sideDir, gr, p.isLavender, baseAlpha * 0.75);
      }
      if (lifeRatio > 0.5) {
        addSmoke(gc, gr - 1, p.isLavender, baseAlpha * 0.6);
      }
    }

    for (const [key, signedStep] of this.smokePixelBuffer.entries()) {
      const step = Math.abs(signedStep);
      const bucketId = (signedStep > 0 ? SMOKE_STRIDE : 0) + step;
      const bucket = this.smokeBuckets[bucketId]!;
      if (bucket.length === 0) this.smokeUsedBuckets.push(bucketId);
      bucket.push(key);
    }

    const ps = this.pixelSize;
    for (let u = 0; u < this.smokeUsedBuckets.length; u++) {
      const bucketId = this.smokeUsedBuckets[u]!;
      const bucket = this.smokeBuckets[bucketId]!;
      ctx.fillStyle = SMOKE_RGBA_LUT[bucketId]!;
      for (let i = 0; i < bucket.length; i++) {
        const key = bucket[i]!;
        const c = key % cols;
        const r = (key - c) / cols;
        ctx.fillRect(c * ps, r * ps, ps, ps);
      }
      bucket.length = 0;
    }
    this.smokeUsedBuckets.length = 0;
  }

  private stepChimneySmoke(
    ambientAirPhase: number,
    settings: ChristmasUserSettings,
    effectiveWind: EffectiveWindState,
  ): void {
    if (!this.smokeOrigin) return;
    const cfg = SCENE_TUNING.smoke;

    if (--this.smokeSpawnTimer <= 0) {
      this.smokeSpawnTimer = cfg.spawnMinFrames + Math.floor(Math.random() * cfg.spawnRangeFrames);
      this.smokePuffs.push({
        x: this.smokeOrigin.col + (Math.random() - 0.5) * 0.4,
        y: this.smokeOrigin.row,
        vx: (Math.random() - 0.5) * 0.018,
        vy: -(0.065 + Math.random() * 0.03),
        age: 0,
        maxAge: cfg.maxAgeMin + Math.floor(Math.random() * cfg.maxAgeRange),
        isLavender: Math.random() < 0.55,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const absWind = Math.abs(effectiveWind.speedColsPerFrame);
    const directionalDrift =
      absWind > 0.01
        ? effectiveWind.direction * (0.03 + absWind * 0.095)
        : settings.windDirection !== 0
          ? settings.windDirection * 0.022
          : 0.014 * settings.windMultiplier;

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i]!;
      const breeze = Math.sin(ambientAirPhase + p.age * 0.045 + p.phase) * 0.028 + directionalDrift;
      p.x += p.vx + breeze;
      p.y += p.vy;
      p.age++;

      if (p.age >= p.maxAge || p.y < -2) {
        this.smokePuffs.splice(i, 1);
      }
    }
  }

  private placeCabin(
    grid: SceneGrid,
    layout: DisplayLayout,
    placedFootprints: Footprint[],
  ): void {
    const cabinW = CABIN_SPRITE[0]?.length ?? 0;
    const cabinH = CABIN_SPRITE.length;
    const halfW = Math.floor(cabinW / 2);

    // Prefer wider zones when available, falling back cleanly to any monitor zone that fits
    const wideZones = layout.zones.filter((z) => z.safeEndCol - z.safeStartCol >= cabinW + 8);
    const chosenZone =
      wideZones.length > 0
        ? wideZones[Math.floor(Math.random() * wideZones.length)]!
        : pickWeightedZone(layout);

    const minCol = chosenZone.safeStartCol + halfW + 1;
    const maxCol = chosenZone.safeEndCol - halfW - 2;

    if (maxCol <= minCol || grid.rows <= cabinH + 4) return;

    const centerCol = randomInt(minCol, maxCol);
    const leftCol = centerCol - halfW;
    const topRow = grid.rows - cabinH;

    this.smokeOrigin = { col: leftCol + 14.5, row: topRow - 1 };
    this.cabinDoor = {
      originCol: leftCol + 6,
      originRow: topRow + 10,
      phase: 'closed',
      timer: randomInt(1200, 2400), // ~20–40s until first gentle door crack
    };

    const windowRhythms = {
      attic: { phase: Math.random() * Math.PI * 2, speed: 0.011 + Math.random() * 0.005 },
      door: { phase: Math.random() * Math.PI * 2, speed: 0.012 + Math.random() * 0.005 },
      main: { phase: Math.random() * Math.PI * 2, speed: 0.013 + Math.random() * 0.006 },
    };

    grid.stampSprite(CABIN_SPRITE, CABIN_COLORS, leftCol, topRow, {
      snowyBaseRows: 2,
      onPixel: (ch, r, c, gr, gc) => {
        if (ch !== 'Y') return;
        const group =
          r <= 8 ? windowRhythms.attic : c <= 10 ? windowRhythms.door : windowRhythms.main;
        this.cabinWindowPixels.push({
          r: gr,
          c: gc,
          groupPhase: group.phase,
          pixelOffset: c * 0.04 + r * 0.06,
          speed: group.speed,
          lastColor: '#f2d472',
        });
        grid.updateStructureColor(gr, gc, '#f2d472');
      },
    });

    placedFootprints.push({ col: centerCol, halfWidth: halfW + 1 });
    grid.occupiedIntervals.push({ start: leftCol - 2, end: leftCol + cabinW + 1 });
  }

  private placeSnowman(
    grid: SceneGrid,
    zone: DisplayZone,
    placedFootprints: Footprint[],
  ): boolean {
    const smW = SNOWMAN_SPRITE[0]?.length ?? 0;
    const smH = SNOWMAN_SPRITE.length;
    const halfW = Math.floor(smW / 2);
    if (grid.rows <= smH + 2) return false;

    const minCol = Math.max(halfW + 1, zone.safeStartCol + halfW + 1);
    const maxCol = Math.min(grid.cols - halfW - 2, zone.safeEndCol - halfW - 2);
    if (maxCol < minCol) return false;

    const candidates: number[] = [];
    for (let c = minCol; c <= maxCol; c++) candidates.push(c);
    const shuffled = shuffledCopy(candidates);

    const chosenCol =
      shuffled.find(
        (c) => !placedFootprints.some((t) => Math.abs(t.col - c) < t.halfWidth + halfW + 4),
      ) ?? shuffled[0];

    if (chosenCol === undefined) return false;

    const leftCol = chosenCol - halfW;
    const topRow = grid.rows - smH;

    grid.stampSprite(SNOWMAN_SPRITE, SNOWMAN_COLORS, leftCol, topRow, { snowyBaseRows: 2 });

    this.snowmen.push({
      leftEye: { r: topRow + 5, c: leftCol + 6 },
      rightEye: { r: topRow + 5, c: leftCol + 10 },
      neckRow: topRow + 9,
      leftShoulderCol: leftCol + 3,
      rightShoulderCol: leftCol + 13,
      scarfPhase: Math.random() * Math.PI * 2,
      winking: false,
      winkSide: 'right',
      timer: randomInt(360, 840),
    });

    placedFootprints.push({ col: chosenCol, halfWidth: halfW + 1 });
    grid.occupiedIntervals.push({ start: leftCol - 2, end: leftCol + smW + 1 });
    return true;
  }

  private buildTree(grid: SceneGrid, centerCol: number, baseTemplate: TreeTemplate): void {
    const foliageWidths = [...baseTemplate.foliageWidths];
    if (
      foliageWidths.length > 8 &&
      baseTemplate.trunkRows + foliageWidths.length + 5 <= grid.rows &&
      Math.random() < 0.35
    ) {
      const lastW = foliageWidths[foliageWidths.length - 1] ?? 15;
      foliageWidths.push(Math.min(17, lastW + 2));
    }

    const groundRow = grid.rows - 1;
    const baseSnowRows = Math.min(3, Math.max(2, baseTemplate.trunkRows + 1));
    const visibleThresholdRow = groundRow - baseSnowRows;
    let currentRow = groundRow;

    // 1. Trunk
    const trunkHalf = Math.floor((baseTemplate.trunkWidth || 3) / 2);
    for (let t = 0; t < baseTemplate.trunkRows && currentRow >= 0; t++, currentRow--) {
      for (let dx = -trunkHalf; dx <= trunkHalf; dx++) {
        grid.setStructureCell(
          currentRow,
          centerCol + dx,
          '#633714',
          currentRow <= visibleThresholdRow,
        );
      }
    }

    // 2. Tiered Evergreen Foliage
    const treeGreen = randomChoice(TREE_FOLIAGE_SHADES);
    const foliageCoords: GridCoord[] = [];
    for (let i = foliageWidths.length - 1; i >= 0 && currentRow >= 0; i--, currentRow--) {
      const half = Math.floor((foliageWidths[i] ?? 1) / 2);
      for (let dx = -half; dx <= half; dx++) {
        const c = centerCol + dx;
        const isFg = currentRow <= visibleThresholdRow;
        grid.setStructureCell(currentRow, c, treeGreen, isFg);
        if (Math.abs(dx) < half && i > 0 && isFg && grid.inBounds(currentRow, c)) {
          foliageCoords.push({ r: currentRow, c });
        }
      }
    }

    // 3. Ornaments & Twinkling Lights
    const { minBaubleDensity, maxBaubleDensity, twinkleFraction } = SCENE_TUNING.trees;
    const baubleDensity = minBaubleDensity + Math.random() * (maxBaubleDensity - minBaubleDensity);
    const targetOrnaments = Math.max(2, Math.round(foliageCoords.length * baubleDensity));
    const colorOffset = Math.floor(Math.random() * TREE_ORNAMENT_STYLES.length);
    const placedBaubles: { r: number; c: number; style: OrnamentStyle }[] = [];

    for (const cell of shuffledCopy(foliageCoords)) {
      if (placedBaubles.length >= targetOrnaments) break;
      const tooClose = placedBaubles.some(
        (o) => Math.abs(o.r - cell.r) + Math.abs(o.c - cell.c) <= 1,
      );
      if (!tooClose) {
        const style =
          TREE_ORNAMENT_STYLES[(placedBaubles.length + colorOffset) % TREE_ORNAMENT_STYLES.length]!;
        grid.setStructureCell(cell.r, cell.c, style.base);
        placedBaubles.push({ r: cell.r, c: cell.c, style });
      }
    }

    if (placedBaubles.length > 0) {
      const maxTwinkling = Math.max(1, Math.ceil(placedBaubles.length * twinkleFraction));
      const numTwinkling = randomInt(1, maxTwinkling);
      const chosenTwinklers = shuffledCopy(placedBaubles).slice(0, numTwinkling);

      for (const b of chosenTwinklers) {
        this.twinklingBaubles.push({
          r: b.r,
          c: b.c,
          ...b.style,
          phase: Math.random() * Math.PI * 2,
          speed: 0.032 + Math.random() * 0.038,
          lastColor: b.style.base,
        });
      }
    }

    // 4. 5-Pixel Yellow Cross Star Topper
    for (const width of [1, 3, 1]) {
      if (currentRow < 0) break;
      const half = Math.floor(width / 2);
      for (let dx = -half; dx <= half; dx++) {
        grid.setStructureCell(currentRow, centerCol + dx, '#f2c12e', true);
      }
      currentRow--;
    }
  }

  private stepCabinDoor(): void {
    const door = this.cabinDoor;
    if (!door) return;

    if (door.phase === 'closed') {
      if (--door.timer <= 0) {
        door.phase = 'opening';
        door.timer = 22;
      }
      return;
    }

    if (--door.timer <= 0) {
      if (door.phase === 'opening') {
        door.phase = 'open';
        door.timer = randomInt(165, 240); // ~2.7–4s warm golden peek
      } else if (door.phase === 'open') {
        door.phase = 'closing';
        door.timer = 20;
      } else {
        door.phase = 'closed';
        door.timer = randomInt(1800, 3600); // ~30–60s throughout the entire scene
      }
    }
  }

  private renderCabinDoorOverlay(
    ctx: CanvasRenderingContext2D,
    grid: SceneGrid,
    twinkleTime: number,
  ): void {
    const door = this.cabinDoor;
    if (!door || door.phase === 'closed') return;

    const dc = door.originCol;
    const dr = door.originRow;
    const ps = this.pixelSize;
    const hearthPulse = 0.88 + 0.12 * Math.sin(twinkleTime * 0.04 + this.hearthMasterPhase);
    const warmCore = hearthPulse > 0.92 ? '#f8df8c' : '#f2d472';
    const warmEdge = '#e4bf5a';

    // Helper: on the bottom snowy base row (ry === 3), let snowdrifts banked in front catch a warm glow
    const drawDoorCell = (c: number, r: number, color: string, isBaseRow: boolean): void => {
      if (isBaseRow && grid.getAccumulation(r, c) !== null) {
        drawGridPixel(
          ctx,
          c,
          r,
          `rgba(250, 226, 130, ${(0.34 * hearthPulse).toFixed(3)})`,
          ps,
          grid.cols,
          grid.rows,
        );
        return;
      }
      drawGridPixel(ctx, c, r, color, ps, grid.cols, grid.rows);
    };

    if (door.phase === 'opening' || door.phase === 'closing') {
      // Narrow vertical crack of gentle warm hearth light along the left edge of the door
      for (let ry = 0; ry < 4; ry++) {
        const isBase = ry === 3;
        const isEdge = ry === 0 || ry === 3;
        drawDoorCell(dc, dr + ry, isEdge ? warmEdge : warmCore, isBase);
        drawDoorCell(dc + 1, dr + ry, '#592b12', isBase);
        drawDoorCell(dc + 2, dr + ry, '#4a220e', isBase);
      }
      drawGridPixel(ctx, dc + 2, dr + 1, '#f2d472', ps, grid.cols, grid.rows);
      if (grid.getAccumulation(dr + 3, dc + 3) === null) {
        drawGridPixel(ctx, dc + 3, dr + 3, '#fbbf24', ps, grid.cols, grid.rows);
      }

      // Subtle warm glow on the porch step / snow right beneath the crack
      drawGridPixel(ctx, dc, dr + 4, 'rgba(248, 223, 140, 0.26)', ps, grid.cols, grid.rows);
      drawGridPixel(ctx, dc - 1, dr + 4, 'rgba(242, 212, 114, 0.14)', ps, grid.cols, grid.rows);
      return;
    }

    // Open: door swung slightly ajar, warm yellow hearth light filling the doorway & spilling onto porch snow
    for (let ry = 0; ry < 4; ry++) {
      const isBase = ry === 3;
      const col0 = ry === 0 ? warmEdge : warmCore;
      const col1 = ry === 0 || ry === 3 ? warmEdge : '#f5da7d';
      drawDoorCell(dc, dr + ry, col0, isBase);
      drawDoorCell(dc + 1, dr + ry, col1, isBase);
      // Swung wooden door edge
      drawDoorCell(dc + 2, dr + ry, '#451f0c', isBase);
      drawDoorCell(dc + 3, dr + ry, '#381909', isBase);
    }
    if (grid.getAccumulation(dr + 3, dc + 2) === null) {
      drawGridPixel(ctx, dc + 2, dr + 3, '#eab308', ps, grid.cols, grid.rows);
    }

    // Gentle translucent golden hearth light spill onto porch step & snow banked outside
    const spillAlphaMain = (0.32 * hearthPulse).toFixed(3);
    const spillAlphaSoft = (0.18 * hearthPulse).toFixed(3);
    drawGridPixel(ctx, dc, dr + 4, `rgba(250, 226, 130, ${spillAlphaMain})`, ps, grid.cols, grid.rows);
    drawGridPixel(ctx, dc + 1, dr + 4, `rgba(250, 226, 130, ${spillAlphaMain})`, ps, grid.cols, grid.rows);
    drawGridPixel(ctx, dc - 1, dr + 4, `rgba(242, 212, 114, ${spillAlphaSoft})`, ps, grid.cols, grid.rows);
    drawGridPixel(ctx, dc + 2, dr + 4, `rgba(242, 212, 114, ${spillAlphaSoft})`, ps, grid.cols, grid.rows);
    drawGridPixel(ctx, dc - 2, dr + 4, `rgba(235, 198, 95, ${(0.1 * hearthPulse).toFixed(3)})`, ps, grid.cols, grid.rows);
  }

  private renderSnowmanScarfFlutter(
    ctx: CanvasRenderingContext2D,
    grid: SceneGrid,
    twinkleTime: number,
    effectiveWind: EffectiveWindState,
  ): void {
    const windMag = Math.abs(effectiveWind.speedColsPerFrame);
    if (windMag <= 0.14 || effectiveWind.direction === 0) return;

    const ps = this.pixelSize;
    const dir = effectiveWind.direction;
    const isStrong = windMag > 0.55;

    for (const sm of this.snowmen) {
      const anchorCol = dir > 0 ? sm.rightShoulderCol : sm.leftShoulderCol;
      if (grid.getAccumulation(sm.neckRow, anchorCol) !== null) continue;

      const wave = Math.sin(twinkleTime * (isStrong ? 0.34 : 0.2) + sm.scarfPhase);
      const lift1 = wave > 0.35 ? -1 : 0;
      const lift2 = wave < -0.25 ? 1 : wave > 0.55 ? -1 : 0;

      // Subtle 2-pixel (or 3-pixel in blizzard) festive red scarf tail streaming downwind
      drawGridPixel(ctx, anchorCol, sm.neckRow + lift1, SNOWMAN_COLORS.R, ps, grid.cols, grid.rows);
      drawGridPixel(
        ctx,
        anchorCol + dir,
        sm.neckRow + lift2,
        SNOWMAN_COLORS.r,
        ps,
        grid.cols,
        grid.rows,
      );
      if (isStrong) {
        drawGridPixel(
          ctx,
          anchorCol + dir * 2,
          sm.neckRow + (wave > 0 ? -1 : 0),
          SNOWMAN_COLORS.R,
          ps,
          grid.cols,
          grid.rows,
        );
      }
    }
  }
}

import {
  pickWeightedZone,
  type DisplayLayout,
  type DisplayZone,
} from '../../../engine/displayLayout.ts';
import { randomChoice, randomInt, shuffledCopy } from '../../../engine/math.ts';
import type { SceneGrid } from '../../../engine/sceneGrid.ts';
import { drawGridPixel } from '../../../engine/spriteBaker.ts';
import type { Footprint, GridCoord } from '../../../engine/types.ts';
import type { EffectiveWindState } from '../../../engine/weather.ts';
import { SHARED_WINTER_TUNING, type WinterWeatherSettings } from './config.ts';
import {
  BARE_WINTER_TREES,
  CABIN_VARIANTS,
  FROSTED_WINTER_TREES,
  GREEN_WINTER_EVERGREENS,
  SNOWMAN_COLORS,
  SNOWMAN_SPRITE,
  SNOWMAN_WINTER_COLORS,
  TREE_FOLIAGE_SHADES,
  TREE_ORNAMENT_STYLES,
  TREE_TEMPLATES,
  type CabinVariantId,
  type CabinVariantSpec,
  type OrnamentStyle,
  type SnowmanPalette,
  type TreeTemplate,
  type WinterTreeCategory,
  type WinterTreeSpec,
} from './sprites.ts';

export type GroundStructureMode = 'christmas' | 'winter';

export interface GroundStructureOptions {
  /**
   * `'christmas'`: decorated evergreen trees with twinkling baubles + 5-pixel star toppers,
   * festive red snowman scarf.
   * `'winter'`: balanced 1/3 mix of full bare trees, frosted broadleaf evergreens, and natural
   * green conifer evergreens (zero ornaments/stars, capped at <= 25% of screen height),
   * glacier-blue snowman scarf.
   */
  readonly mode?: GroundStructureMode;
  /** Optional override for snowman scarf & hatband palette. */
  readonly snowmanColors?: SnowmanPalette;
}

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
  width: number;
  height: number;
  style: CabinVariantId;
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
 * Generates and animates all ground structures for both Christmas and Winter villages:
 * - 1 Cozy Log Cabin with gentle deep-hearth windows, recurring cracked door & chimney smoke
 * - 1 Guaranteed Winking Snowman per screen zone (with wind-reactive scarf flutter)
 * - Christmas mode: Procedural decorated Christmas Trees (twinkling baubles & star toppers)
 * - Winter mode: Balanced ~1/3 mix of full bare trees, frosted evergreens, and green conifer
 *   evergreens (zero baubles/stars, automatically filtered to <= 25% of viewport height)
 */
export class GroundStructureSystem {
  private pixelSize: number;
  private readonly mode: GroundStructureMode;
  private readonly snowmanColors: SnowmanPalette;

  private twinklingBaubles: TwinklingBauble[] = [];
  private cabinWindowPixels: CabinWindowPixel[] = [];
  private cabinDoor: CabinDoorState | null = null;
  private placedCabinVariant: CabinVariantSpec | null = null;
  private snowmen: SnowmanActor[] = [];
  private placedWinterTrees: WinterTreeSpec[] = [];
  private hearthMasterPhase = Math.random() * Math.PI * 2;

  private smokeOrigin: { col: number; row: number } | null = null;
  private smokePuffs: SmokePuff[] = [];
  private smokeSpawnTimer = 0;

  private readonly smokePixelBuffer = new Map<number, number>();
  private readonly smokeBuckets: number[][] = Array.from(
    { length: SMOKE_RGBA_LUT.length },
    () => [],
  );
  private readonly smokeUsedBuckets: number[] = [];

  constructor(pixelSize: number, options?: GroundStructureOptions) {
    this.pixelSize = pixelSize;
    this.mode = options?.mode ?? 'christmas';
    this.snowmanColors =
      options?.snowmanColors ??
      (this.mode === 'winter' ? SNOWMAN_WINTER_COLORS : SNOWMAN_COLORS);
  }

  public setPixelScale(pixelSize: number): void {
    this.pixelSize = pixelSize;
  }

  public getTwinklingBaubleCount(): number {
    return this.twinklingBaubles.length;
  }

  public getPlacedWinterTrees(): readonly WinterTreeSpec[] {
    return this.placedWinterTrees;
  }

  public getPlacedCabinVariant(): CabinVariantSpec | null {
    return this.placedCabinVariant;
  }

  public getSmokeOrigin(): { readonly col: number; readonly row: number } | null {
    return this.smokeOrigin;
  }

  public generate(
    grid: SceneGrid,
    layout: DisplayLayout,
    options?: { forcedCabinVariant?: CabinVariantId },
  ): void {
    this.twinklingBaubles = [];
    this.cabinWindowPixels = [];
    this.cabinDoor = null;
    this.placedCabinVariant = null;
    this.snowmen = [];
    this.placedWinterTrees = [];
    this.smokeOrigin = null;
    this.smokePuffs = [];
    this.smokeSpawnTimer = 0;

    const placedFootprints: Footprint[] = [];

    this.placeCabin(grid, layout, placedFootprints, options?.forcedCabinVariant);

    if (this.mode === 'winter') {
      this.generateWinterTrees(grid, layout, placedFootprints);
      grid.refreshSurfaceLedges();
      return;
    }

    const fittingEvergreens = TREE_TEMPLATES.filter(
      (t) => t.trunkRows + t.foliageWidths.length + 4 <= grid.rows,
    );

    for (const zone of layout.zones) {
      const scaledMin = Math.max(
        2,
        Math.round(SHARED_WINTER_TUNING.trees.minPerScreen * zone.widthScale),
      );
      const scaledMax = Math.max(
        scaledMin,
        Math.round(SHARED_WINTER_TUNING.trees.maxPerScreen * zone.widthScale),
      );
      const targetObjects = randomInt(scaledMin, scaledMax);
      const templateOrder = shuffledCopy(fittingEvergreens);

      let placedOnZone = this.placeSnowman(grid, zone, placedFootprints) ? 1 : 0;
      if (fittingEvergreens.length === 0) continue;

      let attempts = 0;

      while (placedOnZone < targetObjects && attempts < 240) {
        attempts++;

        const template =
          attempts <= templateOrder.length
            ? templateOrder[placedOnZone % templateOrder.length]!
            : randomChoice(fittingEvergreens);

        const maxHalfW = Math.floor((Math.max(...template.foliageWidths) + 2) / 2);
        const minCol = zone.safeStartCol + maxHalfW + 1;
        const maxCol = zone.safeEndCol - maxHalfW - 2;
        if (maxCol <= minCol) break;

        const centerCol = randomInt(minCol, maxCol);
        const minGap = attempts > 140 ? 2 : 4;
        const overlaps = placedFootprints.some(
          (t) => Math.abs(t.col - centerCol) < t.halfWidth + maxHalfW + minGap,
        );
        if (overlaps) continue;

        placedFootprints.push({ col: centerCol, halfWidth: maxHalfW });
        grid.occupiedIntervals.push({
          start: centerCol - maxHalfW - 1,
          end: centerCol + maxHalfW + 1,
        });
        this.buildEvergreenTree(grid, centerCol, template);
        placedOnZone++;
      }
    }

    grid.refreshSurfaceLedges();
  }

  public isCabinDoorOpen(): boolean {
    return this.cabinDoor !== null && this.cabinDoor.phase !== 'closed';
  }

  public triggerCabinDoor(): string {
    if (!this.cabinDoor) return 'No cabin placed on current viewport';
    if (this.cabinDoor.phase !== 'closed') return 'Cabin door is already open';

    this.cabinDoor.phase = 'opening';
    this.cabinDoor.timer = 24;
    return this.placedCabinVariant
      ? `Cabin door cracked open (${this.placedCabinVariant.name})`
      : 'Cabin door cracked open (hearth light!)';
  }

  public step(
    grid: SceneGrid,
    twinkleTime: number,
    ambientAirPhase: number,
    settings: WinterWeatherSettings,
    effectiveWind: EffectiveWindState,
  ): void {
    // 1. Twinkling Christmas tree lights (empty in Winter mode -> zero work)
    for (const b of this.twinklingBaubles) {
      const wave = Math.sin(twinkleTime * b.speed + b.phase);
      const nextColor =
        wave > 0.72 ? b.glow : wave > 0.28 ? b.bright : wave < -0.55 ? b.dim : b.base;
      if (nextColor !== b.lastColor) {
        b.lastColor = nextColor;
        grid.updateStructureColor(b.r, b.c, nextColor);
      }
    }

    // 2. Gentle deep-hearth yellow-tinted cabin window glow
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
          ? '#fce8a6'
          : wave > 0.32
            ? '#f8df8c'
            : wave < -0.78
              ? '#d8b14a'
              : wave < -0.36
                ? '#e6c25c'
                : '#f2d472';

      if (nextColor !== wp.lastColor) {
        wp.lastColor = nextColor;
        grid.updateStructureColor(wp.r, wp.c, nextColor);
      }
    }

    // 3. Cozy Cabin Door Easter Egg state machine
    this.stepCabinDoor();

    // 4. Snowman periodic single-pixel eye wink
    for (const sm of this.snowmen) {
      if (--sm.timer <= 0) {
        sm.winking = !sm.winking;
        sm.winkSide = Math.random() < 0.7 ? 'right' : 'left';
        sm.timer = sm.winking ? randomInt(60, 85) : randomInt(420, 899);
      }
      const leftColor =
        sm.winking && sm.winkSide === 'left' ? this.snowmanColors.W : this.snowmanColors.C;
      const rightColor =
        sm.winking && sm.winkSide === 'right' ? this.snowmanColors.W : this.snowmanColors.C;
      grid.updateStructureColor(sm.leftEye.r, sm.leftEye.c, leftColor);
      grid.updateStructureColor(sm.rightEye.r, sm.rightEye.c, rightColor);
    }

    // 5. Rising chimney smoke puffs
    this.stepChimneySmoke(ambientAirPhase, settings, effectiveWind);
  }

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
    settings: WinterWeatherSettings,
    effectiveWind: EffectiveWindState,
  ): void {
    if (!this.smokeOrigin) return;
    const cfg = SHARED_WINTER_TUNING.smoke;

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
    forcedVariant?: CabinVariantId,
  ): void {
    // 50% Classic Frontier Log Cabin, 50% Steep Nordic A-Frame Lodge
    const variant: CabinVariantSpec =
      (forcedVariant ? CABIN_VARIANTS.find((v) => v.id === forcedVariant) : undefined) ??
      (Math.random() < 0.5 ? CABIN_VARIANTS[0]! : CABIN_VARIANTS[1]!);

    const cabinW = variant.sprite[0]?.length ?? 0;
    const cabinH = variant.sprite.length;
    const halfW = Math.floor(cabinW / 2);

    const wideZones = layout.zones.filter((z) => z.safeEndCol - z.safeStartCol >= cabinW + 8);
    const chosenZone =
      wideZones.length > 0
        ? wideZones[Math.floor(Math.random() * wideZones.length)]!
        : pickWeightedZone(layout);

    const minCol = chosenZone.safeStartCol + halfW + 1;
    const maxCol = chosenZone.safeEndCol - halfW - 2;

    if (maxCol <= minCol || grid.rows <= cabinH + 4) return;

    const cabinCols: number[] = [];
    const zoneSpan = chosenZone.safeEndCol - chosenZone.safeStartCol;
    for (let c = minCol; c <= maxCol; c++) {
      if (zoneSpan < 180) {
        const leftSlack = c - minCol;
        const rightSlack = maxCol - c;
        // Avoid leaving a narrow unusable dead sliver beside the screen edge on 12px chunky scale
        if ((leftSlack > 3 && leftSlack < 20) || (rightSlack > 3 && rightSlack < 20)) continue;
      }
      cabinCols.push(c);
    }
    const centerCol = cabinCols.length > 0 ? randomChoice(cabinCols) : randomInt(minCol, maxCol);
    const leftCol = centerCol - halfW;
    const topRow = grid.rows - cabinH;

    this.placedCabinVariant = variant;
    this.smokeOrigin = {
      col: leftCol + variant.smokeOriginOffset.col,
      row: topRow + variant.smokeOriginOffset.row,
    };
    this.cabinDoor = {
      originCol: leftCol + variant.door.originCol,
      originRow: topRow + variant.door.originRow,
      width: variant.door.width,
      height: variant.door.height,
      style: variant.door.style,
      phase: 'closed',
      timer: randomInt(1200, 2400),
    };

    const windowRhythms = {
      attic: { phase: Math.random() * Math.PI * 2, speed: 0.011 + Math.random() * 0.005 },
      door: { phase: Math.random() * Math.PI * 2, speed: 0.012 + Math.random() * 0.005 },
      main: { phase: Math.random() * Math.PI * 2, speed: 0.013 + Math.random() * 0.006 },
    };

    const [doorMinCol, doorMaxCol] = variant.doorWindowColRange;

    grid.stampSprite(variant.sprite, variant.colors, leftCol, topRow, {
      snowyBaseRows: 0,
      onPixel: (ch, r, c, gr, gc) => {
        if (ch !== 'Y') return;
        const group =
          r <= variant.atticWindowMaxRow
            ? windowRhythms.attic
            : c >= doorMinCol && c <= doorMaxCol
              ? windowRhythms.door
              : windowRhythms.main;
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

    const findValidCols = (gap: number): number[] => {
      const valid: number[] = [];
      for (let c = minCol; c <= maxCol; c++) {
        if (!placedFootprints.some((t) => Math.abs(t.col - c) < t.halfWidth + halfW + gap)) {
          valid.push(c);
        }
      }
      return valid;
    };

    const candidates = (() => {
      const wide = findValidCols(4);
      if (wide.length > 0) return wide;
      const medium = findValidCols(2);
      if (medium.length > 0) return medium;
      return findValidCols(1);
    })();

    if (candidates.length === 0) return false;
    const chosenCol = this.pickCandidateColumn(candidates, zone.safeEndCol - zone.safeStartCol);

    const leftCol = chosenCol - halfW;
    const topRow = grid.rows - smH;

    grid.stampSprite(SNOWMAN_SPRITE, this.snowmanColors, leftCol, topRow, { snowyBaseRows: 0 });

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

  private generateWinterTrees(
    grid: SceneGrid,
    layout: DisplayLayout,
    placedFootprints: Footprint[],
  ): void {
    // Enforce <= 25% of screen height dynamically across all resolutions and pixel scales
    const maxTreeRows = Math.floor(grid.rows * SHARED_WINTER_TUNING.trees.maxHeightRatio);
    const fitsHeight = (spec: WinterTreeSpec): boolean =>
      spec.sprite.length <= maxTreeRows && spec.sprite.length + 2 <= grid.rows;

    const poolsByCategory: Record<WinterTreeCategory, readonly WinterTreeSpec[]> = {
      bare: BARE_WINTER_TREES.filter(fitsHeight),
      frosted: FROSTED_WINTER_TREES.filter(fitsHeight),
      evergreen: GREEN_WINTER_EVERGREENS.filter(fitsHeight),
    };

    const availableCategories = (['bare', 'frosted', 'evergreen'] as const).filter(
      (cat) => poolsByCategory[cat].length > 0,
    );

    for (const zone of layout.zones) {
      const scaledMin = Math.max(
        2,
        Math.round(SHARED_WINTER_TUNING.trees.winterMinPerScreen * zone.widthScale),
      );
      const scaledMax = Math.max(
        scaledMin,
        Math.round(SHARED_WINTER_TUNING.trees.winterMaxPerScreen * zone.widthScale),
      );
      const targetObjects = randomInt(scaledMin, scaledMax);

      let placedOnZone = this.placeSnowman(grid, zone, placedFootprints) ? 1 : 0;
      if (availableCategories.length === 0) continue;

      // Balanced ~1/3 Bare, ~1/3 Frosted, ~1/3 Green round-robin deck with shuffled per-category variants
      let categoryDeck = shuffledCopy(availableCategories);
      let categoryIdx = 0;
      const variantDecks: Record<WinterTreeCategory, WinterTreeSpec[]> = {
        bare: shuffledCopy(poolsByCategory.bare),
        frosted: shuffledCopy(poolsByCategory.frosted),
        evergreen: shuffledCopy(poolsByCategory.evergreen),
      };
      const variantCursor: Record<WinterTreeCategory, number> = {
        bare: 0,
        frosted: 0,
        evergreen: 0,
      };

      const nextVariantFor = (cat: WinterTreeCategory): WinterTreeSpec => {
        const deck = variantDecks[cat];
        let idx = variantCursor[cat];
        if (idx >= deck.length) {
          variantDecks[cat] = shuffledCopy(poolsByCategory[cat]);
          idx = 0;
        }
        variantCursor[cat] = idx + 1;
        return variantDecks[cat][idx]!;
      };

      let attempts = 0;
      let currentSpec: WinterTreeSpec | null = null;
      let failedPlacementsForSpec = 0;
      const usedIdsInZone = new Set<string>();

      while (placedOnZone < targetObjects && attempts < 300) {
        attempts++;

        if (currentSpec === null) {
          if (categoryIdx >= categoryDeck.length) {
            categoryDeck = shuffledCopy(availableCategories);
            categoryIdx = 0;
          }
          const nextCat = categoryDeck[categoryIdx++]!;
          currentSpec = nextVariantFor(nextCat);
          failedPlacementsForSpec = 0;
        }

        if (this.tryPlaceWinterTree(grid, zone, currentSpec, placedFootprints)) {
          usedIdsInZone.add(currentSpec.id);
          placedOnZone++;
          currentSpec = null;
          failedPlacementsForSpec = 0;
          continue;
        }

        failedPlacementsForSpec++;
        // If a wide tall tree couldn't find space, try a narrower variant from the same category
        const prevSpec: WinterTreeSpec = currentSpec;
        const prevWidth = prevSpec.sprite[0]?.length ?? 0;
        const sameCatPool = poolsByCategory[prevSpec.category];
        const narrowerUnused = sameCatPool.filter(
          (s) => (s.sprite[0]?.length ?? 0) < prevWidth && !usedIdsInZone.has(s.id),
        );
        const narrowerAny = sameCatPool.filter((s) => (s.sprite[0]?.length ?? 0) < prevWidth);
        if (narrowerUnused.length > 0) {
          currentSpec = randomChoice(narrowerUnused);
        } else if (narrowerAny.length > 0) {
          currentSpec = randomChoice(narrowerAny);
        } else {
          // No variant in this category fits; advance to the next category
          currentSpec = null;
        }
        if (failedPlacementsForSpec >= availableCategories.length * 3) {
          break;
        }
      }
    }
  }

  private tryPlaceWinterTree(
    grid: SceneGrid,
    zone: DisplayZone,
    spec: WinterTreeSpec,
    placedFootprints: Footprint[],
  ): boolean {
    const w = spec.sprite[0]?.length ?? 0;
    const h = spec.sprite.length;
    if (w === 0 || h === 0 || grid.rows <= h + 2) return false;

    const halfW = Math.floor(w / 2);
    const minCol = zone.safeStartCol + halfW + 1;
    const maxCol = zone.safeEndCol - halfW - 2;
    if (maxCol <= minCol) return false;

    const findValidCols = (gap: number): number[] => {
      const valid: number[] = [];
      for (let c = minCol; c <= maxCol; c++) {
        if (!placedFootprints.some((t) => Math.abs(t.col - c) < t.halfWidth + halfW + gap)) {
          valid.push(c);
        }
      }
      return valid;
    };

    const candidates =
      (() => {
        const wide = findValidCols(4);
        if (wide.length > 0) return wide;
        const medium = findValidCols(2);
        if (medium.length > 0) return medium;
        return findValidCols(1);
      })();

    if (candidates.length === 0) return false;

    const centerCol = this.pickCandidateColumn(candidates, zone.safeEndCol - zone.safeStartCol);
    const leftCol = centerCol - halfW;
    const topRow = grid.rows - h;
    grid.stampSprite(spec.sprite, spec.colors, leftCol, topRow, { snowyBaseRows: 0 });

    this.placedWinterTrees.push(spec);
    placedFootprints.push({ col: centerCol, halfWidth: halfW });
    grid.occupiedIntervals.push({ start: leftCol - 1, end: leftCol + w });
    return true;
  }

  /**
   * Picks a random valid column while avoiding dead-center splits of medium gaps on compact
   * zones (e.g. 12px chunky scale) so every village reliably fits cabin + snowman + trees.
   */
  private pickCandidateColumn(candidates: readonly number[], zoneSpan: number): number {
    if (zoneSpan >= 180 || candidates.length <= 6) {
      return randomChoice(candidates);
    }

    const runs: number[][] = [];
    for (const c of candidates) {
      const lastRun = runs[runs.length - 1];
      if (lastRun && lastRun[lastRun.length - 1]! + 1 === c) {
        lastRun.push(c);
      } else {
        runs.push([c]);
      }
    }

    const antiFrag: number[] = [];
    for (const run of runs) {
      if (run.length >= 14 && run.length <= 68) {
        antiFrag.push(...run.slice(0, 5), ...run.slice(-5));
      } else {
        antiFrag.push(...run);
      }
    }

    return randomChoice(antiFrag.length > 0 ? antiFrag : candidates);
  }

  private buildEvergreenTree(
    grid: SceneGrid,
    centerCol: number,
    baseTemplate: TreeTemplate,
  ): void {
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
    let currentRow = groundRow;

    // 1. Trunk (keep full trunk visible above snowdrifts)
    const trunkHalf = Math.floor((baseTemplate.trunkWidth || 3) / 2);
    for (let t = 0; t < baseTemplate.trunkRows && currentRow >= 0; t++, currentRow--) {
      for (let dx = -trunkHalf; dx <= trunkHalf; dx++) {
        grid.setStructureCell(currentRow, centerCol + dx, '#633714', true);
      }
    }

    // 2. Tiered Evergreen Foliage (keep full foliage visible above snowdrifts)
    const treeGreen = randomChoice(TREE_FOLIAGE_SHADES);
    const foliageCoords: GridCoord[] = [];
    for (let i = foliageWidths.length - 1; i >= 0 && currentRow >= 0; i--, currentRow--) {
      const half = Math.floor((foliageWidths[i] ?? 1) / 2);
      for (let dx = -half; dx <= half; dx++) {
        const c = centerCol + dx;
        grid.setStructureCell(currentRow, c, treeGreen, true);
        if (Math.abs(dx) < half && i > 0 && grid.inBounds(currentRow, c)) {
          foliageCoords.push({ r: currentRow, c });
        }
      }
    }

    // 3. Christmas Ornaments & Twinkling Lights
    const { minBaubleDensity, maxBaubleDensity, twinkleFraction } = SHARED_WINTER_TUNING.trees;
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
        door.timer = 24;
      }
      return;
    }

    if (--door.timer <= 0) {
      if (door.phase === 'opening') {
        door.phase = 'open';
        door.timer = randomInt(165, 240);
      } else if (door.phase === 'open') {
        door.phase = 'closing';
        door.timer = 22;
      } else {
        door.phase = 'closed';
        door.timer = randomInt(1800, 3600);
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
    const dh = door.height;
    const ps = this.pixelSize;
    const hearthPulse = 0.88 + 0.12 * Math.sin(twinkleTime * 0.04 + this.hearthMasterPhase);
    const warmCore = hearthPulse > 0.92 ? '#f8df8c' : '#f2d472';
    const warmBright = '#fce8a6';
    const warmEdge = '#e4bf5a';

    // Smooth 3-stage opening/closing progression:
    // stage 1 = initial hairline crack, stage 2 = half-ajar, stage 3 = full open
    const stage: 1 | 2 | 3 =
      door.phase === 'open'
        ? 3
        : door.phase === 'opening'
          ? door.timer > 12
            ? 1
            : 2
          : door.timer > 11
            ? 2
            : 1;

    const put = (c: number, r: number, color: string): void => {
      drawGridPixel(ctx, c, r, color, ps, grid.cols, grid.rows);
    };

    const spillSpan = (minC: number, maxC: number, r: number, alpha: number): void => {
      if (alpha <= 0.01) return;
      const rgba = `rgba(250, 226, 130, ${alpha.toFixed(3)})`;
      for (let c = minC; c <= maxC; c++) {
        put(c, r, rgba);
      }
    };

    if (door.style === 'aframe') {
      this.renderAFrameDoor(put, spillSpan, dc, dr, dh, stage, hearthPulse, warmCore, warmBright, warmEdge);
      return;
    }

    this.renderFrontierDoor(put, spillSpan, dc, dr, dh, stage, hearthPulse, warmCore, warmBright, warmEdge);
  }

  /**
   * Tailored 3-stage door opening for the Classic Frontier Log Cabin:
   * rustic heavy timber door swings inward to a cozy 2-col hearth opening,
   * casting a warm golden trapezoid across the 3-row wooden front stoop.
   */
  private renderFrontierDoor(
    put: (c: number, r: number, color: string) => void,
    spillSpan: (minC: number, maxC: number, r: number, alpha: number) => void,
    dc: number,
    dr: number,
    dh: number,
    stage: 1 | 2 | 3,
    hearthPulse: number,
    warmCore: string,
    warmBright: string,
    warmEdge: string,
  ): void {
    const stepTopRow = dr + dh;

    if (stage === 1) {
      // Hairline crack: 1-col hearth slit + foreshortened heavy frontier door
      for (let ry = 0; ry < dh; ry++) {
        const isEdge = ry === 0 || ry === dh - 1;
        put(dc, dr + ry, isEdge ? warmEdge : warmCore);
        put(dc + 1, dr + ry, '#5d2d13');
        put(dc + 2, dr + ry, '#522710');
        put(dc + 3, dr + ry, ry === 4 || ry === 5 ? '#3f1c0a' : '#49210d');
        put(dc + 4, dr + ry, '#3b1a0a');
      }
      put(dc + 2, dr + 1, '#f2d472');
      put(dc + 2, dr + 2, '#f2d472');
      put(dc + 3, dr + 1, '#e8c660');
      put(dc + 3, dr + 2, '#e8c660');
      put(dc + 4, dr + 4, '#fbbf24');

      spillSpan(dc, dc + 1, stepTopRow, 0.24 * hearthPulse);
      put(dc - 1, stepTopRow, `rgba(242, 212, 114, ${(0.12 * hearthPulse).toFixed(3)})`);
      return;
    }

    if (stage === 2) {
      // Half-ajar: 2-col hearth glow + angled timber door
      for (let ry = 0; ry < dh; ry++) {
        const isEdge = ry === 0 || ry === dh - 1;
        put(dc, dr + ry, isEdge ? warmEdge : warmCore);
        put(dc + 1, dr + ry, isEdge ? warmEdge : '#f5da7d');
        put(dc + 2, dr + ry, '#4e2410');
        put(dc + 3, dr + ry, '#401c0b');
        put(dc + 4, dr + ry, '#311408');
      }
      put(dc + 3, dr + 1, '#e8c660');
      put(dc + 3, dr + 2, '#e8c660');
      put(dc + 3, dr + 4, '#eab308');

      spillSpan(dc - 1, dc + 2, stepTopRow, 0.28 * hearthPulse);
      spillSpan(dc - 1, dc + 2, stepTopRow + 1, 0.16 * hearthPulse);
      return;
    }

    // Stage 3 (Full Open): warm rustic fireplace interior + bevel-lit oak door + 3-row wooden stoop spill
    for (let ry = 0; ry < dh; ry++) {
      const col0 = ry === 0 ? warmEdge : ry >= dh - 2 ? warmBright : warmCore;
      const col1 = ry === 0 || ry === dh - 1 ? warmEdge : '#f5da7d';
      const col2 = ry === 0 || ry === dh - 1 ? '#4a210d' : '#6b3518';
      put(dc, dr + ry, col0);
      put(dc + 1, dr + ry, col1);
      put(dc + 2, dr + ry, col2);
      put(dc + 3, dr + ry, '#3d1a0a');
      put(dc + 4, dr + ry, '#2b1207');
    }
    put(dc + 3, dr + 1, '#e6c25c');
    put(dc + 3, dr + 2, '#e6c25c');
    put(dc + 3, dr + 4, '#eab308');

    // Subtle warm bounce on left jamb beside the iron wall sconce
    for (let ry = 1; ry < dh - 1; ry++) {
      put(dc - 1, dr + ry, `rgba(250, 226, 130, ${(0.14 * hearthPulse).toFixed(3)})`);
    }

    // Widening warm firelight trapezoid across all 3 rustic wooden stoop rows
    spillSpan(dc, dc + 1, stepTopRow, 0.36 * hearthPulse);
    put(dc - 1, stepTopRow, `rgba(242, 212, 114, ${(0.22 * hearthPulse).toFixed(3)})`);
    put(dc + 2, stepTopRow, `rgba(242, 212, 114, ${(0.2 * hearthPulse).toFixed(3)})`);
    put(dc - 2, stepTopRow, `rgba(235, 198, 95, ${(0.11 * hearthPulse).toFixed(3)})`);

    spillSpan(dc - 1, dc + 2, stepTopRow + 1, 0.22 * hearthPulse);
    put(dc - 2, stepTopRow + 1, `rgba(235, 198, 95, ${(0.11 * hearthPulse).toFixed(3)})`);
    put(dc + 3, stepTopRow + 1, `rgba(235, 198, 95, ${(0.1 * hearthPulse).toFixed(3)})`);

    spillSpan(dc - 1, dc + 2, stepTopRow + 2, 0.16 * hearthPulse);
    put(dc - 2, stepTopRow + 2, `rgba(235, 198, 95, ${(0.08 * hearthPulse).toFixed(3)})`);
    put(dc + 3, stepTopRow + 2, `rgba(235, 198, 95, ${(0.08 * hearthPulse).toFixed(3)})`);
  }

  /**
   * Tailored 3-stage door opening for the Steep Nordic A-Frame Lodge:
   * cedar lodge door swings wide inward to reveal a 3-col glowing alpine foyer,
   * spilling radiant firelight across the elevated timber deck and cascading down
   * every illuminated tread of the 5-row wooden front staircase.
   */
  private renderAFrameDoor(
    put: (c: number, r: number, color: string) => void,
    spillSpan: (minC: number, maxC: number, r: number, alpha: number) => void,
    dc: number,
    dr: number,
    dh: number,
    stage: 1 | 2 | 3,
    hearthPulse: number,
    warmCore: string,
    warmBright: string,
    warmEdge: string,
  ): void {
    const deckRow = dr + dh;

    if (stage === 1) {
      // Hairline crack: crisp 1-col hearth slit + Nordic cedar door shifted right
      for (let ry = 0; ry < dh; ry++) {
        const isEdge = ry === 0 || ry === dh - 1;
        put(dc, dr + ry, isEdge ? warmEdge : warmCore);
        put(dc + 1, dr + ry, '#663418');
        put(dc + 2, dr + ry, '#552a13');
        put(dc + 3, dr + ry, ry === 4 || ry === 5 ? '#3c1b0a' : '#46200d');
        put(dc + 4, dr + ry, '#361708');
      }
      put(dc + 2, dr + 1, '#f2d472');
      put(dc + 2, dr + 2, '#f2d472');
      put(dc + 3, dr + 1, '#e8c660');
      put(dc + 3, dr + 2, '#e8c660');
      put(dc + 4, dr + 4, '#fbbf24');

      spillSpan(dc - 1, dc + 1, deckRow, 0.24 * hearthPulse);
      spillSpan(dc, dc + 1, deckRow + 1, 0.14 * hearthPulse);
      return;
    }

    if (stage === 2) {
      // Half-ajar: 2-col radiant foyer + cedar door angled inward
      for (let ry = 0; ry < dh; ry++) {
        const isEdge = ry === 0 || ry === dh - 1;
        put(dc, dr + ry, isEdge ? warmEdge : warmBright);
        put(dc + 1, dr + ry, isEdge ? warmEdge : warmCore);
        put(dc + 2, dr + ry, '#582c14');
        put(dc + 3, dr + ry, '#421e0c');
        put(dc + 4, dr + ry, '#2f1407');
      }
      put(dc + 3, dr + 1, '#e8c660');
      put(dc + 3, dr + 2, '#e8c660');
      put(dc + 3, dr + 4, '#eab308');

      spillSpan(dc - 1, dc + 2, deckRow, 0.3 * hearthPulse);
      spillSpan(dc - 1, dc + 2, deckRow + 1, 0.2 * hearthPulse);
      spillSpan(dc, dc + 1, deckRow + 3, 0.12 * hearthPulse);
      return;
    }

    // Stage 3 (Full Open): wide 3-col glowing Nordic lodge foyer + cedar bevel + cascading deck & staircase glow
    for (let ry = 0; ry < dh; ry++) {
      const col0 = ry === 0 ? warmEdge : ry >= dh - 2 ? warmBright : warmCore;
      const col1 = ry === 0 ? warmEdge : ry === dh - 1 ? warmBright : '#f8df8c';
      const col2 = ry === 0 || ry === dh - 1 ? '#d8b14a' : '#e6c25c';
      const col3 = ry === 0 || ry === dh - 1 ? '#451f0c' : '#5a2c14';
      put(dc, dr + ry, col0);
      put(dc + 1, dr + ry, col1);
      put(dc + 2, dr + ry, col2);
      put(dc + 3, dr + ry, col3);
      put(dc + 4, dr + ry, '#311508');
    }
    put(dc + 3, dr + 1, '#e6c25c');
    put(dc + 3, dr + 2, '#e6c25c');
    put(dc + 3, dr + 4, '#eab308');

    // Warm firelight pool spreading across the elevated wooden front deck (row 25)
    spillSpan(dc, dc + 2, deckRow, 0.38 * hearthPulse);
    put(dc - 1, deckRow, `rgba(250, 226, 130, ${(0.24 * hearthPulse).toFixed(3)})`);
    put(dc + 3, deckRow, `rgba(250, 226, 130, ${(0.22 * hearthPulse).toFixed(3)})`);
    put(dc - 2, deckRow, `rgba(235, 198, 95, ${(0.12 * hearthPulse).toFixed(3)})`);
    put(dc + 4, deckRow, `rgba(235, 198, 95, ${(0.11 * hearthPulse).toFixed(3)})`);

    // Cascading staircase light stepping down all 3 wooden treads (rows 26, 28, 30) & risers (rows 27, 29)
    spillSpan(dc, dc + 2, deckRow + 1, 0.3 * hearthPulse); // Step 1 tread
    put(dc - 1, deckRow + 1, `rgba(242, 212, 114, ${(0.16 * hearthPulse).toFixed(3)})`);
    put(dc + 3, deckRow + 1, `rgba(242, 212, 114, ${(0.16 * hearthPulse).toFixed(3)})`);

    spillSpan(dc - 1, dc + 3, deckRow + 2, 0.14 * hearthPulse); // Step 1 riser

    spillSpan(dc, dc + 2, deckRow + 3, 0.23 * hearthPulse); // Step 2 tread
    put(dc - 1, deckRow + 3, `rgba(242, 212, 114, ${(0.12 * hearthPulse).toFixed(3)})`);
    put(dc + 3, deckRow + 3, `rgba(242, 212, 114, ${(0.12 * hearthPulse).toFixed(3)})`);

    spillSpan(dc, dc + 2, deckRow + 4, 0.09 * hearthPulse); // Step 2 riser

    spillSpan(dc, dc + 2, deckRow + 5, 0.16 * hearthPulse); // Bottom step 3 tread
    put(dc - 1, deckRow + 5, `rgba(235, 198, 95, ${(0.08 * hearthPulse).toFixed(3)})`);
    put(dc + 3, deckRow + 5, `rgba(235, 198, 95, ${(0.08 * hearthPulse).toFixed(3)})`);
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

      drawGridPixel(ctx, anchorCol, sm.neckRow + lift1, this.snowmanColors.R, ps, grid.cols, grid.rows);
      drawGridPixel(
        ctx,
        anchorCol + dir,
        sm.neckRow + lift2,
        this.snowmanColors.r,
        ps,
        grid.cols,
        grid.rows,
      );
      if (isStrong) {
        drawGridPixel(
          ctx,
          anchorCol + dir * 2,
          sm.neckRow + (wave > 0 ? -1 : 0),
          this.snowmanColors.R,
          ps,
          grid.cols,
          grid.rows,
        );
      }
    }
  }
}

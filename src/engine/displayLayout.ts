import { clamp } from './math.ts';

export interface PhysicalScreenRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly isPrimary?: boolean;
}

export interface DisplayZone {
  readonly index: number;
  /** Left grid column of this monitor zone (inclusive). */
  readonly startCol: number;
  /** Right grid column of this monitor zone (exclusive). */
  readonly endCol: number;
  /** Width of this monitor zone in grid columns. */
  readonly spanCols: number;
  /** Bezel-safe inner left column (padded away from any internal bezel seam on the left). */
  readonly safeStartCol: number;
  /** Bezel-safe inner right column (exclusive, padded away from any internal bezel seam on the right). */
  readonly safeEndCol: number;
  /** Zone width relative to a standard 1920px display (e.g. ~0.56 for 1080p portrait, 1.0 for 1080p, 1.33 for 1440p). */
  readonly widthScale: number;
  /** True when this zone represents the primary display (used to anchor spanned HUD elements). */
  readonly isPrimary: boolean;
  /** True when the zone is narrow (e.g. a portrait monitor or small window). */
  readonly isNarrow: boolean;
}

export interface DisplayLayout {
  readonly cols: number;
  readonly rows: number;
  readonly pixelSize: number;
  readonly zones: readonly DisplayZone[];
  /** Grid columns where two adjacent monitors meet inside this spanned window. */
  readonly bezelCols: readonly number[];
  /** Total horizontal width normalized to 1920px so particle density stays uniform on mixed monitors. */
  readonly effectiveWidthScale: number;
  /** Horizontal center percentage [0..100] of the primary zone (avoids splitting HUD across center bezels). */
  readonly primaryCenterPercent: number;
  /** True if the physical midpoint (50%) of the window sits close to an internal bezel seam. */
  readonly hasCenterBezel: boolean;
}

export interface DisplayLayoutInput {
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly pixelSize: number;
  readonly windowScreenX: number;
  readonly primaryScreenWidth: number;
  readonly forcedScreens: number;
  readonly bezelMarginCols?: number;
  readonly physicalScreens?: readonly PhysicalScreenRect[];
}

const REFERENCE_SCREEN_WIDTH_PX = 1920;
const DEFAULT_BEZEL_MARGIN_COLS = 4;

interface PixelSpan {
  leftPx: number;
  rightPx: number;
  isPrimary: boolean;
}

/**
 * Infers monitor spans inside a single (possibly spanned) browser/WebView2 window,
 * supporting heterogeneous setups: mixed resolutions (4K + 1080p, 1440p + 1080p),
 * mixed orientations (portrait + landscape), 3+ monitor arrays, ultrawides, and
 * manual `forcedScreens` overrides.
 */
function inferPixelSpans(input: DisplayLayoutInput): PixelSpan[] {
  const { canvasWidth, windowScreenX, primaryScreenWidth, forcedScreens, physicalScreens } = input;
  const safeW = Math.max(1, canvasWidth);

  // 1. Manual override (1..4 equal zones) always wins when explicitly requested by user
  if (forcedScreens > 0) {
    const count = clamp(Math.round(forcedScreens), 1, 4);
    const zoneW = safeW / count;
    const spans: PixelSpan[] = [];
    for (let i = 0; i < count; i++) {
      spans.push({
        leftPx: Math.round(i * zoneW),
        rightPx: Math.round((i + 1) * zoneW),
        isPrimary: i === 0,
      });
    }
    return spans;
  }

  // 2. Exact OS monitor rectangles when Chromium Window Management API is already permitted
  if (physicalScreens && physicalScreens.length > 0) {
    const winLeft = windowScreenX;
    const winRight = windowScreenX + safeW;
    const clipped: PixelSpan[] = [];

    for (const scr of physicalScreens) {
      const overlapLeft = Math.max(winLeft, scr.left);
      const overlapRight = Math.min(winRight, scr.left + scr.width);
      // Ignore tiny <120px incidental overlaps (e.g. window shadow/border bleeding onto another screen)
      if (overlapRight - overlapLeft >= 120) {
        clipped.push({
          leftPx: Math.round(overlapLeft - winLeft),
          rightPx: Math.round(overlapRight - winLeft),
          isPrimary: Boolean(scr.isPrimary),
        });
      }
    }

    if (clipped.length > 0) {
      clipped.sort((a, b) => a.leftPx - b.leftPx);
      // Normalize tiny 1-2px rounding gaps so zones tile contiguously across [0, safeW]
      clipped[0]!.leftPx = 0;
      for (let i = 1; i < clipped.length; i++) {
        const seam = Math.round((clipped[i - 1]!.rightPx + clipped[i]!.leftPx) / 2);
        clipped[i - 1]!.rightPx = seam;
        clipped[i]!.leftPx = seam;
      }
      clipped[clipped.length - 1]!.rightPx = safeW;
      if (!clipped.some((s) => s.isPrimary)) clipped[0]!.isPrimary = true;
      return clipped;
    }
  }

  // 3. Smart asymmetric seam inference using (windowScreenX, primaryScreenWidth, canvasWidth).
  //    On Windows virtual desktops, the primary monitor ALWAYS spans [0, primaryScreenWidth).
  //    Any portion of the spanned window at x < 0 belongs to monitor(s) to the left of primary,
  //    and any portion at x >= primaryScreenWidth belongs to monitor(s) to the right of primary!
  const safePrimaryW = Math.max(640, primaryScreenWidth || REFERENCE_SCREEN_WIDTH_PX);
  const winLeft = windowScreenX;
  const winRight = windowScreenX + safeW;

  // Single monitor or single-window non-spanned mode (allow small 16px tolerance for borders/taskbars)
  if (safeW <= safePrimaryW + 16 && winLeft >= -16) {
    return [{ leftPx: 0, rightPx: safeW, isPrimary: true }];
  }

  const spans: PixelSpan[] = [];
  const subdivideSide = (startPx: number, endPx: number): void => {
    const sideWidth = endPx - startPx;
    if (sideWidth < 120) return;
    // If a single side extends far wider than ~1.65x primary width, subdivide into balanced sub-monitors
    const subCount =
      sideWidth > safePrimaryW * 1.65
        ? Math.max(2, Math.round(sideWidth / Math.min(safePrimaryW, REFERENCE_SCREEN_WIDTH_PX)))
        : 1;
    const step = sideWidth / subCount;
    for (let i = 0; i < subCount; i++) {
      spans.push({
        leftPx: Math.round(startPx + i * step),
        rightPx: Math.round(startPx + (i + 1) * step),
        isPrimary: false,
      });
    }
  };

  // Monitors strictly left of primary (virtual desktop x < 0)
  if (winLeft < -120) {
    const seamAtPrimaryLeft = Math.min(safeW, Math.round(-winLeft));
    subdivideSide(0, seamAtPrimaryLeft);
  }

  // Primary monitor slice intersecting [0, safePrimaryW)
  const primaryOverlapLeft = Math.max(winLeft, 0);
  const primaryOverlapRight = Math.min(winRight, safePrimaryW);
  if (primaryOverlapRight - primaryOverlapLeft >= 120) {
    spans.push({
      leftPx: Math.round(primaryOverlapLeft - winLeft),
      rightPx: Math.round(primaryOverlapRight - winLeft),
      isPrimary: true,
    });
  }

  // Monitors strictly right of primary (virtual desktop x >= safePrimaryW)
  if (winRight > safePrimaryW + 120) {
    const seamAtPrimaryRight = Math.max(0, Math.round(safePrimaryW - winLeft));
    subdivideSide(seamAtPrimaryRight, safeW);
  }

  if (spans.length === 0) {
    return [{ leftPx: 0, rightPx: safeW, isPrimary: true }];
  }

  // Ensure contiguous coverage from 0 to safeW
  spans.sort((a, b) => a.leftPx - b.leftPx);
  spans[0]!.leftPx = 0;
  for (let i = 1; i < spans.length; i++) {
    spans[i]!.leftPx = spans[i - 1]!.rightPx;
  }
  spans[spans.length - 1]!.rightPx = safeW;
  if (!spans.some((s) => s.isPrimary)) spans[0]!.isPrimary = true;
  return spans;
}

/**
 * Pure function computing grid zones, bezel columns, proportional density scales,
 * and bezel-safe HUD alignment for any single or mixed multi-monitor geometry.
 */
export function computeDisplayLayout(input: DisplayLayoutInput): DisplayLayout {
  const pixelSize = Math.max(1, input.pixelSize);
  const cols = Math.max(1, Math.floor(input.canvasWidth / pixelSize));
  const rows = Math.max(1, Math.floor(input.canvasHeight / pixelSize));
  const bezelMargin = input.bezelMarginCols ?? DEFAULT_BEZEL_MARGIN_COLS;

  const pixelSpans = inferPixelSpans(input);
  const zones: DisplayZone[] = [];
  const bezelCols: number[] = [];

  for (let i = 0; i < pixelSpans.length; i++) {
    const span = pixelSpans[i]!;
    const startCol = i === 0 ? 0 : zones[i - 1]!.endCol;
    const endCol =
      i === pixelSpans.length - 1
        ? cols
        : clamp(Math.round(span.rightPx / pixelSize), startCol + 1, cols - (pixelSpans.length - 1 - i));

    if (i > 0) {
      bezelCols.push(startCol);
    }

    const spanCols = Math.max(1, endCol - startCol);
    const zoneWidthPx = span.rightPx - span.leftPx;
    const widthScale = clamp(zoneWidthPx / REFERENCE_SCREEN_WIDTH_PX, 0.45, 2.0);
    const hasLeftBezel = i > 0;
    const hasRightBezel = i < pixelSpans.length - 1;

    const leftPad = hasLeftBezel ? bezelMargin : 2;
    const rightPad = hasRightBezel ? bezelMargin : 2;
    const safeStartCol = Math.min(endCol - 1, startCol + leftPad);
    const safeEndCol = Math.max(safeStartCol + 1, endCol - rightPad);

    zones.push({
      index: i,
      startCol,
      endCol,
      spanCols,
      safeStartCol,
      safeEndCol,
      widthScale,
      isPrimary: span.isPrimary,
      isNarrow: zoneWidthPx < 1350 || spanCols < 155,
    });
  }

  // Check if the window midpoint (50%) sits close to any internal bezel seam
  const midCol = cols / 2;
  const centerThresholdCols = Math.max(12, Math.round(cols * 0.08));
  const hasCenterBezel = bezelCols.some((b) => Math.abs(b - midCol) <= centerThresholdCols);

  const primaryZone = zones.find((z) => z.isPrimary) ?? zones[0]!;
  const primaryMidCol = (primaryZone.startCol + primaryZone.endCol) / 2;
  const primaryCenterPercent = hasCenterBezel
    ? clamp((primaryMidCol / cols) * 100, 12, 88)
    : 50;

  const effectiveWidthScale = clamp(input.canvasWidth / REFERENCE_SCREEN_WIDTH_PX, 0.5, 6.0);

  return {
    cols,
    rows,
    pixelSize,
    zones,
    bezelCols,
    effectiveWidthScale,
    primaryCenterPercent,
    hasCenterBezel,
  };
}

/** Returns true if an object centered at `centerCol` with `halfWidth` would straddle or clip a bezel seam. */
export function isSpanNearBezel(
  layout: DisplayLayout,
  centerCol: number,
  halfWidth: number,
  padding = 2,
): boolean {
  const left = centerCol - halfWidth - padding;
  const right = centerCol + halfWidth + padding;
  return layout.bezelCols.some((bezel) => bezel >= left && bezel <= right);
}

/** Picks a display zone weighted proportionally by `spanCols` so wider screens receive proportionally more events. */
export function pickWeightedZone(
  layout: DisplayLayout,
  rng: () => number = Math.random,
): DisplayZone {
  const totalCols = layout.zones.reduce((sum, z) => sum + z.spanCols, 0);
  let target = rng() * Math.max(1, totalCols);
  for (const zone of layout.zones) {
    target -= zone.spanCols;
    if (target <= 0) return zone;
  }
  return layout.zones[layout.zones.length - 1]!;
}

/** Returns true when two DisplayLayout snapshots describe the exact same grid & monitor zones. */
export function areDisplayLayoutsEquivalent(a: DisplayLayout, b: DisplayLayout): boolean {
  if (
    a.cols !== b.cols ||
    a.rows !== b.rows ||
    a.pixelSize !== b.pixelSize ||
    a.hasCenterBezel !== b.hasCenterBezel ||
    Math.abs(a.primaryCenterPercent - b.primaryCenterPercent) > 0.01 ||
    a.bezelCols.length !== b.bezelCols.length ||
    a.zones.length !== b.zones.length
  ) {
    return false;
  }

  for (let i = 0; i < a.bezelCols.length; i++) {
    if (a.bezelCols[i] !== b.bezelCols[i]) return false;
  }

  for (let i = 0; i < a.zones.length; i++) {
    const za = a.zones[i]!;
    const zb = b.zones[i]!;
    if (
      za.startCol !== zb.startCol ||
      za.endCol !== zb.endCol ||
      za.isPrimary !== zb.isPrimary ||
      za.isNarrow !== zb.isNarrow
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Quietly reads exact OS monitor rectangles via the Window Management API ONLY if
 * permission is already granted — never triggering a browser permission prompt on a screensaver.
 */
export async function probeGrantedPhysicalScreens(): Promise<PhysicalScreenRect[] | null> {
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return null;
    const winAny = window as unknown as {
      getScreenDetails?: () => Promise<{
        screens: Array<{
          left: number;
          top: number;
          width: number;
          height: number;
          isPrimary?: boolean;
        }>;
      }>;
    };
    if (typeof winAny.getScreenDetails !== 'function') return null;
    if (!navigator.permissions?.query) return null;

    const status = await navigator.permissions.query({
      name: 'window-management' as PermissionName,
    });
    if (status.state !== 'granted') return null;

    const details = await winAny.getScreenDetails();
    if (!details?.screens || details.screens.length === 0) return null;

    return details.screens.map((s) => ({
      left: s.left,
      top: s.top,
      width: s.width,
      height: s.height,
      isPrimary: Boolean(s.isPrimary),
    }));
  } catch {
    return null;
  }
}

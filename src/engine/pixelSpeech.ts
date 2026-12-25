import { clamp } from './math.ts';
import type { DisplayLayout } from './displayLayout.ts';

export interface PixelBitmapFont {
  readonly height: number;
  readonly glyphs: Readonly<Record<string, readonly string[]>>;
}

/**
 * Compact proportional 4x6 mixed-case pixel bitmap font.
 * Caps occupy rows 0..4, lowercase x-height occupies rows 1..4, descenders drop to row 5.
 * Rendered at native 1:1 scene pixel size (`dot = pixelSize`) so speech bubbles share the
 * exact same pixel grid as the Yeti, snow, stars, and structures.
 */
export const PIXEL_FONT_4X6: PixelBitmapFont = {
  height: 6,
  glyphs: {
    A: ['0110', '1001', '1111', '1001', '1001', '0000'],
    B: ['1110', '1001', '1110', '1001', '1110', '0000'],
    C: ['0111', '1000', '1000', '1000', '0111', '0000'],
    D: ['1110', '1001', '1001', '1001', '1110', '0000'],
    E: ['1111', '1000', '1110', '1000', '1111', '0000'],
    F: ['1111', '1000', '1110', '1000', '1000', '0000'],
    G: ['0111', '1000', '1011', '1001', '0111', '0000'],
    H: ['1001', '1001', '1111', '1001', '1001', '0000'],
    I: ['111', '010', '010', '010', '111', '000'],
    J: ['0011', '0001', '0001', '1001', '0110', '0000'],
    K: ['1001', '1010', '1100', '1010', '1001', '0000'],
    L: ['1000', '1000', '1000', '1000', '1111', '0000'],
    M: ['10001', '11011', '10101', '10001', '10001', '00000'],
    N: ['1001', '1101', '1011', '1001', '1001', '0000'],
    O: ['0110', '1001', '1001', '1001', '0110', '0000'],
    P: ['1110', '1001', '1110', '1000', '1000', '0000'],
    Q: ['0110', '1001', '1001', '1011', '0111', '0000'],
    R: ['1110', '1001', '1110', '1010', '1001', '0000'],
    S: ['0111', '1000', '0110', '0001', '1110', '0000'],
    T: ['111', '010', '010', '010', '010', '000'],
    U: ['1001', '1001', '1001', '1001', '0110', '0000'],
    V: ['1001', '1001', '1001', '0110', '0110', '0000'],
    W: ['10001', '10001', '10101', '11011', '10001', '00000'],
    X: ['1001', '0110', '0110', '1001', '1001', '0000'],
    Y: ['101', '101', '010', '010', '010', '000'],
    Z: ['1111', '0010', '0100', '1000', '1111', '0000'],
    a: ['0000', '0110', '0001', '0111', '1011', '0000'],
    b: ['1000', '1110', '1001', '1001', '1110', '0000'],
    c: ['000', '011', '100', '100', '011', '000'],
    d: ['0001', '0111', '1001', '1001', '0111', '0000'],
    e: ['0000', '0110', '1111', '1000', '0111', '0000'],
    f: ['011', '100', '111', '100', '100', '000'],
    g: ['0000', '0111', '1001', '0111', '0001', '0110'],
    h: ['100', '111', '101', '101', '101', '000'],
    i: ['1', '0', '1', '1', '1', '0'],
    j: ['01', '00', '01', '01', '01', '10'],
    k: ['100', '101', '110', '101', '101', '000'],
    l: ['10', '10', '10', '10', '01', '00'],
    m: ['00000', '11010', '10101', '10101', '10001', '00000'],
    n: ['000', '110', '101', '101', '101', '000'],
    o: ['000', '010', '101', '101', '010', '000'],
    p: ['0000', '1110', '1001', '1110', '1000', '1000'],
    q: ['0000', '0111', '1001', '0111', '0001', '0001'],
    r: ['000', '101', '110', '100', '100', '000'],
    s: ['0000', '0111', '1100', '0011', '1110', '0000'],
    t: ['010', '111', '010', '010', '001', '000'],
    u: ['000', '101', '101', '101', '011', '000'],
    v: ['000', '101', '101', '101', '010', '000'],
    w: ['00000', '10001', '10101', '10101', '01010', '00000'],
    x: ['000', '101', '010', '010', '101', '000'],
    y: ['000', '101', '101', '011', '001', '110'],
    z: ['000', '111', '001', '010', '111', '000'],
    '0': ['0110', '1001', '1011', '1101', '0110', '0000'],
    '1': ['010', '110', '010', '010', '111', '000'],
    '2': ['1110', '0001', '0110', '1000', '1111', '0000'],
    '3': ['111', '001', '011', '001', '111', '000'],
    '4': ['1001', '1001', '1111', '0001', '0001', '0000'],
    '5': ['1111', '1000', '1110', '0001', '1110', '0000'],
    '6': ['0111', '1000', '1110', '1001', '0110', '0000'],
    '7': ['1111', '0001', '0010', '0100', '0100', '0000'],
    '8': ['0110', '1001', '0110', '1001', '0110', '0000'],
    '9': ['0110', '1001', '0111', '0001', '1110', '0000'],
    ' ': ['00', '00', '00', '00', '00', '00'],
    '.': ['0', '0', '0', '0', '1', '0'],
    ',': ['00', '00', '00', '01', '01', '10'],
    '!': ['1', '1', '1', '0', '1', '0'],
    '?': ['110', '001', '010', '000', '010', '000'],
    "'": ['1', '1', '0', '0', '0', '0'],
    '’': ['1', '1', '0', '0', '0', '0'],
    '"': ['101', '101', '000', '000', '000', '000'],
    '-': ['000', '000', '111', '000', '000', '000'],
    '–': ['000', '000', '111', '000', '000', '000'],
    '—': ['0000', '0000', '1111', '0000', '0000', '0000'],
    ':': ['0', '1', '0', '1', '0', '0'],
    ';': ['00', '01', '00', '01', '01', '10'],
    '/': ['001', '001', '010', '100', '100', '000'],
    '(': ['01', '10', '10', '10', '01', '00'],
    ')': ['10', '01', '01', '01', '10', '00'],
    '&': ['0100', '1010', '0100', '1010', '0101', '0000'],
    '♪': ['0011', '0010', '0010', '1110', '1100', '0000'],
  },
};

export interface MidnightRpgBubbleTheme {
  readonly outerBorder: string;
  readonly frostBorder: string;
  readonly cornerHighlight: string;
  readonly fill: string;
  readonly fillOpaque: string;
  readonly primaryText: string;
  readonly punchlineText: string;
  readonly lyricText: string;
}

/** Option B — 16-bit Midnight RPG dialogue box palette harmonizing with the night sky. */
export const MIDNIGHT_RPG_BUBBLE_THEME: MidnightRpgBubbleTheme = {
  outerBorder: '#020617',
  frostBorder: '#94a3b8',
  cornerHighlight: '#e2e8f0',
  fill: 'rgba(15, 23, 42, 0.94)',
  fillOpaque: '#0f172a',
  primaryText: '#f8fafc',
  punchlineText: '#bae6fd',
  lyricText: '#fde68a',
};

export interface SpeechBubbleLine {
  readonly text: string;
  readonly color: string;
  readonly visible: boolean;
  readonly extraGapBeforePx: number;
}

export interface SpeechBubblePlacement {
  readonly boxX: number;
  readonly boxY: number;
  readonly boxW: number;
  readonly boxH: number;
  readonly tailX: number;
  readonly tailY: number;
  readonly tailSide: 'left' | 'right';
  readonly dot: number;
  readonly padX: number;
  readonly padY: number;
  readonly lineGapPx: number;
  readonly lines: readonly SpeechBubbleLine[];
}

/** Uses native 1:1 scene pixel scale so speech bubble pixels match all scene artwork. */
export function getSpeechDotSize(pixelSize: number): number {
  return Math.max(1, Math.round(pixelSize));
}

/** Measures the exact pixel width of a single line in the given bitmap font and dot size. */
export function measurePixelText(
  text: string,
  dot: number,
  font: PixelBitmapFont = PIXEL_FONT_4X6,
): number {
  if (text.length === 0) return 0;
  const fallback = font.glyphs[' ']!;
  let totalDots = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const glyph = font.glyphs[ch] ?? font.glyphs[ch.toUpperCase()] ?? fallback;
    totalDots += (glyph[0]?.length ?? 2) + (i < text.length - 1 ? 1 : 0);
  }
  return totalDots * dot;
}

/** Wraps a string along word boundaries so no line exceeds `maxWidthPx`. */
export function wrapPixelText(
  text: string,
  maxWidthPx: number,
  dot: number,
  font: PixelBitmapFont = PIXEL_FONT_4X6,
): string[] {
  const trimmed = text.trim();
  if (trimmed.length === 0) return [];
  if (measurePixelText(trimmed, dot, font) <= maxWidthPx) return [trimmed];

  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current.length === 0 ? word : `${current} ${word}`;
    if (current.length === 0 || measurePixelText(candidate, dot, font) <= maxWidthPx) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current.length > 0) lines.push(current);

  return lines;
}

export interface ComputeSpeechBubbleParams {
  readonly setup: string;
  readonly punchline?: string;
  readonly isLyric: boolean;
  readonly showPunchline: boolean;
  readonly pixelSize: number;
  readonly speakerAnchorX: number;
  readonly speakerHeadTopY: number;
  readonly side: 'left' | 'right';
  readonly viewportWidth: number;
  readonly layout?: DisplayLayout;
  readonly theme?: MidnightRpgBubbleTheme;
}

/**
 * Computes compact, bezel-safe, viewport-clamped geometry for a Midnight RPG pixel speech bubble.
 * Pre-sizes the box for both setup and punchline (when a joke) so the box never jumps when the
 * punchline reveals.
 */
export function computeSpeechBubblePlacement(
  params: ComputeSpeechBubbleParams,
): SpeechBubblePlacement {
  const {
    setup,
    punchline,
    isLyric,
    showPunchline,
    pixelSize,
    speakerAnchorX,
    speakerHeadTopY,
    side,
    viewportWidth,
    layout,
    theme = MIDNIGHT_RPG_BUBBLE_THEME,
  } = params;

  const dot = getSpeechDotSize(pixelSize);
  const padX = dot * 3;
  const padY = dot * 3;
  const lineGapPx = dot;
  const sectionGapPx = dot;
  const tailHeightPx = dot * 4;
  const snapToGrid = (px: number): number => Math.round(px / dot) * dot;

  // Determine the horizontal bounds of the speaker's monitor zone so bubbles never cross bezels
  let minBoundX = dot;
  let maxBoundX = Math.max(dot * 30, Math.floor(viewportWidth / dot - 1) * dot);
  if (layout && layout.zones.length > 0) {
    const zone = side === 'left' ? layout.zones[0]! : layout.zones[layout.zones.length - 1]!;
    const safeLeft = zone.safeStartCol * dot;
    const safeRight = zone.safeEndCol * dot;
    if (safeRight - safeLeft >= dot * 48) {
      minBoundX = Math.max(dot, safeLeft);
      maxBoundX = Math.min(Math.floor(viewportWidth / dot - 1) * dot, safeRight);
    } else {
      minBoundX = Math.max(dot, (zone.startCol + 1) * dot);
      maxBoundX = Math.min(Math.floor(viewportWidth / dot - 1) * dot, (zone.endCol - 1) * dot);
    }
  }

  const availableWidth = Math.max(dot * 28, maxBoundX - minBoundX);
  const maxTextWidthPx = Math.min(dot * 94, Math.max(dot * 22, availableWidth - padX * 2));

  const setupLines = wrapPixelText(setup, maxTextWidthPx, dot);
  const punchlineLines = punchline ? wrapPixelText(punchline, maxTextWidthPx, dot) : [];

  const lines: SpeechBubbleLine[] = [];
  for (const text of setupLines) {
    lines.push({
      text,
      color: isLyric ? theme.lyricText : theme.primaryText,
      visible: true,
      extraGapBeforePx: 0,
    });
  }
  for (let i = 0; i < punchlineLines.length; i++) {
    lines.push({
      text: punchlineLines[i]!,
      color: theme.punchlineText,
      visible: showPunchline,
      extraGapBeforePx: i === 0 && setupLines.length > 0 ? sectionGapPx : 0,
    });
  }

  let maxLineW = 0;
  let textTotalH = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const w = measurePixelText(line.text, dot);
    if (w > maxLineW) maxLineW = w;
    textTotalH += PIXEL_FONT_4X6.height * dot;
    if (i > 0) textTotalH += lineGapPx + line.extraGapBeforePx;
  }

  const boxW = Math.max(dot * 18, maxLineW + padX * 2);
  const boxH = Math.max(dot * 12, textTotalH + padY * 2);

  const boxY = Math.max(dot, snapToGrid(speakerHeadTopY - tailHeightPx - dot - boxH));
  const tightHeadroom = boxY + boxH + tailHeightPx > speakerHeadTopY + dot;

  // Anchor slightly inward from the Yeti's head; if snow is so high that headroom is tight,
  // shift cleanly beside the head so the bubble never obscures the Yeti's face.
  const desiredBoxX =
    side === 'left'
      ? snapToGrid(speakerAnchorX + (tightHeadroom ? dot * 8 : -dot * 3))
      : snapToGrid(speakerAnchorX + (tightHeadroom ? -dot * 8 : dot * 3) - boxW);

  const clampedMaxX = Math.max(minBoundX, maxBoundX - boxW);
  const boxX = snapToGrid(clamp(desiredBoxX, minBoundX, clampedMaxX));

  const minTailX = boxX + dot * 5;
  const maxTailX = Math.max(minTailX, boxX + boxW - dot * 8);
  const desiredTailX =
    side === 'left'
      ? snapToGrid(speakerAnchorX + dot * 2)
      : snapToGrid(speakerAnchorX - dot * 5);
  const tailX = snapToGrid(clamp(desiredTailX, minTailX, maxTailX));
  const tailY = boxY + boxH;

  return {
    boxX,
    boxY,
    boxW,
    boxH,
    tailX,
    tailY,
    tailSide: side,
    dot,
    padX,
    padY,
    lineGapPx,
    lines,
  };
}

function fillNotchedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  step: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x + step, y, Math.max(0, w - step * 2), h);
  ctx.fillRect(x, y + step, w, Math.max(0, h - step * 2));
}

export function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  dot: number,
  color: string,
  font: PixelBitmapFont = PIXEL_FONT_4X6,
): void {
  const fallback = font.glyphs[' ']!;
  ctx.fillStyle = color;
  let cursorX = x;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const glyph = font.glyphs[ch] ?? font.glyphs[ch.toUpperCase()] ?? fallback;
    for (let r = 0; r < glyph.length; r++) {
      const row = glyph[r]!;
      for (let c = 0; c < row.length; c++) {
        if (row[c] === '1') {
          ctx.fillRect(cursorX + c * dot, y + r * dot, dot, dot);
        }
      }
    }
    cursorX += ((glyph[0]?.length ?? 2) + 1) * dot;
  }
}

/**
 * Renders the Option B Midnight RPG pixel speech bubble directly onto `ctx`.
 */
export function renderMidnightRpgSpeechBubble(
  ctx: CanvasRenderingContext2D,
  placement: SpeechBubblePlacement,
  alpha = 1,
  theme: MidnightRpgBubbleTheme = MIDNIGHT_RPG_BUBBLE_THEME,
): void {
  if (alpha <= 0.01) return;

  const { boxX, boxY, boxW, boxH, tailX, tailY, tailSide, dot, padX, padY, lineGapPx, lines } =
    placement;
  const s = dot;
  const prevAlpha = ctx.globalAlpha;
  const canRestoreAlpha = typeof prevAlpha === 'number';
  if (canRestoreAlpha && alpha < 0.999) {
    ctx.globalAlpha = prevAlpha * clamp(alpha, 0, 1);
  }

  // 1. Notched 16-bit Midnight RPG layered pixel frame
  fillNotchedRect(ctx, boxX, boxY, boxW, boxH, s, theme.outerBorder);
  fillNotchedRect(ctx, boxX + s, boxY + s, boxW - s * 2, boxH - s * 2, s, theme.frostBorder);
  fillNotchedRect(ctx, boxX + s * 2, boxY + s * 2, boxW - s * 4, boxH - s * 4, s, theme.fill);

  // 2. Crisp bright frost corner pixels
  ctx.fillStyle = theme.cornerHighlight;
  ctx.fillRect(boxX + s * 2, boxY + s * 2, s, s);
  ctx.fillRect(boxX + boxW - s * 3, boxY + s * 2, s, s);
  ctx.fillRect(boxX + s * 2, boxY + boxH - s * 3, s, s);
  ctx.fillRect(boxX + boxW - s * 3, boxY + boxH - s * 3, s, s);

  // 3. Seamless stepped pixel speech tail breaking cleanly through the 2-layer RPG frame
  if (tailSide === 'left') {
    // Open portal in bottom frost & outer borders
    ctx.fillStyle = theme.fillOpaque;
    ctx.fillRect(tailX, tailY - s * 2, s * 3, s * 2);
    ctx.fillStyle = theme.frostBorder;
    ctx.fillRect(tailX - s, tailY - s, s, s);
    ctx.fillRect(tailX + s * 3, tailY - s, s, s);
    // Row 0 below box
    ctx.fillStyle = theme.outerBorder;
    ctx.fillRect(tailX - s * 2, tailY, s * 6, s);
    ctx.fillStyle = theme.frostBorder;
    ctx.fillRect(tailX - s, tailY, s * 4, s);
    ctx.fillStyle = theme.fillOpaque;
    ctx.fillRect(tailX, tailY, s * 2, s);
    // Row 1 below box
    ctx.fillStyle = theme.outerBorder;
    ctx.fillRect(tailX - s * 3, tailY + s, s * 6, s);
    ctx.fillStyle = theme.frostBorder;
    ctx.fillRect(tailX - s * 2, tailY + s, s * 4, s);
    ctx.fillStyle = theme.fillOpaque;
    ctx.fillRect(tailX - s, tailY + s, s * 2, s);
    // Row 2 (frost tip) & Row 3 (outer outline closing tip)
    ctx.fillStyle = theme.outerBorder;
    ctx.fillRect(tailX - s * 3, tailY + s * 2, s * 5, s);
    ctx.fillStyle = theme.frostBorder;
    ctx.fillRect(tailX - s * 2, tailY + s * 2, s * 3, s);
    ctx.fillStyle = theme.outerBorder;
    ctx.fillRect(tailX - s * 3, tailY + s * 3, s * 4, s);
  } else {
    // Open portal in bottom frost & outer borders (exact mirror of left tail)
    ctx.fillStyle = theme.fillOpaque;
    ctx.fillRect(tailX, tailY - s * 2, s * 3, s * 2);
    ctx.fillStyle = theme.frostBorder;
    ctx.fillRect(tailX - s, tailY - s, s, s);
    ctx.fillRect(tailX + s * 3, tailY - s, s, s);
    // Row 0 below box
    ctx.fillStyle = theme.outerBorder;
    ctx.fillRect(tailX - s, tailY, s * 6, s);
    ctx.fillStyle = theme.frostBorder;
    ctx.fillRect(tailX, tailY, s * 4, s);
    ctx.fillStyle = theme.fillOpaque;
    ctx.fillRect(tailX + s, tailY, s * 2, s);
    // Row 1 below box
    ctx.fillStyle = theme.outerBorder;
    ctx.fillRect(tailX, tailY + s, s * 6, s);
    ctx.fillStyle = theme.frostBorder;
    ctx.fillRect(tailX + s, tailY + s, s * 4, s);
    ctx.fillStyle = theme.fillOpaque;
    ctx.fillRect(tailX + s * 2, tailY + s, s * 2, s);
    // Row 2 (frost tip) & Row 3 (outer outline closing tip)
    ctx.fillStyle = theme.outerBorder;
    ctx.fillRect(tailX + s, tailY + s * 2, s * 5, s);
    ctx.fillStyle = theme.frostBorder;
    ctx.fillRect(tailX + s * 2, tailY + s * 2, s * 3, s);
    ctx.fillStyle = theme.outerBorder;
    ctx.fillRect(tailX + s * 2, tailY + s * 3, s * 4, s);
  }

  // 4. Crisp pixel bitmap lines
  let cursorY = boxY + padY;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (i > 0) cursorY += lineGapPx + line.extraGapBeforePx;
    if (line.visible) {
      drawPixelText(ctx, line.text, boxX + padX, cursorY, dot, line.color);
    }
    cursorY += PIXEL_FONT_4X6.height * dot;
  }

  if (canRestoreAlpha && alpha < 0.999) {
    ctx.globalAlpha = prevAlpha;
  }
}

/**
 * Pre-bakes a Midnight RPG speech bubble onto an offscreen canvas so steady-state
 * rendering costs a single GPU-accelerated `drawImage` call per frame at 4K/60Hz.
 */
export function bakeMidnightRpgSpeechBubble(
  placement: SpeechBubblePlacement,
  theme: MidnightRpgBubbleTheme = MIDNIGHT_RPG_BUBBLE_THEME,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, placement.boxW);
  canvas.height = Math.max(1, placement.boxH + placement.dot * 4);
  const bCtx = canvas.getContext('2d');
  if (!bCtx) return null;

  const localPlacement: SpeechBubblePlacement = {
    ...placement,
    boxX: 0,
    boxY: 0,
    tailX: placement.tailX - placement.boxX,
    tailY: placement.boxH,
  };
  renderMidnightRpgSpeechBubble(bCtx, localPlacement, 1, theme);
  return canvas;
}

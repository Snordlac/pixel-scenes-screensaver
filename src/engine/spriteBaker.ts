import type { ColorPalette, SpriteMatrix } from './types.ts';

/**
 * Bakes an ASCII pixel-art sprite into an off-screen HTMLCanvasElement once
 * so rendering at runtime takes a single `ctx.drawImage()` call instead of
 * hundreds of `ctx.fillRect()` calls per frame.
 */
export function bakeSpriteCanvas(
  sprite: SpriteMatrix,
  palette: ColorPalette,
  pixelSize: number,
  flipHorizontal = false,
): HTMLCanvasElement {
  const height = sprite.length;
  const width = sprite[0]?.length ?? 0;

  const offCanvas = document.createElement('canvas');
  offCanvas.width = width * pixelSize;
  offCanvas.height = height * pixelSize;

  const offCtx = offCanvas.getContext('2d');
  if (!offCtx) return offCanvas;

  for (let r = 0; r < height; r++) {
    const rowStr = sprite[r];
    if (!rowStr) continue;
    for (let c = 0; c < width; c++) {
      const srcCol = flipHorizontal ? width - 1 - c : c;
      const ch = rowStr[srcCol];
      if (!ch || ch === '.') continue;
      const color = palette[ch];
      if (color) {
        offCtx.fillStyle = color;
        offCtx.fillRect(c * pixelSize, r * pixelSize, pixelSize, pixelSize);
      }
    }
  }

  return offCanvas;
}

/** Draws a single pixel-grid-aligned cell if within bounds. */
export function drawGridPixel(
  ctx: CanvasRenderingContext2D,
  c: number,
  r: number,
  color: string,
  pixelSize: number,
  cols: number,
  rows: number,
): void {
  if (c >= 0 && c < cols && r >= 0 && r < rows) {
    ctx.fillStyle = color;
    ctx.fillRect(c * pixelSize, r * pixelSize, pixelSize, pixelSize);
  }
}

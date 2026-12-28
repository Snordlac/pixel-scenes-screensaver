import type { DisplayLayout } from './displayLayout.ts';

/**
 * Renders the Dev Inspector overlay showing detected monitor zones, pixel grid dimensions,
 * and physical multi-monitor bezel keep-out seams. Shared across all seasonal scenes.
 */
export function renderMonitorZonesOverlay(
  ctx: CanvasRenderingContext2D,
  layout: DisplayLayout,
  pixelSize: number,
  canvasHeight: number,
): void {
  const ps = pixelSize;
  ctx.save();

  for (const bezelCol of layout.bezelCols) {
    const seamX = bezelCol * ps;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fillRect(seamX - 4 * ps, 0, 8 * ps, canvasHeight);

    ctx.strokeStyle = 'rgba(103, 232, 249, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(seamX, 0);
    ctx.lineTo(seamX, canvasHeight);
    ctx.stroke();
  }

  ctx.setLineDash([]);
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const zone of layout.zones) {
    const centerX = ((zone.startCol + zone.endCol) / 2) * ps;
    const label = `Zone ${zone.index + 1}${zone.isPrimary ? ' (Primary)' : ''} • ${zone.spanCols}×${layout.rows}${zone.isNarrow ? ' • Narrow' : ''}`;
    const pillW = Math.min(zone.spanCols * ps - 16, ctx.measureText(label).width + 20);
    if (pillW < 60) continue;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(centerX - pillW / 2, 16, pillW, 24);
    ctx.strokeStyle = zone.isPrimary ? 'rgba(52, 211, 153, 0.7)' : 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(centerX - pillW / 2, 16, pillW, 24);

    ctx.fillStyle = zone.isPrimary ? '#6ee7b7' : '#bae6fd';
    ctx.fillText(label, centerX, 28);
  }

  ctx.restore();
}

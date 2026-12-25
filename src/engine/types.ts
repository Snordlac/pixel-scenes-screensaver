export type SpriteMatrix = readonly string[];

export type ColorPalette = Readonly<Record<string, string>>;

export interface GridCoord {
  r: number;
  c: number;
}

export interface GroundInterval {
  start: number;
  end: number;
}

export interface Footprint {
  col: number;
  halfWidth: number;
}

export type WindDirection = -1 | 0 | 1;
export type WindStrength = 0 | 1 | 2 | 3 | 4;

export interface ParticleTransferPayload {
  enterSide: 'left' | 'right';
  yRatio: number;
  baseSpeed: number;
  vx: number;
  targetVx: number;
  flutterTimer: number;
  buoyancy: number;
  colorIdx: number;
  colorHex: string;
  ignoreTree: boolean;
}

export interface WindowPeerState {
  id: string;
  screenX: number;
  cols: number;
  spannedScreens: number;
  timestamp: number;
}

export interface ScreensaverScene<TSettings> {
  resize(width: number, height: number): void;
  reset(): void;
  step(): void;
  render(ctx: CanvasRenderingContext2D): void;
  applySettings(settings: TSettings, options?: { rebuildScene?: boolean }): void;
  destroy(): void;
}

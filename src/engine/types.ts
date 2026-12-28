import type { DevEventAction } from './devTools.ts';
import type { DisplayLayout, PhysicalScreenRect } from './displayLayout.ts';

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

export type PixelScale = 6 | 8 | 10 | 12;

export const ALLOWED_PIXEL_SCALES: readonly PixelScale[] = [6, 8, 10, 12];

export type SceneId = string;

export type SceneRotationMode = 'auto-date' | 'fixed' | 'on-reset' | 'timed';

export type RotationIntervalMinutes = 5 | 10 | 15 | 30;

export const ALLOWED_ROTATION_INTERVALS: readonly RotationIntervalMinutes[] = [5, 10, 15, 30];

export interface GlobalScenePreferences extends Record<string, unknown> {
  rotationMode: SceneRotationMode;
  selectedSceneId: SceneId;
  rotationIntervalMinutes: RotationIntervalMinutes;
  pixelSize: PixelScale;
  forcedScreens: number;
}

export interface ParticleWakeZone {
  readonly active: boolean;
  readonly wakeId: number;
  readonly colFloat: number;
  readonly widthCols: number;
  readonly centerRow: number;
  /** Direction of horizontal slipstream shift (+1 right, -1 left). Defaults to +1. */
  readonly pushDir?: -1 | 1;
  /** Vertical half-reach around `centerRow` in grid rows. Defaults to 16. */
  readonly verticalReachRows?: number;
  /** Strength multiplier for horizontal wake displacement. Defaults to 1.0. */
  readonly intensity?: number;
}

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

export interface SceneDiagnostics {
  readonly cols: number;
  readonly rows: number;
  readonly pixelSize: number;
  readonly totalScreens: number;
  readonly fillRatio: number;
  readonly activeBadges: string[];
}

export interface SceneDisplayOverrides {
  readonly windowScreenX?: number;
  readonly primaryScreenWidth?: number;
  readonly physicalScreens?: readonly PhysicalScreenRect[];
}

export interface ScreensaverScene<TSettings> {
  resize(width: number, height: number, displayOverrides?: SceneDisplayOverrides): void;
  reset(): void;
  step(): void;
  render(ctx: CanvasRenderingContext2D): void;
  applySettings(settings: TSettings, options?: { rebuildScene?: boolean }): void;
  destroy(): void;
}

export interface ManagedScreensaverScene<TSettings> extends ScreensaverScene<TSettings> {
  getDiagnostics(): SceneDiagnostics;
  getDisplayLayout(): DisplayLayout;
  setShowMonitorZones(show: boolean): void;
  toggleMonitorZones(): boolean;
  triggerResetSweep(): string;
  getDevActions(helpers: SceneDevActionHelpers<TSettings>): readonly DevEventAction[];
}

export interface SceneDevActionHelpers<TSettings> {
  getCurrentSettings(): TSettings;
  patchSettings(patch: Partial<TSettings>, options?: { rebuildScene?: boolean }): void;
}

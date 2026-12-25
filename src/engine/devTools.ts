/**
 * Season-agnostic Dev Tools & Event Preview contract.
 * Every seasonal fork (Christmas, Winter, Spring, Summer, Autumn) simply declares
 * its own list of trigger actions and telemetry snapshot, and reuses the same
 * collapsible Dev Panel UI without duplicating any DOM boilerplate.
 */

export interface DevEventAction {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly variant?: 'primary' | 'accent' | 'warning';
  readonly run: () => string | void;
}

export interface DevTelemetrySnapshot {
  readonly fps: number;
  readonly cols: number;
  readonly rows: number;
  readonly pixelSize: number;
  readonly totalScreens: number;
  readonly fillRatio: number;
  readonly speedMultiplier: number;
  readonly paused: boolean;
  readonly activeBadges: readonly string[];
}

export interface DevToolsProvider {
  readonly actions: readonly DevEventAction[];
  /** Label shown above the accumulation fill percentage stat (e.g. "Snow", "Leaves", "Petals"). */
  readonly fillLabel?: string;
  /** Tooltip for the Reset button in the simulation row. */
  readonly resetTooltip?: string;
  /** Minimum viewport dimensions below which the panel hides (Windows screensaver preview panes). */
  readonly minViewportWidth?: number;
  readonly minViewportHeight?: number;
  getTelemetry(): DevTelemetrySnapshot;
  toggleFastForward(): number;
  togglePause(): boolean;
}

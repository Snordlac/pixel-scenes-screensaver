export const FIXED_STEP_HZ = 60;
export const FIXED_STEP_MS = 1000 / FIXED_STEP_HZ;
export const MAX_DELTA_MS = 100;
export const MAX_STEPS_PER_FRAME = 4;

export interface AccumulatorResult {
  steps: number;
  remainderMs: number;
}

/**
 * Pure fixed-timestep accumulator step calculation.
 * Guarantees deterministic 60Hz simulation speed across 30Hz, 60Hz, 120Hz, 144Hz,
 * and 240Hz displays while clamping sleep/background spikes to avoid spiral-of-death freezes.
 */
export function advanceAccumulator(
  accumulatorMs: number,
  rawDeltaMs: number,
  stepMs = FIXED_STEP_MS,
  maxDeltaMs = MAX_DELTA_MS,
  maxSteps = MAX_STEPS_PER_FRAME,
): AccumulatorResult {
  const safeDelta = Math.max(0, Math.min(rawDeltaMs, maxDeltaMs));
  let nextAcc = accumulatorMs + safeDelta;
  let steps = 0;

  while (nextAcc >= stepMs && steps < maxSteps) {
    nextAcc -= stepMs;
    steps++;
  }

  // If we hit the maxSteps cap (e.g. severe stall), shed excess backlog cleanly
  if (steps === maxSteps && nextAcc >= stepMs) {
    nextAcc = 0;
  }

  return { steps, remainderMs: nextAcc };
}

/**
 * Manages a 60Hz fixed-timestep requestAnimationFrame loop with clean pause/resume
 * and automatic background-tab throttling protection.
 */
export class FixedTimestepLoop {
  private rafId: number | null = null;
  private lastTimestampMs: number | null = null;
  private accumulatorMs = 0;
  private paused = false;
  private running = false;
  private speedMultiplier = 1;

  // Lightweight rolling FPS measurement (updated once every ~500ms)
  private fpsFrameCount = 0;
  private fpsWindowStartMs: number | null = null;
  private measuredFps = 0;

  private readonly onStep: () => void;
  private readonly onRender: () => void;

  constructor(onStep: () => void, onRender: () => void) {
    this.onStep = onStep;
    this.onRender = onRender;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestampMs = null;
    this.accumulatorMs = 0;
    this.fpsFrameCount = 0;
    this.fpsWindowStartMs = null;
    // Render frame 0 immediately so the canvas is never blank on startup
    this.onRender();
    this.rafId = requestAnimationFrame(this.tick);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastTimestampMs = null;
    this.accumulatorMs = 0;
    this.measuredFps = 0;
  }

  public pause(): void {
    this.paused = true;
    this.lastTimestampMs = null;
    this.fpsWindowStartMs = null;
    this.fpsFrameCount = 0;
  }

  public resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.lastTimestampMs = null;
    this.fpsWindowStartMs = null;
    this.fpsFrameCount = 0;
  }

  public togglePause(): boolean {
    if (this.paused) {
      this.resume();
    } else {
      this.pause();
    }
    return this.paused;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setSpeedMultiplier(multiplier: number): void {
    const safe = Math.max(1, Math.min(10, Math.round(multiplier)));
    this.speedMultiplier = safe;
  }

  public getSpeedMultiplier(): number {
    return this.speedMultiplier;
  }

  public getMeasuredFps(): number {
    return this.paused ? 0 : this.measuredFps;
  }

  private readonly tick = (timestampMs: number): void => {
    if (!this.running) return;

    if (!this.paused) {
      if (this.lastTimestampMs === null) {
        this.lastTimestampMs = timestampMs;
      }

      const rawDelta = timestampMs - this.lastTimestampMs;
      this.lastTimestampMs = timestampMs;

      const { steps, remainderMs } = advanceAccumulator(this.accumulatorMs, rawDelta);
      this.accumulatorMs = remainderMs;

      const totalSteps = steps * this.speedMultiplier;
      for (let i = 0; i < totalSteps; i++) {
        this.onStep();
      }

      if (steps > 0) {
        this.onRender();
        this.recordRenderFrame(timestampMs);
      }
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  private recordRenderFrame(timestampMs: number): void {
    if (this.fpsWindowStartMs === null) {
      this.fpsWindowStartMs = timestampMs;
      this.fpsFrameCount = 1;
      return;
    }

    this.fpsFrameCount++;
    const elapsed = timestampMs - this.fpsWindowStartMs;
    if (elapsed >= 500) {
      this.measuredFps = Math.round((this.fpsFrameCount * 1000) / elapsed);
      this.fpsWindowStartMs = timestampMs;
      this.fpsFrameCount = 0;
    }
  }
}

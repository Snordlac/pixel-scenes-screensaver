import type { HudSchema } from '../ui/hudShell.ts';
import type { DisplayLayout } from './displayLayout.ts';
import type { SweepTransitionPalette } from './sweepTransition.ts';
import type { ManagedScreensaverScene, SceneId } from './types.ts';

/**
 * Calendar date window (1-indexed month & day, inclusive).
 * Supports year-wrapping ranges such as Dec 1 (12/1) through Jan 6 (1/6).
 */
export interface SceneDateRange {
  readonly startMonth: number;
  readonly startDay: number;
  readonly endMonth: number;
  readonly endDay: number;
  /** Higher priority wins when two date ranges overlap (e.g. Christmas Dec 1–Jan 6 over general Winter). */
  readonly priority?: number;
}

export interface SceneCreateContext<TSettings> {
  readonly initialSettings: TSettings;
  readonly onMultiScreenStatusChange?: (totalScreens: number) => void;
  readonly onDisplayLayoutChange?: (layout: DisplayLayout) => void;
  /**
   * Invoked when the scene hits its full-accumulation reset threshold.
   * Return `true` if the parent controller intercepted the reset (e.g. to sweep into the next scene).
   */
  readonly onFullResetReached?: () => boolean;
  readonly enableOffscreenCache?: boolean;
}

export interface SceneDefinition<
  TSettings extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly id: SceneId;
  readonly name: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly fillLabel: string;
  readonly resetTooltip: string;
  readonly sweepPalette: SweepTransitionPalette;
  /** Optional date ranges for Auto-by-Date seasonal selection. */
  readonly dateRanges?: readonly SceneDateRange[];
  /** Human-readable seasonal window label shown in Auto-by-Date hints (e.g. "Dec 1 – Jan 6"). */
  readonly autoDateWindowLabel?: string;
  /** Fallback rank when no explicit date range matches (higher wins; default 0). */
  readonly fallbackPriority?: number;
  readonly hudSchema: HudSchema<TSettings>;
  readonly defaultSettings: TSettings;
  readonly sanitizeSettings: (raw: Partial<TSettings>, defaults: TSettings) => TSettings;
  readonly createScene: (context: SceneCreateContext<TSettings>) => ManagedScreensaverScene<TSettings>;
}

/**
 * Checks whether a local calendar `date` falls inside an inclusive `SceneDateRange`.
 * Handles both intra-year ranges (e.g. Mar 1 – May 31) and year-wrapping ranges (e.g. Dec 1 – Jan 6).
 */
export function isDateInRange(date: Date, range: SceneDateRange): boolean {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const key = month * 100 + day;
  const startKey = range.startMonth * 100 + range.startDay;
  const endKey = range.endMonth * 100 + range.endDay;

  if (startKey <= endKey) {
    return key >= startKey && key <= endKey;
  }
  // Year wrap (e.g. Dec 1 .. Jan 6)
  return key >= startKey || key <= endKey;
}

/**
 * Central registry for all seasonal scenes in Pixel Scenes Screensaver.
 * Adding a new seasonal scene (Spring, Summer, Autumn) simply registers one `SceneDefinition`.
 */
export class SceneRegistry {
  private readonly definitions: SceneDefinition<Record<string, unknown>>[] = [];
  private readonly byId = new Map<SceneId, SceneDefinition<Record<string, unknown>>>();

  public register<TSettings extends Record<string, unknown>>(
    definition: SceneDefinition<TSettings>,
  ): this {
    const widened = definition as unknown as SceneDefinition<Record<string, unknown>>;
    if (this.byId.has(definition.id)) {
      const existingIdx = this.definitions.findIndex((d) => d.id === definition.id);
      if (existingIdx >= 0) {
        this.definitions[existingIdx] = widened;
      }
    } else {
      this.definitions.push(widened);
    }
    this.byId.set(definition.id, widened);
    return this;
  }

  public get(id: SceneId): SceneDefinition<Record<string, unknown>> | undefined {
    return this.byId.get(id);
  }

  public has(id: SceneId): boolean {
    return this.byId.has(id);
  }

  public getAll(): readonly SceneDefinition<Record<string, unknown>>[] {
    return this.definitions;
  }

  public getIds(): SceneId[] {
    return this.definitions.map((d) => d.id);
  }

  public getDefaultSceneId(): SceneId {
    if (this.definitions.length === 0) {
      throw new Error('SceneRegistry has no registered scenes.');
    }
    let best = this.definitions[0]!;
    let bestPriority = best.fallbackPriority ?? 0;
    for (let i = 1; i < this.definitions.length; i++) {
      const candidate = this.definitions[i]!;
      const priority = candidate.fallbackPriority ?? 0;
      if (priority > bestPriority) {
        best = candidate;
        bestPriority = priority;
      }
    }
    return best.id;
  }

  public getNextSceneId(currentId: SceneId): SceneId {
    if (this.definitions.length === 0) {
      throw new Error('SceneRegistry has no registered scenes.');
    }
    const idx = this.definitions.findIndex((d) => d.id === currentId);
    if (idx < 0) return this.definitions[0]!.id;
    return this.definitions[(idx + 1) % this.definitions.length]!.id;
  }

  /**
   * Resolves the best scene for the given local calendar date using registered `dateRanges`
   * (highest matching `priority` wins), falling back to the highest `fallbackPriority` scene.
   */
  public resolveAutoDateSceneId(now: Date = new Date()): SceneId {
    let matchedId: SceneId | null = null;
    let matchedPriority = -Infinity;

    for (const def of this.definitions) {
      if (!def.dateRanges || def.dateRanges.length === 0) continue;
      for (const range of def.dateRanges) {
        if (isDateInRange(now, range)) {
          const priority = range.priority ?? 0;
          if (priority > matchedPriority) {
            matchedPriority = priority;
            matchedId = def.id;
          }
        }
      }
    }

    return matchedId ?? this.getDefaultSceneId();
  }
}

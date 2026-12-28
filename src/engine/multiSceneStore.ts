import { clamp } from './math.ts';
import type { SceneRegistry } from './sceneRegistry.ts';
import type { StorageLike } from './settingsStore.ts';
import {
  ALLOWED_PIXEL_SCALES,
  ALLOWED_ROTATION_INTERVALS,
  type GlobalScenePreferences,
  type PixelScale,
  type RotationIntervalMinutes,
  type SceneId,
  type SceneRotationMode,
} from './types.ts';

export const MULTI_SCENE_STORAGE_KEY = 'pixel_scenes_settings_v2';
export const LEGACY_CHRISTMAS_STORAGE_KEY = 'pixel_christmas_settings_v1';

export interface MultiScenePersistedState {
  readonly version: 2;
  readonly global: GlobalScenePreferences;
  readonly scenes: Record<SceneId, Record<string, unknown>>;
}

export const DEFAULT_GLOBAL_PREFERENCES: GlobalScenePreferences = {
  rotationMode: 'auto-date',
  selectedSceneId: 'winter',
  rotationIntervalMinutes: 10,
  pixelSize: 8,
  forcedScreens: 0,
};

function sanitizePixelScale(value: unknown, fallback: PixelScale): PixelScale {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  let closest: PixelScale = fallback;
  let bestDist = Infinity;
  for (const scale of ALLOWED_PIXEL_SCALES) {
    const dist = Math.abs(scale - value);
    if (dist < bestDist) {
      bestDist = dist;
      closest = scale;
    }
  }
  return closest;
}

function sanitizeRotationMode(value: unknown, fallback: SceneRotationMode): SceneRotationMode {
  if (
    value === 'auto-date' ||
    value === 'fixed' ||
    value === 'on-reset' ||
    value === 'timed'
  ) {
    return value;
  }
  return fallback;
}

function sanitizeRotationInterval(
  value: unknown,
  fallback: RotationIntervalMinutes,
): RotationIntervalMinutes {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  let closest: RotationIntervalMinutes = fallback;
  let bestDist = Infinity;
  for (const allowed of ALLOWED_ROTATION_INTERVALS) {
    const dist = Math.abs(allowed - value);
    if (dist < bestDist) {
      bestDist = dist;
      closest = allowed;
    }
  }
  return closest;
}

export function sanitizeGlobalPreferences(
  raw: Partial<GlobalScenePreferences>,
  registry: SceneRegistry,
  defaults: GlobalScenePreferences = DEFAULT_GLOBAL_PREFERENCES,
): GlobalScenePreferences {
  const defaultScene = registry.has(defaults.selectedSceneId)
    ? defaults.selectedSceneId
    : registry.getDefaultSceneId();

  const selectedSceneId =
    typeof raw.selectedSceneId === 'string' && registry.has(raw.selectedSceneId)
      ? raw.selectedSceneId
      : defaultScene;

  const forcedScreensRaw =
    typeof raw.forcedScreens === 'number' && Number.isFinite(raw.forcedScreens)
      ? raw.forcedScreens
      : defaults.forcedScreens;

  return {
    rotationMode: sanitizeRotationMode(raw.rotationMode, defaults.rotationMode),
    selectedSceneId,
    rotationIntervalMinutes: sanitizeRotationInterval(
      raw.rotationIntervalMinutes,
      defaults.rotationIntervalMinutes,
    ),
    pixelSize: sanitizePixelScale(raw.pixelSize, defaults.pixelSize),
    forcedScreens: Math.round(clamp(forcedScreensRaw, 0, 4)),
  };
}

/**
 * Unified multi-scene persistence layer storing:
 * - Global display & rotation preferences (`rotationMode`, `selectedSceneId`,
 *   `rotationIntervalMinutes`, `pixelSize`, `forcedScreens`)
 * - Per-scene weather & scene-specific preferences under `scenes[sceneId]`
 *
 * Automatically migrates legacy v1.5.0 `pixel_christmas_settings_v1` settings on first load
 * so existing users preserve their Pixel Scale, Screen count, and Christmas weather tuning.
 */
export class MultiSceneSettingsStore {
  private readonly registry: SceneRegistry;
  private readonly storageKey: string;
  private readonly legacyChristmasKey: string;
  private readonly storage: StorageLike | null;
  private state: MultiScenePersistedState;

  constructor(
    registry: SceneRegistry,
    options?: {
      storageKey?: string;
      legacyChristmasKey?: string;
      storage?: StorageLike | null;
    },
  ) {
    this.registry = registry;
    this.storageKey = options?.storageKey ?? MULTI_SCENE_STORAGE_KEY;
    this.legacyChristmasKey = options?.legacyChristmasKey ?? LEGACY_CHRISTMAS_STORAGE_KEY;
    this.storage = options?.storage !== undefined ? options.storage : this.detectStorage();
    this.state = this.loadState();
  }

  public getGlobalPreferences(): GlobalScenePreferences {
    return { ...this.state.global };
  }

  public getSceneSettings<TSettings extends Record<string, unknown>>(sceneId: SceneId): TSettings {
    const def = this.registry.get(sceneId);
    if (!def) {
      throw new Error(`Unknown scene id: ${sceneId}`);
    }
    const stored = this.state.scenes[sceneId] ?? {};
    const merged: Record<string, unknown> = {
      ...def.defaultSettings,
      ...stored,
      pixelSize: this.state.global.pixelSize,
      forcedScreens: this.state.global.forcedScreens,
    };
    return def.sanitizeSettings(merged, def.defaultSettings) as TSettings;
  }

  public updateGlobalPreferences(
    patch: Partial<GlobalScenePreferences>,
  ): GlobalScenePreferences {
    const nextGlobal = sanitizeGlobalPreferences(
      { ...this.state.global, ...patch },
      this.registry,
      DEFAULT_GLOBAL_PREFERENCES,
    );
    this.state = {
      version: 2,
      global: nextGlobal,
      scenes: this.state.scenes,
    };
    this.persist();
    return { ...nextGlobal };
  }

  public saveSceneSettings(
    sceneId: SceneId,
    nextSettings: Record<string, unknown>,
  ): { global: GlobalScenePreferences; scene: Record<string, unknown> } {
    const def = this.registry.get(sceneId);
    if (!def) {
      throw new Error(`Unknown scene id: ${sceneId}`);
    }

    const sanitized = def.sanitizeSettings(nextSettings, def.defaultSettings);

    // Keep global display preferences synchronized when adjusted via the scene's Display controls
    const nextGlobal = sanitizeGlobalPreferences(
      {
        ...this.state.global,
        pixelSize:
          typeof sanitized['pixelSize'] === 'number'
            ? (sanitized['pixelSize'] as PixelScale)
            : this.state.global.pixelSize,
        forcedScreens:
          typeof sanitized['forcedScreens'] === 'number'
            ? (sanitized['forcedScreens'] as number)
            : this.state.global.forcedScreens,
      },
      this.registry,
      DEFAULT_GLOBAL_PREFERENCES,
    );

    const perSceneOnly: Record<string, unknown> = { ...sanitized };
    delete perSceneOnly['pixelSize'];
    delete perSceneOnly['forcedScreens'];

    this.state = {
      version: 2,
      global: nextGlobal,
      scenes: {
        ...this.state.scenes,
        [sceneId]: perSceneOnly,
      },
    };
    this.persist();

    return {
      global: { ...nextGlobal },
      scene: this.getSceneSettings(sceneId),
    };
  }

  public resetSceneDefaults(sceneId: SceneId): Record<string, unknown> {
    const def = this.registry.get(sceneId);
    if (!def) {
      throw new Error(`Unknown scene id: ${sceneId}`);
    }

    const nextScenes = { ...this.state.scenes };
    delete nextScenes[sceneId];

    // Also reset global display preferences (pixelSize & forcedScreens) while preserving rotation mode
    const nextGlobal = sanitizeGlobalPreferences(
      {
        ...this.state.global,
        pixelSize: DEFAULT_GLOBAL_PREFERENCES.pixelSize,
        forcedScreens: DEFAULT_GLOBAL_PREFERENCES.forcedScreens,
      },
      this.registry,
      DEFAULT_GLOBAL_PREFERENCES,
    );

    this.state = {
      version: 2,
      global: nextGlobal,
      scenes: nextScenes,
    };
    this.persist();
    return this.getSceneSettings(sceneId);
  }

  public resetAll(): MultiScenePersistedState {
    if (this.storage) {
      try {
        this.storage.removeItem(this.storageKey);
      } catch {
        // Ignore storage errors
      }
    }
    this.state = this.buildDefaultState();
    return this.state;
  }

  private buildDefaultState(): MultiScenePersistedState {
    return {
      version: 2,
      global: sanitizeGlobalPreferences(DEFAULT_GLOBAL_PREFERENCES, this.registry),
      scenes: {},
    };
  }

  private loadState(): MultiScenePersistedState {
    const fallback = this.buildDefaultState();
    if (!this.storage) return fallback;

    try {
      const rawV2 = this.storage.getItem(this.storageKey);
      if (rawV2) {
        const parsed: unknown = JSON.parse(rawV2);
        if (parsed && typeof parsed === 'object') {
          const obj = parsed as Partial<MultiScenePersistedState>;
          const global = sanitizeGlobalPreferences(
            (obj.global ?? {}) as Partial<GlobalScenePreferences>,
            this.registry,
            DEFAULT_GLOBAL_PREFERENCES,
          );
          const scenes: Record<SceneId, Record<string, unknown>> = {};
          if (obj.scenes && typeof obj.scenes === 'object') {
            for (const [id, rawScene] of Object.entries(obj.scenes)) {
              const def = this.registry.get(id);
              if (!def || !rawScene || typeof rawScene !== 'object') continue;
              const sanitized = def.sanitizeSettings(
                rawScene as Record<string, unknown>,
                def.defaultSettings,
              );
              const perScene: Record<string, unknown> = { ...sanitized };
              delete perScene['pixelSize'];
              delete perScene['forcedScreens'];
              scenes[id] = perScene;
            }
          }
          return { version: 2, global, scenes };
        }
      }
    } catch {
      // Ignore malformed v2 JSON and try legacy migration
    }

    // Seamless one-time migration from v1.5.0 single-scene Christmas settings
    try {
      const rawLegacy = this.storage.getItem(this.legacyChristmasKey);
      if (rawLegacy) {
        const parsed: unknown = JSON.parse(rawLegacy);
        if (parsed && typeof parsed === 'object') {
          const legacy = parsed as Record<string, unknown>;
          const migratedGlobal = sanitizeGlobalPreferences(
            {
              ...DEFAULT_GLOBAL_PREFERENCES,
              pixelSize:
                typeof legacy['pixelSize'] === 'number'
                  ? (legacy['pixelSize'] as PixelScale)
                  : DEFAULT_GLOBAL_PREFERENCES.pixelSize,
              forcedScreens:
                typeof legacy['forcedScreens'] === 'number'
                  ? (legacy['forcedScreens'] as number)
                  : DEFAULT_GLOBAL_PREFERENCES.forcedScreens,
            },
            this.registry,
            DEFAULT_GLOBAL_PREFERENCES,
          );

          const scenes: Record<SceneId, Record<string, unknown>> = {};
          const christmasDef = this.registry.get('christmas');
          if (christmasDef) {
            const sanitizedChristmas = christmasDef.sanitizeSettings(
              legacy,
              christmasDef.defaultSettings,
            );
            const perScene: Record<string, unknown> = { ...sanitizedChristmas };
            delete perScene['pixelSize'];
            delete perScene['forcedScreens'];
            scenes['christmas'] = perScene;
          }

          const migrated: MultiScenePersistedState = {
            version: 2,
            global: migratedGlobal,
            scenes,
          };
          this.state = migrated;
          this.persist();
          return migrated;
        }
      }
    } catch {
      // Ignore malformed legacy storage
    }

    return fallback;
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch {
      // Ignore quota / privacy errors
    }
  }

  private detectStorage(): StorageLike | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
    } catch {
      // Restricted browser/WebView2 context
    }
    return null;
  }
}

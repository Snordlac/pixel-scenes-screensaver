import {
  ALLOWED_ROTATION_INTERVALS,
  type GlobalScenePreferences,
  type RotationIntervalMinutes,
  type SceneId,
  type SceneRotationMode,
} from './types.ts';

export interface HostSceneConfig {
  readonly isWindowsHost: boolean;
  readonly rotationMode?: SceneRotationMode;
  readonly selectedSceneId?: SceneId;
  readonly rotationIntervalMinutes?: RotationIntervalMinutes;
}

interface RawHostInjectedConfig {
  isWindowsHost?: unknown;
  rotationMode?: unknown;
  selectedSceneId?: unknown;
  rotationIntervalMinutes?: unknown;
}

interface WebView2ChromeGlobal {
  webview?: {
    postMessage?: (message: string) => void;
  };
}

declare global {
  interface Window {
    __PIXEL_SCENES_HOST__?: RawHostInjectedConfig;
    chrome?: WebView2ChromeGlobal;
  }
}

function parseRotationMode(value: unknown): SceneRotationMode | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase();
  if (
    normalized === 'auto-date' ||
    normalized === 'fixed' ||
    normalized === 'on-reset' ||
    normalized === 'timed'
  ) {
    return normalized;
  }
  return undefined;
}

function parseRotationInterval(value: unknown): RotationIntervalMinutes | undefined {
  const num = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(num)) return undefined;
  let closest: RotationIntervalMinutes = 10;
  let bestDist = Infinity;
  for (const allowed of ALLOWED_ROTATION_INTERVALS) {
    const dist = Math.abs(allowed - num);
    if (dist < bestDist) {
      bestDist = dist;
      closest = allowed;
    }
  }
  return closest;
}

function parseSceneId(value: unknown): SceneId | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().toLowerCase();
  return /^[a-z0-9_-]{1,32}$/.test(trimmed) ? trimmed : undefined;
}

/**
 * Reads optional initial scene/rotation overrides injected by the Windows `.scr` WebView2 host
 * (`window.__PIXEL_SCENES_HOST__`) or URL query parameters (`?scene=winter&rotation=timed&interval=10`).
 */
export function readHostSceneConfig(): HostSceneConfig | null {
  if (typeof window === 'undefined') return null;

  const injected = window.__PIXEL_SCENES_HOST__;
  if (injected && typeof injected === 'object') {
    return {
      isWindowsHost: Boolean(injected.isWindowsHost),
      rotationMode: parseRotationMode(injected.rotationMode),
      selectedSceneId: parseSceneId(injected.selectedSceneId),
      rotationIntervalMinutes: parseRotationInterval(injected.rotationIntervalMinutes),
    };
  }

  try {
    if (typeof window.location?.search === 'string' && window.location.search.length > 1) {
      const params = new URLSearchParams(window.location.search);
      const rotationMode = parseRotationMode(params.get('rotation'));
      const selectedSceneId = parseSceneId(params.get('scene'));
      const rotationIntervalMinutes = parseRotationInterval(params.get('interval'));
      if (rotationMode || selectedSceneId || rotationIntervalMinutes) {
        return {
          isWindowsHost: false,
          rotationMode,
          selectedSceneId,
          rotationIntervalMinutes,
        };
      }
    }
  } catch {
    // Ignore restricted URL access
  }

  return null;
}

/**
 * Sends updated Scene Selector & Rotation preferences back to the native Windows `.scr`
 * WebView2 host so changes made inside the in-canvas Controls drawer immediately persist
 * to `HKCU\Software\PixelScenes` and stay in sync with Windows Screen Saver Settings.
 */
export function notifyHostSceneSettings(
  prefs: Pick<GlobalScenePreferences, 'rotationMode' | 'selectedSceneId' | 'rotationIntervalMinutes'>,
): void {
  if (typeof window === 'undefined') return;
  try {
    const postMessage = window.chrome?.webview?.postMessage;
    if (typeof postMessage !== 'function') return;
    const payload = `sceneSettings|${prefs.rotationMode}|${prefs.selectedSceneId}|${prefs.rotationIntervalMinutes}`;
    postMessage.call(window.chrome?.webview, payload);
  } catch {
    // Ignore non-WebView2 or restricted host messaging errors
  }
}

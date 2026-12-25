export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Defensive JSON persistence layer for user screensaver settings.
 * Gracefully degrades to in-memory defaults when localStorage is unavailable
 * (e.g. restricted WebView2 file:// contexts or headless test environments).
 */
export class SettingsStore<T extends Record<string, unknown>> {
  private readonly storageKey: string;
  private readonly defaults: T;
  private readonly sanitize: (raw: Partial<T>, defaults: T) => T;
  private readonly storage: StorageLike | null;

  constructor(
    storageKey: string,
    defaults: T,
    sanitize: (raw: Partial<T>, defaults: T) => T,
    storage?: StorageLike | null,
  ) {
    this.storageKey = storageKey;
    this.defaults = { ...defaults };
    this.sanitize = sanitize;

    if (storage !== undefined) {
      this.storage = storage;
    } else {
      this.storage = this.detectStorage();
    }
  }

  public load(): T {
    if (!this.storage) return { ...this.defaults };

    try {
      const rawJson = this.storage.getItem(this.storageKey);
      if (!rawJson) return { ...this.defaults };
      const parsed: unknown = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== 'object') {
        return { ...this.defaults };
      }
      return this.sanitize(parsed as Partial<T>, this.defaults);
    } catch {
      return { ...this.defaults };
    }
  }

  public save(settings: T): void {
    if (!this.storage) return;
    try {
      const sanitized = this.sanitize(settings, this.defaults);
      this.storage.setItem(this.storageKey, JSON.stringify(sanitized));
    } catch {
      // Ignore quota or privacy-mode storage errors
    }
  }

  public reset(): T {
    if (this.storage) {
      try {
        this.storage.removeItem(this.storageKey);
      } catch {
        // Ignore storage errors
      }
    }
    return { ...this.defaults };
  }

  private detectStorage(): StorageLike | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
    } catch {
      // Blocked by WebView2 / browser policy
    }
    return null;
  }
}

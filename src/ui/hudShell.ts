import type { DisplayLayout } from '../engine/displayLayout.ts';
import { ICONS } from './icons.ts';

export interface HudThemePalette {
  readonly accentHex: string;
  readonly accentSoftHex: string;
  readonly accentBorderRgba: string;
  readonly brandIconHex: string;
  readonly accentBgRgba?: string;
  readonly accentBgStrongRgba?: string;
  readonly toggleAccentHex?: string;
  readonly toggleSoftHex?: string;
}

function hexToRgba(hex: string, alpha: number, fallback: string): string {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface HudPreset<TSettings> {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly values: Partial<TSettings>;
}

export interface HudRangeControl<TSettings> {
  readonly type: 'range';
  readonly key: keyof TSettings & string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly valueTone?: 'accent' | 'teal' | 'emerald';
  readonly rebuildScene?: boolean;
  readonly title?: string;
  readonly formatValue: (value: number) => string;
  readonly onAfterChange?: (draft: TSettings) => void;
}

export interface HudToggleControl<TSettings> {
  readonly type: 'toggle';
  readonly key: keyof TSettings & string;
  readonly label: string;
  readonly hint?: string;
  readonly rebuildScene?: boolean;
}

export interface HudSegmentedOption {
  readonly value: number | string;
  readonly label: string;
  readonly title?: string;
}

export interface HudSegmentedControl<TSettings> {
  readonly type: 'segmented';
  readonly key: keyof TSettings & string;
  readonly label: string;
  readonly options: readonly HudSegmentedOption[];
  readonly rebuildScene?: boolean;
}

export type HudControlSpec<TSettings> =
  | HudRangeControl<TSettings>
  | HudToggleControl<TSettings>
  | HudSegmentedControl<TSettings>;

export interface HudSection<TSettings> {
  readonly id: string;
  readonly title: string;
  readonly iconSvg: string;
  readonly tone?: 'accent' | 'teal' | 'emerald';
  readonly controls: readonly HudControlSpec<TSettings>[];
}

export interface HudSchema<TSettings> {
  readonly title: string;
  readonly subtitle: string;
  readonly brandIconSvg: string;
  readonly brandIconSpin?: boolean;
  readonly controlsHeading: string;
  readonly clearActionLabel: string;
  readonly welcomePrompt: string;
  readonly footerTagline: string;
  readonly uiHideDelayMs: number;
  readonly minViewportWidth: number;
  readonly minViewportHeight: number;
  readonly theme: HudThemePalette;
  readonly presets?: readonly HudPreset<TSettings>[];
  readonly sections: readonly HudSection<TSettings>[];
}

export interface HudShellCallbacks<TSettings> {
  onSettingsChange: (next: TSettings, options?: { rebuildScene?: boolean }) => void;
  onClearScene: () => void;
  onResetDefaults: () => TSettings;
  onToggleDevPanel: () => boolean;
  /** Called when the user clicks the canvas outside HUD/Dev drawers so sibling panels can close. */
  onOutsideCanvasClick?: () => void;
}

/**
 * Pure helper checking whether `settings` currently matches all fields of a preset.
 */
export function matchesPreset<TSettings extends Record<string, unknown>>(
  settings: TSettings,
  preset: HudPreset<TSettings>,
): boolean {
  for (const [key, expected] of Object.entries(preset.values)) {
    const actual = settings[key];
    if (typeof actual === 'number' && typeof expected === 'number') {
      if (Math.abs(actual - expected) > 0.001) return false;
    } else if (actual !== expected) {
      return false;
    }
  }
  return true;
}

/**
 * Season-agnostic, schema-driven HUD overlay shell.
 *
 * Future seasonal forks (Winter, Spring, Summer, Autumn) simply supply a declarative
 * `HudSchema<TSettings>` defining their theme palette, presets, and control sections
 * without rewriting any DOM, inactivity-fade, fullscreen, or WebView2 logic.
 */
export class HudShell<TSettings extends Record<string, unknown>> {
  private readonly root: HTMLElement;
  private readonly schema: HudSchema<TSettings>;
  private readonly callbacks: HudShellCallbacks<TSettings>;
  private settings: TSettings;

  private overlayEl!: HTMLDivElement;
  private settingsPanelEl!: HTMLDivElement;
  private welcomePromptEl!: HTMLDivElement;
  private welcomePromptTextEl!: HTMLSpanElement;
  private statusEl!: HTMLSpanElement;
  private pausedBadgeEl!: HTMLSpanElement;
  private topDevBtnEl!: HTMLButtonElement;
  private menuDevBtnLabelEl!: HTMLSpanElement;

  private readonly rangeBindings = new Map<
    string,
    { input: HTMLInputElement; valueEl: HTMLSpanElement; spec: HudRangeControl<TSettings> }
  >();
  private readonly toggleBindings = new Map<
    string,
    { button: HTMLButtonElement; spec: HudToggleControl<TSettings> }
  >();
  private readonly segmentedBindings = new Map<
    string,
    { buttons: HTMLButtonElement[]; spec: HudSegmentedControl<TSettings> }
  >();
  private readonly presetButtons = new Map<
    string,
    { button: HTMLButtonElement; preset: HudPreset<TSettings> }
  >();

  private inactivityTimer: ReturnType<typeof setTimeout> | null = null;
  private lastActivityMs = 0;
  private promptDismissed = false;
  private isPaused = false;
  private pointerDownInsideUi = false;

  constructor(
    root: HTMLElement,
    schema: HudSchema<TSettings>,
    initialSettings: TSettings,
    callbacks: HudShellCallbacks<TSettings>,
  ) {
    this.root = root;
    this.schema = schema;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;

    this.mountMarkup();
    this.applyThemeVariables();
    this.bindEvents();
    this.syncSettings(this.settings);
    this.updateViewportSuppression();
    this.scheduleHide();
  }

  public syncSettings(next: TSettings): void {
    this.settings = { ...next };

    for (const [key, binding] of this.rangeBindings.entries()) {
      const numericVal = Number(this.settings[key]);
      binding.input.value = String(numericVal);
      binding.valueEl.textContent = binding.spec.formatValue(numericVal);
    }

    for (const [key, binding] of this.toggleBindings.entries()) {
      const enabled = Boolean(this.settings[key]);
      binding.button.classList.toggle('toggle-on', enabled);
      binding.button.setAttribute('aria-checked', String(enabled));
    }

    for (const [key, binding] of this.segmentedBindings.entries()) {
      const current = this.settings[key];
      for (const btn of binding.buttons) {
        const isSelected = btn.dataset['segValue'] === String(current);
        btn.classList.toggle('seg-active', isSelected);
        btn.setAttribute('aria-pressed', String(isSelected));
      }
    }

    for (const { button, preset } of this.presetButtons.values()) {
      const active = matchesPreset(this.settings, preset);
      button.classList.toggle('preset-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }

  public updateMultiScreenStatus(totalScreens: number): void {
    this.statusEl.textContent =
      totalScreens > 1 ? `${totalScreens} Screens Linked` : '1 Screen Active';
  }

  /**
   * Anchors centered HUD pills (welcome prompt & bottom status footer) onto the primary
   * monitor's horizontal center whenever a physical bezel sits near 50% of a spanned window.
   */
  public applyDisplayLayout(layout: DisplayLayout): void {
    this.overlayEl.style.setProperty('--hud-center-x', `${layout.primaryCenterPercent.toFixed(2)}%`);
    this.overlayEl.classList.toggle('hud-bezel-anchored', layout.hasCenterBezel);
  }

  public setPausedState(paused: boolean): void {
    this.isPaused = paused;
    this.pausedBadgeEl.classList.toggle('hidden', !paused);
    this.syncWelcomePromptVisibility();
  }

  public setDevPanelState(isOpen: boolean): void {
    this.topDevBtnEl.classList.toggle('hud-btn-dev-active', isOpen);
    this.topDevBtnEl.setAttribute('aria-pressed', String(isOpen));
    this.menuDevBtnLabelEl.textContent = isOpen ? 'Event Preview: On' : 'Event Preview: Off';
  }

  /** Immediately fades out the center welcome prompt without waiting for inactivity timeout. */
  public dismissWelcomePrompt(): void {
    if (this.promptDismissed) return;
    this.promptDismissed = true;
    this.syncWelcomePromptVisibility();
  }

  public closeSettingsPanel(): void {
    this.settingsPanelEl.classList.add('hidden');
    this.scheduleHide();
  }

  public hideOverlayImmediately(): void {
    this.settingsPanelEl.classList.add('hidden');
    this.overlayEl.classList.remove('fade-in');
    this.overlayEl.classList.add('fade-out');
    if (this.inactivityTimer !== null) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
  }

  public updateViewportSuppression(): void {
    const isTinyPreview =
      window.innerWidth < this.schema.minViewportWidth ||
      window.innerHeight < this.schema.minViewportHeight;
    this.overlayEl.classList.toggle('hud-suppressed', isTinyPreview);
  }

  public destroy(): void {
    if (this.inactivityTimer !== null) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
    window.removeEventListener('mousemove', this.handleUserActivity);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('touchstart', this.handleUserActivity);
    document.removeEventListener('click', this.handleDocumentClick);
  }

  private applyThemeVariables(): void {
    const { theme } = this.schema;
    const accentBg = theme.accentBgRgba ?? hexToRgba(theme.accentHex, 0.2, 'rgba(56, 189, 248, 0.2)');
    const accentBgStrong =
      theme.accentBgStrongRgba ?? hexToRgba(theme.accentHex, 0.24, 'rgba(56, 189, 248, 0.24)');
    const toggleAccent = theme.toggleAccentHex ?? '#2dd4bf';
    const toggleSoft = theme.toggleSoftHex ?? '#5eead4';
    const toggleBg = hexToRgba(toggleAccent, 0.3, 'rgba(45, 212, 191, 0.3)');

    // Apply on root (#hud-root) so both HudShell overlay and sibling DevPanel inherit seasonal theming
    for (const target of [this.root, this.overlayEl]) {
      target.style.setProperty('--hud-accent', theme.accentHex);
      target.style.setProperty('--hud-accent-soft', theme.accentSoftHex);
      target.style.setProperty('--hud-accent-border', theme.accentBorderRgba);
      target.style.setProperty('--hud-accent-bg', accentBg);
      target.style.setProperty('--hud-accent-bg-strong', accentBgStrong);
      target.style.setProperty('--hud-brand-icon', theme.brandIconHex);
      target.style.setProperty('--hud-toggle-accent', toggleAccent);
      target.style.setProperty('--hud-toggle-soft', toggleSoft);
      target.style.setProperty('--hud-toggle-bg', toggleBg);
    }
  }

  private mountMarkup(): void {
    const presetsHtml =
      this.schema.presets && this.schema.presets.length > 0
        ? `
          <div class="settings-group">
            <div class="settings-group-title group-accent">
              ${ICONS.sparkles}
              <span>Weather Moods</span>
            </div>
            <div class="preset-grid">
              ${this.schema.presets
                .map(
                  (p) => `
                <button
                  type="button"
                  class="preset-btn"
                  data-preset-id="${p.id}"
                  aria-pressed="false"
                  title="${p.description}"
                >
                  ${p.label}
                </button>
              `,
                )
                .join('')}
            </div>
          </div>
        `
        : '';

    const sectionsHtml = this.schema.sections
      .map((section) => {
        const toneClass =
          section.tone === 'teal'
            ? 'group-wind'
            : section.tone === 'emerald'
              ? 'group-display'
              : 'group-accent';

        const controlsHtml = section.controls
          .map((ctrl) => this.renderControlMarkup(ctrl))
          .join('');

        return `
          <div class="settings-group" data-section-id="${section.id}">
            <div class="settings-group-title ${toneClass}">
              ${section.iconSvg}
              <span>${section.title}</span>
            </div>
            ${controlsHtml}
          </div>
        `;
      })
      .join('');

    const spinClass = this.schema.brandIconSpin !== false ? 'spin-slow' : '';

    this.root.innerHTML = `
      <div id="ui-overlay" class="hud-overlay fade-in">
        <div class="hud-top-bar">
          <div class="glass-panel hud-brand">
            <span class="hud-brand-icon ${spinClass}">${this.schema.brandIconSvg}</span>
            <div>
              <h1 class="pixel-font hud-title">${this.schema.title}</h1>
              <p class="hud-subtitle">${this.schema.subtitle}</p>
            </div>
          </div>

          <div class="hud-actions">
            <button id="dev-top-btn" type="button" class="glass-panel hud-btn" aria-pressed="false" title="Open Event Preview & Dev Tools (mouse-safe for WebView2)">
              <span class="hud-btn-dev-icon">${ICONS.bolt}</span>
              <span>Dev</span>
            </button>
            <button id="settings-btn" type="button" class="glass-panel hud-btn" title="Adjust Settings">
              <span class="hud-btn-accent">${ICONS.sliders}</span>
              <span>Controls</span>
            </button>
            <button id="fullscreen-btn" type="button" class="glass-panel hud-btn hud-btn-icon-only" title="Toggle Fullscreen">
              ${ICONS.expand}
            </button>
          </div>
        </div>

        <div id="settings-panel" class="glass-panel settings-panel hidden" role="dialog" aria-label="${this.schema.controlsHeading}">
          <div class="settings-header">
            <h3 class="pixel-font settings-heading">
              ${ICONS.gear}
              <span>${this.schema.controlsHeading}</span>
            </h3>
            <button id="close-settings" type="button" class="close-btn" title="Close Controls" aria-label="Close Controls">
              ${ICONS.close}
            </button>
          </div>

          <div class="settings-sections">
            ${presetsHtml}
            ${sectionsHtml}

            <div class="settings-actions">
              <button id="clear-scene-btn" type="button" class="action-btn action-btn-primary">
                ${ICONS.reset}
                <span>${this.schema.clearActionLabel}</span>
              </button>
              <button id="toggle-dev-btn" type="button" class="action-btn action-btn-dev">
                ${ICONS.bolt}
                <span id="menu-dev-btn-label">Event Preview: Off</span>
              </button>
              <button id="reset-defaults-btn" type="button" class="action-btn action-btn-secondary">
                <span>Reset Defaults</span>
              </button>
            </div>

            <div class="shortcuts-hint">
              Mouse-safe for WebView2 &bull; Settings auto-save
            </div>
          </div>
        </div>

        <div id="welcome-prompt" class="glass-panel hud-prompt">
          <p>
            <span id="welcome-prompt-text" class="hud-prompt-text">${this.schema.welcomePrompt}</span>
            <span id="paused-badge" class="paused-badge hidden">PAUSED</span>
          </p>
        </div>

        <div class="glass-panel hud-footer">
          <span class="footer-desktop-icon">
            ${ICONS.desktop}
            <span>${this.schema.footerTagline}</span>
          </span>
          <span>&bull;</span>
          <span id="multiscreen-status" class="footer-status">1 Screen Active</span>
        </div>
      </div>
    `;

    this.overlayEl = this.query<HTMLDivElement>('#ui-overlay');
    this.settingsPanelEl = this.query<HTMLDivElement>('#settings-panel');
    this.welcomePromptEl = this.query<HTMLDivElement>('#welcome-prompt');
    this.welcomePromptTextEl = this.query<HTMLSpanElement>('#welcome-prompt-text');
    this.statusEl = this.query<HTMLSpanElement>('#multiscreen-status');
    this.pausedBadgeEl = this.query<HTMLSpanElement>('#paused-badge');
    this.topDevBtnEl = this.query<HTMLButtonElement>('#dev-top-btn');
    this.menuDevBtnLabelEl = this.query<HTMLSpanElement>('#menu-dev-btn-label');
  }

  private renderControlMarkup(ctrl: HudControlSpec<TSettings>): string {
    if (ctrl.type === 'range') {
      const toneClass =
        ctrl.valueTone === 'teal'
          ? 'val-teal'
          : ctrl.valueTone === 'emerald'
            ? 'val-emerald'
            : 'val-accent';
      const titleAttr = ctrl.title ? ` title="${ctrl.title}"` : '';
      return `
        <label class="control-row">
          <span class="control-label">
            <span>${ctrl.label}</span>
            <span data-range-val="${ctrl.key}" class="control-value ${toneClass}"></span>
          </span>
          <input
            type="range"
            data-range-key="${ctrl.key}"
            min="${ctrl.min}"
            max="${ctrl.max}"
            step="${ctrl.step}"${titleAttr}
          />
        </label>
      `;
    }

    if (ctrl.type === 'toggle') {
      const hintHtml = ctrl.hint ? `<span class="toggle-hint">${ctrl.hint}</span>` : '';
      return `
        <div class="toggle-row">
          <div class="toggle-copy">
            <span class="toggle-label">${ctrl.label}</span>
            ${hintHtml}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked="false"
            aria-label="${ctrl.label}"
            class="toggle-switch"
            data-toggle-key="${ctrl.key}"
          >
            <span class="toggle-knob"></span>
          </button>
        </div>
      `;
    }

    // Segmented button bar
    const buttonsHtml = ctrl.options
      .map((opt) => {
        const titleAttr = opt.title ? ` title="${opt.title}"` : '';
        return `
          <button
            type="button"
            class="seg-btn"
            data-seg-key="${ctrl.key}"
            data-seg-value="${String(opt.value)}"
            aria-pressed="false"${titleAttr}
          >
            ${opt.label}
          </button>
        `;
      })
      .join('');

    return `
      <div class="control-row">
        <span class="control-label">
          <span>${ctrl.label}</span>
        </span>
        <div class="seg-group" role="group" aria-label="${ctrl.label}">
          ${buttonsHtml}
        </div>
      </div>
    `;
  }

  private bindEvents(): void {
    const settingsBtn = this.query<HTMLButtonElement>('#settings-btn');
    const closeBtn = this.query<HTMLButtonElement>('#close-settings');
    const fullscreenBtn = this.query<HTMLButtonElement>('#fullscreen-btn');
    const clearSceneBtn = this.query<HTMLButtonElement>('#clear-scene-btn');
    const toggleDevBtn = this.query<HTMLButtonElement>('#toggle-dev-btn');
    const resetDefaultsBtn = this.query<HTMLButtonElement>('#reset-defaults-btn');

    this.topDevBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.dismissWelcomePrompt();
      this.callbacks.onToggleDevPanel();
    });

    settingsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.dismissWelcomePrompt();
      this.toggleSettingsPanel();
    });

    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeSettingsPanel();
    });

    this.settingsPanelEl.addEventListener('click', (e) => e.stopPropagation());

    // Bind weather presets
    for (const preset of this.schema.presets ?? []) {
      const btn = this.settingsPanelEl.querySelector<HTMLButtonElement>(
        `[data-preset-id="${preset.id}"]`,
      );
      if (!btn) continue;
      this.presetButtons.set(preset.id, { button: btn, preset });
      btn.addEventListener('click', () => {
        const next: TSettings = { ...this.settings, ...preset.values };
        this.syncSettings(next);
        this.callbacks.onSettingsChange({ ...next });
      });
    }

    // Bind declarative controls across all sections
    for (const section of this.schema.sections) {
      for (const ctrl of section.controls) {
        if (ctrl.type === 'range') {
          const input = this.settingsPanelEl.querySelector<HTMLInputElement>(
            `[data-range-key="${ctrl.key}"]`,
          );
          const valueEl = this.settingsPanelEl.querySelector<HTMLSpanElement>(
            `[data-range-val="${ctrl.key}"]`,
          );
          if (!input || !valueEl) continue;

          this.rangeBindings.set(ctrl.key, { input, valueEl, spec: ctrl });
          input.addEventListener('input', () => {
            const parsed = Number(input.value);
            const next: TSettings = { ...this.settings, [ctrl.key]: parsed };
            ctrl.onAfterChange?.(next);
            this.syncSettings(next);
            this.callbacks.onSettingsChange(
              { ...next },
              ctrl.rebuildScene ? { rebuildScene: true } : undefined,
            );
          });
        } else if (ctrl.type === 'toggle') {
          const button = this.settingsPanelEl.querySelector<HTMLButtonElement>(
            `[data-toggle-key="${ctrl.key}"]`,
          );
          if (!button) continue;

          this.toggleBindings.set(ctrl.key, { button, spec: ctrl });
          button.addEventListener('click', () => {
            const nextVal = !Boolean(this.settings[ctrl.key]);
            const next: TSettings = { ...this.settings, [ctrl.key]: nextVal };
            this.syncSettings(next);
            this.callbacks.onSettingsChange(
              { ...next },
              ctrl.rebuildScene ? { rebuildScene: true } : undefined,
            );
          });
        } else {
          const buttons = Array.from(
            this.settingsPanelEl.querySelectorAll<HTMLButtonElement>(
              `[data-seg-key="${ctrl.key}"]`,
            ),
          );
          if (buttons.length === 0) continue;

          this.segmentedBindings.set(ctrl.key, { buttons, spec: ctrl });
          for (const btn of buttons) {
            const rawVal = btn.dataset['segValue'];
            const matchedOpt = ctrl.options.find((o) => String(o.value) === rawVal);
            if (!matchedOpt) continue;

            btn.addEventListener('click', () => {
              const next: TSettings = { ...this.settings, [ctrl.key]: matchedOpt.value };
              this.syncSettings(next);
              this.callbacks.onSettingsChange(
                { ...next },
                ctrl.rebuildScene ? { rebuildScene: true } : undefined,
              );
            });
          }
        }
      }
    }

    clearSceneBtn.addEventListener('click', () => {
      this.callbacks.onClearScene();
    });

    toggleDevBtn.addEventListener('click', () => {
      this.callbacks.onToggleDevPanel();
    });

    resetDefaultsBtn.addEventListener('click', () => {
      const defaults = this.callbacks.onResetDefaults();
      this.syncSettings(defaults);
    });

    fullscreenBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleFullscreen();
    });

    window.addEventListener('mousemove', this.handleUserActivity, { passive: true });
    window.addEventListener('mousedown', this.handleMouseDown, { passive: true });
    window.addEventListener('touchstart', this.handleUserActivity, { passive: true });
    document.addEventListener('click', this.handleDocumentClick);
  }

  private isInsideInteractiveChrome(target: EventTarget | null): boolean {
    if (!target || typeof (target as Element).closest !== 'function') return false;
    return (
      (target as Element).closest(
        '#settings-panel, #dev-panel, .hud-actions, .hud-brand, .hud-footer',
      ) !== null
    );
  }

  private readonly handleMouseDown = (e: MouseEvent): void => {
    this.pointerDownInsideUi = this.isInsideInteractiveChrome(e.target);
    if (this.pointerDownInsideUi) {
      this.handleUserActivity(e);
    } else {
      // Clicking the open canvas immediately removes the center welcome message
      // without waking a hidden HUD or extending the fade-out timer
      this.dismissWelcomePrompt();
    }
  };

  private readonly handleDocumentClick = (e: MouseEvent): void => {
    const startedInside = this.pointerDownInsideUi;
    this.pointerDownInsideUi = false;
    if (startedInside || this.isInsideInteractiveChrome(e.target)) {
      return;
    }

    // Clicking outside Controls & Dev closes either/both drawers and quickly clears the welcome prompt
    if (!this.settingsPanelEl.classList.contains('hidden')) {
      this.closeSettingsPanel();
    }
    this.dismissWelcomePrompt();
    this.callbacks.onOutsideCanvasClick?.();
  };

  private readonly handleUserActivity = (event?: Event): void => {
    const now = performance.now();
    const isVisible = this.overlayEl.classList.contains('fade-in');
    if (now - this.lastActivityMs < 200 && isVisible) {
      return;
    }
    this.lastActivityMs = now;
    const allowWelcomePrompt = event?.type === 'mousemove' || event?.type === 'touchstart';
    this.showOverlay(allowWelcomePrompt);
  };

  private toggleSettingsPanel(): void {
    this.settingsPanelEl.classList.toggle('hidden');
    if (this.settingsPanelEl.classList.contains('hidden')) {
      this.scheduleHide();
    }
  }

  private showOverlay(restoreWelcomeIfHidden = false): void {
    const wasHidden = this.overlayEl.classList.contains('fade-out');
    if (wasHidden && restoreWelcomeIfHidden) {
      this.promptDismissed = false;
      this.syncWelcomePromptVisibility();
    }
    this.overlayEl.classList.remove('fade-out');
    this.overlayEl.classList.add('fade-in');
    this.scheduleHide();
  }

  private syncWelcomePromptVisibility(): void {
    this.welcomePromptTextEl.classList.toggle('hidden', this.promptDismissed);
    const hideWholePill = this.promptDismissed && !this.isPaused;
    this.welcomePromptEl.classList.toggle('hud-prompt-hidden', hideWholePill);
  }

  private scheduleHide(): void {
    if (this.inactivityTimer !== null) {
      clearTimeout(this.inactivityTimer);
    }
    this.inactivityTimer = setTimeout(() => {
      if (this.settingsPanelEl.classList.contains('hidden')) {
        this.overlayEl.classList.remove('fade-in');
        this.overlayEl.classList.add('fade-out');
      }
    }, this.schema.uiHideDelayMs);
  }

  private toggleFullscreen(): void {
    try {
      if (!document.fullscreenElement) {
        if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {
            this.hideOverlayImmediately();
          });
        } else {
          this.hideOverlayImmediately();
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      this.hideOverlayImmediately();
    }
  }

  private query<T extends Element>(selector: string): T {
    const el = this.root.querySelector<T>(selector);
    if (!el) {
      throw new Error(`HudShell element not found: ${selector}`);
    }
    return el;
  }
}

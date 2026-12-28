import type { DevEventAction, DevToolsProvider } from '../engine/devTools.ts';
import { ICONS } from './icons.ts';

const DEFAULT_MIN_VIEWPORT_WIDTH = 360;
const DEFAULT_MIN_VIEWPORT_HEIGHT = 220;

export interface DevPanelCallbacks {
  onClearScene: () => void;
  onHideHud: () => void;
  onToggleMonitorZones?: () => boolean;
  onOpenChange?: (isOpen: boolean) => void;
}

/**
 * Season-agnostic collapsible Dev & Event Preview dock.
 * Supports live `setProvider(...)` hot-swapping when switching between seasonal scenes.
 */
export class DevPanelController {
  private readonly hostEl: HTMLDivElement;
  private provider: DevToolsProvider;
  private readonly callbacks: DevPanelCallbacks;

  private open = false;
  private telemetryTimer: ReturnType<typeof setInterval> | null = null;
  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

  private fpsEl!: HTMLSpanElement;
  private gridEl!: HTMLSpanElement;
  private fillLabelEl!: HTMLSpanElement;
  private fillEl!: HTMLSpanElement;
  private badgesEl!: HTMLDivElement;
  private actionsGridEl!: HTMLDivElement;
  private feedbackEl!: HTMLDivElement;
  private ffBtnEl!: HTMLButtonElement;
  private pauseBtnEl!: HTMLButtonElement;
  private clearBtnEl!: HTMLButtonElement;
  private zonesBtnEl!: HTMLButtonElement | null;

  constructor(
    mountRoot: HTMLElement,
    provider: DevToolsProvider,
    callbacks: DevPanelCallbacks,
  ) {
    this.provider = provider;
    this.callbacks = callbacks;

    this.hostEl = document.createElement('div');
    this.hostEl.id = 'dev-panel';
    this.hostEl.className = 'glass-panel dev-panel hidden';
    this.hostEl.setAttribute('role', 'region');
    this.hostEl.setAttribute('aria-label', 'Event Preview and Dev Tools');

    this.buildMarkup();
    mountRoot.appendChild(this.hostEl);

    this.bindStaticEvents();
    this.mountActionButtons();
    this.updateViewportSuppression();
  }

  /** Hot-swaps the active scene's Event Preview actions & telemetry provider without closing the dock. */
  public setProvider(nextProvider: DevToolsProvider): void {
    this.provider = nextProvider;
    this.fillLabelEl.textContent = this.provider.fillLabel ?? 'Fill';
    this.clearBtnEl.title =
      this.provider.resetTooltip ?? 'Reset accumulation and regenerate scene';
    this.mountActionButtons();
    this.updateViewportSuppression();
    if (this.open) {
      this.refreshTelemetry();
    }
  }

  public isOpen(): boolean {
    return this.open;
  }

  public toggle(): boolean {
    if (this.open) {
      this.close();
    } else {
      this.show();
    }
    return this.open;
  }

  public show(): void {
    if (this.open) return;
    this.open = true;
    this.hostEl.classList.remove('hidden');
    this.callbacks.onOpenChange?.(true);
    this.refreshTelemetry();
    this.telemetryTimer = setInterval(() => this.refreshTelemetry(), 250);
  }

  public close(): void {
    if (!this.open) return;
    this.open = false;
    this.hostEl.classList.add('hidden');
    this.zonesBtnEl?.classList.remove('dev-icon-btn-active');
    this.zonesBtnEl?.setAttribute('aria-pressed', 'false');
    this.callbacks.onOpenChange?.(false);
    if (this.telemetryTimer !== null) {
      clearInterval(this.telemetryTimer);
      this.telemetryTimer = null;
    }
  }

  public updateViewportSuppression(): void {
    const minW = this.provider.minViewportWidth ?? DEFAULT_MIN_VIEWPORT_WIDTH;
    const minH = this.provider.minViewportHeight ?? DEFAULT_MIN_VIEWPORT_HEIGHT;
    const isTinyPreview = window.innerWidth < minW || window.innerHeight < minH;
    this.hostEl.classList.toggle('hud-suppressed', isTinyPreview);
  }

  public refreshTelemetry(): void {
    const snap = this.provider.getTelemetry();

    this.fpsEl.textContent = snap.paused ? 'PAUSED' : snap.fps > 0 ? `${snap.fps} FPS` : '-- FPS';
    this.gridEl.textContent = `${snap.cols}×${snap.rows} @${snap.pixelSize}px (${snap.totalScreens}S)`;
    this.fillEl.textContent = `${(snap.fillRatio * 100).toFixed(1)}%`;

    const allBadges: string[] = [...snap.activeBadges];
    if (snap.speedMultiplier > 1) allBadges.push(`${snap.speedMultiplier}× FF`);
    if (snap.paused) allBadges.push('Paused');

    if (allBadges.length === 0) {
      this.badgesEl.innerHTML = '<span class="dev-badge dev-badge-idle">Idle</span>';
    } else {
      this.badgesEl.innerHTML = allBadges
        .map((label) => `<span class="dev-badge">${label}</span>`)
        .join('');
    }

    this.ffBtnEl.classList.toggle('dev-btn-active', snap.speedMultiplier > 1);
    const ffLabel = this.ffBtnEl.querySelector('.dev-btn-label');
    if (ffLabel) {
      ffLabel.textContent =
        snap.speedMultiplier > 1 ? `Speed: ${snap.speedMultiplier}×` : 'Fast-Fwd 5×';
    }

    this.pauseBtnEl.classList.toggle('dev-btn-active', snap.paused);
    const pauseLabel = this.pauseBtnEl.querySelector('.dev-btn-label');
    if (pauseLabel) {
      pauseLabel.textContent = snap.paused ? 'Resume' : 'Pause';
    }
  }

  public destroy(): void {
    this.close();
    if (this.feedbackTimer !== null) {
      clearTimeout(this.feedbackTimer);
      this.feedbackTimer = null;
    }
    this.hostEl.remove();
  }

  private buildMarkup(): void {
    this.hostEl.innerHTML = `
      <div class="dev-header">
        <div class="dev-heading pixel-font">
          ${ICONS.bolt}
          <span>EVENT PREVIEW</span>
        </div>
        <div class="dev-header-actions">
          <button type="button" id="dev-zones-btn" class="dev-icon-btn" aria-pressed="false" title="Toggle Monitor Zones & Bezel Seams guide overlay" aria-label="Toggle Monitor Zones overlay">
            ${ICONS.desktop}
          </button>
          <button type="button" id="dev-hide-hud-btn" class="dev-icon-btn" title="Hide main HUD overlay while keeping Event Preview open" aria-label="Hide main HUD overlay">
            ${ICONS.eyeOff}
          </button>
          <button type="button" id="dev-close-btn" class="close-btn" title="Close Event Preview" aria-label="Close Event Preview">
            ${ICONS.close}
          </button>
        </div>
      </div>

      <div class="dev-telemetry">
        <div class="dev-stat">
          <span class="dev-stat-label">Perf</span>
          <span id="dev-fps" class="dev-stat-value val-emerald">-- FPS</span>
        </div>
        <div class="dev-stat">
          <span class="dev-stat-label">Grid</span>
          <span id="dev-grid" class="dev-stat-value val-cyan">--</span>
        </div>
        <div class="dev-stat">
          <span id="dev-fill-label" class="dev-stat-label">${this.provider.fillLabel ?? 'Fill'}</span>
          <span id="dev-fill" class="dev-stat-value val-teal">0.0%</span>
        </div>
      </div>

      <div id="dev-badges" class="dev-badges">
        <span class="dev-badge dev-badge-idle">Idle</span>
      </div>

      <div id="dev-actions-grid" class="dev-actions-grid"></div>

      <div class="dev-sim-row">
        <button type="button" id="dev-ff-btn" class="dev-action-btn dev-sim-btn" title="Toggle 5× simulation speed">
          ${ICONS.fastForward}
          <span class="dev-btn-label">Fast-Fwd 5×</span>
        </button>
        <button type="button" id="dev-pause-btn" class="dev-action-btn dev-sim-btn" title="Pause or resume simulation">
          ${ICONS.pause}
          <span class="dev-btn-label">Pause</span>
        </button>
        <button type="button" id="dev-clear-btn" class="dev-action-btn dev-sim-btn" title="${this.provider.resetTooltip ?? 'Reset accumulation and regenerate scene'}">
          ${ICONS.reset}
          <span class="dev-btn-label">Reset</span>
        </button>
      </div>

      <div id="dev-feedback" class="dev-feedback">Click any event to trigger &bull; Mouse-safe for WebView2</div>
    `;

    this.fpsEl = this.query<HTMLSpanElement>('#dev-fps');
    this.gridEl = this.query<HTMLSpanElement>('#dev-grid');
    this.fillLabelEl = this.query<HTMLSpanElement>('#dev-fill-label');
    this.fillEl = this.query<HTMLSpanElement>('#dev-fill');
    this.badgesEl = this.query<HTMLDivElement>('#dev-badges');
    this.actionsGridEl = this.query<HTMLDivElement>('#dev-actions-grid');
    this.feedbackEl = this.query<HTMLDivElement>('#dev-feedback');
    this.ffBtnEl = this.query<HTMLButtonElement>('#dev-ff-btn');
    this.pauseBtnEl = this.query<HTMLButtonElement>('#dev-pause-btn');
    this.clearBtnEl = this.query<HTMLButtonElement>('#dev-clear-btn');
    this.zonesBtnEl = this.hostEl.querySelector<HTMLButtonElement>('#dev-zones-btn');
  }

  private mountActionButtons(): void {
    this.actionsGridEl.innerHTML = this.provider.actions
      .map((action) => {
        const variantClass =
          action.variant === 'accent'
            ? 'dev-btn-accent'
            : action.variant === 'warning'
              ? 'dev-btn-warning'
              : '';
        return `
          <button
            type="button"
            class="dev-action-btn ${variantClass}"
            data-action-id="${action.id}"
            title="${action.description}"
          >
            <span class="dev-btn-label">${action.label}</span>
          </button>
        `;
      })
      .join('');

    this.actionsGridEl.querySelectorAll<HTMLButtonElement>('[data-action-id]').forEach((btn) => {
      const id = btn.dataset['actionId'];
      const action = this.provider.actions.find((a) => a.id === id);
      if (!action) return;
      btn.addEventListener('click', () => this.executeAction(action));
    });
  }

  private bindStaticEvents(): void {
    this.hostEl.addEventListener('click', (e) => e.stopPropagation());

    this.zonesBtnEl?.addEventListener('click', () => {
      if (!this.callbacks.onToggleMonitorZones) return;
      const active = this.callbacks.onToggleMonitorZones();
      this.zonesBtnEl?.classList.toggle('dev-icon-btn-active', active);
      this.zonesBtnEl?.setAttribute('aria-pressed', String(active));
      this.showFeedback(active ? 'Monitor zones & bezels shown' : 'Monitor zones overlay hidden');
      this.refreshTelemetry();
    });

    this.query<HTMLButtonElement>('#dev-hide-hud-btn').addEventListener('click', () => {
      this.callbacks.onHideHud();
      this.showFeedback('Main HUD hidden');
    });

    this.query<HTMLButtonElement>('#dev-close-btn').addEventListener('click', () => {
      this.close();
    });

    this.ffBtnEl.addEventListener('click', () => this.handleToggleFastForward());

    this.pauseBtnEl.addEventListener('click', () => {
      const paused = this.provider.togglePause();
      this.showFeedback(paused ? 'Simulation paused' : 'Simulation resumed');
      this.refreshTelemetry();
    });

    this.clearBtnEl.addEventListener('click', () => {
      this.callbacks.onClearScene();
      this.showFeedback('Scene regenerated');
      this.refreshTelemetry();
    });
  }

  private executeAction(action: DevEventAction): void {
    const message = action.run();
    if (typeof message === 'string' && message.length > 0) {
      this.showFeedback(message);
    } else {
      this.showFeedback(`Triggered: ${action.label}`);
    }
    this.refreshTelemetry();
  }

  private handleToggleFastForward(): void {
    const nextSpeed = this.provider.toggleFastForward();
    this.showFeedback(nextSpeed > 1 ? `Fast-forward enabled (${nextSpeed}×)` : 'Normal speed (1×)');
    this.refreshTelemetry();
  }

  private showFeedback(text: string): void {
    this.feedbackEl.textContent = text;
    this.feedbackEl.classList.add('dev-feedback-active');
    if (this.feedbackTimer !== null) {
      clearTimeout(this.feedbackTimer);
    }
    this.feedbackTimer = setTimeout(() => {
      this.feedbackEl.classList.remove('dev-feedback-active');
    }, 2200);
  }

  private query<T extends Element>(selector: string): T {
    const el = this.hostEl.querySelector<T>(selector);
    if (!el) {
      throw new Error(`DevPanel element not found: ${selector}`);
    }
    return el;
  }
}

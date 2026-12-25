import type { ParticleTransferPayload, WindowPeerState } from './types.ts';

interface HeartbeatMessage {
  type: 'heartbeat';
  id: string;
  screenX: number;
  cols: number;
  spannedScreens: number;
  timestamp: number;
}

interface ParticleTransferMessage {
  type: 'particle-transfer';
  targetId: string;
  payload: ParticleTransferPayload;
}

type ChannelMessage = HeartbeatMessage | ParticleTransferMessage;

export interface MultiScreenOptions {
  channelName: string;
  getCols: () => number;
  getForcedScreens: () => number;
  getLocalZoneCount?: () => number;
  onReceiveParticle: (payload: ParticleTransferPayload) => void;
  onStatusChange?: (totalScreens: number) => void;
}

/** Pure helper for estimating spanned monitor count inside one browser/WebView2 window. */
export function computeLocalScreenCount(
  windowWidth: number,
  singleScreenWidth: number,
  forcedScreens: number,
): number {
  if (forcedScreens > 0) return forcedScreens;
  const safeSingle = Math.max(800, singleScreenWidth || 1920);
  return Math.max(1, Math.round(windowWidth / safeSingle));
}

/** Pure helper for deterministic left-to-right ordering of linked screensaver windows. */
export function sortWindowPeers(peers: readonly WindowPeerState[]): WindowPeerState[] {
  return [...peers].sort((a, b) => a.screenX - b.screenX || a.id.localeCompare(b.id));
}

/**
 * Coordinates both spanned multi-monitor windows (e.g. WebView2 across dual 1080p)
 * and separate per-monitor windows via BroadcastChannel.
 */
export class MultiScreenManager {
  public readonly instanceId: string;
  private readonly options: MultiScreenOptions;
  private channel: BroadcastChannel | null = null;
  private readonly peers = new Map<string, WindowPeerState>();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private lastReportedTotal = -1;
  private readonly selfState: WindowPeerState;
  private readonly singleWindowList: [WindowPeerState];
  private cachedSortedWindows: WindowPeerState[] | null = null;
  private cachedSortedAtMs = 0;
  private peersDirty = true;

  constructor(options: MultiScreenOptions) {
    this.options = options;
    this.instanceId = Math.random().toString(36).substring(2, 10);
    this.selfState = {
      id: this.instanceId,
      screenX: 0,
      cols: 200,
      spannedScreens: 1,
      timestamp: 0,
    };
    this.singleWindowList = [this.selfState];
  }

  public start(): void {
    if (this.channel || this.heartbeatTimer !== null) return;

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.channel = new BroadcastChannel(this.options.channelName);
        this.channel.onmessage = (event: MessageEvent<ChannelMessage>) => {
          this.handleMessage(event.data);
        };
      }
    } catch {
      this.channel = null;
    }

    this.broadcastState();
    this.notifyStatus();

    this.heartbeatTimer = setInterval(() => {
      this.broadcastState();
      this.notifyStatus();
    }, 1000);
  }

  public destroy(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        // Ignore close errors in restricted environments
      }
      this.channel = null;
    }
    this.peers.clear();
    this.cachedSortedWindows = null;
    this.peersDirty = true;
  }

  public getLocalScreenCount(): number {
    if (this.options.getLocalZoneCount) {
      return Math.max(1, this.options.getLocalZoneCount());
    }
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1920;
    const screenW = typeof window !== 'undefined' && window.screen ? window.screen.width : 1920;
    return computeLocalScreenCount(winW, screenW, this.options.getForcedScreens());
  }

  public broadcastState(): void {
    if (!this.channel) return;
    const msg: HeartbeatMessage = {
      type: 'heartbeat',
      id: this.instanceId,
      screenX: this.getScreenX(),
      cols: this.options.getCols() || 200,
      spannedScreens: this.getLocalScreenCount(),
      timestamp: Date.now(),
    };
    try {
      this.channel.postMessage(msg);
    } catch {
      // Ignore postMessage failures when channel is closing
    }
  }

  public getSortedWindows(nowMs?: number): WindowPeerState[] {
    const screenX = this.getScreenX();
    const cols = this.options.getCols() || 200;
    const spannedScreens = this.getLocalScreenCount();

    // Fast path for single-window / spanned-WebView2 setups: zero array allocation or sorting
    if (this.peers.size === 0) {
      this.selfState.screenX = screenX;
      this.selfState.cols = cols;
      this.selfState.spannedScreens = spannedScreens;
      if (nowMs !== undefined) {
        this.selfState.timestamp = nowMs;
      }
      return this.singleWindowList;
    }

    const now = nowMs ?? Date.now();
    const selfChanged =
      this.selfState.screenX !== screenX ||
      this.selfState.cols !== cols ||
      this.selfState.spannedScreens !== spannedScreens;

    if (
      !this.peersDirty &&
      !selfChanged &&
      this.cachedSortedWindows !== null &&
      nowMs === undefined &&
      now - this.cachedSortedAtMs < 500
    ) {
      return this.cachedSortedWindows;
    }

    for (const [id, peer] of this.peers.entries()) {
      if (now - peer.timestamp > 3500) {
        this.peers.delete(id);
      }
    }

    this.selfState.screenX = screenX;
    this.selfState.cols = cols;
    this.selfState.spannedScreens = spannedScreens;
    this.selfState.timestamp = now;

    if (this.peers.size === 0) {
      this.cachedSortedWindows = null;
      this.peersDirty = false;
      return this.singleWindowList;
    }

    this.cachedSortedWindows = sortWindowPeers([this.selfState, ...this.peers.values()]);
    this.cachedSortedAtMs = now;
    this.peersDirty = false;
    return this.cachedSortedWindows;
  }

  public getTotalScreenCount(): number {
    return this.getSortedWindows().reduce((sum, w) => sum + (w.spannedScreens || 1), 0);
  }

  public notifyStatus(force = false): void {
    const total = this.getTotalScreenCount();
    if (force || total !== this.lastReportedTotal) {
      this.lastReportedTotal = total;
      this.options.onStatusChange?.(total);
    }
  }

  /**
   * Transfers a drifting particle seamlessly to the adjacent linked monitor window.
   * Returns true if transferred to another window; false if only one window exists.
   */
  public transferParticle(direction: -1 | 1, payload: Omit<ParticleTransferPayload, 'enterSide'>): boolean {
    if (this.peers.size === 0 || !this.channel) return false;
    const windows = this.getSortedWindows();
    if (windows.length <= 1) return false;

    const myIdx = windows.findIndex((w) => w.id === this.instanceId);
    if (myIdx === -1) return false;

    const targetWin = windows[(myIdx + direction + windows.length) % windows.length];
    if (!targetWin || targetWin.id === this.instanceId) return false;

    const msg: ParticleTransferMessage = {
      type: 'particle-transfer',
      targetId: targetWin.id,
      payload: {
        ...payload,
        enterSide: direction > 0 ? 'left' : 'right',
      },
    };

    try {
      this.channel.postMessage(msg);
      return true;
    } catch {
      return false;
    }
  }

  private handleMessage(data: ChannelMessage | null | undefined): void {
    if (!data) return;
    if (data.type === 'heartbeat' && data.id !== this.instanceId) {
      this.peers.set(data.id, {
        id: data.id,
        screenX: data.screenX,
        cols: data.cols,
        spannedScreens: data.spannedScreens,
        timestamp: data.timestamp,
      });
      this.peersDirty = true;
      this.notifyStatus();
    } else if (data.type === 'particle-transfer' && data.targetId === this.instanceId) {
      this.options.onReceiveParticle(data.payload);
    }
  }

  private getScreenX(): number {
    if (typeof window === 'undefined') return 0;
    return window.screenX ?? window.screenLeft ?? 0;
  }
}

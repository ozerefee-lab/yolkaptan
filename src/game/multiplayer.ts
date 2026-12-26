import type { RemotePlayerState } from './types';

export type MultiplayerStatus = 'disconnected' | 'connecting' | 'connected';

export interface LocalPlayerBroadcast {
  name: string;
  truckId: string;
  paintHex: string;
  x: number;
  z: number;
  heading: number;
  speedKmh: number;
  headlights: boolean;
  brake: boolean;
  leftSignal: boolean;
  rightSignal: boolean;
}

export type CallSignalMessage =
  | { type: 'call:offer'; fromId: string; fromName: string; video: boolean; sdp: RTCSessionDescriptionInit }
  | { type: 'call:answer'; fromId: string; fromName: string; sdp: RTCSessionDescriptionInit }
  | { type: 'call:ice'; fromId: string; fromName: string; candidate: RTCIceCandidateInit }
  | { type: 'call:reject'; fromId: string; fromName: string }
  | { type: 'call:hangup'; fromId: string; fromName: string }
  | { type: 'call:unavailable'; toId: string };

export interface MultiplayerCallbacks {
  onStatusChange: (status: MultiplayerStatus, room: string, selfId: string | null) => void;
  onPlayersChange: (players: RemotePlayerState[]) => void;
  onPlayerUpsert: (player: RemotePlayerState) => void;
  onPlayerRemove: (id: string) => void;
  onError?: (message: string) => void;
  onCallSignal?: (signal: CallSignalMessage) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: MultiplayerStatus = 'disconnected';
  private room = 'ISTANBUL';
  private selfId: string | null = null;
  private players = new Map<string, RemotePlayerState>();
  private latestLocal: LocalPlayerBroadcast | null = null;
  private callbacks: MultiplayerCallbacks;
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;
  private manualClose = false;
  private lastSendMs = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(room: string, local: LocalPlayerBroadcast): void {
    this.manualClose = false;
    this.room = room.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'ISTANBUL';
    this.latestLocal = local;
    this.clearReconnect();
    this.openSocket();
  }

  public disconnect(): void {
    this.manualClose = true;
    this.clearReconnect();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.selfId = null;
    this.players.clear();
    this.setStatus('disconnected');
    this.callbacks.onPlayersChange([]);
  }

  public sendState(local: LocalPlayerBroadcast): void {
    this.latestLocal = local;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    const now = performance.now();
    if (now - this.lastSendMs < 80) return; // ~12.5 Hz smooth broadcast
    this.lastSendMs = now;
    this.ws.send(
      JSON.stringify({
        type: 'state',
        ...local,
      })
    );
  }

  public sendCallSignal(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return false;
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  public getRoom(): string {
    return this.room;
  }

  public getStatus(): MultiplayerStatus {
    return this.status;
  }

  public getSelfId(): string | null {
    return this.selfId;
  }

  private setStatus(s: MultiplayerStatus): void {
    this.status = s;
    this.callbacks.onStatusChange(s, this.room, this.selfId);
  }

  private clearReconnect(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private openSocket(): void {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    this.setStatus('connecting');

    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      const payload = this.latestLocal ?? {
        name: 'Şoför',
        truckId: 'toros-420',
        paintHex: '#7c96bd',
        x: 0,
        z: 0,
        heading: 0,
        speedKmh: 0,
        headlights: false,
        brake: false,
        leftSignal: false,
        rightSignal: false,
      };
      ws.send(JSON.stringify({ type: 'join', room: this.room, ...payload }));
    };

    ws.onmessage = (event) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(event.data));
      } catch {
        return;
      }

      const type = data.type;
      if (type === 'init') {
        this.selfId = typeof data.selfId === 'string' ? data.selfId : null;
        if (typeof data.room === 'string') this.room = data.room;
        this.players.clear();
        const list = Array.isArray(data.players) ? (data.players as RemotePlayerState[]) : [];
        for (const p of list) {
          if (p && p.id && p.id !== this.selfId) {
            this.players.set(p.id, p);
            this.callbacks.onPlayerUpsert(p);
          }
        }
        this.setStatus('connected');
        this.callbacks.onPlayersChange(Array.from(this.players.values()));
      } else if (type === 'player:joined' || type === 'player:update') {
        const p = data.player as RemotePlayerState | undefined;
        if (!p || !p.id || p.id === this.selfId) return;
        this.players.set(p.id, p);
        this.callbacks.onPlayerUpsert(p);
        this.callbacks.onPlayersChange(Array.from(this.players.values()));
      } else if (type === 'player:left') {
        const id = typeof data.id === 'string' ? data.id : '';
        if (id && this.players.delete(id)) {
          this.callbacks.onPlayerRemove(id);
          this.callbacks.onPlayersChange(Array.from(this.players.values()));
        }
      } else if (type === 'error' && typeof data.message === 'string') {
        this.callbacks.onError?.(data.message);
      } else if (
        type === 'call:offer' ||
        type === 'call:answer' ||
        type === 'call:ice' ||
        type === 'call:reject' ||
        type === 'call:hangup' ||
        type === 'call:unavailable'
      ) {
        this.callbacks.onCallSignal?.(data as unknown as CallSignalMessage);
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.selfId = null;
      if (this.manualClose) return;
      this.setStatus('disconnected');
      const delay = Math.min(8000, 1000 * Math.pow(1.6, this.reconnectAttempt++));
      this.reconnectTimer = window.setTimeout(() => this.openSocket(), delay);
    };

    ws.onerror = () => {
      // onclose handles reconnect cleanly
    };
  }
}

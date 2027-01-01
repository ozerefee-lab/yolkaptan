import type {
  DriverAppearance,
  FreightJob,
  PublicRoomSummary,
  RemotePlayerState,
  RoomChatMessage,
  RoomInfo,
} from './types';

export type MultiplayerStatus = 'disconnected' | 'connecting' | 'connected';

export const CLOUD_PUBLIC_ORIGIN = 'https://yolkaptan-3d-t-r-sim-lat-r.ai.studio';
const CLOUD_SHARED_ORIGIN =
  'https://ais-pre-dyem2np66trajryulmwxzz-919989240252.europe-west2.run.app';
const CLOUD_DEV_ORIGIN =
  'https://ais-dev-dyem2np66trajryulmwxzz-919989240252.europe-west2.run.app';

export interface LocalPlayerBroadcast {
  name: string;
  truckId: string;
  paintHex: string;
  cityName?: string;
  x: number;
  z: number;
  heading: number;
  speedKmh: number;
  headlights: boolean;
  brake: boolean;
  leftSignal: boolean;
  rightSignal: boolean;
  hornActive?: boolean;
  onFoot?: boolean;
  driverX?: number;
  driverZ?: number;
  driverYaw?: number;
  ridingDriverId?: string | null;
  driverAppearance?: DriverAppearance;
}

export interface CreateRoomOptions {
  room?: string;
  title?: string;
  isPublic?: boolean;
  password?: string;
  cityId?: string;
  cityName?: string;
  maxPlayers?: number;
}

export interface JoinRoomOptions {
  room: string;
  password?: string;
  createIfMissing?: boolean;
  cityId?: string;
  cityName?: string;
}

export type CallSignalMessage =
  | { type: 'call:offer'; fromId: string; fromName: string; video: boolean; sdp: RTCSessionDescriptionInit }
  | { type: 'call:answer'; fromId: string; fromName: string; sdp: RTCSessionDescriptionInit }
  | { type: 'call:ice'; fromId: string; fromName: string; candidate: RTCIceCandidateInit }
  | { type: 'call:reject'; fromId: string; fromName: string }
  | { type: 'call:hangup'; fromId: string; fromName: string }
  | { type: 'call:unavailable'; toId: string };

export interface ConvoyHornEvent {
  fromId: string;
  fromName: string;
  truckId: string;
  x: number;
  z: number;
}

export interface MultiplayerCallbacks {
  onStatusChange: (
    status: MultiplayerStatus,
    room: string,
    selfId: string | null,
    roomInfo: RoomInfo | null
  ) => void;
  onPlayersChange: (players: RemotePlayerState[]) => void;
  onPlayerUpsert: (player: RemotePlayerState) => void;
  onPlayerRemove: (id: string) => void;
  onRoomInfoChange?: (roomInfo: RoomInfo | null) => void;
  onChatHistory?: (messages: RoomChatMessage[]) => void;
  onChatMessage?: (message: RoomChatMessage) => void;
  onConvoyHorn?: (event: ConvoyHornEvent) => void;
  onError?: (message: string, code?: string) => void;
  onCallSignal?: (signal: CallSignalMessage) => void;
}

type PendingIntent =
  | { mode: 'create'; opts: CreateRoomOptions }
  | { mode: 'join'; opts: JoinRoomOptions };

function isPackagedLocalApp(): boolean {
  if (typeof window === 'undefined') return false;
  const { protocol, hostname, port } = window.location;
  if (protocol === 'capacitor:' || protocol === 'file:') return true;
  // Capacitor Android WebView serves https://localhost (with no port)
  if ((hostname === 'localhost' || hostname === '127.0.0.1') && !port) return true;
  return false;
}

function isAiStudioAuthPreview(): boolean {
  if (typeof window === 'undefined') return false;
  const { hostname } = window.location;
  return (
    /^(ais-dev-|ais-pre-)/i.test(hostname) ||
    /\.run\.app$/i.test(hostname)
  );
}

export function getCandidateServerOrigins(): string[] {
  if (typeof window === 'undefined') return [CLOUD_PUBLIC_ORIGIN];
  // Packaged APKs & AI Studio cookie-gated previews MUST meet on the exact same open public origin
  // so PC players and Android APK players always share the same live room list!
  if (isPackagedLocalApp()) {
    return [CLOUD_PUBLIC_ORIGIN, CLOUD_SHARED_ORIGIN, CLOUD_DEV_ORIGIN];
  }
  if (isAiStudioAuthPreview()) {
    return Array.from(
      new Set([CLOUD_PUBLIC_ORIGIN, window.location.origin, CLOUD_SHARED_ORIGIN, CLOUD_DEV_ORIGIN])
    );
  }
  return Array.from(new Set([window.location.origin, CLOUD_PUBLIC_ORIGIN]));
}

export function getShareableAppOrigin(): string {
  if (typeof window === 'undefined') return CLOUD_PUBLIC_ORIGIN;
  return isPackagedLocalApp() || isAiStudioAuthPreview()
    ? CLOUD_PUBLIC_ORIGIN
    : window.location.origin;
}

function toWebSocketUrl(httpOrigin: string): string {
  const url = new URL(httpOrigin);
  const wsProto = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${url.host}/ws`;
}

export function sanitizeRoomCodeClient(raw: string): string {
  const folded = raw
    .replace(/[Çç]/g, 'C')
    .replace(/[Ğğ]/g, 'G')
    .replace(/[İı]/g, 'I')
    .replace(/[Öö]/g, 'O')
    .replace(/[Şş]/g, 'S')
    .replace(/[Üü]/g, 'U');
  return folded.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: MultiplayerStatus = 'disconnected';
  private room = '';
  private roomInfo: RoomInfo | null = null;
  private selfId: string | null = null;
  private players = new Map<string, RemotePlayerState>();
  private latestLocal: LocalPlayerBroadcast | null = null;
  private callbacks: MultiplayerCallbacks;
  private reconnectTimer: number | null = null;
  private connectTimeoutTimer: number | null = null;
  private pingTimer: number | null = null;
  private reconnectAttempt = 0;
  private manualClose = false;
  private rejectAbortReconnect = false;
  private lastSendMs = 0;
  private activeOrigin: string | null = null;
  private originAttemptIdx = 0;
  private pendingIntent: PendingIntent | null = null;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public createRoom(opts: CreateRoomOptions, local: LocalPlayerBroadcast): void {
    this.manualClose = false;
    this.rejectAbortReconnect = false;
    const cleanCode = opts.room ? sanitizeRoomCodeClient(opts.room) : '';
    this.room = cleanCode;
    this.latestLocal = local;
    this.pendingIntent = {
      mode: 'create',
      opts: { ...opts, room: cleanCode || undefined },
    };
    this.originAttemptIdx = 0;
    this.reconnectAttempt = 0;
    this.clearTimers();
    this.openSocket();
  }

  public joinRoom(opts: JoinRoomOptions, local: LocalPlayerBroadcast): void {
    this.manualClose = false;
    this.rejectAbortReconnect = false;
    const cleanCode = sanitizeRoomCodeClient(opts.room) || 'TRGENEL';
    this.room = cleanCode;
    this.latestLocal = local;
    this.pendingIntent = {
      mode: 'join',
      opts: { ...opts, room: cleanCode },
    };
    this.originAttemptIdx = 0;
    this.reconnectAttempt = 0;
    this.clearTimers();
    this.openSocket();
  }

  public connect(room: string, local: LocalPlayerBroadcast): void {
    this.joinRoom({ room, createIfMissing: true }, local);
  }

  public disconnect(): void {
    this.manualClose = true;
    this.rejectAbortReconnect = false;
    this.pendingIntent = null;
    this.clearTimers();
    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN && this.selfId) {
        try {
          this.ws.send(JSON.stringify({ type: 'leave' }));
        } catch {
          // ignore close send failure
        }
      }
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      this.ws.close();
      this.ws = null;
    }
    this.selfId = null;
    this.roomInfo = null;
    this.players.clear();
    this.setStatus('disconnected');
    this.callbacks.onRoomInfoChange?.(null);
    this.callbacks.onPlayersChange([]);
    this.callbacks.onChatHistory?.([]);
  }

  public sendState(local: LocalPlayerBroadcast, force = false): void {
    this.latestLocal = local;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return;
    const now = performance.now();
    if (!force && now - this.lastSendMs < 80) return;
    this.lastSendMs = now;
    try {
      this.ws.send(
        JSON.stringify({
          type: 'state',
          ...local,
        })
      );
    } catch {
      // ignore send race
    }
  }

  public sendChat(text: string, channel: 'chat' | 'radio' = 'chat'): boolean {
    const clean = text.trim().slice(0, 160);
    if (!clean || !this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) {
      return false;
    }
    this.ws.send(JSON.stringify({ type: 'chat', text: clean, channel }));
    return true;
  }

  public sendConvoyHorn(x: number, z: number, truckId: string): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return false;
    this.ws.send(JSON.stringify({ type: 'convoy:horn', x, z, truckId }));
    return true;
  }

  public sendConvoyJob(job: FreightJob | null): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return false;
    this.ws.send(JSON.stringify({ type: 'convoy:job', job }));
    return true;
  }

  public sendCallSignal(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.selfId) return false;
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  public async fetchPublicRooms(): Promise<{
    rooms: PublicRoomSummary[];
    totalPlayers: number;
    serverOrigin: string;
  }> {
    const candidates = this.activeOrigin
      ? [this.activeOrigin, ...getCandidateServerOrigins().filter((o) => o !== this.activeOrigin)]
      : getCandidateServerOrigins();

    let lastErr: Error | null = null;
    for (const origin of candidates) {
      const controller = new AbortController();
      const tid = window.setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch(`${origin}/api/rooms`, {
          method: 'GET',
          signal: controller.signal,
          cache: 'no-store',
        });
        window.clearTimeout(tid);
        if (!res.ok) continue;
        const json = (await res.json()) as {
          ok?: boolean;
          rooms?: PublicRoomSummary[];
          totalPlayers?: number;
        };
        if (json && json.ok) {
          this.activeOrigin = origin;
          return {
            rooms: Array.isArray(json.rooms) ? json.rooms : [],
            totalPlayers: typeof json.totalPlayers === 'number' ? json.totalPlayers : 0,
            serverOrigin: origin,
          };
        }
      } catch (err) {
        window.clearTimeout(tid);
        lastErr = err instanceof Error ? err : new Error('Sunucuya ulaşılamadı');
      }
    }
    throw lastErr ?? new Error('Çevrimiçi sunucusuna ulaşılamadı');
  }

  public getRoom(): string {
    return this.room;
  }

  public getRoomInfo(): RoomInfo | null {
    return this.roomInfo;
  }

  public getStatus(): MultiplayerStatus {
    return this.status;
  }

  public getSelfId(): string | null {
    return this.selfId;
  }

  public getActiveOrigin(): string {
    return this.activeOrigin ?? getCandidateServerOrigins()[0];
  }

  private setStatus(s: MultiplayerStatus): void {
    this.status = s;
    this.callbacks.onStatusChange(s, this.room, this.selfId, this.roomInfo);
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.connectTimeoutTimer !== null) {
      window.clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private startHeartbeat(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
    }
    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({ type: 'ping' }));
        } catch {
          // ignore
        }
      }
    }, 12000);
  }

  private openSocket(): void {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      this.ws.close();
      this.ws = null;
    }
    if (this.connectTimeoutTimer !== null) {
      window.clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }

    const candidates = this.activeOrigin
      ? [this.activeOrigin, ...getCandidateServerOrigins().filter((o) => o !== this.activeOrigin)]
      : getCandidateServerOrigins();
    const origin = candidates[this.originAttemptIdx % candidates.length];
    const url = toWebSocketUrl(origin);

    this.setStatus('connecting');

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.handleConnectFailure(candidates.length);
      return;
    }
    this.ws = ws;

    let handshakeDone = false;
    this.connectTimeoutTimer = window.setTimeout(() => {
      if (!handshakeDone && this.ws === ws) {
        ws.onclose = null;
        ws.close();
        this.ws = null;
        this.handleConnectFailure(candidates.length);
      }
    }, 5500);

    ws.onopen = () => {
      const payload = this.latestLocal ?? {
        name: 'Şoför',
        truckId: 'toros-420',
        paintHex: '#7c96bd',
        cityName: 'İstanbul',
        x: 0,
        z: 0,
        heading: 0,
        speedKmh: 0,
        headlights: false,
        brake: false,
        leftSignal: false,
        rightSignal: false,
      };
      const intent = this.pendingIntent ?? {
        mode: 'join',
        opts: { room: this.room || 'TRGENEL', createIfMissing: true },
      };
      if (intent.mode === 'create') {
        ws.send(
          JSON.stringify({
            type: 'create',
            room: intent.opts.room,
            title: intent.opts.title,
            isPublic: intent.opts.isPublic,
            password: intent.opts.password,
            cityId: intent.opts.cityId,
            cityName: intent.opts.cityName,
            maxPlayers: intent.opts.maxPlayers,
            ...payload,
          })
        );
      } else {
        ws.send(
          JSON.stringify({
            type: 'join',
            room: intent.opts.room,
            password: intent.opts.password,
            createIfMissing: intent.opts.createIfMissing,
            cityId: intent.opts.cityId,
            cityName: intent.opts.cityName,
            ...payload,
          })
        );
      }
    };

    ws.onmessage = (event) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(event.data));
      } catch {
        return;
      }

      const type = data.type;
      if (type === 'pong') return;

      if (type === 'init') {
        handshakeDone = true;
        if (this.connectTimeoutTimer !== null) {
          window.clearTimeout(this.connectTimeoutTimer);
          this.connectTimeoutTimer = null;
        }
        this.activeOrigin = origin;
        this.reconnectAttempt = 0;
        this.originAttemptIdx = 0;
        this.selfId = typeof data.selfId === 'string' ? data.selfId : null;
        if (typeof data.room === 'string') {
          this.room = data.room;
          // After initial create succeeds, future reconnects should re-join that created room
          this.pendingIntent = {
            mode: 'join',
            opts: {
              room: data.room,
              password:
                this.pendingIntent?.mode === 'create'
                  ? this.pendingIntent.opts.password
                  : this.pendingIntent?.opts.password,
              createIfMissing: true,
              cityId: this.roomInfo?.cityId,
              cityName: this.roomInfo?.cityName,
            },
          };
        }
        this.roomInfo = (data.roomInfo as RoomInfo | undefined) ?? null;
        this.players.clear();
        const list = Array.isArray(data.players) ? (data.players as RemotePlayerState[]) : [];
        for (const p of list) {
          if (p && p.id && p.id !== this.selfId) {
            this.players.set(p.id, p);
            this.callbacks.onPlayerUpsert(p);
          }
        }
        const chatHistory = Array.isArray(data.chatHistory)
          ? (data.chatHistory as RoomChatMessage[])
          : [];
        this.startHeartbeat();
        this.setStatus('connected');
        this.callbacks.onRoomInfoChange?.(this.roomInfo);
        this.callbacks.onPlayersChange(Array.from(this.players.values()));
        this.callbacks.onChatHistory?.(chatHistory);
      } else if (type === 'room:update') {
        this.roomInfo = (data.roomInfo as RoomInfo | undefined) ?? this.roomInfo;
        this.callbacks.onRoomInfoChange?.(this.roomInfo);
        this.setStatus(this.status);
      } else if (type === 'player:joined' || type === 'player:update') {
        if (data.roomInfo) {
          this.roomInfo = data.roomInfo as RoomInfo;
          this.callbacks.onRoomInfoChange?.(this.roomInfo);
        }
        const p = data.player as RemotePlayerState | undefined;
        if (!p || !p.id || p.id === this.selfId) return;
        this.players.set(p.id, p);
        this.callbacks.onPlayerUpsert(p);
        this.callbacks.onPlayersChange(Array.from(this.players.values()));
      } else if (type === 'player:left') {
        if (data.roomInfo) {
          this.roomInfo = data.roomInfo as RoomInfo;
          this.callbacks.onRoomInfoChange?.(this.roomInfo);
        }
        const id = typeof data.id === 'string' ? data.id : '';
        if (id && this.players.delete(id)) {
          this.callbacks.onPlayerRemove(id);
          this.callbacks.onPlayersChange(Array.from(this.players.values()));
        }
      } else if (type === 'chat:message') {
        const msg = data.message as RoomChatMessage | undefined;
        if (msg && msg.id) {
          this.callbacks.onChatMessage?.(msg);
        }
      } else if (type === 'convoy:horn') {
        const fromId = typeof data.fromId === 'string' ? data.fromId : '';
        if (fromId && fromId !== this.selfId) {
          this.callbacks.onConvoyHorn?.({
            fromId,
            fromName: typeof data.fromName === 'string' ? data.fromName : 'Konvoy Şoförü',
            truckId: typeof data.truckId === 'string' ? data.truckId : 'toros-420',
            x: typeof data.x === 'number' ? data.x : 0,
            z: typeof data.z === 'number' ? data.z : 0,
          });
        }
      } else if (type === 'left') {
        this.selfId = null;
        this.roomInfo = null;
        this.players.clear();
        this.setStatus('disconnected');
        this.callbacks.onRoomInfoChange?.(null);
        this.callbacks.onPlayersChange([]);
      } else if (type === 'error' && typeof data.message === 'string') {
        const code = typeof data.code === 'string' ? data.code : 'ERROR';
        handshakeDone = true;
        if (this.connectTimeoutTimer !== null) {
          window.clearTimeout(this.connectTimeoutTimer);
          this.connectTimeoutTimer = null;
        }
        if (
          code === 'ROOM_NOT_FOUND' ||
          code === 'ROOM_EXISTS' ||
          code === 'WRONG_PASSWORD' ||
          code === 'ROOM_FULL' ||
          code === 'INVALID_CODE'
        ) {
          this.rejectAbortReconnect = true;
          this.pendingIntent = null;
          this.selfId = null;
          this.roomInfo = null;
          this.players.clear();
          ws.onclose = null;
          ws.close();
          this.ws = null;
          this.setStatus('disconnected');
          this.callbacks.onPlayersChange([]);
        }
        this.callbacks.onError?.(data.message, code);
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
      if (this.ws !== ws) return;
      this.ws = null;
      this.selfId = null;
      if (this.connectTimeoutTimer !== null) {
        window.clearTimeout(this.connectTimeoutTimer);
        this.connectTimeoutTimer = null;
      }
      if (this.pingTimer !== null) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.manualClose || this.rejectAbortReconnect) return;

      if (!handshakeDone) {
        this.handleConnectFailure(candidates.length);
        return;
      }

      this.setStatus('disconnected');
      const delay = Math.min(8000, 1200 * Math.pow(1.5, this.reconnectAttempt++));
      this.reconnectTimer = window.setTimeout(() => this.openSocket(), delay);
    };

    ws.onerror = () => {
      // onclose handles fallback & error reporting cleanly
    };
  }

  private handleConnectFailure(candidateCount: number): void {
    if (this.manualClose || this.rejectAbortReconnect) return;
    // Try remaining server origin candidates immediately on initial handshake failure
    if (this.originAttemptIdx + 1 < candidateCount) {
      this.originAttemptIdx++;
      this.activeOrigin = null;
      this.openSocket();
      return;
    }
    this.originAttemptIdx = 0;
    this.setStatus('disconnected');
    this.callbacks.onError?.(
      'Çevrimiçi sunucusuna bağlanılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.',
      'NETWORK_ERROR'
    );
    const delay = Math.min(10000, 2500 * Math.pow(1.5, this.reconnectAttempt++));
    this.reconnectTimer = window.setTimeout(() => this.openSocket(), delay);
  }
}

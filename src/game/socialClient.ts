import { getCandidateServerOrigins } from './multiplayer';
import type {
  DirectMessageRecord,
  FriendRequestEntry,
  FriendSummary,
  SocialProfile,
} from './types';

const SOCIAL_UID_KEY = 'yolkaptan_social_uid_v1';
const SOCIAL_TOKEN_KEY = 'yolkaptan_social_token_v1';

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteCount; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getOrCreateSocialCredentials(): { userId: string; authToken: string } {
  if (typeof localStorage === 'undefined') {
    return { userId: `u${randomHex(8)}`, authToken: randomHex(16) };
  }
  let userId = localStorage.getItem(SOCIAL_UID_KEY) ?? '';
  let authToken = localStorage.getItem(SOCIAL_TOKEN_KEY) ?? '';
  if (!/^u[0-9a-f]{16}$/.test(userId)) {
    userId = `u${randomHex(8)}`;
    try {
      localStorage.setItem(SOCIAL_UID_KEY, userId);
    } catch {
      // ignore storage errors
    }
  }
  if (!/^[0-9a-f]{32}$/.test(authToken)) {
    authToken = randomHex(16);
    try {
      localStorage.setItem(SOCIAL_TOKEN_KEY, authToken);
    } catch {
      // ignore storage errors
    }
  }
  return { userId, authToken };
}

function toWebSocketUrl(httpOrigin: string): string {
  const url = new URL(httpOrigin);
  const wsProto = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${url.host}/ws`;
}

export interface SocialCallbacks {
  onStatusChange: (status: 'disconnected' | 'connecting' | 'ready') => void;
  onSync: (payload: {
    self: SocialProfile;
    friends: FriendSummary[];
    incomingRequests: FriendRequestEntry[];
    outgoingRequests: FriendRequestEntry[];
  }) => void;
  onFriendUpdate: (friend: FriendSummary) => void;
  onFriendRemove: (friendUserId: string) => void;
  onRequestIncoming: (req: FriendRequestEntry) => void;
  onRequestRemoved: (reqId: string) => void;
  onDmMessage: (msg: DirectMessageRecord, peerUserId: string) => void;
  onDmHistory: (peerUserId: string, messages: DirectMessageRecord[]) => void;
  onSearchResults: (results: SocialProfile[]) => void;
  onNotice: (message: string, kind?: 'info' | 'error' | 'success') => void;
}

export class SocialClient {
  private ws: WebSocket | null = null;
  private status: 'disconnected' | 'connecting' | 'ready' = 'disconnected';
  private callbacks: SocialCallbacks;
  private creds = getOrCreateSocialCredentials();
  private profile: { name: string; paintHex: string; cityName?: string };
  private activeOrigin: string | null = null;
  private originIdx = 0;
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private disposed = false;

  constructor(
    initialProfile: { name: string; paintHex: string; cityName?: string },
    callbacks: SocialCallbacks
  ) {
    this.profile = initialProfile;
    this.callbacks = callbacks;
  }

  public start(): void {
    this.disposed = false;
    this.openSocket();
  }

  public dispose(): void {
    this.disposed = true;
    this.clearTimers();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      this.ws.close();
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  public getUserId(): string {
    return this.creds.userId;
  }

  public getStatus(): 'disconnected' | 'connecting' | 'ready' {
    return this.status;
  }

  public updateProfile(next: { name: string; paintHex: string; cityName?: string; roomCode?: string | null }): void {
    const changed =
      next.name !== this.profile.name ||
      next.paintHex !== this.profile.paintHex ||
      (next.cityName ?? '') !== (this.profile.cityName ?? '') ||
      next.roomCode !== undefined;
    this.profile = { ...this.profile, ...next };
    if (changed) {
      const payload: Record<string, unknown> = {
        type: 'social:profile',
        name: this.profile.name,
        paintHex: this.profile.paintHex,
        cityName: this.profile.cityName,
      };
      if (next.roomCode !== undefined) {
        payload.roomCode = next.roomCode;
      }
      this.send(payload);
    }
  }

  public updateRoomCode(roomCode: string | null): void {
    this.send({
      type: 'social:profile',
      roomCode: roomCode && roomCode.trim().length > 0 ? roomCode : null,
    });
  }

  public searchUsers(query: string): void {
    this.send({ type: 'social:search', query: query.trim().slice(0, 24) });
  }

  public sendFriendRequest(targetCodeOrId: string): boolean {
    const clean = targetCodeOrId.trim();
    if (!clean) return false;
    return this.send({ type: 'social:request', target: clean });
  }

  public sendFriendRequestByName(name: string): boolean {
    const clean = name.trim();
    if (!clean) return false;
    return this.send({ type: 'social:request_by_name', targetName: clean });
  }

  public respondToRequest(requestId: string, accept: boolean): boolean {
    return this.send({ type: 'social:respond', requestId, accept });
  }

  public removeFriend(friendUserId: string): boolean {
    return this.send({ type: 'social:remove', friendUserId });
  }

  public loadDmHistory(peerUserId: string): boolean {
    return this.send({ type: 'social:dm:history', peerUserId });
  }

  public sendDm(peerUserId: string, text: string, roomInviteCode?: string | null): boolean {
    const clean = text.trim().slice(0, 240);
    if (!clean && !roomInviteCode) return false;
    return this.send({
      type: 'social:dm:send',
      peerUserId,
      text: clean || `Konvoy odasına davet: ${roomInviteCode}`,
      roomInviteCode: roomInviteCode || undefined,
    });
  }

  public markDmRead(peerUserId: string): void {
    this.send({ type: 'social:dm:read', peerUserId });
  }

  private setStatus(next: 'disconnected' | 'connecting' | 'ready'): void {
    if (this.status === next) return;
    this.status = next;
    this.callbacks.onStatusChange(next);
  }

  private send(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private startHeartbeat(): void {
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping' });
      }
    }, 15000);
  }

  private openSocket(): void {
    if (this.disposed) return;
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      this.ws.close();
      this.ws = null;
    }

    const candidates = this.activeOrigin
      ? [this.activeOrigin, ...getCandidateServerOrigins().filter((o) => o !== this.activeOrigin)]
      : getCandidateServerOrigins();
    const origin = candidates[this.originIdx % candidates.length];
    const url = toWebSocketUrl(origin);

    this.setStatus('connecting');

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect(candidates.length);
      return;
    }
    this.ws = ws;

    let authed = false;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      ws.send(
        JSON.stringify({
          type: 'social:auth',
          userId: this.creds.userId,
          authToken: this.creds.authToken,
          name: this.profile.name,
          paintHex: this.profile.paintHex,
          cityName: this.profile.cityName,
        })
      );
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

      if (type === 'social:init') {
        authed = true;
        this.activeOrigin = origin;
        this.originIdx = 0;
        this.reconnectAttempt = 0;
        this.startHeartbeat();
        this.setStatus('ready');
        this.callbacks.onSync({
          self: data.self as SocialProfile,
          friends: Array.isArray(data.friends) ? (data.friends as FriendSummary[]) : [],
          incomingRequests: Array.isArray(data.incomingRequests)
            ? (data.incomingRequests as FriendRequestEntry[])
            : [],
          outgoingRequests: Array.isArray(data.outgoingRequests)
            ? (data.outgoingRequests as FriendRequestEntry[])
            : [],
        });
      } else if (type === 'social:friend:update' && data.friend) {
        this.callbacks.onFriendUpdate(data.friend as FriendSummary);
      } else if (type === 'social:friend:remove' && typeof data.friendUserId === 'string') {
        this.callbacks.onFriendRemove(data.friendUserId);
      } else if (type === 'social:request:incoming' && data.request) {
        this.callbacks.onRequestIncoming(data.request as FriendRequestEntry);
      } else if (type === 'social:request:removed' && typeof data.requestId === 'string') {
        this.callbacks.onRequestRemoved(data.requestId);
      } else if (type === 'social:dm:message' && data.message && typeof data.peerUserId === 'string') {
        this.callbacks.onDmMessage(data.message as DirectMessageRecord, data.peerUserId);
      } else if (type === 'social:dm:history' && typeof data.peerUserId === 'string') {
        this.callbacks.onDmHistory(
          data.peerUserId,
          Array.isArray(data.messages) ? (data.messages as DirectMessageRecord[]) : []
        );
      } else if (type === 'social:search:results') {
        this.callbacks.onSearchResults(
          Array.isArray(data.results) ? (data.results as SocialProfile[]) : []
        );
      } else if (type === 'social:notice' && typeof data.message === 'string') {
        const kind =
          data.kind === 'error' || data.kind === 'success' || data.kind === 'info'
            ? data.kind
            : 'info';
        this.callbacks.onNotice(data.message, kind);
      }
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.pingTimer !== null) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.disposed) return;
      this.setStatus('disconnected');
      if (!authed && this.originIdx + 1 < candidates.length) {
        this.originIdx++;
        this.activeOrigin = null;
        this.openSocket();
        return;
      }
      this.scheduleReconnect(candidates.length);
    };

    ws.onerror = () => {
      // onclose handles retry cleanly
    };
  }

  private scheduleReconnect(candidateCount: number): void {
    if (this.disposed) return;
    if (this.originIdx + 1 < candidateCount) {
      this.originIdx++;
    } else {
      this.originIdx = 0;
    }
    const delay = Math.min(10000, 1500 * Math.pow(1.5, this.reconnectAttempt++));
    this.reconnectTimer = window.setTimeout(() => this.openSocket(), delay);
  }
}

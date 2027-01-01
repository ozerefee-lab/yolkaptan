import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_TRUCK_IDS = new Set([
  'toros-420',
  'nordic-v8-580',
  'bosphorus-aero-540',
  'titan-west-620',
  'anatolia-heavy-750',
  'alpina-xped-680',
  'germania-actra-530',
  'holland-xf-530',
  'bavaria-tg-640',
  'roma-sway-490',
  'gallia-thigh-520',
  'travego-16-shd',
  'tourismo-16-rhd',
  'setra-517-top',
  'man-lions-coach',
  'neoplan-starliner',
  'temsa-maraton-13',
  'otokar-sultan-mega',
  'setra-double-deck',
]);

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface DriverAppearancePayload {
  skinColor: string;
  shirtColor: string;
  accentColor: string;
  pantsColor: string;
  shoeColor: string;
  headStyle: 'cap' | 'beanie' | 'hair';
  headColor: string;
  hairColor: string;
  outfitStyle: 'casual' | 'jacket' | 'hoodie' | 'vest';
  facialHair: 'none' | 'mustache' | 'beard';
  sunglasses: boolean;
}

interface PlayerRecord {
  id: string;
  name: string;
  room: string;
  truckId: string;
  paintHex: string;
  cityName: string;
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
  driverAppearance?: DriverAppearancePayload;
  updatedAt: number;
}

interface ChatMessageRecord {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: number;
  system?: boolean;
  channel?: 'chat' | 'radio';
}

interface ConvoyJobPayload {
  id: string;
  cargoName: string;
  category: 'standard' | 'cold' | 'heavy' | 'hazmat' | 'timber' | 'passenger';
  trailerType: 'box' | 'reefer' | 'tanker' | 'timber' | 'container' | 'lowbed' | 'passenger';
  originCityId: string;
  destinationCityId: string;
  distanceKm: number;
  worldDistanceM: number;
  weightTons: number;
  baseReward: number;
  timeBonusSec: number;
  trailerColor: string;
  fragile: boolean;
}

interface ConvoyJobShareRecord {
  job: ConvoyJobPayload;
  sharedById: string;
  sharedByName: string;
  sharedAt: number;
}

interface RoomState {
  code: string;
  title: string;
  hostId: string;
  hostName: string;
  isPublic: boolean;
  password: string;
  cityId: string;
  cityName: string;
  maxPlayers: number;
  createdAt: number;
  players: Map<string, ClientSession>;
  chatHistory: ChatMessageRecord[];
  activeConvoyJob: ConvoyJobShareRecord | null;
}

interface ClientSession {
  ws: WebSocket;
  player: PlayerRecord | null;
  socialUserId: string | null;
  lastMsgMs: number;
  lastChatMs: number;
  lastDmMs: number;
  lastHornMs: number;
  lastJobShareMs: number;
  alive: boolean;
}

interface StoredSocialUser {
  userId: string;
  tokenHash: string;
  friendCode: string;
  name: string;
  paintHex: string;
  cityName: string;
  lastSeenAt: number;
  friends: string[];
}

interface StoredFriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  createdAt: number;
}

interface StoredDirectMessage {
  id: string;
  fromUserId: string;
  toUserId: string;
  text: string;
  createdAt: number;
  roomInviteCode?: string | null;
}

interface PersistedSocialData {
  users: Record<string, StoredSocialUser>;
  requests: StoredFriendRequest[];
  dms: Record<string, StoredDirectMessage[]>;
  unread: Record<string, number>;
}

const SOCIAL_DATA_PATH = path.resolve(__dirname, 'data', 'social.json');
const MAX_DM_PER_THREAD = 180;
const MAX_FRIENDS_PER_USER = 100;
const MAX_PENDING_REQUESTS = 50;

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function safeTokenEqual(hashA: string, hashB: string): boolean {
  try {
    const a = Buffer.from(hashA, 'hex');
    const b = Buffer.from(hashB, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function dmThreadKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function unreadKey(receiverId: string, senderId: string): string {
  return `${receiverId}::${senderId}`;
}

function sanitizeSocialUid(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return /^u[0-9a-f]{16}$/.test(raw) ? raw : '';
}

function sanitizeAuthToken(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return /^[0-9a-f]{32}$/.test(raw) ? raw : '';
}

function sanitizeDmText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 240);
}

function generateFriendCode(users: Record<string, StoredSocialUser>): string {
  const taken = new Set(Object.values(users).map((u) => u.friendCode));
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = 'YK-';
    for (let i = 0; i < 4; i++) {
      code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
    }
    if (!taken.has(code)) return code;
  }
  return `YK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function loadSocialData(): PersistedSocialData {
  try {
    if (fs.existsSync(SOCIAL_DATA_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SOCIAL_DATA_PATH, 'utf8')) as Partial<PersistedSocialData>;
      return {
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
        requests: Array.isArray(parsed.requests) ? parsed.requests : [],
        dms: parsed.dms && typeof parsed.dms === 'object' ? parsed.dms : {},
        unread: parsed.unread && typeof parsed.unread === 'object' ? parsed.unread : {},
      };
    }
  } catch {
    // start clean if file corrupt
  }
  return { users: {}, requests: [], dms: {}, unread: {} };
}

function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const folded = raw
    .replace(/[Çç]/g, 'C')
    .replace(/[Ğğ]/g, 'G')
    .replace(/[İı]/g, 'I')
    .replace(/[Öö]/g, 'O')
    .replace(/[Şş]/g, 'S')
    .replace(/[Üü]/g, 'U');
  const cleaned = folded.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
  return cleaned;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Şoför';
  const cleaned = raw.replace(/[<>]/g, '').trim().slice(0, 20);
  return cleaned || 'Şoför';
}

function sanitizeRoomTitle(raw: unknown, fallbackHost: string): string {
  if (typeof raw !== 'string') return `${fallbackHost} Konvoyu`;
  const cleaned = raw.replace(/[<>]/g, '').trim().slice(0, 36);
  return cleaned || `${fallbackHost} Konvoyu`;
}

function sanitizeCityId(raw: unknown): string {
  if (typeof raw !== 'string') return 'istanbul';
  const cleaned = raw.toLowerCase().replace(/[^a-z]/g, '').slice(0, 16);
  return cleaned || 'istanbul';
}

function sanitizeCityName(raw: unknown): string {
  if (typeof raw !== 'string') return 'İstanbul';
  const cleaned = raw.replace(/[<>]/g, '').trim().slice(0, 24);
  return cleaned || 'İstanbul';
}

function sanitizePassword(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 20);
}

function sanitizeHex(raw: unknown): string {
  if (typeof raw !== 'string') return '#7c96bd';
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : '#7c96bd';
}

function sanitizeTruckId(raw: unknown): string {
  if (typeof raw !== 'string') return 'toros-420';
  return VALID_TRUCK_IDS.has(raw) ? raw : 'toros-420';
}

function sanitizeColorHex(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : fallback;
}

function sanitizeDriverAppearance(raw: unknown): DriverAppearancePayload | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const headStyle = obj.headStyle === 'cap' || obj.headStyle === 'beanie' || obj.headStyle === 'hair' ? obj.headStyle : 'cap';
  const outfitStyle =
    obj.outfitStyle === 'casual' || obj.outfitStyle === 'jacket' || obj.outfitStyle === 'hoodie' || obj.outfitStyle === 'vest'
      ? obj.outfitStyle
      : 'jacket';
  const facialHair =
    obj.facialHair === 'none' || obj.facialHair === 'mustache' || obj.facialHair === 'beard'
      ? obj.facialHair
      : 'mustache';
  return {
    skinColor: sanitizeColorHex(obj.skinColor, '#e0ac84'),
    shirtColor: sanitizeColorHex(obj.shirtColor, '#1d4ed8'),
    accentColor: sanitizeColorHex(obj.accentColor, '#f59e0b'),
    pantsColor: sanitizeColorHex(obj.pantsColor, '#1e293b'),
    shoeColor: sanitizeColorHex(obj.shoeColor, '#18181b'),
    headStyle,
    headColor: sanitizeColorHex(obj.headColor, '#1e293b'),
    hairColor: sanitizeColorHex(obj.hairColor, '#2a1f18'),
    outfitStyle,
    facialHair,
    sunglasses: Boolean(obj.sunglasses),
  };
}

function sanitizeChatText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);
}

function clampFinite(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

function generateUniqueRoomCode(existingRooms: Map<string, RoomState>): string {
  for (let attempt = 0; attempt < 24; attempt++) {
    let code = 'TR';
    for (let i = 0; i < 4; i++) {
      code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
    }
    if (!existingRooms.has(code)) return code;
  }
  return `TR${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

const VALID_JOB_CATEGORIES = new Set(['standard', 'cold', 'heavy', 'hazmat', 'timber', 'passenger']);
const VALID_TRAILER_TYPES = new Set(['box', 'reefer', 'tanker', 'timber', 'container', 'lowbed', 'passenger']);

function sanitizeConvoyJob(raw: unknown): ConvoyJobPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) : '';
  const cargoName = typeof r.cargoName === 'string' ? r.cargoName.replace(/[<>]/g, '').trim().slice(0, 48) : '';
  const originCityId = sanitizeCityId(r.originCityId);
  const destinationCityId = sanitizeCityId(r.destinationCityId);
  if (!id || !cargoName || !originCityId || !destinationCityId || originCityId === destinationCityId) {
    return null;
  }
  const catRaw = typeof r.category === 'string' ? r.category : 'standard';
  const trRaw = typeof r.trailerType === 'string' ? r.trailerType : 'box';
  return {
    id,
    cargoName,
    category: (VALID_JOB_CATEGORIES.has(catRaw) ? catRaw : 'standard') as ConvoyJobPayload['category'],
    trailerType: (VALID_TRAILER_TYPES.has(trRaw) ? trRaw : 'box') as ConvoyJobPayload['trailerType'],
    originCityId,
    destinationCityId,
    distanceKm: Math.round(clampFinite(r.distanceKm, 20, 4000, 240)),
    worldDistanceM: Math.round(clampFinite(r.worldDistanceM, 50, 15000, 650)),
    weightTons: Math.round(clampFinite(r.weightTons, 2, 65, 18)),
    baseReward: Math.round(clampFinite(r.baseReward, 1000, 250000, 18000)),
    timeBonusSec: Math.round(clampFinite(r.timeBonusSec, 60, 3600, 320)),
    trailerColor: sanitizeHex(r.trailerColor),
    fragile: Boolean(r.fragile),
  };
}

function toRoomInfo(room: RoomState) {
  return {
    code: room.code,
    title: room.title,
    hostId: room.hostId,
    hostName: room.hostName,
    isPublic: room.isPublic,
    hasPassword: room.password.length > 0,
    cityId: room.cityId,
    cityName: room.cityName,
    maxPlayers: room.maxPlayers,
    playerCount: room.players.size,
    createdAt: room.createdAt,
    activeConvoyJob: room.activeConvoyJob,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Allow Capacitor APK (https://localhost) and web clients to query room list & health
  app.use('/api', (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (_req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const rooms = new Map<string, RoomState>();
  const socialData = loadSocialData();
  const socialSessions = new Map<string, Set<ClientSession>>();
  const socialRoomCodes = new Map<string, string>();
  let socialSaveTimer: NodeJS.Timeout | null = null;

  function scheduleSocialSave(): void {
    if (socialSaveTimer) return;
    socialSaveTimer = setTimeout(() => {
      socialSaveTimer = null;
      try {
        const dir = path.dirname(SOCIAL_DATA_PATH);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const tmp = `${SOCIAL_DATA_PATH}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(socialData), 'utf8');
        fs.renameSync(tmp, SOCIAL_DATA_PATH);
      } catch {
        // ignore disk write issues in read-only env
      }
    }, 600);
  }

  function isSocialOnline(userId: string): boolean {
    const set = socialSessions.get(userId);
    if (!set || set.size === 0) return false;
    for (const s of set) {
      if (s.ws.readyState === WebSocket.OPEN) return true;
    }
    return false;
  }

  function sendToSocialUser(userId: string, payload: unknown): void {
    const set = socialSessions.get(userId);
    if (!set) return;
    const msg = JSON.stringify(payload);
    for (const s of set) {
      if (s.ws.readyState === WebSocket.OPEN) {
        s.ws.send(msg);
      }
    }
  }

  function toPublicSocialProfile(user: StoredSocialUser) {
    const online = isSocialOnline(user.userId);
    const roomCode = online ? socialRoomCodes.get(user.userId) ?? null : null;
    return {
      userId: user.userId,
      friendCode: user.friendCode,
      name: user.name,
      paintHex: user.paintHex,
      online,
      roomCode,
      cityName: user.cityName || null,
      lastSeenAt: user.lastSeenAt,
    };
  }

  function toFriendSummary(ownerId: string, friendId: string) {
    const f = socialData.users[friendId];
    if (!f) return null;
    const thread = socialData.dms[dmThreadKey(ownerId, friendId)] ?? [];
    const lastMessage = thread.length > 0 ? thread[thread.length - 1] : null;
    return {
      ...toPublicSocialProfile(f),
      unreadCount: socialData.unread[unreadKey(ownerId, friendId)] ?? 0,
      lastMessage,
    };
  }

  function toRequestEntry(req: StoredFriendRequest) {
    const fromUser = socialData.users[req.fromUserId];
    const toUser = socialData.users[req.toUserId];
    if (!fromUser || !toUser) return null;
    return {
      id: req.id,
      fromUserId: req.fromUserId,
      toUserId: req.toUserId,
      fromProfile: toPublicSocialProfile(fromUser),
      toProfile: toPublicSocialProfile(toUser),
      createdAt: req.createdAt,
    };
  }

  function notifyFriendsOfPresence(userId: string): void {
    const u = socialData.users[userId];
    if (!u) return;
    for (const fid of u.friends) {
      const summary = toFriendSummary(fid, userId);
      if (summary) {
        sendToSocialUser(fid, { type: 'social:friend:update', friend: summary });
      }
    }
  }

  function removeSocialSession(session: ClientSession): void {
    const uid = session.socialUserId;
    if (!uid) return;
    session.socialUserId = null;
    const set = socialSessions.get(uid);
    if (set) {
      set.delete(session);
      if (set.size === 0) {
        socialSessions.delete(uid);
        socialRoomCodes.delete(uid);
        const u = socialData.users[uid];
        if (u) {
          u.lastSeenAt = Date.now();
          scheduleSocialSave();
        }
        notifyFriendsOfPresence(uid);
      }
    }
  }

  function sendSocialInit(session: ClientSession, user: StoredSocialUser): void {
    const friends = user.friends
      .map((fid) => toFriendSummary(user.userId, fid))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    const incomingRequests = socialData.requests
      .filter((r) => r.toUserId === user.userId)
      .map(toRequestEntry)
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    const outgoingRequests = socialData.requests
      .filter((r) => r.fromUserId === user.userId)
      .map(toRequestEntry)
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (session.ws.readyState === WebSocket.OPEN) {
      session.ws.send(
        JSON.stringify({
          type: 'social:init',
          self: toPublicSocialProfile(user),
          friends,
          incomingRequests,
          outgoingRequests,
        })
      );
    }
  }

  function createOrAcceptFriendRequest(
    ws: WebSocket,
    sender: StoredSocialUser,
    target: StoredSocialUser,
    now: number
  ): void {
    if (sender.userId === target.userId) {
      ws.send(
        JSON.stringify({
          type: 'social:notice',
          kind: 'error',
          message: 'Kendini arkadaş olarak ekleyemezsin.',
        })
      );
      return;
    }
    if (sender.friends.includes(target.userId)) {
      ws.send(
        JSON.stringify({
          type: 'social:notice',
          kind: 'info',
          message: `${target.name} zaten arkadaş listende.`,
        })
      );
      return;
    }

    // If the target already sent us a request, accept immediately!
    const reverseIdx = socialData.requests.findIndex(
      (r) => r.fromUserId === target.userId && r.toUserId === sender.userId
    );
    if (reverseIdx >= 0) {
      const [rev] = socialData.requests.splice(reverseIdx, 1);
      if (!sender.friends.includes(target.userId)) sender.friends.push(target.userId);
      if (!target.friends.includes(sender.userId)) target.friends.push(sender.userId);
      scheduleSocialSave();
      sendToSocialUser(sender.userId, { type: 'social:request:removed', requestId: rev.id });
      sendToSocialUser(target.userId, { type: 'social:request:removed', requestId: rev.id });
      const sumForSender = toFriendSummary(sender.userId, target.userId);
      const sumForTarget = toFriendSummary(target.userId, sender.userId);
      if (sumForSender) {
        sendToSocialUser(sender.userId, { type: 'social:friend:update', friend: sumForSender });
      }
      if (sumForTarget) {
        sendToSocialUser(target.userId, { type: 'social:friend:update', friend: sumForTarget });
      }
      sendToSocialUser(sender.userId, {
        type: 'social:notice',
        kind: 'success',
        message: `${target.name} ile artık arkadaşsınız!`,
      });
      sendToSocialUser(target.userId, {
        type: 'social:notice',
        kind: 'success',
        message: `${sender.name} arkadaşlık isteğini kabul etti!`,
      });
      return;
    }

    const exists = socialData.requests.some(
      (r) => r.fromUserId === sender.userId && r.toUserId === target.userId
    );
    if (exists) {
      ws.send(
        JSON.stringify({
          type: 'social:notice',
          kind: 'info',
          message: `${target.name} kullanıcısına zaten istek gönderdin.`,
        })
      );
      return;
    }

    if (sender.friends.length >= MAX_FRIENDS_PER_USER) {
      ws.send(
        JSON.stringify({
          type: 'social:notice',
          kind: 'error',
          message: 'Arkadaş listen dolu (maks 100).',
        })
      );
      return;
    }

    const pendingCount = socialData.requests.filter((r) => r.fromUserId === sender.userId).length;
    if (pendingCount >= MAX_PENDING_REQUESTS) {
      ws.send(
        JSON.stringify({
          type: 'social:notice',
          kind: 'error',
          message: 'Çok fazla bekleyen arkadaşlık isteğin var.',
        })
      );
      return;
    }

    const req: StoredFriendRequest = {
      id: `fr-${now}-${crypto.randomBytes(3).toString('hex')}`,
      fromUserId: sender.userId,
      toUserId: target.userId,
      createdAt: now,
    };
    socialData.requests.push(req);
    scheduleSocialSave();
    const entry = toRequestEntry(req);
    if (entry) {
      sendToSocialUser(target.userId, { type: 'social:request:incoming', request: entry });
      sendToSocialUser(sender.userId, { type: 'social:request:incoming', request: entry });
    }
    ws.send(
      JSON.stringify({
        type: 'social:notice',
        kind: 'success',
        message: `${target.name} kullanıcısına arkadaşlık isteği gönderildi.`,
      })
    );
  }

  function broadcastToRoom(roomCode: string, payload: unknown, excludeId?: string): void {
    const room = rooms.get(roomCode);
    if (!room) return;
    const msg = JSON.stringify(payload);
    for (const [id, session] of room.players) {
      if (excludeId && id === excludeId) continue;
      if (session.ws.readyState === WebSocket.OPEN) {
        session.ws.send(msg);
      }
    }
  }

  function pushRoomChat(room: RoomState, entry: ChatMessageRecord): void {
    room.chatHistory.push(entry);
    if (room.chatHistory.length > 25) {
      room.chatHistory.splice(0, room.chatHistory.length - 25);
    }
    broadcastToRoom(room.code, { type: 'chat:message', message: entry });
  }

  function removeSession(session: ClientSession): void {
    if (!session.player) return;
    const { id, name, room: roomCode } = session.player;
    session.player = null;
    const room = rooms.get(roomCode);
    if (!room) return;

    room.players.delete(id);
    if (room.players.size === 0) {
      rooms.delete(roomCode);
      return;
    }

    // Clear ridingDriverId on any passengers riding the departed player
    for (const other of room.players.values()) {
      if (other.player && other.player.ridingDriverId === id) {
        other.player.ridingDriverId = null;
        other.player.onFoot = true;
        broadcastToRoom(roomCode, { type: 'player:update', player: other.player });
      }
    }

    // Transfer host to next remaining driver if host left
    if (room.hostId === id) {
      const nextEntry = Array.from(room.players.values()).find((s) => s.player !== null);
      if (nextEntry?.player) {
        room.hostId = nextEntry.player.id;
        room.hostName = nextEntry.player.name;
      }
    }

    broadcastToRoom(roomCode, {
      type: 'player:left',
      id,
      roomInfo: toRoomInfo(room),
    });
    pushRoomChat(room, {
      id: `sys-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      senderId: 'system',
      senderName: 'Konvoy',
      text: `${name} odadan ayrıldı.`,
      createdAt: Date.now(),
      system: true,
    });
  }

  app.get('/api/health', (_req, res) => {
    let players = 0;
    for (const room of rooms.values()) players += room.players.size;
    res.json({ ok: true, rooms: rooms.size, players, serverTime: Date.now() });
  });

  app.get('/api/rooms', (_req, res) => {
    let totalPlayers = 0;
    const list: Array<ReturnType<typeof toRoomInfo>> = [];
    for (const room of rooms.values()) {
      totalPlayers += room.players.size;
      if (room.isPublic && room.players.size > 0) {
        list.push(toRoomInfo(room));
      }
    }
    list.sort((a, b) => b.playerCount - a.playerCount || b.createdAt - a.createdAt);
    res.json({
      ok: true,
      totalPlayers,
      totalRooms: rooms.size,
      rooms: list,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 32768,
  });

  wss.on('connection', (ws: WebSocket) => {
    const session: ClientSession = {
      ws,
      player: null,
      socialUserId: null,
      lastMsgMs: 0,
      lastChatMs: 0,
      lastDmMs: 0,
      lastHornMs: 0,
      lastJobShareMs: 0,
      alive: true,
    };

    ws.on('pong', () => {
      session.alive = true;
    });

    function enterRoom(room: RoomState, parsed: Record<string, unknown>, now: number): void {
      const id = crypto.randomBytes(6).toString('hex');
      const player: PlayerRecord = {
        id,
        name: sanitizeName(parsed.name),
        room: room.code,
        truckId: sanitizeTruckId(parsed.truckId),
        paintHex: sanitizeHex(parsed.paintHex),
        cityName: sanitizeCityName(parsed.cityName),
        x: clampFinite(parsed.x, -2500, 2500, 0),
        z: clampFinite(parsed.z, -2500, 2500, 0),
        heading: clampFinite(parsed.heading, -Math.PI * 4, Math.PI * 4, 0),
        speedKmh: clampFinite(parsed.speedKmh, 0, 180, 0),
        headlights: Boolean(parsed.headlights),
        brake: Boolean(parsed.brake),
        leftSignal: Boolean(parsed.leftSignal),
        rightSignal: Boolean(parsed.rightSignal),
        hornActive: Boolean(parsed.hornActive),
        onFoot: Boolean(parsed.onFoot),
        driverX: clampFinite(parsed.driverX, -2500, 2500, clampFinite(parsed.x, -2500, 2500, 0)),
        driverZ: clampFinite(parsed.driverZ, -2500, 2500, clampFinite(parsed.z, -2500, 2500, 0)),
        driverYaw: clampFinite(parsed.driverYaw, -Math.PI * 4, Math.PI * 4, 0),
        ridingDriverId: null,
        driverAppearance: sanitizeDriverAppearance(parsed.driverAppearance),
        updatedAt: now,
      };

      session.player = player;
      room.players.set(id, session);

      const existingPlayers: PlayerRecord[] = [];
      for (const [otherId, other] of room.players) {
        if (otherId !== id && other.player) {
          existingPlayers.push(other.player);
        }
      }

      const roomInfo = toRoomInfo(room);
      ws.send(
        JSON.stringify({
          type: 'init',
          selfId: id,
          room: room.code,
          roomInfo,
          players: existingPlayers,
          chatHistory: room.chatHistory,
        })
      );

      broadcastToRoom(room.code, { type: 'player:joined', player, roomInfo }, id);
      pushRoomChat(room, {
        id: `sys-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        senderId: 'system',
        senderName: 'Konvoy',
        text: `${player.name} konvoya katıldı.`,
        createdAt: now,
        system: true,
      });
    }

    ws.on('message', (data) => {
      const now = Date.now();
      session.alive = true;

      let parsed: Record<string, unknown>;
      try {
        const text = typeof data === 'string' ? data : data.toString('utf8');
        const raw = JSON.parse(text);
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
        parsed = raw as Record<string, unknown>;
      } catch {
        return;
      }

      const type = parsed.type;

      if (type === 'ping') {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'pong', ts: now }));
        }
        return;
      }

      if (type === 'leave') {
        removeSession(session);
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'left' }));
        }
        return;
      }

      if (type === 'create') {
        const name = sanitizeName(parsed.name);
        const requestedCode = sanitizeRoomCode(parsed.room);
        if (requestedCode && requestedCode.length < 2) {
          ws.send(
            JSON.stringify({
              type: 'error',
              code: 'INVALID_CODE',
              message: 'Oda kodu en az 2 karakter olmalıdır.',
            })
          );
          return;
        }

        const code = requestedCode || generateUniqueRoomCode(rooms);
        const existingRoom = rooms.get(code);
        if (existingRoom) {
          if (existingRoom.players.size === 0) {
            rooms.delete(code);
          } else {
            ws.send(
              JSON.stringify({
                type: 'error',
                code: 'ROOM_EXISTS',
                message: `"${code}" oda kodu zaten kullanımda. Başka bir kod yaz veya "Odaya Katıl"dan gir.`,
              })
            );
            return;
          }
        }

        if (session.player) {
          removeSession(session);
        }

        const maxPlayers = Math.round(clampFinite(parsed.maxPlayers, 2, 32, 16));
        const room: RoomState = {
          code,
          title: sanitizeRoomTitle(parsed.title, name),
          hostId: '',
          hostName: name,
          isPublic: parsed.isPublic !== false,
          password: sanitizePassword(parsed.password),
          cityId: sanitizeCityId(parsed.cityId),
          cityName: sanitizeCityName(parsed.cityName),
          maxPlayers,
          createdAt: now,
          players: new Map(),
          chatHistory: [],
          activeConvoyJob: null,
        };
        rooms.set(code, room);
        enterRoom(room, parsed, now);
        if (session.player) {
          room.hostId = session.player.id;
          room.hostName = session.player.name;
          ws.send(JSON.stringify({ type: 'room:update', roomInfo: toRoomInfo(room) }));
        }
        return;
      }

      if (type === 'join') {
        const requested = sanitizeRoomCode(parsed.room);
        const code = requested.length >= 2 ? requested : 'TRGENEL';
        const createIfMissing = Boolean(parsed.createIfMissing) || code === 'TRGENEL';
        const password = sanitizePassword(parsed.password);
        const name = sanitizeName(parsed.name);

        let room = rooms.get(code);
        if (!room) {
          if (!createIfMissing) {
            ws.send(
              JSON.stringify({
                type: 'error',
                code: 'ROOM_NOT_FOUND',
                message: `"${code}" kodlu aktif bir oda bulunamadı. Kodu kontrol et veya "Yeni Oda Kur" ile oda aç.`,
              })
            );
            return;
          }
          room = {
            code,
            title: code === 'TRGENEL' ? 'Türkiye Genel Konvoyu' : `${name} Konvoyu`,
            hostId: '',
            hostName: name,
            isPublic: true,
            password: '',
            cityId: sanitizeCityId(parsed.cityId),
            cityName: sanitizeCityName(parsed.cityName),
            maxPlayers: code === 'TRGENEL' ? 32 : 16,
            createdAt: now,
            players: new Map(),
            chatHistory: [],
            activeConvoyJob: null,
          };
          rooms.set(code, room);
        } else {
          if (room.password && room.password !== password) {
            ws.send(
              JSON.stringify({
                type: 'error',
                code: 'WRONG_PASSWORD',
                room: code,
                message: `"${code}" odası şifreli. Doğru oda şifresini girin.`,
              })
            );
            return;
          }
          const alreadyInThisRoom = session.player?.room === code;
          if (!alreadyInThisRoom && room.players.size >= room.maxPlayers) {
            ws.send(
              JSON.stringify({
                type: 'error',
                code: 'ROOM_FULL',
                message: `Oda dolu (maks ${room.maxPlayers} sürücü).`,
              })
            );
            return;
          }
        }

        if (session.player) {
          removeSession(session);
        }

        enterRoom(room, parsed, now);
        if (!room.hostId && session.player) {
          room.hostId = session.player.id;
          room.hostName = session.player.name;
          ws.send(JSON.stringify({ type: 'room:update', roomInfo: toRoomInfo(room) }));
        }
        return;
      }

      if (type === 'chat') {
        if (!session.player) return;
        if (now - session.lastChatMs < 350) return;
        session.lastChatMs = now;
        const text = sanitizeChatText(parsed.text);
        if (!text) return;
        const room = rooms.get(session.player.room);
        if (!room) return;
        const channel = parsed.channel === 'radio' ? 'radio' : 'chat';
        pushRoomChat(room, {
          id: `msg-${now}-${crypto.randomBytes(3).toString('hex')}`,
          senderId: session.player.id,
          senderName: session.player.name,
          text,
          createdAt: now,
          channel,
        });
        return;
      }

      if (type === 'convoy:horn') {
        if (!session.player) return;
        if (now - session.lastHornMs < 550) return;
        session.lastHornMs = now;
        const p = session.player;
        const hx = clampFinite(parsed.x, -2500, 2500, p.x);
        const hz = clampFinite(parsed.z, -2500, 2500, p.z);
        const truckId = typeof parsed.truckId === 'string' ? sanitizeTruckId(parsed.truckId) : p.truckId;
        broadcastToRoom(
          p.room,
          {
            type: 'convoy:horn',
            fromId: p.id,
            fromName: p.name,
            truckId,
            x: hx,
            z: hz,
          },
          p.id
        );
        return;
      }

      if (type === 'convoy:job') {
        if (!session.player) return;
        if (now - session.lastJobShareMs < 900) return;
        session.lastJobShareMs = now;
        const p = session.player;
        const room = rooms.get(p.room);
        if (!room) return;

        if (parsed.job === null) {
          room.activeConvoyJob = null;
          broadcastToRoom(p.room, { type: 'room:update', roomInfo: toRoomInfo(room) });
          return;
        }
        const cleanJob = sanitizeConvoyJob(parsed.job);
        if (!cleanJob) return;
        room.activeConvoyJob = {
          job: cleanJob,
          sharedById: p.id,
          sharedByName: p.name,
          sharedAt: now,
        };
        broadcastToRoom(p.room, { type: 'room:update', roomInfo: toRoomInfo(room) });
        pushRoomChat(room, {
          id: `sys-${now}-${crypto.randomBytes(2).toString('hex')}`,
          senderId: 'system',
          senderName: 'Konvoy',
          text: `📦 ${p.name} konvoy yükü paylaştı: ${cleanJob.cargoName}`,
          createdAt: now,
          system: true,
          channel: 'radio',
        });
        return;
      }

      if (type === 'state') {
        if (!session.player) return;
        if (now - session.lastMsgMs < 24) return;
        session.lastMsgMs = now;

        const p = session.player;
        const room = rooms.get(p.room);
        const prevRidingId = p.ridingDriverId ?? null;
        p.x = clampFinite(parsed.x, -2500, 2500, p.x);
        p.z = clampFinite(parsed.z, -2500, 2500, p.z);
        p.heading = clampFinite(parsed.heading, -Math.PI * 4, Math.PI * 4, p.heading);
        p.speedKmh = clampFinite(parsed.speedKmh, 0, 180, p.speedKmh);
        p.headlights = Boolean(parsed.headlights);
        p.brake = Boolean(parsed.brake);
        p.leftSignal = Boolean(parsed.leftSignal);
        p.rightSignal = Boolean(parsed.rightSignal);
        p.hornActive = Boolean(parsed.hornActive);
        p.onFoot = Boolean(parsed.onFoot);
        if (typeof parsed.driverX === 'number') p.driverX = clampFinite(parsed.driverX, -2500, 2500, p.x);
        if (typeof parsed.driverZ === 'number') p.driverZ = clampFinite(parsed.driverZ, -2500, 2500, p.z);
        if (typeof parsed.driverYaw === 'number') p.driverYaw = clampFinite(parsed.driverYaw, -Math.PI * 4, Math.PI * 4, 0);
        if (parsed.driverAppearance !== undefined) {
          const cleanApp = sanitizeDriverAppearance(parsed.driverAppearance);
          if (cleanApp) p.driverAppearance = cleanApp;
        }
        if (typeof parsed.truckId === 'string') p.truckId = sanitizeTruckId(parsed.truckId);
        if (typeof parsed.paintHex === 'string') p.paintHex = sanitizeHex(parsed.paintHex);
        if (typeof parsed.name === 'string') p.name = sanitizeName(parsed.name);
        if (typeof parsed.cityName === 'string') p.cityName = sanitizeCityName(parsed.cityName);

        // Validate passenger boarding target in same room (prevent riding self, walking players, or cycles)
        if (parsed.ridingDriverId === null || parsed.ridingDriverId === '') {
          p.ridingDriverId = null;
        } else if (typeof parsed.ridingDriverId === 'string' && room) {
          const targetId = parsed.ridingDriverId;
          const targetSession = room.players.get(targetId);
          if (
            targetId !== p.id &&
            targetSession?.player &&
            !targetSession.player.ridingDriverId &&
            !targetSession.player.onFoot
          ) {
            p.ridingDriverId = targetId;
            p.onFoot = false;
          } else {
            p.ridingDriverId = null;
          }
        }

        // If this player starts driving as a passenger or exits on foot, clear anyone riding them
        if (room && (p.onFoot || p.ridingDriverId)) {
          for (const other of room.players.values()) {
            if (other.player && other.player.ridingDriverId === p.id) {
              other.player.ridingDriverId = null;
              other.player.onFoot = true;
              broadcastToRoom(p.room, { type: 'player:update', player: other.player });
            }
          }
        }

        p.updatedAt = now;

        // Announce boarding in room chat once when passenger hops into a friend's vehicle
        if (room && p.ridingDriverId && p.ridingDriverId !== prevRidingId) {
          const hostName = room.players.get(p.ridingDriverId)?.player?.name ?? 'Arkadaş';
          pushRoomChat(room, {
            id: `sys-${now}-${crypto.randomBytes(2).toString('hex')}`,
            senderId: 'system',
            senderName: 'Konvoy',
            text: `${p.name}, ${hostName} aracına yolcu olarak bindi.`,
            createdAt: now,
            system: true,
          });
        }

        broadcastToRoom(p.room, { type: 'player:update', player: p }, p.id);
        return;
      }

      // Same-room WebRTC signaling for real audio & video calling between drivers
      if (
        type === 'call:offer' ||
        type === 'call:answer' ||
        type === 'call:ice' ||
        type === 'call:reject' ||
        type === 'call:hangup'
      ) {
        if (!session.player) return;
        const toId = typeof parsed.toId === 'string' ? parsed.toId : '';
        if (!toId) return;
        const room = rooms.get(session.player.room);
        const target = room?.players.get(toId);
        if (!target || target.ws.readyState !== WebSocket.OPEN) {
          if (type === 'call:offer') {
            ws.send(JSON.stringify({ type: 'call:unavailable', toId }));
          }
          return;
        }
        const relay: Record<string, unknown> = {
          type,
          fromId: session.player.id,
          fromName: session.player.name,
        };
        if (type === 'call:offer') {
          relay.video = Boolean(parsed.video);
          relay.sdp = parsed.sdp;
        } else if (type === 'call:answer') {
          relay.sdp = parsed.sdp;
        } else if (type === 'call:ice') {
          relay.candidate = parsed.candidate;
        }
        target.ws.send(JSON.stringify(relay));
        return;
      }

      // ================= SOCIAL: FRIENDS & DIRECT CHAT =================
      if (type === 'social:auth') {
        const uid = sanitizeSocialUid(parsed.userId);
        const token = sanitizeAuthToken(parsed.authToken);
        if (!uid || !token) {
          ws.send(
            JSON.stringify({
              type: 'social:notice',
              kind: 'error',
              message: 'Sosyal kimlik doğrulanamadı.',
            })
          );
          return;
        }
        const incomingHash = hashToken(token);
        let user = socialData.users[uid];
        if (user) {
          if (!safeTokenEqual(user.tokenHash, incomingHash)) {
            ws.send(
              JSON.stringify({
                type: 'social:notice',
                kind: 'error',
                message: 'Geçersiz sosyal oturum anahtarı.',
              })
            );
            return;
          }
          if (typeof parsed.name === 'string') user.name = sanitizeName(parsed.name);
          if (typeof parsed.paintHex === 'string') user.paintHex = sanitizeHex(parsed.paintHex);
          if (typeof parsed.cityName === 'string') user.cityName = sanitizeCityName(parsed.cityName);
          user.lastSeenAt = now;
        } else {
          user = {
            userId: uid,
            tokenHash: incomingHash,
            friendCode: generateFriendCode(socialData.users),
            name: sanitizeName(parsed.name),
            paintHex: sanitizeHex(parsed.paintHex),
            cityName: sanitizeCityName(parsed.cityName),
            lastSeenAt: now,
            friends: [],
          };
          socialData.users[uid] = user;
        }
        scheduleSocialSave();

        if (session.socialUserId && session.socialUserId !== uid) {
          removeSocialSession(session);
        }
        session.socialUserId = uid;
        let set = socialSessions.get(uid);
        if (!set) {
          set = new Set();
          socialSessions.set(uid, set);
        }
        set.add(session);

        sendSocialInit(session, user);
        notifyFriendsOfPresence(uid);
        return;
      }

      if (typeof type === 'string' && type.startsWith('social:')) {
        const uid = session.socialUserId;
        const me = uid ? socialData.users[uid] : null;
        if (!uid || !me) return;

        if (type === 'social:profile') {
          let changed = false;
          if (typeof parsed.name === 'string') {
            const nextName = sanitizeName(parsed.name);
            if (nextName !== me.name) {
              me.name = nextName;
              changed = true;
            }
          }
          if (typeof parsed.paintHex === 'string') {
            const nextHex = sanitizeHex(parsed.paintHex);
            if (nextHex !== me.paintHex) {
              me.paintHex = nextHex;
              changed = true;
            }
          }
          if (typeof parsed.cityName === 'string') {
            const nextCity = sanitizeCityName(parsed.cityName);
            if (nextCity !== me.cityName) {
              me.cityName = nextCity;
              changed = true;
            }
          }
          if (parsed.roomCode === null || parsed.roomCode === '') {
            if (socialRoomCodes.delete(uid)) changed = true;
          } else if (typeof parsed.roomCode === 'string') {
            const rc = sanitizeRoomCode(parsed.roomCode);
            if (rc && socialRoomCodes.get(uid) !== rc) {
              socialRoomCodes.set(uid, rc);
              changed = true;
            }
          }
          if (changed) {
            me.lastSeenAt = now;
            scheduleSocialSave();
            notifyFriendsOfPresence(uid);
          }
          return;
        }

        if (type === 'social:search') {
          const rawQ = typeof parsed.query === 'string' ? parsed.query.trim().toUpperCase().slice(0, 24) : '';
          const results: ReturnType<typeof toPublicSocialProfile>[] = [];
          for (const u of Object.values(socialData.users)) {
            if (u.userId === uid) continue;
            if (!rawQ) {
              if (isSocialOnline(u.userId)) results.push(toPublicSocialProfile(u));
            } else {
              const nameMatch = u.name.toUpperCase().includes(rawQ);
              const codeMatch = u.friendCode.toUpperCase().includes(rawQ);
              if (nameMatch || codeMatch) results.push(toPublicSocialProfile(u));
            }
            if (results.length >= 20) break;
          }
          results.sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name, 'tr'));
          ws.send(JSON.stringify({ type: 'social:search:results', results }));
          return;
        }

        if (type === 'social:request') {
          const rawTarget = typeof parsed.target === 'string' ? parsed.target.trim().toUpperCase() : '';
          if (!rawTarget) return;
          const normalizedCode = rawTarget.startsWith('YK-')
            ? rawTarget
            : rawTarget.length === 4
              ? `YK-${rawTarget}`
              : rawTarget;
          const target = Object.values(socialData.users).find(
            (u) =>
              u.userId.toUpperCase() === rawTarget ||
              u.friendCode.toUpperCase() === rawTarget ||
              u.friendCode.toUpperCase() === normalizedCode
          );
          if (!target) {
            ws.send(
              JSON.stringify({
                type: 'social:notice',
                kind: 'error',
                message: `"${rawTarget}" kodlu sürücü bulunamadı.`,
              })
            );
            return;
          }
          createOrAcceptFriendRequest(ws, me, target, now);
          return;
        }

        if (type === 'social:request_by_name') {
          const targetName = sanitizeName(parsed.targetName).toLowerCase();
          const candidates = Object.values(socialData.users).filter(
            (u) => u.userId !== uid && u.name.trim().toLowerCase() === targetName
          );
          const target = candidates.find((u) => isSocialOnline(u.userId)) ?? candidates[0];
          if (!target) {
            ws.send(
              JSON.stringify({
                type: 'social:notice',
                kind: 'error',
                message: 'Bu sürücünün sosyal profili henüz çevrimiçi değil. Arkadaş kodunu sorabilirsin.',
              })
            );
            return;
          }
          createOrAcceptFriendRequest(ws, me, target, now);
          return;
        }

        if (type === 'social:respond') {
          const reqId = typeof parsed.requestId === 'string' ? parsed.requestId : '';
          const accept = Boolean(parsed.accept);
          const idx = socialData.requests.findIndex((r) => r.id === reqId);
          if (idx < 0) return;
          const req = socialData.requests[idx];
          // Only recipient can accept/reject; sender can cancel by sending accept=false
          if (req.toUserId !== uid && !(req.fromUserId === uid && !accept)) return;

          socialData.requests.splice(idx, 1);
          sendToSocialUser(req.fromUserId, { type: 'social:request:removed', requestId: reqId });
          sendToSocialUser(req.toUserId, { type: 'social:request:removed', requestId: reqId });

          if (accept && req.toUserId === uid) {
            const fromUser = socialData.users[req.fromUserId];
            if (fromUser) {
              if (!me.friends.includes(fromUser.userId)) me.friends.push(fromUser.userId);
              if (!fromUser.friends.includes(me.userId)) fromUser.friends.push(me.userId);
              const sumMe = toFriendSummary(me.userId, fromUser.userId);
              const sumFrom = toFriendSummary(fromUser.userId, me.userId);
              if (sumMe) sendToSocialUser(me.userId, { type: 'social:friend:update', friend: sumMe });
              if (sumFrom) {
                sendToSocialUser(fromUser.userId, { type: 'social:friend:update', friend: sumFrom });
              }
              sendToSocialUser(me.userId, {
                type: 'social:notice',
                kind: 'success',
                message: `${fromUser.name} arkadaşlarına eklendi!`,
              });
              sendToSocialUser(fromUser.userId, {
                type: 'social:notice',
                kind: 'success',
                message: `${me.name} arkadaşlık isteğini kabul etti!`,
              });
            }
          }
          scheduleSocialSave();
          return;
        }

        if (type === 'social:remove') {
          const fid = sanitizeSocialUid(parsed.friendUserId);
          if (!fid) return;
          me.friends = me.friends.filter((id) => id !== fid);
          const other = socialData.users[fid];
          if (other) {
            other.friends = other.friends.filter((id) => id !== uid);
          }
          delete socialData.unread[unreadKey(uid, fid)];
          delete socialData.unread[unreadKey(fid, uid)];
          scheduleSocialSave();
          sendToSocialUser(uid, { type: 'social:friend:remove', friendUserId: fid });
          sendToSocialUser(fid, { type: 'social:friend:remove', friendUserId: uid });
          return;
        }

        if (type === 'social:dm:history') {
          const peerId = sanitizeSocialUid(parsed.peerUserId);
          if (!peerId || !me.friends.includes(peerId)) return;
          const key = dmThreadKey(uid, peerId);
          const messages = socialData.dms[key] ?? [];
          ws.send(JSON.stringify({ type: 'social:dm:history', peerUserId: peerId, messages }));
          if (socialData.unread[unreadKey(uid, peerId)]) {
            delete socialData.unread[unreadKey(uid, peerId)];
            scheduleSocialSave();
            const sum = toFriendSummary(uid, peerId);
            if (sum) sendToSocialUser(uid, { type: 'social:friend:update', friend: sum });
          }
          return;
        }

        if (type === 'social:dm:read') {
          const peerId = sanitizeSocialUid(parsed.peerUserId);
          if (!peerId) return;
          if (socialData.unread[unreadKey(uid, peerId)]) {
            delete socialData.unread[unreadKey(uid, peerId)];
            scheduleSocialSave();
            const sum = toFriendSummary(uid, peerId);
            if (sum) sendToSocialUser(uid, { type: 'social:friend:update', friend: sum });
          }
          return;
        }

        if (type === 'social:dm:send') {
          if (now - session.lastDmMs < 250) return;
          session.lastDmMs = now;
          const peerId = sanitizeSocialUid(parsed.peerUserId);
          if (!peerId || !me.friends.includes(peerId)) {
            ws.send(
              JSON.stringify({
                type: 'social:notice',
                kind: 'error',
                message: 'Yalnızca arkadaşlarınla sohbet edebilirsin.',
              })
            );
            return;
          }
          const text = sanitizeDmText(parsed.text);
          const inviteCode =
            typeof parsed.roomInviteCode === 'string' && parsed.roomInviteCode.trim().length >= 2
              ? sanitizeRoomCode(parsed.roomInviteCode)
              : null;
          if (!text && !inviteCode) return;

          const msg: StoredDirectMessage = {
            id: `dm-${now}-${crypto.randomBytes(3).toString('hex')}`,
            fromUserId: uid,
            toUserId: peerId,
            text: text || `Konvoy odasına davet: ${inviteCode}`,
            createdAt: now,
            roomInviteCode: inviteCode || null,
          };
          const key = dmThreadKey(uid, peerId);
          if (!socialData.dms[key]) socialData.dms[key] = [];
          socialData.dms[key].push(msg);
          if (socialData.dms[key].length > MAX_DM_PER_THREAD) {
            socialData.dms[key].splice(0, socialData.dms[key].length - MAX_DM_PER_THREAD);
          }
          const uk = unreadKey(peerId, uid);
          socialData.unread[uk] = (socialData.unread[uk] ?? 0) + 1;
          scheduleSocialSave();

          sendToSocialUser(uid, { type: 'social:dm:message', peerUserId: peerId, message: msg });
          sendToSocialUser(peerId, { type: 'social:dm:message', peerUserId: uid, message: msg });

          const sumForSender = toFriendSummary(uid, peerId);
          const sumForPeer = toFriendSummary(peerId, uid);
          if (sumForSender) {
            sendToSocialUser(uid, { type: 'social:friend:update', friend: sumForSender });
          }
          if (sumForPeer) {
            sendToSocialUser(peerId, { type: 'social:friend:update', friend: sumForPeer });
          }
          return;
        }
      }
    });

    ws.on('close', () => {
      removeSession(session);
      removeSocialSession(session);
    });

    ws.on('error', () => {
      removeSession(session);
      removeSocialSession(session);
    });
  });

  // Heartbeat sweep to prune dead mobile sockets (both room & social sessions)
  const heartbeat = setInterval(() => {
    const checked = new Set<ClientSession>();
    for (const room of rooms.values()) {
      for (const session of room.players.values()) {
        checked.add(session);
        if (!session.alive) {
          session.ws.terminate();
          removeSession(session);
          removeSocialSession(session);
          continue;
        }
        session.alive = false;
        session.ws.ping();
      }
    }
    for (const set of socialSessions.values()) {
      for (const session of set) {
        if (checked.has(session)) continue;
        checked.add(session);
        if (!session.alive) {
          session.ws.terminate();
          removeSocialSession(session);
          continue;
        }
        session.alive = false;
        session.ws.ping();
      }
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  const distDir = path.resolve(__dirname, 'dist');
  if (IS_PROD && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/|\/ws).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`YOLKAPTAN server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot failed:', err);
  process.exit(1);
});

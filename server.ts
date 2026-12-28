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
}

interface ClientSession {
  ws: WebSocket;
  player: PlayerRecord | null;
  lastMsgMs: number;
  lastChatMs: number;
  alive: boolean;
}

function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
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
      lastMsgMs: 0,
      lastChatMs: 0,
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
        if (requestedCode && requestedCode.length < 3) {
          ws.send(
            JSON.stringify({
              type: 'error',
              code: 'INVALID_CODE',
              message: 'Oda kodu en az 3 karakter olmalıdır.',
            })
          );
          return;
        }

        const code = requestedCode || generateUniqueRoomCode(rooms);
        if (rooms.has(code)) {
          ws.send(
            JSON.stringify({
              type: 'error',
              code: 'ROOM_EXISTS',
              message: `"${code}" oda kodu zaten kullanımda. Başka bir kod yaz veya "Odaya Katıl"dan gir.`,
            })
          );
          return;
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
        pushRoomChat(room, {
          id: `msg-${now}-${crypto.randomBytes(3).toString('hex')}`,
          senderId: session.player.id,
          senderName: session.player.name,
          text,
          createdAt: now,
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
      }
    });

    ws.on('close', () => {
      removeSession(session);
    });

    ws.on('error', () => {
      removeSession(session);
    });
  });

  // Heartbeat sweep to prune dead mobile sockets
  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const session of room.players.values()) {
        if (!session.alive) {
          session.ws.terminate();
          removeSession(session);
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

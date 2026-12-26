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
]);

interface PlayerRecord {
  id: string;
  name: string;
  room: string;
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
  updatedAt: number;
}

interface ClientSession {
  ws: WebSocket;
  player: PlayerRecord | null;
  lastMsgMs: number;
  alive: boolean;
}

function sanitizeRoom(raw: unknown): string {
  if (typeof raw !== 'string') return 'ANADOLU';
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
  return cleaned.length >= 2 ? cleaned : 'ANADOLU';
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Şoför';
  const cleaned = raw.replace(/[<>]/g, '').trim().slice(0, 20);
  return cleaned || 'Şoför';
}

function sanitizeHex(raw: unknown): string {
  if (typeof raw !== 'string') return '#7c96bd';
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : '#7c96bd';
}

function sanitizeTruckId(raw: unknown): string {
  if (typeof raw !== 'string') return 'toros-420';
  return VALID_TRUCK_IDS.has(raw) ? raw : 'toros-420';
}

function clampFinite(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  const rooms = new Map<string, Map<string, ClientSession>>();

  function getRoomMap(room: string): Map<string, ClientSession> {
    let map = rooms.get(room);
    if (!map) {
      map = new Map();
      rooms.set(room, map);
    }
    return map;
  }

  function broadcastToRoom(room: string, payload: unknown, excludeId?: string): void {
    const map = rooms.get(room);
    if (!map) return;
    const msg = JSON.stringify(payload);
    for (const [id, session] of map) {
      if (excludeId && id === excludeId) continue;
      if (session.ws.readyState === WebSocket.OPEN) {
        session.ws.send(msg);
      }
    }
  }

  function removeSession(session: ClientSession): void {
    if (!session.player) return;
    const { id, room } = session.player;
    const map = rooms.get(room);
    if (map) {
      map.delete(id);
      if (map.size === 0) {
        rooms.delete(room);
      }
    }
    broadcastToRoom(room, { type: 'player:left', id }, id);
    session.player = null;
  }

  app.get('/api/health', (_req, res) => {
    let players = 0;
    for (const map of rooms.values()) players += map.size;
    res.json({ ok: true, rooms: rooms.size, players });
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
      alive: true,
    };

    ws.on('pong', () => {
      session.alive = true;
    });

    ws.on('message', (data) => {
      const now = Date.now();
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
      if (type === 'join') {
        const room = sanitizeRoom(parsed.room);
        const name = sanitizeName(parsed.name);
        const truckId = sanitizeTruckId(parsed.truckId);
        const paintHex = sanitizeHex(parsed.paintHex);

        if (session.player) {
          removeSession(session);
        }

        const roomMap = getRoomMap(room);
        if (roomMap.size >= 32) {
          ws.send(JSON.stringify({ type: 'error', message: 'Oda dolu (maks 32 sürücü).' }));
          return;
        }

        const id = crypto.randomBytes(6).toString('hex');
        const player: PlayerRecord = {
          id,
          name,
          room,
          truckId,
          paintHex,
          x: clampFinite(parsed.x, -1500, 1500, 0),
          z: clampFinite(parsed.z, -1500, 1500, 0),
          heading: clampFinite(parsed.heading, -Math.PI * 4, Math.PI * 4, 0),
          speedKmh: clampFinite(parsed.speedKmh, 0, 180, 0),
          headlights: Boolean(parsed.headlights),
          brake: Boolean(parsed.brake),
          leftSignal: Boolean(parsed.leftSignal),
          rightSignal: Boolean(parsed.rightSignal),
          updatedAt: now,
        };

        session.player = player;
        roomMap.set(id, session);

        const existingPlayers: PlayerRecord[] = [];
        for (const [otherId, other] of roomMap) {
          if (otherId !== id && other.player) {
            existingPlayers.push(other.player);
          }
        }

        ws.send(
          JSON.stringify({
            type: 'init',
            selfId: id,
            room,
            players: existingPlayers,
          })
        );
        broadcastToRoom(room, { type: 'player:joined', player }, id);
        return;
      }

      if (type === 'state') {
        if (!session.player) return;
        // Throttle abusive burst frames (> 40 Hz)
        if (now - session.lastMsgMs < 24) return;
        session.lastMsgMs = now;

        const p = session.player;
        p.x = clampFinite(parsed.x, -1500, 1500, p.x);
        p.z = clampFinite(parsed.z, -1500, 1500, p.z);
        p.heading = clampFinite(parsed.heading, -Math.PI * 4, Math.PI * 4, p.heading);
        p.speedKmh = clampFinite(parsed.speedKmh, 0, 180, p.speedKmh);
        p.headlights = Boolean(parsed.headlights);
        p.brake = Boolean(parsed.brake);
        p.leftSignal = Boolean(parsed.leftSignal);
        p.rightSignal = Boolean(parsed.rightSignal);
        if (typeof parsed.truckId === 'string') p.truckId = sanitizeTruckId(parsed.truckId);
        if (typeof parsed.paintHex === 'string') p.paintHex = sanitizeHex(parsed.paintHex);
        if (typeof parsed.name === 'string') p.name = sanitizeName(parsed.name);
        p.updatedAt = now;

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
        const roomMap = rooms.get(session.player.room);
        const target = roomMap?.get(toId);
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
    for (const map of rooms.values()) {
      for (const session of map.values()) {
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

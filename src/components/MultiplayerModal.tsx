import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Link2,
  Lock,
  LogOut,
  Navigation,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  sanitizeRoomCodeClient,
  type CreateRoomOptions,
  type JoinRoomOptions,
  type MultiplayerStatus,
} from '../game/multiplayer';
import type {
  PublicRoomSummary,
  RemotePlayerState,
  RoomChatMessage,
  RoomInfo,
} from '../game/types';
import { CITY_HUBS } from '../game/world';

interface MultiplayerModalProps {
  status: MultiplayerStatus;
  room: string;
  roomInfo: RoomInfo | null;
  selfId: string | null;
  driverName: string;
  activeTruckName: string;
  currentCityName: string;
  players: RemotePlayerState[];
  chatMessages: RoomChatMessage[];
  mpError: string | null;
  ridingDriverId?: string | null;
  isTitleScreen: boolean;
  onClearError: () => void;
  onCreateRoom: (opts: CreateRoomOptions, name: string, teleportCityId?: string) => void;
  onJoinRoom: (opts: JoinRoomOptions, name: string) => void;
  onFetchRooms: () => Promise<{
    rooms: PublicRoomSummary[];
    totalPlayers: number;
    serverOrigin: string;
  }>;
  onDisconnect: () => void;
  onSendChat: (text: string) => void;
  onTeleportToPlayer: (player: RemotePlayerState) => void;
  onBoardPassenger?: (player: RemotePlayerState) => void;
  onExitPassenger?: () => void;
  onStartDriving: () => void;
  onCopyCode: (roomCode: string) => void;
  onCopyLink: (roomCode: string) => void;
  onDriverNameChange: (name: string) => void;
  onAddFriendByName?: (name: string) => void;
  onClose: () => void;
}

type LobbyTab = 'join' | 'create';

const QUICK_PHRASES = [
  'Selam kaptan!',
  'Yanına geliyorum',
  'Mola verelim',
  'Konvoy hazır!',
];

function makeSuggestedCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'TR';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function MultiplayerModal({
  status,
  room,
  roomInfo,
  selfId,
  driverName,
  activeTruckName,
  currentCityName,
  players,
  chatMessages,
  mpError,
  ridingDriverId,
  isTitleScreen,
  onClearError,
  onCreateRoom,
  onJoinRoom,
  onFetchRooms,
  onDisconnect,
  onSendChat,
  onTeleportToPlayer,
  onBoardPassenger,
  onExitPassenger,
  onStartDriving,
  onCopyCode,
  onCopyLink,
  onDriverNameChange,
  onAddFriendByName,
  onClose,
}: MultiplayerModalProps) {
  const [tab, setTab] = useState<LobbyTab>('join');
  const [nameInput, setNameInput] = useState(driverName);

  // Join tab state
  const [joinCode, setJoinCode] = useState(room || '');
  const [joinPassword, setJoinPassword] = useState('');
  const [needsPasswordPrompt, setNeedsPasswordPrompt] = useState(false);

  // Create tab state
  const [createTitle, setCreateTitle] = useState(() => `${driverName || 'Kaptan'} Konvoyu`);
  const [createCode, setCreateCode] = useState(() => makeSuggestedCode());
  const [createCityId, setCreateCityId] = useState('istanbul');
  const [createPublic, setCreatePublic] = useState(true);
  const [createPassword, setCreatePassword] = useState('');
  const [teleportOnCreate, setTeleportOnCreate] = useState(true);

  // Room directory state
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [totalOnline, setTotalOnline] = useState<number>(0);
  const [roomsLoading, setRoomsLoading] = useState<boolean>(false);
  const [roomsError, setRoomsError] = useState<string | null>(null);

  // Active room chat & copy feedback
  const [chatInput, setChatInput] = useState('');
  const [copiedWhat, setCopiedWhat] = useState<'code' | 'link' | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNameInput(driverName);
  }, [driverName]);

  useEffect(() => {
    if (mpError && mpError.toLowerCase().includes('şifre')) {
      setNeedsPasswordPrompt(true);
      window.setTimeout(() => passwordInputRef.current?.focus(), 60);
    }
  }, [mpError]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  const loadRooms = useCallback(async () => {
    setRoomsLoading(true);
    setRoomsError(null);
    try {
      const data = await onFetchRooms();
      setPublicRooms(data.rooms);
      setTotalOnline(data.totalPlayers);
    } catch (err) {
      setRoomsError(
        err instanceof Error
          ? err.message
          : 'Açık odalar listesi alınamadı.'
      );
    } finally {
      setRoomsLoading(false);
    }
  }, [onFetchRooms]);

  useEffect(() => {
    if (status === 'connected') return;
    void loadRooms();
    const timer = window.setInterval(() => {
      void loadRooms();
    }, 4500);
    return () => window.clearInterval(timer);
  }, [status, loadRooms]);

  const cleanDriverName = nameInput.trim().slice(0, 20) || 'Şoför';

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    const code = sanitizeRoomCodeClient(joinCode);
    if (code.length < 2) {
      setRoomsError('Katılmak için en az 2 karakterli bir oda kodu girin.');
      return;
    }
    setJoinCode(code);
    onDriverNameChange(cleanDriverName);
    onJoinRoom(
      {
        room: code,
        password: joinPassword.trim() || undefined,
        createIfMissing: code === 'TRGENEL',
      },
      cleanDriverName
    );
  };

  const handleQuickJoinGlobal = () => {
    onClearError();
    onDriverNameChange(cleanDriverName);
    onJoinRoom(
      {
        room: 'TRGENEL',
        createIfMissing: true,
        cityId: 'istanbul',
        cityName: 'İstanbul',
      },
      cleanDriverName
    );
  };

  const handleSelectPublicRoom = (r: PublicRoomSummary) => {
    onClearError();
    setJoinCode(r.code);
    if (r.hasPassword) {
      setNeedsPasswordPrompt(true);
      window.setTimeout(() => passwordInputRef.current?.focus(), 50);
      return;
    }
    onDriverNameChange(cleanDriverName);
    onJoinRoom({ room: r.code, createIfMissing: false }, cleanDriverName);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    const city = CITY_HUBS.find((c) => c.id === createCityId) ?? CITY_HUBS[1];
    const cleanCode = sanitizeRoomCodeClient(createCode);
    if (cleanCode.length === 1) {
      setRoomsError('Oda kodu en az 2 karakter olmalıdır (veya boş bırakıp otomatik kod al).');
      return;
    }
    if (cleanCode) setCreateCode(cleanCode);
    onDriverNameChange(cleanDriverName);
    onCreateRoom(
      {
        room: cleanCode.length >= 2 ? cleanCode : undefined,
        title: createTitle.trim() || `${cleanDriverName} Konvoyu`,
        isPublic: createPublic,
        password: createPassword.trim() || undefined,
        cityId: city.id,
        cityName: city.name,
        maxPlayers: 16,
      },
      cleanDriverName,
      teleportOnCreate ? city.id : undefined
    );
  };

  const handleSendChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    onSendChat(txt);
    setChatInput('');
  };

  const triggerCopyFeedback = (kind: 'code' | 'link', roomCode: string) => {
    if (kind === 'code') onCopyCode(roomCode);
    else onCopyLink(roomCode);
    setCopiedWhat(kind);
    window.setTimeout(() => {
      setCopiedWhat((prev) => (prev === kind ? null : prev));
    }, 1800);
  };

  const isConnecting = status === 'connecting';
  const isConnected = status === 'connected';
  const activeCode = roomInfo?.code || room;
  const isHost = Boolean(selfId && roomInfo?.hostId === selfId);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4"
      style={{ backgroundColor: 'rgba(8, 11, 16, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Çevrimiçi Konvoy"
    >
      <div className="w-full max-w-2xl max-h-[94dvh] flex flex-col rounded-xl border border-white/14 bg-[#0d131c] text-slate-100 shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Users className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base sm:text-lg tracking-wide truncate">
                Çevrimiçi Konvoy
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Oda kur, kod paylaş veya canlı odalara katıl
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`text-[11px] font-medium whitespace-nowrap ${
                isConnected
                  ? 'text-emerald-300'
                  : isConnecting
                  ? 'text-amber-300'
                  : roomsError
                  ? 'text-rose-300'
                  : 'text-sky-300'
              }`}
            >
              {isConnected
                ? `Odada · ${activeCode}`
                : isConnecting
                ? 'Bağlanılıyor…'
                : roomsError
                ? 'Sunucu Erişimi Yok'
                : 'Sunucu Hazır'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto sim-scroll p-4 sm:p-5 space-y-4">
          {/* Clear Error Banner with 1-tap Create/Join recovery */}
          {mpError && (
            <div className="flex flex-col gap-2 px-3.5 py-2.5 rounded-lg bg-rose-950/75 border border-rose-500/45 text-rose-100 text-xs">
              <div className="flex items-start justify-between gap-3">
                <span>{mpError}</span>
                <button
                  type="button"
                  onClick={onClearError}
                  className="text-rose-200 hover:text-white shrink-0 cursor-pointer"
                  aria-label="Hatayı Kapat"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {mpError.includes('bulunamadı') && sanitizeRoomCodeClient(joinCode).length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    const code = sanitizeRoomCodeClient(joinCode);
                    const city = CITY_HUBS.find((c) => c.id === createCityId) ?? CITY_HUBS[1];
                    onClearError();
                    onDriverNameChange(cleanDriverName);
                    onCreateRoom(
                      {
                        room: code,
                        title: `${cleanDriverName} Konvoyu`,
                        isPublic: true,
                        password: joinPassword.trim() || undefined,
                        cityId: city.id,
                        cityName: city.name,
                        maxPlayers: 16,
                      },
                      cleanDriverName,
                      teleportOnCreate ? city.id : undefined
                    );
                  }}
                  className="self-start h-8 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
                >
                  &quot;{sanitizeRoomCodeClient(joinCode)}&quot; Koduyla Odayı Şimdi Kur
                </button>
              )}
              {mpError.includes('zaten kullanımda') && sanitizeRoomCodeClient(createCode).length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    const code = sanitizeRoomCodeClient(createCode);
                    onClearError();
                    onDriverNameChange(cleanDriverName);
                    onJoinRoom(
                      {
                        room: code,
                        password: createPassword.trim() || undefined,
                        createIfMissing: false,
                      },
                      cleanDriverName
                    );
                  }}
                  className="self-start h-8 px-3 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                >
                  &quot;{sanitizeRoomCodeClient(createCode)}&quot; Odasına Katıl
                </button>
              )}
            </div>
          )}

          {isConnected ? (
            /* ================= ACTIVE ROOM VIEW ================= */
            <div className="space-y-4">
              {/* Active Room Info & Share Card */}
              <div className="p-3.5 sm:p-4 rounded-xl bg-white/[0.04] border border-emerald-500/30 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-bold text-white truncate">
                      {roomInfo?.title || `${activeCode} Konvoyu`}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                      <span>Kurucu: {roomInfo?.hostName || driverName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{roomInfo?.isPublic !== false ? 'Herkese Açık' : 'Özel Oda'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-emerald-300 font-medium">
                        {players.length + 1} / {roomInfo?.maxPlayers ?? 32} sürücü
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onDisconnect}
                    className="h-9 px-3 rounded-lg bg-rose-950/70 hover:bg-rose-900/75 border border-rose-500/40 text-rose-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Odadan Ayrıl</span>
                  </button>
                </div>

                {/* Big Room Code + Copy Code / Copy Link */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <div className="flex items-center gap-2 px-3 h-10 rounded-lg bg-[#090e15] border border-white/12">
                    <span className="text-[11px] text-slate-400">Oda Kodu:</span>
                    <span
                      data-testid="mp-active-room-code"
                      className="font-mono-num text-base font-bold tracking-wider text-amber-300 select-all"
                    >
                      {activeCode}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => triggerCopyFeedback('code', activeCode)}
                    className="h-10 px-3.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-slate-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedWhat === 'code' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    <span>{copiedWhat === 'code' ? 'Kopyalandı' : 'Kodu Kopyala'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerCopyFeedback('link', activeCode)}
                    className="h-10 px-3.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-slate-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedWhat === 'link' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5 text-sky-400" />
                    )}
                    <span>{copiedWhat === 'link' ? 'Link Kopyalandı' : 'Davet Linki'}</span>
                  </button>
                </div>
              </div>

              {/* Two Columns: Drivers List + Live Convoy Chat */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Drivers List */}
                <div className="flex flex-col rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span>Odadaki Sürücüler</span>
                    <span className="font-mono-num text-slate-400">
                      {players.length + 1} kişi
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-48 overflow-y-auto sim-scroll pr-0.5">
                    {/* Self row */}
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-amber-500/10 border border-amber-400/30 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-amber-200 truncate">
                          {driverName} (Sen{isHost ? ' · Kurucu' : ''})
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {activeTruckName} · {currentCityName}
                        </div>
                      </div>
                      <span className="text-[11px] text-emerald-300 font-medium shrink-0">
                        Çevrimiçi
                      </span>
                    </div>

                    {players.length === 0 ? (
                      <div className="text-xs text-slate-400 py-5 px-3 text-center rounded-lg bg-white/[0.02] border border-white/6">
                        Şu an odada başka sürücü yok. Üstteki <strong className="text-amber-300">{activeCode}</strong> oda kodunu arkadaşına ver!
                      </div>
                    ) : (
                      players.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white/[0.04] border border-white/8 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3 h-3 rounded-sm border border-white/30 shrink-0"
                              style={{ backgroundColor: p.paintHex }}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-100 truncate">
                                {p.name}
                                {roomInfo?.hostId === p.id ? ' (Kurucu)' : ''}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate font-mono-num">
                                {p.cityName || 'Yolda'} · {Math.round(p.speedKmh)} km/s
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {onAddFriendByName && (
                              <button
                                type="button"
                                onClick={() => onAddFriendByName(p.name)}
                                title={`${p.name} kullanıcısını arkadaş ekle`}
                                aria-label={`${p.name} arkadaş ekle`}
                                className="h-8 w-8 rounded-md bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 flex items-center justify-center cursor-pointer"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onTeleportToPlayer(p)}
                              title="Bu sürücünün arkasına ışınlan"
                              className="h-8 px-2.5 rounded-md bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              <Navigation className="w-3 h-3" />
                              <span>Yanına Git</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Live Room Chat */}
                <div className="flex flex-col rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2">
                  <div className="text-xs font-semibold text-slate-300">
                    Canlı Konvoy Sohbeti
                  </div>

                  <div className="flex-1 min-h-[120px] max-h-40 overflow-y-auto sim-scroll space-y-1.5 pr-1 text-xs bg-[#090d14] rounded-lg p-2.5 border border-white/6">
                    {chatMessages.length === 0 ? (
                      <div className="text-slate-500 text-[11px] text-center py-6">
                        Odadaki sürücülerle anlık sohbet et.
                      </div>
                    ) : (
                      chatMessages.map((m) =>
                        m.system ? (
                          <div
                            key={m.id}
                            className="text-[11px] text-slate-400 italic"
                          >
                            {m.text}
                          </div>
                        ) : (
                          <div key={m.id} className="leading-snug">
                            <span
                              className={`font-semibold ${
                                m.senderId === selfId
                                  ? 'text-amber-300'
                                  : 'text-sky-300'
                              }`}
                            >
                              {m.senderName}:
                            </span>{' '}
                            <span className="text-slate-200 break-words">{m.text}</span>
                          </div>
                        )
                      )
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {QUICK_PHRASES.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => onSendChat(phrase)}
                        className="px-2 py-1 rounded bg-white/6 hover:bg-white/12 text-[10.5px] text-slate-300 cursor-pointer whitespace-nowrap"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleSendChatSubmit} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={160}
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Mesaj yaz…"
                      className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-[#141c28] border border-white/12 text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      aria-label="Gönder"
                      className="h-9 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              </div>

              {/* Primary Return / Start Driving Action */}
              <button
                type="button"
                onClick={onStartDriving}
                className="w-full h-11 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {isTitleScreen ? 'Sürüşe Başla (Konvoya Çık)' : 'Sürüşe Dön'}
                </span>
              </button>
            </div>
          ) : (
            /* ================= LOBBY: JOIN OR CREATE ROOM ================= */
            <div className="space-y-4">
              {/* Driver Identity Input */}
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  Sürücü Adın (Diğer oyuncular seni bu isimle görür)
                </span>
                <input
                  type="text"
                  maxLength={20}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onBlur={() => onDriverNameChange(cleanDriverName)}
                  placeholder="Örn: KaptanEfe"
                  className="w-full h-10 px-3 rounded-lg bg-[#151d29] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </label>

              {/* Clear 2-Tab Switch: Odaya Katıl vs Yeni Oda Kur */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/5 border border-white/8">
                <button
                  type="button"
                  data-testid="mp-tab-join"
                  onClick={() => {
                    onClearError();
                    setTab('join');
                  }}
                  className={`h-10 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                    tab === 'join'
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white hover:bg-white/6'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Odaya Katıl</span>
                </button>
                <button
                  type="button"
                  data-testid="mp-tab-create"
                  onClick={() => {
                    onClearError();
                    setTab('create');
                  }}
                  className={`h-10 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                    tab === 'create'
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white hover:bg-white/6'
                  }`}
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Yeni Oda Kur</span>
                </button>
              </div>

              {tab === 'join' ? (
                <div className="space-y-4">
                  {/* Join by Room Code */}
                  <form
                    onSubmit={handleJoinSubmit}
                    className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5"
                  >
                    <div className="text-xs font-semibold text-slate-200">
                      Arkadaşının Oda Kodu ile Katıl
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={12}
                        value={joinCode}
                        onChange={(e) =>
                          setJoinCode(sanitizeRoomCodeClient(e.target.value))
                        }
                        placeholder="Oda Kodu (Örn: TR4K8P)"
                        className="flex-1 h-11 px-3 rounded-lg bg-[#151d29] border border-white/15 text-sm font-mono-num uppercase tracking-wider text-white focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        disabled={isConnecting}
                        className="h-11 px-5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>{isConnecting ? 'Bağlanılıyor…' : 'Odaya Katıl'}</span>
                      </button>
                    </div>

                    {needsPasswordPrompt ? (
                      <label className="block space-y-1 pt-1">
                        <span className="text-[11px] text-amber-300 font-medium">
                          Bu oda şifreli — Oda Şifresi
                        </span>
                        <input
                          ref={passwordInputRef}
                          type="password"
                          maxLength={20}
                          value={joinPassword}
                          onChange={(e) => setJoinPassword(e.target.value)}
                          placeholder="Oda şifresini girin"
                          className="w-full h-10 px-3 rounded-lg bg-[#151d29] border border-amber-400/50 text-sm text-white focus:outline-none focus:border-amber-400"
                        />
                      </label>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setNeedsPasswordPrompt(true)}
                        className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        Oda şifreliyse şifre alanı aç
                      </button>
                    )}
                  </form>

                  {/* 1-Tap Public Turkey Lobby */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30">
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-emerald-200 flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Türkiye Genel Konvoy Lobisi (TRGENEL)</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Oda kodu aramadan herkesin buluştuğu açık otoyol lobisine gir.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isConnecting}
                      onClick={handleQuickJoinGlobal}
                      className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Hemen Katıl
                    </button>
                  </div>

                  {/* Live Open Rooms Browser */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-300">
                        Aktif Açık Odalar ·{' '}
                        <span className="text-slate-400 font-normal tabular-nums">
                          {totalOnline} sürücü çevrimiçi
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadRooms()}
                        disabled={roomsLoading}
                        className="h-8 px-2.5 rounded-md bg-white/6 hover:bg-white/12 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${roomsLoading ? 'animate-spin' : ''}`}
                        />
                        <span>Yenile</span>
                      </button>
                    </div>

                    {roomsError ? (
                      <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/35 text-xs text-rose-200 flex items-center justify-between gap-2">
                        <span>{roomsError}</span>
                        <button
                          type="button"
                          onClick={() => void loadRooms()}
                          className="px-2.5 py-1 rounded bg-rose-500/30 hover:bg-rose-500/50 text-white font-medium cursor-pointer shrink-0"
                        >
                          Tekrar Dene
                        </button>
                      </div>
                    ) : roomsLoading && publicRooms.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400 rounded-lg bg-white/[0.02] border border-white/6">
                        Açık odalar sunucudan yükleniyor…
                      </div>
                    ) : publicRooms.length === 0 ? (
                      <div className="py-5 px-3 text-center text-xs text-slate-400 rounded-lg bg-white/[0.02] border border-white/6">
                        Şu an açık özel oda yok. Üstteki <strong className="text-emerald-300">Hemen Katıl</strong> butonuna bas veya <strong className="text-amber-300">Yeni Oda Kur</strong> sekmesinden kendi odanı aç.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto sim-scroll pr-0.5">
                        {publicRooms.map((r) => (
                          <div
                            key={r.code}
                            className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-white/[0.04] border border-white/10 hover:border-amber-400/35 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono-num text-xs font-bold text-amber-300">
                                  {r.code}
                                </span>
                                <span className="text-xs font-semibold text-white truncate">
                                  {r.title}
                                </span>
                                {r.hasPassword && (
                                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                Kurucu: {r.hostName} · {r.cityName} ·{' '}
                                <span className="tabular-nums text-slate-200">
                                  {r.playerCount}/{r.maxPlayers} sürücü
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={isConnecting || r.playerCount >= r.maxPlayers}
                              onClick={() => handleSelectPublicRoom(r)}
                              className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              {r.playerCount >= r.maxPlayers ? 'Dolu' : 'Katıl'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* ================= CREATE ROOM TAB ================= */
                <form onSubmit={handleCreateSubmit} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-300 font-medium">
                        Oda Adı
                      </span>
                      <input
                        type="text"
                        maxLength={36}
                        value={createTitle}
                        onChange={(e) => setCreateTitle(e.target.value)}
                        placeholder="Örn: İstanbul - Ankara Seferi"
                        className="w-full h-10 px-3 rounded-lg bg-[#151d29] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs text-slate-300 font-medium">
                        Buluşma Şehri
                      </span>
                      <select
                        value={createCityId}
                        onChange={(e) => setCreateCityId(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg bg-[#151d29] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                      >
                        {CITY_HUBS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.plateCode} · {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Public vs Private Selector */}
                  <div className="space-y-1">
                    <span className="text-xs text-slate-300 font-medium">
                      Oda Gizliliği
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCreatePublic(true)}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                          createPublic
                            ? 'bg-emerald-500/15 border-emerald-400/70 text-emerald-100'
                            : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <Globe className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Herkese Açık</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Açık odalar listesinde görünür
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCreatePublic(false)}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                          !createPublic
                            ? 'bg-amber-500/15 border-amber-400/70 text-amber-100'
                            : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                          <span>Özel Oda</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Sadece kod veya link ile girilir
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <span className="text-xs text-slate-300 font-medium">
                        Oda Kodu
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={12}
                          value={createCode}
                          onChange={(e) =>
                            setCreateCode(sanitizeRoomCodeClient(e.target.value))
                          }
                          placeholder="TR4K8P"
                          className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-[#151d29] border border-white/15 text-sm font-mono-num uppercase text-amber-300 focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="button"
                          onClick={() => setCreateCode(makeSuggestedCode())}
                          className="h-10 px-2.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-xs text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Yeni Kod
                        </button>
                      </div>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs text-slate-300 font-medium">
                        Oda Şifresi (İsteğe bağlı)
                      </span>
                      <input
                        type="password"
                        maxLength={20}
                        value={createPassword}
                        onChange={(e) => setCreatePassword(e.target.value)}
                        placeholder="Şifresiz için boş bırak"
                        className="w-full h-10 px-3 rounded-lg bg-[#151d29] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={teleportOnCreate}
                      onChange={(e) => setTeleportOnCreate(e.target.checked)}
                      className="w-4 h-4 accent-amber-500 rounded"
                    />
                    <span>Odayı açınca tırımı seçtiğim buluşma şehrine ışınla</span>
                  </label>

                  <button
                    type="submit"
                    disabled={isConnecting}
                    className="w-full h-11 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-display font-bold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {isConnecting ? 'Oda Kuruluyor…' : 'Odayı Kur ve Başlat'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

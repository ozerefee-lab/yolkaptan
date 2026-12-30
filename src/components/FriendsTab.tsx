import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  LogIn,
  MessageCircle,
  Search,
  Send,
  Share2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  DirectMessageRecord,
  FriendRequestEntry,
  FriendSummary,
  SocialProfile,
} from '../game/types';

type SubTab = 'chats' | 'requests' | 'add';

interface FriendsTabProps {
  status: 'disconnected' | 'connecting' | 'ready';
  selfProfile: SocialProfile | null;
  friends: FriendSummary[];
  incomingRequests: FriendRequestEntry[];
  outgoingRequests: FriendRequestEntry[];
  searchResults: SocialProfile[];
  activeDmMessages: Record<string, DirectMessageRecord[]>;
  activeRoomCode: string | null;
  onSearch: (query: string) => void;
  onSendRequest: (codeOrId: string) => void;
  onRespondRequest: (requestId: string, accept: boolean) => void;
  onRemoveFriend: (friendUserId: string) => void;
  onOpenChat: (peerUserId: string) => void;
  onSendDm: (peerUserId: string, text: string, roomInviteCode?: string | null) => void;
  onJoinRoomCode: (roomCode: string) => void;
  onToast: (msg: string) => void;
}

const QUICK_DM_PHRASES = [
  'Selam kanki!',
  'Neredesin?',
  'Konvoy yapalım mı?',
  'Mola verelim',
];

function formatClockTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function FriendsTab({
  status,
  selfProfile,
  friends,
  incomingRequests,
  outgoingRequests,
  searchResults,
  activeDmMessages,
  activeRoomCode,
  onSearch,
  onSendRequest,
  onRespondRequest,
  onRemoveFriend,
  onOpenChat,
  onSendDm,
  onJoinRoomCode,
  onToast,
}: FriendsTabProps) {
  const [subTab, setSubTab] = useState<SubTab>('chats');
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const selectedFriend = useMemo(
    () => friends.find((f) => f.userId === selectedFriendId) ?? null,
    [friends, selectedFriendId]
  );

  const sortedFriends = useMemo(() => {
    return [...friends].sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      const tA = a.lastMessage?.createdAt ?? a.lastSeenAt ?? 0;
      const tB = b.lastMessage?.createdAt ?? b.lastSeenAt ?? 0;
      return tB - tA;
    });
  }, [friends]);

  const currentMessages = selectedFriendId ? activeDmMessages[selectedFriendId] ?? [] : [];

  useEffect(() => {
    if (selectedFriendId) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedFriendId, currentMessages.length]);

  useEffect(() => {
    if (subTab === 'add' && status === 'ready') {
      const timer = window.setTimeout(() => onSearch(searchQuery), 180);
      return () => window.clearTimeout(timer);
    }
  }, [subTab, searchQuery, status, onSearch]);

  const friendIdSet = useMemo(() => new Set(friends.map((f) => f.userId)), [friends]);
  const outgoingToSet = useMemo(() => new Set(outgoingRequests.map((r) => r.toUserId)), [outgoingRequests]);
  const incomingFromMap = useMemo(() => {
    const m = new Map<string, FriendRequestEntry>();
    for (const r of incomingRequests) m.set(r.fromUserId, r);
    return m;
  }, [incomingRequests]);

  const handleCopyMyCode = async () => {
    if (!selfProfile?.friendCode) return;
    try {
      await navigator.clipboard.writeText(selfProfile.friendCode);
      setCopiedCode(true);
      onToast(`Arkadaş kodun kopyalandı: ${selfProfile.friendCode}`);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onToast(`Arkadaş kodun: ${selfProfile.friendCode}`);
    }
  };

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedFriend) return;
    const text = draft.trim();
    if (!text) return;
    onSendDm(selectedFriend.userId, text);
    setDraft('');
  };

  const handleSendRoomInvite = () => {
    if (!selectedFriend || !activeRoomCode) return;
    onSendDm(
      selectedFriend.userId,
      `${activeRoomCode} konvoy odama gel!`,
      activeRoomCode
    );
    onToast(`${selectedFriend.name} adlı arkadaşına oda daveti gönderildi`);
  };

  const handleAddByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (clean.length < 4) {
      onToast('Geçerli bir arkadaş kodu gir (örn: YK-4K8P)');
      return;
    }
    onSendRequest(clean);
    setCodeInput('');
  };

  // ================= 1-on-1 DM CHAT VIEW =================
  if (selectedFriend) {
    const isConfirmingRemove = confirmRemoveId === selectedFriend.userId;
    return (
      <div className="flex flex-col h-full min-h-[390px] max-h-[540px]">
        {/* Chat Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2.5 bg-[#0f1622] border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedFriendId(null);
                setConfirmRemoveId(null);
              }}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Geri"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div
              className="relative w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-slate-950 shrink-0 border border-white/20"
              style={{ backgroundColor: selectedFriend.paintHex || '#f59e0b' }}
            >
              {(selectedFriend.name || '?').slice(0, 1).toUpperCase()}
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0f1622] ${
                  selectedFriend.online ? 'bg-emerald-400' : 'bg-slate-500'
                }`}
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{selectedFriend.name}</div>
              <div className="text-[10px] text-slate-400 truncate">
                {selectedFriend.online
                  ? selectedFriend.roomCode
                    ? `Çevrimiçi · Oda: ${selectedFriend.roomCode}`
                    : `Çevrimiçi · ${selectedFriend.cityName || 'Yolda'}`
                  : `Çevrimdışı · ${selectedFriend.friendCode}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {selectedFriend.roomCode && (
              <button
                type="button"
                onClick={() => onJoinRoomCode(selectedFriend.roomCode!)}
                title="Arkadaşının odasına katıl"
                className="h-7 px-2 rounded-md bg-emerald-600/80 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <LogIn className="w-3 h-3" />
                <span>Katıl</span>
              </button>
            )}
            {isConfirmingRemove ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onRemoveFriend(selectedFriend.userId);
                    setSelectedFriendId(null);
                    setConfirmRemoveId(null);
                  }}
                  className="h-7 px-2 rounded-md bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                >
                  Sil
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRemoveId(null)}
                  className="h-7 px-1.5 rounded-md bg-white/10 text-slate-300 text-[10px] cursor-pointer"
                >
                  İptal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRemoveId(selectedFriend.userId)}
                title="Arkadaşlıktan çıkar"
                className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-white/10 cursor-pointer"
                aria-label="Arkadaşlıktan çıkar"
              >
                <UserMinus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Messages Scroll Area */}
        <div className="flex-1 overflow-y-auto sim-scroll px-3 py-3 space-y-2 bg-[#080d14]">
          {currentMessages.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <MessageCircle className="w-8 h-8 mx-auto text-slate-600" />
              <div className="text-xs font-medium text-slate-300">
                {selectedFriend.name} ile sohbeti başlat!
              </div>
              <div className="text-[10.5px] text-slate-500">
                Mesajlar anlık iletilir ve kaydedilir.
              </div>
            </div>
          ) : (
            currentMessages.map((msg) => {
              const isMine = msg.fromUserId === selfProfile?.userId;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-snug break-words ${
                      isMine
                        ? 'bg-amber-500 text-slate-950 rounded-br-sm font-medium'
                        : 'bg-[#151e2c] text-slate-100 border border-white/10 rounded-bl-sm'
                    }`}
                  >
                    <div>{msg.text}</div>
                    {msg.roomInviteCode && (
                      <div
                        className={`mt-2 pt-2 border-t flex items-center justify-between gap-2 ${
                          isMine ? 'border-slate-950/20' : 'border-white/12'
                        }`}
                      >
                        <span className="font-mono-num text-[10.5px] font-bold">
                          Oda: {msg.roomInviteCode}
                        </span>
                        {!isMine && (
                          <button
                            type="button"
                            onClick={() => onJoinRoomCode(msg.roomInviteCode!)}
                            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Katıl
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="text-[9.5px] text-slate-500 mt-0.5 px-1 font-mono-num">
                    {formatClockTime(msg.createdAt)}
                  </span>
                </div>
              );
            })
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Quick Phrases + Composer */}
        <div className="shrink-0 px-2.5 pt-2 pb-2.5 bg-[#0f1622] border-t border-white/10 space-y-2">
          <div className="flex gap-1 overflow-x-auto pb-0.5 sim-scroll">
            {activeRoomCode && (
              <button
                type="button"
                onClick={handleSendRoomInvite}
                className="shrink-0 px-2 py-1 rounded-md bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Share2 className="w-2.5 h-2.5" />
                <span>Oda Daveti ({activeRoomCode})</span>
              </button>
            )}
            {QUICK_DM_PHRASES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => onSendDm(selectedFriend.userId, phrase)}
                className="shrink-0 px-2 py-1 rounded-md bg-white/8 hover:bg-white/14 text-slate-300 text-[10px] cursor-pointer"
              >
                {phrase}
              </button>
            ))}
          </div>

          <form onSubmit={handleSend} className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={240}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Mesaj yaz..."
              className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-[#161f2e] border border-white/12 text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              aria-label="Mesaj Gönder"
              className="h-9 w-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ================= MAIN FRIENDS HUB =================
  return (
    <div className="p-3 space-y-3">
      {/* My Friend Code Card */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#121a28] border border-white/10">
        <div className="min-w-0">
          <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                status === 'ready'
                  ? 'bg-emerald-400'
                  : status === 'connecting'
                  ? 'bg-amber-400'
                  : 'bg-rose-400'
              }`}
            />
            <span>
              {status === 'ready'
                ? 'Arkadaş Kodun'
                : status === 'connecting'
                ? 'Bağlanılıyor...'
                : 'Çevrimdışı'}
            </span>
          </div>
          <div className="font-mono-num text-sm font-bold tracking-wider text-amber-300 select-all">
            {selfProfile?.friendCode || '------'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyMyCode()}
          disabled={!selfProfile?.friendCode}
          className="h-8 px-2.5 rounded-lg bg-white/8 hover:bg-white/14 disabled:opacity-50 border border-white/12 text-[11px] font-semibold text-slate-100 flex items-center gap-1 cursor-pointer shrink-0"
        >
          {copiedCode ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-amber-400" />
          )}
          <span>{copiedCode ? 'Kopyalandı' : 'Kopyala'}</span>
        </button>
      </div>

      {/* Sub-navigation: Sohbetler | İstekler | Ekle */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/5 border border-white/8">
        <button
          type="button"
          onClick={() => setSubTab('chats')}
          className={`h-8 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            subTab === 'chats'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:bg-white/6'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>Sohbet ({friends.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('requests')}
          className={`relative h-8 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            subTab === 'requests'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:bg-white/6'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>İstekler</span>
          {incomingRequests.length > 0 && (
            <span className="ml-0.5 px-1.5 rounded-full bg-rose-500 text-white text-[9.5px] font-bold">
              {incomingRequests.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('add')}
          className={`h-8 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            subTab === 'add'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:bg-white/6'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Ekle</span>
        </button>
      </div>

      {/* SubTab: Friends List */}
      {subTab === 'chats' && (
        <div className="space-y-1.5">
          {sortedFriends.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2.5 rounded-xl bg-[#0f1622] border border-white/8">
              <Users className="w-9 h-9 mx-auto text-slate-500" />
              <div className="text-xs font-semibold text-slate-200">
                Henüz arkadaşın yok
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Arkadaşının kodunu girerek veya çevrimiçi sürücüleri arayarak hemen ekle ve sohbet et!
              </p>
              <button
                type="button"
                onClick={() => setSubTab('add')}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer"
              >
                Arkadaş Ekle
              </button>
            </div>
          ) : (
            sortedFriends.map((f) => (
              <button
                key={f.userId}
                type="button"
                onClick={() => {
                  setSelectedFriendId(f.userId);
                  onOpenChat(f.userId);
                }}
                className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#111927] hover:bg-[#172234] border border-white/8 cursor-pointer transition-colors"
              >
                <div
                  className="relative w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-slate-950 shrink-0 border border-white/20"
                  style={{ backgroundColor: f.paintHex || '#f59e0b' }}
                >
                  {(f.name || '?').slice(0, 1).toUpperCase()}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#111927] ${
                      f.online ? 'bg-emerald-400' : 'bg-slate-500'
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100 truncate">{f.name}</span>
                    {f.lastMessage && (
                      <span className="text-[9.5px] font-mono-num text-slate-500 shrink-0">
                        {formatClockTime(f.lastMessage.createdAt)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="text-[10.5px] text-slate-400 truncate">
                      {f.lastMessage
                        ? f.lastMessage.text
                        : f.online
                        ? f.roomCode
                          ? `Oda: ${f.roomCode}`
                          : `Çevrimiçi · ${f.cityName || 'Yolda'}`
                        : 'Çevrimdışı'}
                    </span>
                    {f.unreadCount > 0 && (
                      <span className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold flex items-center justify-center shrink-0">
                        {f.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {/* SubTab: Incoming & Outgoing Requests */}
      {subTab === 'requests' && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-300 px-0.5">
              Gelen İstekler ({incomingRequests.length})
            </div>
            {incomingRequests.length === 0 ? (
              <div className="py-5 text-center text-[11px] text-slate-500 rounded-xl bg-[#0f1622] border border-white/6">
                Bekleyen gelen istek yok.
              </div>
            ) : (
              incomingRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#111927] border border-amber-400/25"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-slate-950 shrink-0"
                      style={{ backgroundColor: req.fromProfile.paintHex || '#f59e0b' }}
                    >
                      {req.fromProfile.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {req.fromProfile.name}
                      </div>
                      <div className="text-[10px] font-mono-num text-slate-400">
                        {req.fromProfile.friendCode}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRespondRequest(req.id, true)}
                      className="h-7 px-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                      aria-label="Kabul Et"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Kabul</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondRequest(req.id, false)}
                      className="h-7 w-7 rounded-md bg-rose-950/70 hover:bg-rose-800/80 border border-rose-500/40 text-rose-200 flex items-center justify-center cursor-pointer"
                      aria-label="Reddet"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {outgoingRequests.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400 px-0.5">
                Gönderilen İstekler ({outgoingRequests.length})
              </div>
              {outgoingRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0f1622] border border-white/8"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-200 truncate">
                      {req.toProfile.name}
                    </div>
                    <div className="text-[10px] font-mono-num text-slate-500">
                      {req.toProfile.friendCode} · Bekliyor
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRespondRequest(req.id, false)}
                    className="h-7 px-2 rounded-md bg-white/8 hover:bg-white/14 text-slate-300 text-[10px] cursor-pointer"
                  >
                    İptal
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SubTab: Add by Code & Search Online Drivers */}
      {subTab === 'add' && (
        <div className="space-y-3">
          <form onSubmit={handleAddByCode} className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-300">
              Arkadaş Koduyla Ekle
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                maxLength={12}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Örn: YK-4K8P"
                className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[#141d2b] border border-white/12 text-xs font-mono-num uppercase text-white focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Ekle</span>
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={24}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="İsim veya kod ara (boşsa çevrimiçiler)"
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#141d2b] border border-white/12 text-xs text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto sim-scroll pr-0.5">
              {searchResults.length === 0 ? (
                <div className="py-6 text-center text-[11px] text-slate-500 rounded-xl bg-[#0f1622] border border-white/6">
                  {searchQuery.trim()
                    ? 'Eşleşen sürücü bulunamadı.'
                    : 'Şu an başka çevrimiçi sürücü görünmüyor.'}
                </div>
              ) : (
                searchResults.map((u) => {
                  const isFriend = friendIdSet.has(u.userId);
                  const isOut = outgoingToSet.has(u.userId);
                  const inReq = incomingFromMap.get(u.userId);
                  return (
                    <div
                      key={u.userId}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#111927] border border-white/8"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="relative w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-slate-950 shrink-0"
                          style={{ backgroundColor: u.paintHex || '#7c96bd' }}
                        >
                          {u.name.slice(0, 1).toUpperCase()}
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-[#111927] ${
                              u.online ? 'bg-emerald-400' : 'bg-slate-500'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{u.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono-num truncate">
                            {u.friendCode} · {u.online ? u.roomCode ? `Oda ${u.roomCode}` : 'Çevrimiçi' : 'Çevrimdışı'}
                          </div>
                        </div>
                      </div>

                      {isFriend ? (
                        <span className="text-[10px] font-semibold text-emerald-400 shrink-0">
                          Arkadaş
                        </span>
                      ) : inReq ? (
                        <button
                          type="button"
                          onClick={() => onRespondRequest(inReq.id, true)}
                          className="h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer shrink-0"
                        >
                          Kabul Et
                        </button>
                      ) : isOut ? (
                        <span className="text-[10px] text-amber-300 shrink-0">Gönderildi</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSendRequest(u.userId)}
                          className="h-7 px-2.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold cursor-pointer shrink-0"
                        >
                          Ekle
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

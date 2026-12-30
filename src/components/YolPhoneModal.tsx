import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Film,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  Send,
  Share2,
  Trash2,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type { RemotePlayerState } from '../game/types';
import type { CallSnapshot } from '../game/webrtcCall';
import type { MultiplayerStatus } from '../game/multiplayer';
import type { ReelItem } from '../game/reels';
import { ReelsAudioEngine } from '../game/reelsAudio';
import { ReelsFeed } from './ReelsFeed';
import { FriendsTab } from './FriendsTab';
import type {
  DirectMessageRecord,
  FriendRequestEntry,
  FriendSummary,
  SocialProfile,
} from '../game/types';
import {
  PHOTO_FILTERS,
  applyFilterAndCompress,
  formatRelativeTime,
  getPhotoFilterCss,
  shareOrDownloadPhoto,
  type PhotoFilterId,
  type YolGramPost,
} from '../game/yolgram';

export type PhoneTab = 'yolgram' | 'reels' | 'friends' | 'selfie' | 'calls';

interface YolPhoneModalProps {
  initialTab?: PhoneTab;
  cityName: string;
  truckName: string;
  driverName: string;
  clockLabel: string;
  posts: YolGramPost[];
  reels: ReelItem[];
  remotePlayers: RemotePlayerState[];
  mpStatus: MultiplayerStatus;
  mpRoom: string;
  callState: CallSnapshot;
  onClose: () => void;
  onCaptureGameSelfie: (frontAngle: boolean) => string;
  onAddPost: (post: YolGramPost) => void;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onDeletePost: (postId: string) => void;
  onToggleReelLike: (reelId: string) => void;
  onToggleReelFollow: (reelId: string) => void;
  onAddReelComment: (reelId: string, text: string) => void;
  onOpenMultiplayer: () => void;
  onStartCall: (peerId: string, peerName: string, video: boolean) => void;
  onAcceptCall: (video: boolean) => void;
  onRejectCall: () => void;
  onHangUp: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onFlipCamera: () => void;
  onToast: (msg: string) => void;
  socialStatus?: 'disconnected' | 'connecting' | 'ready';
  socialSelf?: SocialProfile | null;
  friends?: FriendSummary[];
  incomingRequests?: FriendRequestEntry[];
  outgoingRequests?: FriendRequestEntry[];
  socialSearchResults?: SocialProfile[];
  dmMessages?: Record<string, DirectMessageRecord[]>;
  onSocialSearch?: (query: string) => void;
  onSocialSendRequest?: (codeOrId: string) => void;
  onSocialRespondRequest?: (requestId: string, accept: boolean) => void;
  onSocialRemoveFriend?: (friendUserId: string) => void;
  onSocialOpenChat?: (peerUserId: string) => void;
  onSocialSendDm?: (peerUserId: string, text: string, roomInviteCode?: string | null) => void;
  onSocialJoinRoom?: (roomCode: string) => void;
}

function formatCallDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function YolPhoneModal({
  initialTab = 'yolgram',
  cityName,
  truckName,
  driverName,
  clockLabel,
  posts,
  reels,
  remotePlayers,
  mpStatus,
  mpRoom,
  callState,
  onClose,
  onCaptureGameSelfie,
  onAddPost,
  onToggleLike,
  onAddComment,
  onDeletePost,
  onToggleReelLike,
  onToggleReelFollow,
  onAddReelComment,
  onOpenMultiplayer,
  onStartCall,
  onAcceptCall,
  onRejectCall,
  onHangUp,
  onToggleMute,
  onToggleCamera,
  onFlipCamera,
  onToast,
  socialStatus = 'disconnected',
  socialSelf = null,
  friends = [],
  incomingRequests = [],
  outgoingRequests = [],
  socialSearchResults = [],
  dmMessages = {},
  onSocialSearch,
  onSocialSendRequest,
  onSocialRespondRequest,
  onSocialRemoveFriend,
  onSocialOpenChat,
  onSocialSendDm,
  onSocialJoinRoom,
}: YolPhoneModalProps) {
  const [tab, setTab] = useState<PhoneTab>(
    callState.phase !== 'idle' ? 'calls' : initialTab
  );
  const friendsBadgeCount =
    incomingRequests.length +
    friends.reduce((sum, f) => sum + (f.unreadCount || 0), 0);
  const sfxRef = useRef<ReelsAudioEngine | null>(null);

  const getSfx = () => {
    if (!sfxRef.current) {
      sfxRef.current = new ReelsAudioEngine();
    }
    sfxRef.current.unlock();
    return sfxRef.current;
  };

  useEffect(() => {
    return () => {
      sfxRef.current?.dispose();
      sfxRef.current = null;
    };
  }, []);

  // Switch straight to Calls screen when a call starts or arrives
  useEffect(() => {
    if (callState.phase === 'ringing' || callState.phase === 'calling' || callState.phase === 'connected') {
      setTab('calls');
    }
  }, [callState.phase]);

  // Selfie camera state
  const [camSource, setCamSource] = useState<'game' | 'real'>('game');
  const [frontTruckAngle, setFrontTruckAngle] = useState(true);
  const [realFacing, setRealFacing] = useState<'user' | 'environment'>('user');
  const [realStreamError, setRealStreamError] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<PhotoFilterId>('natural');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [caption, setCaption] = useState('');
  const realVideoRef = useRef<HTMLVideoElement | null>(null);
  const realStreamRef = useRef<MediaStream | null>(null);

  // YolGram comment state
  const [openCommentPostId, setOpenCommentPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');

  // Call video refs
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (localVideoRef.current && callState.localStream) {
      localVideoRef.current.srcObject = callState.localStream;
    }
  }, [callState.localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && callState.remoteStream) {
      remoteVideoRef.current.srcObject = callState.remoteStream;
    }
  }, [callState.remoteStream]);

  // Manage real phone camera lifecycle strictly while Selfie tab + Real mode is open
  useEffect(() => {
    const stopRealCam = () => {
      realStreamRef.current?.getTracks().forEach((t) => t.stop());
      realStreamRef.current = null;
      if (realVideoRef.current) realVideoRef.current.srcObject = null;
    };

    if (tab !== 'selfie' || camSource !== 'real' || previewDataUrl) {
      stopRealCam();
      return;
    }

    let cancelled = false;
    setRealStreamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setRealStreamError('Bu tarayıcı kamera erişimini desteklemiyor.');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: realFacing, width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        realStreamRef.current = stream;
        if (realVideoRef.current) {
          realVideoRef.current.srcObject = stream;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRealStreamError('Kamera izni verilmedi. Oyun Selfie modunu kullanabilirsiniz.');
        }
      });

    return () => {
      cancelled = true;
      stopRealCam();
    };
  }, [tab, camSource, realFacing, previewDataUrl]);

  const handleShutter = () => {
    getSfx().playShutterClick();
    if (camSource === 'game') {
      const rawUrl = onCaptureGameSelfie(frontTruckAngle);
      if (!rawUrl) {
        onToast('Görüntü yakalanamadı.');
        return;
      }
      const img = new Image();
      img.onload = () => {
        const tmp = document.createElement('canvas');
        tmp.width = img.width;
        tmp.height = img.height;
        const ctx = tmp.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const filtered = applyFilterAndCompress(tmp, selectedFilter, false, {
          city: cityName,
          truckName,
        });
        setPreviewDataUrl(filtered);
      };
      img.src = rawUrl;
      return;
    }

    const vid = realVideoRef.current;
    if (!vid || vid.videoWidth === 0) {
      onToast('Kamera görüntüsü henüz hazır değil.');
      return;
    }
    const filtered = applyFilterAndCompress(vid, selectedFilter, realFacing === 'user', {
      city: cityName,
      truckName,
    });
    setPreviewDataUrl(filtered);
  };

  const handlePublish = () => {
    if (!previewDataUrl) return;
    const post: YolGramPost = {
      id: `yg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      imageDataUrl: previewDataUrl,
      caption: caption.trim() || `${cityName} yollarından selamlar!`,
      city: cityName,
      truckName,
      authorName: driverName,
      filter: selectedFilter,
      createdAt: Date.now(),
      likes: 0,
      likedByMe: false,
      comments: [],
    };
    onAddPost(post);
    setPreviewDataUrl('');
    setCaption('');
    setTab('yolgram');
    onToast('YolGram’da paylaşıldı!');
  };

  const handleShare = async (dataUrl: string, text: string) => {
    const res = await shareOrDownloadPhoto(dataUrl, 'YOLGRAM · YolKaptan', text);
    if (res === 'shared') onToast('Paylaşım açıldı!');
    else if (res === 'downloaded') onToast('Fotoğraf cihaza indirildi!');
    else onToast('Fotoğraf paylaşılamadı.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center sm:justify-end sm:pr-6 p-3 bg-black/55"
      role="dialog"
      aria-label="YolTelefon Akıllı Telefon"
    >
      {/* Realistic Phone Frame */}
      <div className="relative w-full max-w-[372px] h-[min(92vh,700px)] rounded-[36px] bg-[#0a0d12] border-[6px] border-[#1f2937] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Status Bar & Dynamic Notch */}
        <div className="shrink-0 flex items-center justify-between px-5 pt-2.5 pb-2 bg-[#0d121a] border-b border-white/10">
          <span className="font-mono-num text-[11px] font-semibold text-slate-200">{clockLabel}</span>
          <div className="w-20 h-4 rounded-full bg-black border border-white/10 flex items-center justify-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-700" />
            <span className="w-6 h-1 rounded-full bg-slate-800" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Telefonu Kapat"
            className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* App Header (hidden on immersive Reels view) */}
        {tab !== 'reels' && (
          <div className="shrink-0 px-4 py-2.5 flex items-center justify-between bg-[#0f1520] border-b border-white/10">
            <div>
              <div className="font-display font-bold text-base tracking-wide text-slate-100 leading-none">
                {tab === 'yolgram' ? 'YolGram' : tab === 'selfie' ? 'Selfie Kamera' : 'Konvoy Aramalar'}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[200px]">
                {cityName} · {truckName}
              </div>
            </div>
            {tab === 'yolgram' && (
              <button
                type="button"
                onClick={() => setTab('selfie')}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[11px] font-semibold cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Çek
              </button>
            )}
          </div>
        )}

        {/* Screen Body */}
        <div
          className={`flex-1 min-h-0 ${
            tab === 'reels' ? 'overflow-hidden bg-black' : 'overflow-y-auto sim-scroll bg-[#0b1018]'
          }`}
        >
          {/* TAB: REELS (Vertical Swipe Feed) */}
          {tab === 'reels' && (
            <ReelsFeed
              reels={reels}
              onToggleLike={onToggleReelLike}
              onToggleFollow={onToggleReelFollow}
              onAddComment={onAddReelComment}
              onShare={(reel) => {
                if (reel.imageDataUrl) {
                  void handleShare(reel.imageDataUrl, reel.caption);
                } else {
                  navigator.clipboard?.writeText?.(`${reel.authorHandle}: ${reel.caption}`).catch(() => {});
                  onToast('Reel bağlantısı kopyalandı!');
                }
              }}
              onOpenSelfie={() => setTab('selfie')}
            />
          )}

          {/* TAB 1: YOLGRAM FEED */}
          {tab === 'yolgram' && (
            <div className="p-3 space-y-3">
              {posts.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-500/20 to-rose-500/20 border border-amber-400/30 flex items-center justify-center">
                    <ImageIcon className="w-7 h-7 text-amber-300" />
                  </div>
                  <div className="font-display font-semibold text-base text-slate-100">
                    İlk YolGram Selfie’ni Çek!
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Tırının önünde 3D selfie çek veya gerçek kameranı açıp paylaş. Fotoğraflarını direkt Instagram ve WhatsApp’a da gönderebilirsin.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('selfie')}
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0d1014] text-xs font-bold cursor-pointer"
                  >
                    Selfie Kamerayı Aç
                  </button>
                </div>
              ) : (
                posts.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-xl overflow-hidden bg-[#121926] border border-white/10"
                  >
                    <div className="flex items-center justify-between px-3 py-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {post.authorName}
                        </div>
                        <div className="text-[10px] text-amber-300/90 truncate">
                          {post.city} · {post.truckName}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeletePost(post.id)}
                        aria-label="Gönderiyi Sil"
                        className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="w-full aspect-[4/3] bg-black overflow-hidden">
                      <img
                        src={post.imageDataUrl}
                        alt={post.caption}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              getSfx().playLikePop();
                              onToggleLike(post.id);
                            }}
                            className="flex items-center gap-1 text-xs cursor-pointer"
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                post.likedByMe ? 'fill-rose-500 text-rose-500' : 'text-slate-300'
                              }`}
                            />
                            <span className="font-mono-num text-slate-200">{post.likes}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenCommentPostId(openCommentPostId === post.id ? null : post.id)
                            }
                            className="flex items-center gap-1 text-xs text-slate-300 cursor-pointer"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span className="font-mono-num">{post.comments.length}</span>
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleShare(post.imageDataUrl, post.caption)}
                          className="flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] text-slate-100 cursor-pointer"
                        >
                          <Share2 className="w-3 h-3 text-amber-300" />
                          Paylaş
                        </button>
                      </div>

                      <div className="text-xs text-slate-200 leading-snug">
                        <span className="font-semibold text-white mr-1.5">{post.authorName}</span>
                        {post.caption}
                      </div>
                      <div className="text-[10px] text-slate-500">{formatRelativeTime(post.createdAt)}</div>

                      {openCommentPostId === post.id && (
                        <div className="pt-2 border-t border-white/10 space-y-1.5">
                          {post.comments.map((c) => (
                            <div key={c.id} className="text-[11px] text-slate-300">
                              <span className="font-semibold text-slate-100 mr-1">{c.author}</span>
                              {c.text}
                            </div>
                          ))}
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!commentText.trim()) return;
                              onAddComment(post.id, commentText.trim());
                              setCommentText('');
                            }}
                            className="flex gap-1.5 pt-1"
                          >
                            <input
                              type="text"
                              value={commentText}
                              onChange={(e) => setCommentText(e.target.value)}
                              placeholder="Yorum yaz..."
                              maxLength={120}
                              className="flex-1 bg-[#0b1018] border border-white/15 rounded px-2 py-1 text-[11px] text-slate-100 outline-none focus:border-amber-400"
                            />
                            <button
                              type="submit"
                              className="px-2 py-1 rounded bg-amber-500 text-[#0d1014] cursor-pointer"
                              aria-label="Yorum Gönder"
                            >
                              <Send className="w-3 h-3" />
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* TAB 2: SELFIE CAMERA */}
          {tab === 'selfie' && (
            <div className="p-3 space-y-3">
              {/* Camera source switch */}
              {!previewDataUrl && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#141c28] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setCamSource('game')}
                    className={`py-1.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                      camSource === 'game' ? 'bg-amber-500 text-[#0d1014]' : 'text-slate-300'
                    }`}
                  >
                    3D Tır Selfie
                  </button>
                  <button
                    type="button"
                    onClick={() => setCamSource('real')}
                    className={`py-1.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                      camSource === 'real' ? 'bg-amber-500 text-[#0d1014]' : 'text-slate-300'
                    }`}
                  >
                    Gerçek Kamera
                  </button>
                </div>
              )}

              {/* Viewfinder or Preview */}
              <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#05080d] border border-white/15 flex items-center justify-center">
                {previewDataUrl ? (
                  <img src={previewDataUrl} alt="Selfie Önizleme" className="w-full h-full object-cover" />
                ) : camSource === 'game' ? (
                  <div className="text-center px-5 space-y-2">
                    <Camera className="w-10 h-10 mx-auto text-amber-400" />
                    <div className="text-xs font-semibold text-slate-100">
                      {frontTruckAngle ? 'Ön Çapraz Tır Selfie Açısı' : 'Mevcut Oyun Açısı'}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Çekim düğmesine bastığında 3D sahnen anlık olarak yakalanır.
                    </p>
                    <button
                      type="button"
                      onClick={() => setFrontTruckAngle((v) => !v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] text-slate-100 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {frontTruckAngle ? 'Oyun Açısına Geç' : 'Tır Önü Açısına Geç'}
                    </button>
                  </div>
                ) : realStreamError ? (
                  <div className="px-4 text-center text-xs text-rose-300">{realStreamError}</div>
                ) : (
                  <>
                    <video
                      ref={realVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                      style={{
                        filter: getPhotoFilterCss(selectedFilter),
                        transform: realFacing === 'user' ? 'scaleX(-1)' : 'none',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setRealFacing((f) => (f === 'user' ? 'environment' : 'user'))}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white cursor-pointer"
                      aria-label="Kamerayı Çevir"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              {/* Filter Chips */}
              {!previewDataUrl && (
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {PHOTO_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFilter(f.id)}
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-semibold border cursor-pointer ${
                        selectedFilter === f.id
                          ? 'bg-amber-500 text-[#0d1014] border-amber-400'
                          : 'bg-[#141c28] text-slate-300 border-white/10'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Shutter or Post Controls */}
              {!previewDataUrl ? (
                <button
                  type="button"
                  onClick={handleShutter}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:brightness-110 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Selfie Çek
                </button>
              ) : (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Açıklama yaz (örn: Boğaz’dan selamlar!)"
                    maxLength={140}
                    className="w-full bg-[#141c28] border border-white/15 rounded-lg px-3 py-2 text-xs text-slate-100 outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={handlePublish}
                    className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#06130e] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    YolGram’da Paylaş
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleShare(previewDataUrl, caption)}
                      className="py-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      İndir / Dışa Aktar
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDataUrl('')}
                      className="py-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 text-[11px] font-semibold cursor-pointer"
                    >
                      Yeniden Çek
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: FRIENDS & DIRECT CHAT */}
          {tab === 'friends' && (
            <FriendsTab
              status={socialStatus}
              selfProfile={socialSelf}
              friends={friends}
              incomingRequests={incomingRequests}
              outgoingRequests={outgoingRequests}
              searchResults={socialSearchResults}
              activeDmMessages={dmMessages}
              activeRoomCode={mpStatus === 'connected' && mpRoom ? mpRoom : null}
              onSearch={(q) => onSocialSearch?.(q)}
              onSendRequest={(code) => onSocialSendRequest?.(code)}
              onRespondRequest={(id, accept) => onSocialRespondRequest?.(id, accept)}
              onRemoveFriend={(fid) => onSocialRemoveFriend?.(fid)}
              onOpenChat={(peerId) => onSocialOpenChat?.(peerId)}
              onSendDm={(peerId, text, roomCode) => onSocialSendDm?.(peerId, text, roomCode)}
              onJoinRoomCode={(code) => onSocialJoinRoom?.(code)}
              onToast={onToast}
            />
          )}

          {/* TAB 3: REAL AUDIO & VIDEO CALLING */}
          {tab === 'calls' && (
            <div className="p-3 space-y-3 h-full flex flex-col">
              {callState.error && (
                <div className="px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-400/35 text-[11px] text-rose-200">
                  {callState.error}
                </div>
              )}

              {/* Active / Ringing / Outgoing Call Screen */}
              {callState.phase !== 'idle' ? (
                <div className="flex-1 flex flex-col gap-3 min-h-[380px]">
                  <div className="relative flex-1 rounded-2xl overflow-hidden bg-[#060a10] border border-white/15 flex items-center justify-center">
                    <video
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      className={`w-full h-full object-cover ${
                        callState.phase === 'connected' && callState.isVideo ? 'block' : 'hidden'
                      }`}
                    />
                    {(callState.phase !== 'connected' || !callState.isVideo) && (
                      <div className="text-center px-4 space-y-2">
                        <div className="w-16 h-16 mx-auto rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center">
                          <PhoneCall className="w-7 h-7 text-amber-300" />
                        </div>
                        <div className="font-display font-bold text-lg text-white">
                          {callState.peerName || 'Sürücü'}
                        </div>
                        <div className="text-xs text-slate-300">
                          {callState.phase === 'ringing'
                            ? callState.isVideo
                              ? 'Görüntülü arama geliyor...'
                              : 'Sesli arama geliyor...'
                            : callState.phase === 'calling'
                              ? 'Çalıyor...'
                              : formatCallDuration(callState.durationSec)}
                        </div>
                      </div>
                    )}

                    {/* Local PiP Camera Preview */}
                    {callState.isVideo && callState.localStream && (
                      <video
                        ref={localVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className="absolute bottom-3 right-3 w-24 h-32 rounded-xl object-cover border-2 border-white/25 bg-black"
                        style={{ transform: callState.facingMode === 'user' ? 'scaleX(-1)' : 'none' }}
                      />
                    )}
                    {callState.phase === 'connected' && (
                      <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/65 text-[10px] font-mono-num text-emerald-300">
                        ● {formatCallDuration(callState.durationSec)}
                      </div>
                    )}
                  </div>

                  {/* Call Controls */}
                  {callState.phase === 'ringing' ? (
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={onRejectCall}
                        className="py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <PhoneOff className="w-4 h-4" />
                        Reddet
                      </button>
                      <button
                        type="button"
                        onClick={() => onAcceptCall(false)}
                        className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <Phone className="w-4 h-4" />
                        Sesli
                      </button>
                      <button
                        type="button"
                        onClick={() => onAcceptCall(true)}
                        className="py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                        Görüntülü
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={onToggleMute}
                        className={`py-2.5 rounded-xl flex items-center justify-center cursor-pointer ${
                          callState.micMuted ? 'bg-amber-500 text-[#0d1014]' : 'bg-white/10 text-white'
                        }`}
                        aria-label="Mikrofon"
                      >
                        {callState.micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={onToggleCamera}
                        className={`py-2.5 rounded-xl flex items-center justify-center cursor-pointer ${
                          callState.camOff ? 'bg-amber-500 text-[#0d1014]' : 'bg-white/10 text-white'
                        }`}
                        aria-label="Kamera"
                      >
                        {callState.camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={onFlipCamera}
                        className="py-2.5 rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer"
                        aria-label="Kamera Çevir"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={onHangUp}
                        className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer"
                        aria-label="Aramayı Kapat"
                      >
                        <PhoneOff className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                /* Contact List from Active Convoy Room */
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#121926] border border-white/10 text-[11px]">
                    <span className="text-slate-300">
                      Konvoy Odası:{' '}
                      <strong className="text-amber-300">
                        {mpStatus === 'connected' ? mpRoom : 'Bağlı değil'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={onOpenMultiplayer}
                      className="text-sky-400 hover:text-sky-300 font-semibold cursor-pointer"
                    >
                      {mpStatus === 'connected' ? 'Oda' : 'Bağlan'}
                    </button>
                  </div>

                  {mpStatus !== 'connected' ? (
                    <div className="py-10 px-4 text-center space-y-3">
                      <Users className="w-10 h-10 mx-auto text-sky-400" />
                      <div className="text-sm font-semibold text-slate-100">
                        Arkadaşını Görüntülü Ara
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Başka bir telefon veya bilgisayarla aynı Konvoy odasına bağlanın; gerçek zamanlı sesli ve görüntülü arama yapın!
                      </p>
                      <button
                        type="button"
                        onClick={onOpenMultiplayer}
                        className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#04131c] text-xs font-bold cursor-pointer"
                      >
                        Konvoy Odasına Bağlan
                      </button>
                    </div>
                  ) : remotePlayers.length === 0 ? (
                    <div className="py-10 px-4 text-center space-y-2">
                      <Phone className="w-9 h-9 mx-auto text-slate-500" />
                      <div className="text-xs font-semibold text-slate-200">
                        Odada başka sürücü bekleniyor
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Arkadaşın <strong>{mpRoom}</strong> odasına katıldığında burada görünecek ve tek tuşla görüntülü arayabileceksin.
                      </p>
                    </div>
                  ) : (
                    remotePlayers.map((rp) => (
                      <div
                        key={rp.id}
                        className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#121926] border border-white/10"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">{rp.name}</div>
                          <div className="text-[10px] text-emerald-400">Çevrimiçi · {rp.speedKmh} km/s</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onStartCall(rp.id, rp.name, false)}
                            aria-label={`${rp.name} Sesli Ara`}
                            className="p-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 cursor-pointer"
                          >
                            <Phone className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartCall(rp.id, rp.name, true)}
                            aria-label={`${rp.name} Görüntülü Ara`}
                            className="p-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 text-sky-300 cursor-pointer"
                          >
                            <Video className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Dock Navigation */}
        <div className="shrink-0 grid grid-cols-5 bg-[#0d121a] border-t border-white/10 px-1 py-2">
          <button
            type="button"
            onClick={() => {
              getSfx().playPhoneTap();
              setTab('yolgram');
            }}
            className={`flex flex-col items-center gap-0.5 py-1 rounded-lg cursor-pointer ${
              tab === 'yolgram' ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span className="text-[9.5px] font-semibold">YolGram</span>
          </button>
          <button
            type="button"
            data-testid="phone-tab-reels"
            onClick={() => {
              getSfx().playPhoneTap();
              setTab('reels');
            }}
            className={`flex flex-col items-center gap-0.5 py-1 rounded-lg cursor-pointer ${
              tab === 'reels' ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            <Film className="w-4 h-4" />
            <span className="text-[9.5px] font-semibold">Reels</span>
          </button>
          <button
            type="button"
            data-testid="phone-tab-friends"
            onClick={() => {
              getSfx().playPhoneTap();
              setTab('friends');
            }}
            className={`relative flex flex-col items-center gap-0.5 py-1 rounded-lg cursor-pointer ${
              tab === 'friends' ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            <Users className="w-4 h-4" />
            <span className="text-[9.5px] font-semibold">Arkadaş</span>
            {friendsBadgeCount > 0 && (
              <span className="absolute -top-0.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                {friendsBadgeCount > 9 ? '9+' : friendsBadgeCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              getSfx().playPhoneTap();
              setTab('selfie');
            }}
            className={`flex flex-col items-center gap-0.5 py-1 rounded-lg cursor-pointer ${
              tab === 'selfie' ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span className="text-[9.5px] font-semibold">Selfie</span>
          </button>
          <button
            type="button"
            onClick={() => {
              getSfx().playPhoneTap();
              setTab('calls');
            }}
            className={`relative flex flex-col items-center gap-0.5 py-1 rounded-lg cursor-pointer ${
              tab === 'calls' ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            <Phone className="w-4 h-4" />
            <span className="text-[9.5px] font-semibold">Aramalar</span>
            {callState.phase === 'ringing' && (
              <span className="absolute top-0.5 right-3 w-2 h-2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>

        {/* Home Indicator */}
        <div className="shrink-0 bg-[#0d121a] pb-1.5 flex justify-center">
          <div className="w-24 h-1 rounded-full bg-white/25" />
        </div>
      </div>
    </div>
  );
}

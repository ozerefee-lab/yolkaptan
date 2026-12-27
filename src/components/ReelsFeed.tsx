import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  MapPin,
  MessageCircle,
  Music2,
  Send,
  Share2,
  Truck,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatCompactCount, type ReelItem, type ReelSceneKind } from '../game/reels';
import { ReelsAudioEngine } from '../game/reelsAudio';

interface ReelsFeedProps {
  reels: ReelItem[];
  onToggleLike: (reelId: string) => void;
  onToggleFollow: (reelId: string) => void;
  onAddComment: (reelId: string, text: string) => void;
  onShare: (reel: ReelItem) => void;
  onOpenSelfie: () => void;
}

function ReelSceneBackdrop({ kind, accentHex, isActive }: { kind: ReelSceneKind; accentHex: string; isActive: boolean }) {
  if (kind === 'bosphorus-sunset') {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Sun glowing over Bosphorus */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 top-[22%] w-36 h-36 rounded-full ${isActive ? 'reel-glow-anim' : ''}`}
          style={{
            background: 'radial-gradient(circle, #fde68a 0%, #f97316 48%, rgba(234,88,12,0) 75%)',
          }}
        />
        {/* Suspension bridge silhouette */}
        <svg viewBox="0 0 360 320" className="absolute inset-x-0 bottom-[26%] w-full h-[220px] opacity-90">
          <path d="M0 165 H360" stroke="#0b0f19" strokeWidth="6" />
          <rect x="64" y="55" width="12" height="145" fill="#0b0f19" />
          <rect x="284" y="55" width="12" height="145" fill="#0b0f19" />
          <path d="M0 155 Q35 120 70 60 Q180 185 290 60 Q325 120 360 155" fill="none" stroke="#1e293b" strokeWidth="3.5" />
          <path d="M0 155 Q35 120 70 60 Q180 185 290 60 Q325 120 360 155" fill="none" stroke="#fbbf24" strokeWidth="1" strokeDasharray="3 7" />
          {/* shimmering water reflection */}
          <rect x="0" y="170" width="360" height="120" fill="#0b1220" opacity="0.72" />
          <rect x="135" y="182" width="90" height="3" rx="2" fill="#fb923c" opacity="0.7" />
          <rect x="120" y="196" width="120" height="3" rx="2" fill="#f59e0b" opacity="0.5" />
          <rect x="145" y="212" width="70" height="3" rx="2" fill="#fde68a" opacity="0.45" />
        </svg>
        {/* Scrolling highway lane */}
        <div
          className="absolute inset-x-0 bottom-0 h-[34%] bg-slate-950/95"
          style={{ clipPath: 'polygon(30% 0%, 70% 0%, 100% 100%, 0% 100%)' }}
        >
          <div className={`${isActive ? 'reel-road-anim' : ''} absolute left-1/2 -translate-x-1/2 -top-12 bottom-0 w-2 flex flex-col gap-6`}>
            {Array.from({ length: 10 }).map((_, i) => (
              <span key={i} className="block w-1.5 h-8 rounded bg-amber-300/90" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'tunnel-night') {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Tunnel vault arches receding */}
        <div className="absolute inset-x-4 top-[10%] bottom-[26%] rounded-t-[180px] border-t-[18px] border-x-[12px] border-slate-700/80 opacity-85" />
        <div className="absolute inset-x-14 top-[22%] bottom-[30%] rounded-t-[140px] border-t-[12px] border-x-[8px] border-slate-800/90 opacity-80" />
        {/* Overhead amber LED lights */}
        <div className="absolute left-1/2 -translate-x-1/2 top-[12%] flex flex-col items-center gap-6">
          {[48, 36, 26, 18, 12].map((w, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full bg-amber-200 ${isActive ? 'reel-glow-anim' : ''}`}
              style={{
                width: `${w}px`,
                animationDelay: `${i * 0.16}s`,
              }}
            />
          ))}
        </div>
        {/* Scrolling highway */}
        <div
          className="absolute inset-x-0 bottom-0 h-[42%] bg-slate-950"
          style={{ clipPath: 'polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)' }}
        >
          <div className={`${isActive ? 'reel-road-anim' : ''} absolute left-1/2 -translate-x-1/2 -top-12 bottom-0 w-2 flex flex-col gap-6`}>
            {Array.from({ length: 10 }).map((_, i) => (
              <span key={i} className="block w-1.5 h-8 rounded bg-sky-300/90" />
            ))}
          </div>
          {/* Twin headlight glow */}
          <div className="absolute bottom-8 left-[28%] w-20 h-16 rounded-full bg-sky-300/20" />
          <div className="absolute bottom-8 right-[28%] w-20 h-16 rounded-full bg-sky-300/20" />
        </div>
      </div>
    );
  }

  if (kind === 'yolpet-tea') {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none flex items-center justify-center">
        {/* Warm rest stop canopy glow */}
        <div
          className={`absolute top-[10%] inset-x-8 h-3 rounded-full ${isActive ? 'reel-glow-anim' : ''}`}
          style={{ backgroundColor: accentHex }}
        />
        {/* Stylized Turkish tea glass (ince belli) + steam */}
        <div className="relative -mt-12 flex flex-col items-center">
          <div className="flex gap-2 mb-2">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`block w-1.5 h-10 rounded-full bg-white/30 ${isActive ? 'reel-glow-anim' : ''}`}
                style={{ animationDelay: `${i * 0.3}s` }}
              />
            ))}
          </div>
          <svg viewBox="0 0 120 140" className="w-28 h-32 drop-shadow-2xl">
            <path
              d="M36 22 Q45 55 34 78 Q24 106 38 118 H82 Q96 106 86 78 Q75 55 84 22 Z"
              fill="rgba(255,255,255,0.14)"
              stroke="rgba(255,255,255,0.55)"
              strokeWidth="2.5"
            />
            <path
              d="M37 46 Q45 64 36 80 Q28 104 40 115 H80 Q92 104 84 80 Q75 64 83 46 Z"
              className="fill-red-700/90"
            />
            <ellipse cx="60" cy="46" rx="22" ry="4" fill="#fb7185" opacity="0.65" />
            <ellipse cx="60" cy="122" rx="46" ry="8" fill="#e2e8f0" opacity="0.9" />
            <ellipse cx="60" cy="120" rx="34" ry="5" fill="#dc2626" opacity="0.7" />
          </svg>
        </div>
      </div>
    );
  }

  if (kind === 'convoy-lights') {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Stars */}
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className={`absolute w-1 h-1 rounded-full bg-white/70 ${isActive ? 'reel-glow-anim' : ''}`}
            style={{
              left: `${(i * 37) % 94 + 3}%`,
              top: `${(i * 19) % 34 + 4}%`,
              animationDelay: `${(i % 5) * 0.4}s`,
            }}
          />
        ))}
        {/* Highway ribbon */}
        <div
          className="absolute inset-x-0 bottom-0 h-[56%] bg-slate-950/90"
          style={{ clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)' }}
        >
          <div className={`${isActive ? 'reel-road-anim' : ''} absolute left-1/2 -translate-x-1/2 -top-12 bottom-0 w-2 flex flex-col gap-6`}>
            {Array.from({ length: 12 }).map((_, i) => (
              <span key={i} className="block w-1.5 h-8 rounded bg-violet-300/80" />
            ))}
          </div>
        </div>
        {/* Convoy taillights receding in single file */}
        {[
          { y: '47%', scale: 0.42 },
          { y: '56%', scale: 0.65 },
          { y: '67%', scale: 0.92 },
        ].map((t, i) => (
          <div
            key={i}
            className="absolute left-1/2 -translate-x-1/2 flex items-center gap-8"
            style={{ top: t.y, transform: `translateX(-50%) scale(${t.scale})` }}
          >
            <span className={`w-5 h-2 rounded bg-rose-500 ${isActive ? 'reel-glow-anim' : ''}`} />
            <span className={`w-3 h-3 -mt-6 rounded-full bg-amber-400 ${isActive ? 'reel-glow-anim' : ''}`} />
            <span className={`w-5 h-2 rounded bg-rose-500 ${isActive ? 'reel-glow-anim' : ''}`} />
          </div>
        ))}
      </div>
    );
  }

  if (kind === 'cockpit-night') {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Distant road lights */}
        <div
          className="absolute inset-x-0 top-[26%] bottom-[38%] bg-slate-950/80"
          style={{ clipPath: 'polygon(43% 0%, 57% 0%, 100% 100%, 0% 100%)' }}
        >
          <div className={`${isActive ? 'reel-road-anim' : ''} absolute left-1/2 -translate-x-1/2 -top-12 bottom-0 w-2 flex flex-col gap-5`}>
            {Array.from({ length: 10 }).map((_, i) => (
              <span key={i} className="block w-1.5 h-6 rounded bg-amber-300/80" />
            ))}
          </div>
        </div>
        {/* Dashboard cluster */}
        <div className="absolute inset-x-0 bottom-[18%] h-36 bg-[#070b12]/95 border-t border-slate-700/80 rounded-t-[48px] flex items-center justify-center gap-6 px-6">
          <div className="w-20 h-20 rounded-full border-4 border-amber-400/70 flex flex-col items-center justify-center bg-black/60">
            <span className="font-mono-num text-2xl font-bold text-amber-300 leading-none">88</span>
            <span className="text-[9px] text-slate-400 mt-0.5">km/s</span>
          </div>
          <div className="w-16 h-16 rounded-full border-4 border-sky-400/60 flex flex-col items-center justify-center bg-black/60">
            <span className="font-mono-num text-lg font-bold text-sky-300 leading-none">1.4</span>
            <span className="text-[9px] text-slate-400 mt-0.5">kRPM</span>
          </div>
        </div>
      </div>
    );
  }

  // mountain-curves, kahvehane-break, uludag-morning: clean stylized Turkish mountain + road vista
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Horizon sun/moon */}
      <div
        className={`absolute right-[18%] top-[18%] w-24 h-24 rounded-full ${isActive ? 'reel-glow-anim' : ''}`}
        style={{
          background: `radial-gradient(circle, #fef3c7 0%, ${accentHex}aa 48%, transparent 74%)`,
        }}
      />
      {/* Layered Anatolian / Uludağ mountain silhouettes */}
      <svg viewBox="0 0 360 220" className="absolute inset-x-0 bottom-[28%] w-full h-[190px]">
        <polygon points="0,190 65,78 140,145 215,52 300,138 360,92 360,220 0,220" fill="#0f172a" opacity="0.65" />
        {kind === 'uludag-morning' && (
          <polygon points="184,92 215,52 246,90 228,84 215,96 202,84" fill="#f8fafc" opacity="0.88" />
        )}
        <polygon points="0,205 90,118 180,175 275,112 360,165 360,220 0,220" fill="#090d16" opacity="0.85" />
      </svg>
      {/* Winding highway ribbon */}
      <div
        className="absolute inset-x-0 bottom-0 h-[36%] bg-slate-950/95"
        style={{ clipPath: 'polygon(33% 0%, 67% 0%, 100% 100%, 0% 100%)' }}
      >
        <div className={`${isActive ? 'reel-road-anim' : ''} absolute left-1/2 -translate-x-1/2 -top-12 bottom-0 w-2 flex flex-col gap-6`}>
          {Array.from({ length: 10 }).map((_, i) => (
            <span key={i} className="block w-1.5 h-8 rounded" style={{ backgroundColor: accentHex }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ReelsFeed({
  reels,
  onToggleLike,
  onToggleFollow,
  onAddComment,
  onShare,
  onOpenSelfie,
}: ReelsFeedProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<ReelsAudioEngine | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [commentReelId, setCommentReelId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const lastTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });

  const activeReel = reels[activeIndex] ?? null;
  const activeKind = activeReel?.sceneKind;

  useEffect(() => {
    const engine = new ReelsAudioEngine();
    audioRef.current = engine;
    const unlock = () => engine.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    if (!audioRef.current || !activeKind) return;
    audioRef.current.unlock();
    audioRef.current.playReel(activeKind);
  }, [activeKind]);

  // Track which vertical snap card is active
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => {
      audioRef.current?.unlock();
      const h = el.clientHeight || 1;
      const idx = Math.max(0, Math.min(reels.length - 1, Math.round(el.scrollTop / h)));
      setActiveIndex(idx);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [reels.length]);

  const scrollToIndex = (nextIdx: number) => {
    audioRef.current?.unlock();
    const el = scrollerRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(reels.length - 1, nextIdx));
    el.scrollTo({ top: clamped * el.clientHeight, behavior: 'smooth' });
  };

  const handleStageTap = (reel: ReelItem) => {
    audioRef.current?.unlock();
    const now = Date.now();
    if (lastTapRef.current.id === reel.id && now - lastTapRef.current.time < 300) {
      if (!reel.likedByMe) onToggleLike(reel.id);
      audioRef.current?.playLikePop();
      setHeartBurstId(`${reel.id}-${now}`);
      setTimeout(() => {
        setHeartBurstId((cur) => (cur?.startsWith(reel.id) ? null : cur));
      }, 740);
      lastTapRef.current = { id: '', time: 0 };
      return;
    }
    lastTapRef.current = { id: reel.id, time: now };
  };

  const openReelComments = reels.find((r) => r.id === commentReelId) ?? null;

  return (
    <div className="relative h-full w-full bg-black overflow-hidden">
      {/* Vertical snap-scrolling Reels stack */}
      <div
        ref={scrollerRef}
        data-testid="reels-scroller"
        className="h-full w-full overflow-y-auto snap-y snap-mandatory no-scrollbar"
      >
        {reels.map((reel, idx) => {
          const isActive = idx === activeIndex;
          const showHeart = heartBurstId?.startsWith(`${reel.id}-`);
          return (
            <section
              key={reel.id}
              onClick={() => handleStageTap(reel)}
              className="relative h-full w-full snap-start snap-always overflow-hidden flex flex-col justify-end select-none cursor-pointer"
              style={{ background: reel.gradientCss }}
            >
              {/* Animated visual scene OR user's own Selfie photo */}
              {reel.imageDataUrl ? (
                <img
                  src={reel.imageDataUrl}
                  alt={reel.caption}
                  className={`absolute inset-0 w-full h-full object-cover ${isActive ? 'reel-kenburns' : ''}`}
                />
              ) : (
                <ReelSceneBackdrop kind={reel.sceneKind} accentHex={reel.accentHex} isActive={isActive} />
              )}

              {/* Legibility vignette overlays */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/15 to-black/40 pointer-events-none" />

              {/* Top Reel pill row */}
              <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 border border-white/15 text-[10px] font-semibold text-white">
                  <Truck className="w-3 h-3 text-amber-400" />
                  <span>{reel.truckTag}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    audioRef.current?.unlock();
                    setMuted((m) => !m);
                  }}
                  aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
                  className="pointer-events-auto w-7 h-7 rounded-full bg-black/65 border border-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Subtle center equalizer/badge for animated trucker clips */}
              {!reel.imageDataUrl && (
                <div className="absolute inset-x-6 top-[36%] flex flex-col items-center text-center pointer-events-none">
                  <div className="flex items-end gap-1 h-5 mb-2 opacity-80">
                    {[0.1, 0.25, 0.05, 0.35, 0.18].map((delay, bi) => (
                      <span
                        key={bi}
                        className={`block w-1 rounded-full bg-white ${!muted && isActive ? 'h-full reel-eq-bar' : 'h-1.5'}`}
                        style={{ animationDelay: `${delay}s` }}
                      />
                    ))}
                  </div>
                  <div className="text-[11px] font-medium text-white/75 tracking-wide drop-shadow">
                    {reel.location}
                  </div>
                </div>
              )}

              {/* Double-tap heart burst */}
              {showHeart && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                  <Heart className="w-24 h-24 fill-rose-500 text-rose-400 reel-heart-pop" />
                </div>
              )}

              {/* Right-side vertical TikTok/Reels action rail */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-2.5 bottom-16 z-10 flex flex-col items-center gap-3.5"
              >
                {/* Avatar + quick follow */}
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.unlock();
                    audioRef.current?.playPhoneTap();
                    onToggleFollow(reel.id);
                  }}
                  className="relative flex flex-col items-center cursor-pointer"
                  aria-label={reel.followed ? 'Takip Ediliyor' : 'Takip Et'}
                >
                  <div
                    className="w-10 h-10 rounded-full border-2 border-white flex items-center justify-center font-display font-bold text-sm text-white shadow-lg"
                    style={{ backgroundColor: reel.avatarBg }}
                  >
                    {reel.authorName.slice(0, 1).toUpperCase()}
                  </div>
                  <span
                    className={`-mt-2 w-4 h-4 rounded-full flex items-center justify-center border border-black ${
                      reel.followed ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {reel.followed ? <UserCheck className="w-2.5 h-2.5" /> : <UserPlus className="w-2.5 h-2.5" />}
                  </span>
                </button>

                {/* Like */}
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.unlock();
                    audioRef.current?.playLikePop();
                    onToggleLike(reel.id);
                  }}
                  aria-label="Beğen"
                  className="flex flex-col items-center gap-0.5 cursor-pointer group"
                >
                  <span className="w-9 h-9 rounded-full bg-black/55 flex items-center justify-center group-active:scale-125 transition-transform">
                    <Heart
                      className={`w-5 h-5 ${
                        reel.likedByMe ? 'fill-rose-500 text-rose-500' : 'text-white'
                      }`}
                    />
                  </span>
                  <span className="font-mono-num text-[10px] font-semibold text-white drop-shadow">
                    {formatCompactCount(reel.likes)}
                  </span>
                </button>

                {/* Comments */}
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.unlock();
                    audioRef.current?.playPhoneTap();
                    setCommentReelId(reel.id);
                  }}
                  aria-label="Yorumlar"
                  className="flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-black/55 flex items-center justify-center">
                    <MessageCircle className="w-5 h-5 text-white" />
                  </span>
                  <span className="font-mono-num text-[10px] font-semibold text-white drop-shadow">
                    {reel.comments.length}
                  </span>
                </button>

                {/* Share */}
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.unlock();
                    audioRef.current?.playPhoneTap();
                    onShare(reel);
                  }}
                  aria-label="Paylaş"
                  className="flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-black/55 flex items-center justify-center">
                    <Share2 className="w-4 h-4 text-white" />
                  </span>
                  <span className="text-[9px] font-semibold text-white/90 drop-shadow">Paylaş</span>
                </button>

                {/* Spinning vinyl disc */}
                <div
                  className={`w-8 h-8 rounded-full border-2 border-white/60 flex items-center justify-center shadow-md ${
                    isActive && !muted ? 'reel-disc-spin' : ''
                  }`}
                  style={{
                    background: `radial-gradient(circle, ${reel.accentHex} 0%, #111827 55%, #000 100%)`,
                  }}
                >
                  <span className="w-2 h-2 rounded-full bg-white" />
                </div>
              </div>

              {/* Bottom left author, caption, location & audio ticker */}
              <div className="relative z-10 px-3.5 pb-4 pr-16 space-y-1.5 pointer-events-none">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white drop-shadow">{reel.authorHandle}</span>
                  {reel.isUserPost && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/90 text-[#0d1014] text-[9px] font-bold">
                      Senin
                    </span>
                  )}
                </div>

                <p className="text-[11.5px] leading-snug text-white/95 line-clamp-2 drop-shadow">
                  {reel.caption}
                </p>

                <div className="flex items-center gap-1 text-[10px] text-amber-200/95">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{reel.location}</span>
                </div>

                <div className="flex items-center gap-1.5 text-[10px] text-white/85 pt-0.5">
                  <Music2 className="w-3 h-3 shrink-0 text-amber-300" />
                  <span className="truncate">{reel.musicTitle}</span>
                </div>
              </div>

              {/* Subtle progress bar along the bottom edge */}
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/20">
                <div
                  className="h-full bg-white"
                  style={{ width: isActive ? '62%' : '0%' }}
                />
              </div>
            </section>
          );
        })}
      </div>

      {/* Desktop-friendly up/down quick swipe buttons */}
      <div className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-1.5 pointer-events-auto">
        <button
          type="button"
          onClick={() => scrollToIndex(activeIndex - 1)}
          disabled={activeIndex === 0}
          aria-label="Önceki Reel"
          className="w-6 h-6 rounded-full bg-black/45 border border-white/15 flex items-center justify-center text-white disabled:opacity-30 cursor-pointer"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => scrollToIndex(activeIndex + 1)}
          disabled={activeIndex >= reels.length - 1}
          aria-label="Sonraki Reel"
          className="w-6 h-6 rounded-full bg-black/45 border border-white/15 flex items-center justify-center text-white disabled:opacity-30 cursor-pointer"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Quick index indicator */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none px-2 py-0.5 rounded-full bg-black/60 text-[9px] font-mono-num text-white/85">
        {activeIndex + 1} / {reels.length}
      </div>

      {/* Slide-up Comments Drawer */}
      {openReelComments && (
        <div
          className="absolute inset-0 z-30 bg-black/55 flex flex-col justify-end"
          onClick={() => setCommentReelId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-[58%] rounded-t-2xl bg-[#111827] border-t border-white/15 flex flex-col overflow-hidden"
          >
            <div className="shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-white/10">
              <div className="text-xs font-bold text-slate-100">
                Yorumlar ({openReelComments.comments.length})
              </div>
              <button
                type="button"
                onClick={() => setCommentReelId(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Yorumları Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto sim-scroll p-3.5 space-y-2.5">
              {openReelComments.comments.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  İlk yorumu sen yaz!
                </div>
              ) : (
                openReelComments.comments.map((c) => (
                  <div key={c.id} className="text-xs text-slate-200 leading-snug">
                    <span className="font-semibold text-amber-300 mr-1.5">{c.author}</span>
                    {c.text}
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!commentText.trim()) return;
                onAddComment(openReelComments.id, commentText.trim());
                setCommentText('');
              }}
              className="shrink-0 p-2.5 border-t border-white/10 flex items-center gap-2 bg-[#0d121d]"
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Yorum ekle..."
                maxLength={120}
                className="flex-1 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                aria-label="Yorum Gönder"
                className="w-8 h-8 rounded-full bg-amber-500 hover:bg-amber-400 text-[#0d1014] flex items-center justify-center cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Subtle empty hint button if user wants to upload their own Reel */}
      {!activeReel && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-300">
          <button
            type="button"
            onClick={onOpenSelfie}
            className="px-4 py-2 rounded-lg bg-amber-500 text-[#0d1014] text-xs font-bold cursor-pointer"
          >
            Selfie ile Reel Oluştur
          </button>
        </div>
      )}
    </div>
  );
}

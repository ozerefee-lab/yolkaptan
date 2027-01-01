import { memo } from 'react';
import { Car, ChevronRight, Cloud, CloudFog, CloudLightning, CloudRain, Map as MapIcon, MessageCircle, Moon, Music2, Package, Play, Sliders, Sun, Sunrise, User, Users, Warehouse } from 'lucide-react';
import { UPSCALE_PRESETS } from '../game/casShader';
import { formatMoneyTRY } from '../game/economy';
import type { TimeOfDay, UpscaleMode, WeatherType } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  money: number;
  activeTruckName: string;
  completedJobs: number;
  totalDistanceKm: number;
  ownedTruckCount: number;
  totalTruckCount: number;
  jobCount: number;
  onlineCount: number;
  mpConnected: boolean;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  upscaleMode: UpscaleMode;
  onStart: () => void;
  onOpenMap: () => void;
  onOpenJobs: () => void;
  onOpenGarage: () => void;
  onOpenMultiplayer: () => void;
  onOpenFriends?: () => void;
  socialBadgeCount?: number;
  onOpenSettings: () => void;
  onOpenMusic: () => void;
  musicPlaying: boolean;
  driverName: string;
  onOpenCharacter: () => void;
  onChangeTimeOfDay: (tod: TimeOfDay) => void;
  onChangeWeather: (w: WeatherType) => void;
  onChangeUpscaleMode: (mode: UpscaleMode) => void;
  trafficEnabled?: boolean;
  onToggleTraffic?: () => void;
}

const TIME_CHOICES: Array<{ id: TimeOfDay; label: string; icon: typeof Sun }> = [
  { id: 'morning', label: 'Sabah', icon: Sun },
  { id: 'sunset', label: 'Akşam', icon: Sunrise },
  { id: 'night', label: 'Gece', icon: Moon },
];

const WEATHER_CHOICES: Array<{ id: WeatherType; label: string; icon: typeof Sun }> = [
  { id: 'clear', label: 'Açık', icon: Sun },
  { id: 'cloudy', label: 'Bulut', icon: Cloud },
  { id: 'rain', label: 'Yağmur', icon: CloudRain },
  { id: 'storm', label: 'Fırtına', icon: CloudLightning },
  { id: 'fog', label: 'Sis', icon: CloudFog },
];

export const TitleOverlay = memo(function TitleOverlay({
  money,
  activeTruckName,
  completedJobs,
  totalDistanceKm,
  ownedTruckCount,
  totalTruckCount,
  jobCount,
  onlineCount,
  mpConnected,
  timeOfDay,
  weather,
  upscaleMode,
  onStart,
  onOpenMap,
  onOpenJobs,
  onOpenGarage,
  onOpenMultiplayer,
  onOpenFriends,
  socialBadgeCount = 0,
  onOpenSettings,
  onOpenMusic,
  musicPlaying,
  driverName,
  onOpenCharacter,
  onChangeTimeOfDay,
  onChangeWeather,
  onChangeUpscaleMode,
  trafficEnabled = true,
  onToggleTraffic,
}: TitleOverlayProps) {
  return (
    <div className="title-overlay-root fixed inset-0 h-[100dvh] max-h-[100dvh] z-20 flex flex-col sm:flex-row pointer-events-none overflow-hidden">
      {/* Subtle scrim so the open highway stays vivid on the right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(8, 12, 18, 0.72) 0%, rgba(8, 12, 18, 0.34) 36%, rgba(8, 12, 18, 0.04) 70%, rgba(8, 12, 18, 0) 100%)',
        }}
      />

      {/* Left Architectural Menu Rail */}
      <aside className="title-rail relative z-10 pointer-events-auto w-full max-w-full min-w-0 sm:w-[368px] lg:w-[424px] h-full max-h-full flex flex-col justify-start bg-[#0a0f17]/92 border-b sm:border-b-0 sm:border-r border-white/10 px-4 py-3 sm:px-5 sm:py-3.5 overflow-y-auto overflow-x-hidden overscroll-contain sim-scroll">
        <div className="min-w-0 shrink-0">
          {/* Brand Lockup */}
          <div className="title-brand-wrap mb-2">
            <svg
              viewBox="0 0 380 86"
              className="title-brand-svg w-[204px] max-w-full sm:w-[232px] h-auto"
              role="img"
              aria-label="YOLKAPTAN"
            >
              <g transform="translate(0, 10)">
                <path
                  d="M11 0 H49 L60 18 L60 50 L49 62 H11 L0 50 L0 18 Z"
                  fill="#f59e0b"
                />
                <path
                  d="M15 7 H45 L53 20 L53 47 L45 55 H15 L7 47 L7 20 Z"
                  fill="#0e141d"
                />
                <path
                  d="M20 44 L30 19 L40 44"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="4.6"
                  strokeLinejoin="round"
                />
                <line
                  x1="30"
                  y1="28"
                  x2="30"
                  y2="47"
                  stroke="#f8fafc"
                  strokeWidth="3.2"
                  strokeDasharray="4 4"
                />
              </g>
              <text
                x="74"
                y="49"
                fill="#f8fafc"
                fontFamily="'Chakra Petch', sans-serif"
                fontSize="43"
                fontWeight="700"
                letterSpacing="2.2"
              >
                YOLKAPTAN
              </text>
              <text
                x="76"
                y="72"
                fill="#f59e0b"
                fontFamily="'Plus Jakarta Sans', sans-serif"
                fontSize="12.5"
                fontWeight="600"
                letterSpacing="3.4"
              >
                TÜRKİYE TIR SİMÜLATÖRÜ · 7 İL
              </text>
            </svg>
          </div>

          {/* Active Truck & Career Summary (Zero-pill clean inline typography) */}
          <div className="title-summary pb-2 mb-2 border-b border-white/10 min-w-0">
            <div className="text-sm font-semibold text-slate-100 truncate">
              {activeTruckName}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
              <span className="font-mono-num text-amber-400 font-semibold text-sm">
                {formatMoneyTRY(money)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{completedJobs} sefer</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{totalDistanceKm} km</span>
            </div>
          </div>

          {/* Primary Play Action */}
          <button
            type="button"
            data-start="true"
            onClick={() => {
              const isTouchOrMobile =
                window.matchMedia('(pointer: coarse)').matches || window.innerHeight <= 560;
              if (isTouchOrMobile && !document.fullscreenElement) {
                const el = document.documentElement as HTMLElement & {
                  requestFullscreen?: (opts?: FullscreenOptions) => Promise<void>;
                  webkitRequestFullscreen?: () => Promise<void>;
                };
                if (typeof el.requestFullscreen === 'function') {
                  el.requestFullscreen({ navigationUI: 'hide' })
                    .then(() => {
                      const orient = screen.orientation as ScreenOrientation & {
                        lock?: (type: string) => Promise<void>;
                      };
                      orient.lock?.('landscape').catch(() => {});
                    })
                    .catch(() => {});
                } else if (typeof el.webkitRequestFullscreen === 'function') {
                  el.webkitRequestFullscreen().catch(() => {});
                }
              }
              onStart();
            }}
            className="title-start-btn w-full min-h-[42px] px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-[#0b0f14] font-display font-bold text-base tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-lg"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>Sürüşe Başla</span>
          </button>

          {/* Clean Full-Width Menu Stack (2-col compact grid on short landscape phones) */}
          <nav aria-label="Ana Menü" className="title-menu-grid mt-2 divide-y divide-white/8 border-y border-white/8">
            <button
              type="button"
              onClick={onOpenMap}
              className="title-menu-btn w-full min-w-0 min-h-[44px] py-1.5 px-2 flex items-center justify-between gap-2 text-left hover:bg-white/6 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <MapIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="title-item-label text-[13px] font-semibold text-slate-100 truncate">
                    Türkiye Haritası
                  </div>
                  <div className="title-item-desc text-[10.5px] text-slate-400 truncate">
                    7 il, 9 otoyol, gerçek uydu/harita karoları
                  </div>
                </div>
              </div>
              <ChevronRight className="title-item-chevron w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenJobs}
              className="title-menu-btn w-full min-w-0 min-h-[44px] py-1.5 px-2 flex items-center justify-between gap-2 text-left hover:bg-white/6 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Package className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="title-item-label text-[13px] font-semibold text-slate-100 truncate">
                    Sefer Pazarı
                  </div>
                  <div className="title-item-desc text-[10.5px] text-slate-400 truncate">
                    {jobCount} aktif yük kontratı ve dorse
                  </div>
                </div>
              </div>
              <ChevronRight className="title-item-chevron w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenGarage}
              className="title-menu-btn w-full min-w-0 min-h-[44px] py-1.5 px-2 flex items-center justify-between gap-2 text-left hover:bg-white/6 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Warehouse className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="title-item-label text-[13px] font-semibold text-slate-100 truncate">
                    Garaj &amp; Galeri
                  </div>
                  <div className="title-item-desc text-[10.5px] text-slate-400 truncate">
                    {ownedTruckCount}/{totalTruckCount} çekici · kaplama, süs ve motor
                  </div>
                </div>
              </div>
              <ChevronRight className="title-item-chevron w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="title-menu-btn w-full min-w-0 min-h-[44px] py-1.5 px-2 flex items-center justify-between gap-2 text-left hover:bg-white/6 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Users className={`w-4 h-4 shrink-0 ${mpConnected ? 'text-emerald-400' : 'text-amber-400'}`} />
                <div className="min-w-0">
                  <div className="title-item-label text-[13px] font-semibold text-slate-100 truncate">
                    Çevrimiçi Konvoy
                  </div>
                  <div className="title-item-desc text-[10.5px] text-slate-400 truncate">
                    {mpConnected
                      ? `Bağlı · ${onlineCount} sürücü yolda`
                      : 'Oda kur, kod paylaş veya açık odalara katıl'}
                  </div>
                </div>
              </div>
              <ChevronRight className="title-item-chevron w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors shrink-0" />
            </button>

            {onOpenFriends && (
              <button
                type="button"
                onClick={onOpenFriends}
                className="title-menu-btn w-full min-w-0 min-h-[44px] py-1.5 px-2 flex items-center justify-between gap-2 text-left hover:bg-white/6 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <MessageCircle className="w-4 h-4 text-pink-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="title-item-label text-[13px] font-semibold text-slate-100 truncate flex items-center gap-1.5">
                      <span>Arkadaşlar &amp; Sohbet</span>
                      {socialBadgeCount > 0 && (
                        <span className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                          {socialBadgeCount > 9 ? '9+' : socialBadgeCount}
                        </span>
                      )}
                    </div>
                    <div className="title-item-desc text-[10.5px] text-slate-400 truncate">
                      Kodla arkadaş ekle, özel mesajlaş ve davet et
                    </div>
                  </div>
                </div>
                <ChevronRight className="title-item-chevron w-4 h-4 text-slate-500 group-hover:text-pink-400 transition-colors shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              className="title-menu-btn w-full min-w-0 min-h-[44px] py-1.5 px-2 flex items-center justify-between gap-2 text-left hover:bg-white/6 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Sliders className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="title-item-label text-[13px] font-semibold text-slate-100 truncate">
                    Ayarlar &amp; Direksiyon
                  </div>
                  <div className="title-item-desc text-[10.5px] text-slate-400 truncate">
                    Direksiyon seti, vites, ses ve keskinlik
                  </div>
                </div>
              </div>
              <ChevronRight className="title-item-chevron w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors shrink-0" />
            </button>
            <button
              type="button"
              onClick={onOpenCharacter}
              className="title-menu-btn w-full min-w-0 min-h-[44px] py-1.5 px-2 flex items-center justify-between gap-2 text-left hover:bg-white/6 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <User className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="title-item-label text-[13px] font-semibold text-slate-100 truncate">
                    Karakter &amp; İsim ({driverName})
                  </div>
                  <div className="title-item-desc text-[10.5px] text-slate-400 truncate">
                    Şoför adını, şapka, ceket ve renkleri özelleştir
                  </div>
                </div>
              </div>
              <ChevronRight className="title-item-chevron w-4 h-4 text-slate-500 group-hover:text-sky-400 transition-colors shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenMusic}
              className="title-menu-btn w-full min-w-0 min-h-[44px] py-1.5 px-2 flex items-center justify-between gap-2 text-left hover:bg-white/6 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Music2 className={`w-4 h-4 shrink-0 ${musicPlaying ? 'text-emerald-400' : 'text-amber-400'}`} />
                <div className="min-w-0">
                  <div className="title-item-label text-[13px] font-semibold text-slate-100 truncate">
                    Kabin Radyo &amp; Müzik
                  </div>
                  <div className="title-item-desc text-[10.5px] text-slate-400 truncate">
                    {musicPlaying ? 'Müzik açık · kanal değiştir (N)' : 'Pop, arabesk, halk, rap, phonk, rock, lo-fi'}
                  </div>
                </div>
              </div>
              <ChevronRight className="title-item-chevron w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors shrink-0" />
            </button>
          </nav>
        </div>

        {/* Bottom Live Scene Quick-Selectors */}
        <div className="title-quick-wrap shrink-0 mt-auto pt-2 space-y-2 min-w-0">
          <div className="min-w-0">
            <div className="title-quick-label text-[10.5px] font-medium text-slate-400 mb-1 truncate">Günün Saati</div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-white/5">
              {TIME_CHOICES.map((t) => {
                const Icon = t.icon;
                const active = timeOfDay === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeTimeOfDay(t.id)}
                    className={`title-quick-btn min-w-0 min-h-[30px] px-1.5 py-1 rounded-md text-xs font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap overflow-hidden ${
                      active
                        ? 'bg-amber-500 text-[#0b0f14] font-semibold'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-w-0">
            <div className="title-quick-label text-[10.5px] font-medium text-slate-400 mb-1 truncate">Hava Durumu</div>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-white/5">
              {WEATHER_CHOICES.map((w) => {
                const Icon = w.icon;
                const active = weather === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onChangeWeather(w.id)}
                    title={w.label}
                    className={`title-quick-btn title-quick-weather min-w-0 min-h-[30px] px-1 py-0.5 rounded-md text-[10px] font-medium flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap overflow-hidden ${
                      active
                        ? 'bg-sky-500/30 border border-sky-400/80 text-sky-100 font-semibold'
                        : 'border border-transparent text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-full">{w.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-w-0">
            <div className="title-quick-label text-[10.5px] font-medium text-slate-400 mb-1 truncate">
              Görüntü Ölçekleme (CAS)
            </div>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-white/5">
              {UPSCALE_PRESETS.map((p) => {
                const active = upscaleMode === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangeUpscaleMode(p.id)}
                    className={`title-quick-btn min-w-0 min-h-[28px] px-1 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap overflow-hidden ${
                      active
                        ? 'bg-emerald-500/25 border border-emerald-400/70 text-emerald-200 font-semibold'
                        : 'border border-transparent text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    {p.scaleLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {onToggleTraffic && (
            <div className="min-w-0">
              <div className="title-quick-label text-[10.5px] font-medium text-slate-400 mb-1 truncate">
                Trafik Sistemi
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/5">
                <button
                  type="button"
                  onClick={() => {
                    if (!trafficEnabled) onToggleTraffic();
                  }}
                  className={`title-quick-btn min-w-0 min-h-[28px] px-2 py-0.5 rounded-md text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    trafficEnabled
                      ? 'bg-emerald-500/25 border border-emerald-400/70 text-emerald-200 font-semibold'
                      : 'border border-transparent text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Car className="w-3.5 h-3.5 shrink-0" />
                  <span>Açık</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (trafficEnabled) onToggleTraffic();
                  }}
                  className={`title-quick-btn min-w-0 min-h-[28px] px-2 py-0.5 rounded-md text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    !trafficEnabled
                      ? 'bg-rose-500/25 border border-rose-400/70 text-rose-200 font-semibold'
                      : 'border border-transparent text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span>Kapalı</span>
                </button>
              </div>
            </div>
          )}

          <div className="title-pwa-slot">
            <PWAInstallButton />
          </div>
        </div>
      </aside>

      {/* Discreet bottom keyboard hint bar outside menu rail on desktop */}
      <div className="title-kbd-hints hidden sm:flex relative z-10 flex-1 items-end justify-end p-6">
        <div
          className="px-4 py-2 rounded-md border border-white/10 text-xs text-slate-200/95 tracking-wide whitespace-nowrap"
          style={{ backgroundColor: 'rgba(10, 15, 23, 0.72)' }}
        >
          <span>W A S D Sürüş</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>M Harita</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>C Kamera</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>Q / E Sinyal</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>E (Durunca) İn/Bin</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>L Far</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>V Silecek</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>O Tepe</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>G/Y İstasyon</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>T Telefon/Reels</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>N Müzik</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>Esc Menü</span>
        </div>
      </div>
    </div>
  );
});

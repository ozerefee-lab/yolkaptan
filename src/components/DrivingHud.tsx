import { memo, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Car,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  DoorOpen,
  Droplets,
  Footprints,
  Fuel,
  Image as ImageIcon,
  LayoutGrid,
  Lightbulb,
  Map as MapIcon,
  Minus,
  Music2,
  OctagonAlert,
  Package,
  Pause,
  Phone,
  Plus,
  Radio,
  Send,
  ShieldAlert,
  Siren,
  Sliders,
  Smartphone,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
  Warehouse,
  X,
} from 'lucide-react';
import { formatMoneyTRY } from '../game/economy';
import type {
  ConvoyJobShare,
  FreightJob,
  HudSnapshot,
  RemotePlayerState,
  RoomChatMessage,
  WeatherType,
} from '../game/types';
import {
  CITY_HUBS,
  findRouteBetweenCities,
  FUEL_STATIONS,
  ROAD_SEGMENTS,
  WASH_STATIONS,
  WORLD_BOUNDS,
} from '../game/world';

interface DrivingHudProps {
  hud: HudSnapshot;
  money: number;
  activeTruckName: string;
  muted: boolean;
  onOpenJobs: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onOpenMultiplayer: () => void;
  onOpenMap: () => void;
  onOpenMusic: () => void;
  onOpenPhone?: () => void;
  hasIncomingCall?: boolean;
  socialBadgeCount?: number;
  musicPlaying: boolean;
  onToggleTouch: () => void;
  touchEnabled: boolean;
  onlineCount: number;
  mpConnected: boolean;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onStationAction?: () => void;
  onToggleWipers?: () => void;
  onToggleBeacons?: () => void;
  onToggleRetarder?: () => void;
  onCycleWeather?: () => void;
  onCapturePhoto?: () => void;
  onShiftUp?: () => void;
  onShiftDown?: () => void;
  onToggleTransmission?: () => void;
  onToggleRange?: () => void;
  onToggleOnFoot?: () => void;
  onOpenCharacter?: () => void;
  onHorn?: (active: boolean) => void;
  onToggleLights?: () => void;
  onToggleHandbrake?: () => void;
  onCycleSuspension?: () => void;
  activeDestinationId?: string;
  driverName?: string;
  onBoardRemotePassenger?: (driverId: string) => void;
  onExitPassenger?: () => void;
  remotePlayers?: RemotePlayerState[];
  wheelRotationDeg?: number;
  onBoardPassengers?: () => void;
  onToggleBusDoors?: () => void;
  convoyJob?: ConvoyJobShare | null;
  onAcceptConvoyJob?: (job: FreightJob) => void;
  onShareActiveJob?: () => void;
  mpChatMessages?: RoomChatMessage[];
  onSendCbRadio?: (text: string) => void;
  selfMpId?: string | null;
  onToggleTraffic?: () => void;
}

const WEATHER_LABELS: Record<WeatherType, string> = {
  clear: 'Açık',
  cloudy: 'Bulutlu',
  rain: 'Yağmurlu',
  storm: 'Fırtına',
  fog: 'Sisli',
};

const CAMERA_LABELS: Record<HudSnapshot['cameraMode'], string> = {
  chase: 'Dış',
  cockpit: 'Kokpit',
  hood: 'Kaput',
  orbit: 'Serbest',
};

export const DrivingHud = memo(function DrivingHud({
  hud,
  money,
  activeTruckName,
  muted,
  onOpenJobs,
  onOpenGarage,
  onOpenSettings,
  onOpenMultiplayer,
  onOpenMap,
  onOpenMusic,
  onOpenPhone,
  hasIncomingCall = false,
  socialBadgeCount = 0,
  musicPlaying,
  onToggleTouch,
  touchEnabled,
  onlineCount,
  mpConnected,
  onCycleCamera,
  onToggleMute,
  onPause,
  onStationAction,
  onToggleWipers,
  onToggleBeacons,
  onToggleRetarder,
  onCycleWeather,
  onCapturePhoto,
  onShiftUp,
  onShiftDown,
  onToggleTransmission,
  onToggleRange,
  onToggleOnFoot,
  onOpenCharacter,
  onHorn,
  onToggleLights,
  onToggleHandbrake,
  onCycleSuspension,
  activeDestinationId,
  driverName = 'Kaptan',
  onBoardRemotePassenger,
  onExitPassenger,
  remotePlayers = [],
  wheelRotationDeg = 900,
  onBoardPassengers,
  onToggleBusDoors,
  convoyJob = null,
  onAcceptConvoyJob,
  onShareActiveJob,
  mpChatMessages = [],
  onSendCbRadio,
  selfMpId = null,
  onToggleTraffic,
}: DrivingHudProps) {
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapBgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapBgKeyRef = useRef<string>('');
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const cbScrollRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cbOpen, setCbOpen] = useState(false);
  const [cbInput, setCbInput] = useState('');

  useEffect(() => {
    if (!mpConnected && cbOpen) {
      setCbOpen(false);
    }
  }, [mpConnected, cbOpen]);

  useEffect(() => {
    if (cbOpen && cbScrollRef.current) {
      cbScrollRef.current.scrollTop = cbScrollRef.current.scrollHeight;
    }
  }, [cbOpen, mpChatMessages.length]);

  // Close side feature menu or CB drawer on outside click or Escape
  useEffect(() => {
    if (!menuOpen && !cbOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setCbOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
        setCbOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [menuOpen, cbOpen]);

  // Draw crisp live Turkey GPS minimap (static map & Dijkstra roads cached offscreen; per-tick only blits background + player chevron)
  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const worldW = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
    const worldH = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
    const pad = 16;
    const scale = Math.min((w - pad * 2) / worldW, (h - pad * 2) / worldH);
    const centerWX = (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) * 0.5;
    const centerWZ = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) * 0.5;
    const toX = (wx: number) => w * 0.5 + (wx - centerWX) * scale;
    const toY = (wz: number) => h * 0.5 + (wz - centerWZ) * scale;

    const bgKey = `${w}x${h}:${hud.activeJob?.originId ?? ''}:${activeDestinationId ?? ''}`;
    let bgCanvas = mapBgCanvasRef.current;
    if (!bgCanvas || mapBgKeyRef.current !== bgKey) {
      if (!bgCanvas) {
        bgCanvas = document.createElement('canvas');
        mapBgCanvasRef.current = bgCanvas;
      }
      bgCanvas.width = w;
      bgCanvas.height = h;
      const bctx = bgCanvas.getContext('2d');
      if (bctx) {
        bctx.fillStyle = '#0c121b';
        bctx.fillRect(0, 0, w, h);

        // Subtle map grid
        bctx.strokeStyle = 'rgba(255,255,255,0.05)';
        bctx.lineWidth = 1;
        for (let gx = 30; gx < w; gx += 35) {
          bctx.beginPath();
          bctx.moveTo(gx, 0);
          bctx.lineTo(gx, h);
          bctx.stroke();
        }
        for (let gy = 25; gy < h; gy += 30) {
          bctx.beginPath();
          bctx.moveTo(0, gy);
          bctx.lineTo(w, gy);
          bctx.stroke();
        }

        const activeRouteSegIds = new Set<string>();
        if (activeDestinationId && hud.activeJob?.originId) {
          const route = findRouteBetweenCities(hud.activeJob.originId, activeDestinationId);
          route.segmentIds.forEach((id) => activeRouteSegIds.add(id));
        }

        // Draw all 9 branching inter-province highway corridors
        bctx.lineCap = 'round';
        bctx.lineJoin = 'round';
        for (const seg of ROAD_SEGMENTS) {
          const isRoute = activeRouteSegIds.has(seg.id);
          bctx.strokeStyle = isRoute ? 'rgba(16,185,129,0.92)' : '#475569';
          bctx.lineWidth = isRoute ? 3.8 : 2.6;
          bctx.beginPath();
          seg.samples.forEach((s, i) => {
            const mx = toX(s.x);
            const my = toY(s.z);
            if (i === 0) bctx.moveTo(mx, my);
            else bctx.lineTo(mx, my);
          });
          bctx.stroke();
        }

        // Fuel stations (amber diamond)
        for (const fs of FUEL_STATIONS) {
          const fx = toX(fs.pos.x);
          const fy = toY(fs.pos.z);
          bctx.fillStyle = '#f59e0b';
          bctx.beginPath();
          bctx.moveTo(fx, fy - 2.6);
          bctx.lineTo(fx + 2.6, fy);
          bctx.lineTo(fx, fy + 2.6);
          bctx.lineTo(fx - 2.6, fy);
          bctx.closePath();
          bctx.fill();
        }

        // Wash stations (cyan circle)
        for (const ws of WASH_STATIONS) {
          const wx = toX(ws.pos.x);
          const wy = toY(ws.pos.z);
          bctx.fillStyle = '#06b6d4';
          bctx.beginPath();
          bctx.arc(wx, wy, 2.3, 0, Math.PI * 2);
          bctx.fill();
        }

        // Province nodes + compact labels
        bctx.font = '600 8px "Plus Jakarta Sans", sans-serif';
        bctx.textAlign = 'center';
        for (const city of CITY_HUBS) {
          const mx = toX(city.x);
          const my = toY(city.z);
          const isDest = activeDestinationId === city.id;

          bctx.fillStyle = isDest ? '#10b981' : city.accentColor;
          bctx.beginPath();
          bctx.arc(mx, my, isDest ? 4.4 : 2.9, 0, Math.PI * 2);
          bctx.fill();

          if (isDest) {
            bctx.strokeStyle = 'rgba(16,185,129,0.85)';
            bctx.lineWidth = 1.6;
            bctx.beginPath();
            bctx.arc(mx, my, 7.5, 0, Math.PI * 2);
            bctx.stroke();
          }

          bctx.fillStyle = isDest ? '#a7f3d0' : 'rgba(226,232,240,0.85)';
          bctx.fillText(city.plateCode, mx, my - 5.5);
        }
        mapBgKeyRef.current = bgKey;
      }
    }

    ctx.drawImage(bgCanvas, 0, 0);

    // Remote convoy drivers on GPS minimap
    for (const rp of remotePlayers) {
      const rx = toX(rp.x);
      const ry = toY(rp.z);
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Player heading chevron
    const px = toX(hud.truckX);
    const py = toY(hud.truckZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-hud.truckHeading + Math.PI);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#0b0f14';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.2, 4.2);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4.2, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud.truckX, hud.truckZ, hud.truckHeading, hud.activeJob?.originId, activeDestinationId, remotePlayers]);

  const rpmPct = Math.max(0, Math.min(100, ((hud.rpm - 600) / 1800) * 100));
  const blinkVisible = Math.floor(Date.now() / 420) % 2 === 0;
  const speedOver = hud.speedKmh > hud.speedLimitKmh;

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-start"
      style={{
        paddingLeft: 'max(0.65rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.65rem, env(safe-area-inset-right))',
        paddingTop: 'max(0.65rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Column: Balance Card + GPS Minimap directly below it */}
        <div className="flex flex-col items-start gap-1.5 min-w-0">
          <div
            className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg border border-white/10 text-xs sm:text-sm"
            style={{ backgroundColor: 'rgba(12, 16, 23, 0.88)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-amber-400 font-bold text-sm sm:text-base">
                {formatMoneyTRY(money)}
              </span>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200 bg-amber-500/15 px-2 py-0.5 rounded border border-amber-400/30 truncate max-w-[120px]">
                <User className="w-3 h-3 shrink-0 text-amber-400" />
                <span className="truncate">{driverName}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 mt-1">
              <span className="text-slate-200 font-medium text-xs sm:text-sm whitespace-nowrap">
                {hud.nearestCityName}
              </span>
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="truncate max-w-[115px] sm:max-w-none">{activeTruckName}</span>
              <span className="text-slate-600">·</span>
              <span className="font-mono-num text-slate-200">{hud.clockLabel}</span>
              <span className="text-slate-600">·</span>
              <span className="text-sky-300">{WEATHER_LABELS[hud.weather]}</span>
              {hud.wheelConnected && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-emerald-400 font-medium">Direksiyon Bağlı</span>
                </>
              )}
            </div>
            {hud.nextPrayerTime && (
              <div className="mt-1 pt-1 border-t border-white/10 flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
                <span className={hud.ezanActive ? 'text-emerald-300 font-medium truncate flex items-center gap-1.5' : 'text-slate-400 truncate flex items-center gap-1.5'}>
                  <span className="text-xs">🕌</span>
                  <span className="truncate">
                    {hud.ezanActive
                      ? `${hud.ezanPrayerName} Ezanı Okunuyor`
                      : `${hud.nextPrayerLabel}: ${hud.nextPrayerTime}`}
                  </span>
                </span>
              </div>
            )}
          </div>

          {/* Top-Left GPS Minimap + Active Job Info (cleared from bottom-left steering arrows!) */}
          <div
            className="rounded-lg border border-white/12 overflow-hidden flex flex-col w-[152px] sm:w-[196px]"
            style={{ backgroundColor: 'rgba(12, 16, 23, 0.88)' }}
          >
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenMap();
              }}
              title="Tam ekran Türkiye haritasını aç (M)"
              className="relative pointer-events-auto block w-full text-left cursor-pointer group"
            >
              <canvas
                ref={mapCanvasRef}
                width={210}
                height={138}
                className="w-full h-[84px] sm:h-[96px] lg:h-[118px] block"
              />
              <div className="absolute top-1.5 left-1.5 flex items-center gap-1 text-[9px] sm:text-[10px] font-medium text-slate-300 bg-black/70 group-hover:bg-amber-500 group-hover:text-[#0d1014] px-1.5 py-0.5 rounded transition-colors">
                <Compass className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                <span>GPS · M</span>
              </div>
              <div className="absolute bottom-1.5 right-1.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white text-slate-900 border-2 border-red-600 flex items-center justify-center font-mono-num text-[10px] sm:text-[11px] font-bold">
                {hud.speedLimitKmh}
              </div>
            </button>

            <div className="px-2 py-1 sm:px-2.5 sm:py-1.5 border-t border-white/10 text-[10px] sm:text-xs">
              {hud.activeJob ? (
                <div>
                  <div className="flex items-center justify-between text-emerald-400 font-semibold">
                    <span className="truncate">{hud.activeJob.destinationName}</span>
                    <span className="font-mono-num shrink-0 ml-1">{hud.activeJob.distanceRemainingM}m</span>
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-slate-400 truncate mt-0.5">
                    {hud.activeJob.cargoName} · {formatMoneyTRY(hud.activeJob.reward)}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-slate-400">
                  <span className="truncate">Serbest Sürüş</span>
                  <button
                    type="button"
                    onClick={onOpenJobs}
                    className="pointer-events-auto text-amber-400 hover:text-amber-300 font-semibold cursor-pointer shrink-0 ml-1"
                  >
                    {hud.isBus ? 'Sefer Al' : 'Yük Al'}
                  </button>
                </div>
              )}
              {mpConnected &&
                hud.activeJob &&
                onShareActiveJob &&
                (!convoyJob ||
                  convoyJob.job.cargoName !== hud.activeJob.cargoName ||
                  convoyJob.job.destinationCityId !== hud.activeJob.destinationId) && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onShareActiveJob();
                    }}
                    className="pointer-events-auto mt-1.5 w-full py-1 px-2 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-200 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <Radio className="w-3 h-3 shrink-0" />
                    <span className="truncate">Yükü Konvoya Paylaş</span>
                  </button>
                )}
            </div>
          </div>

          {/* Shared Convoy Job Join Banner */}
          {mpConnected &&
            convoyJob &&
            onAcceptConvoyJob &&
            (!hud.activeJob ||
              hud.activeJob.cargoName !== convoyJob.job.cargoName ||
              hud.activeJob.destinationId !== convoyJob.job.destinationCityId) && (
              <div className="mt-1.5 w-[152px] sm:w-[196px] p-2 rounded-lg border border-cyan-400/60 bg-[#0b1926]/95 text-cyan-100 text-xs shadow-lg space-y-1 pointer-events-auto">
                <div className="flex items-center gap-1 text-[10px] font-bold text-cyan-300 uppercase tracking-wider">
                  <Users className="w-3 h-3 shrink-0" />
                  <span className="truncate">Konvoy İşi · {convoyJob.sharedByName}</span>
                </div>
                <div className="text-[11px] font-semibold text-white truncate">
                  {convoyJob.job.cargoName}
                </div>
                <div className="text-[10px] text-slate-300 truncate">
                  → {CITY_HUBS.find((c) => c.id === convoyJob.job.destinationCityId)?.name ?? convoyJob.job.destinationCityId} · {formatMoneyTRY(convoyJob.job.baseReward)}
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onAcceptConvoyJob(convoyJob.job);
                  }}
                  className="w-full py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-bold cursor-pointer text-center transition-colors"
                >
                  Konvoya Katıl
                </button>
              </div>
            )}

          {/* Riding Passenger or Boardable Vehicle Banners */}
          {hud.ridingDriverId && (
            <div
              className="mt-2 w-[152px] sm:w-[196px] p-2 rounded-lg border border-sky-400/60 bg-[#0c1624]/95 text-sky-200 text-xs shadow-lg space-y-1.5 pointer-events-auto"
            >
              <div className="font-semibold truncate">
                Yolcu: {hud.ridingDriverName}
              </div>
              <div className="text-[10px] text-slate-300 truncate">
                {hud.ridingVehicleName}
              </div>
              <div className="grid grid-cols-2 gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={onCycleCamera}
                  className="px-1.5 py-1 rounded bg-sky-500/25 hover:bg-sky-500/40 text-[10px] font-bold text-sky-100 cursor-pointer text-center"
                >
                  Kamera [C]
                </button>
                <button
                  type="button"
                  onClick={onExitPassenger}
                  className="px-1.5 py-1 rounded bg-rose-600/80 hover:bg-rose-600 text-[10px] font-bold text-white cursor-pointer text-center"
                >
                  İn [E]
                </button>
              </div>
            </div>
          )}

          {!hud.ridingDriverId && hud.nearRemoteToBoard && onBoardRemotePassenger && (
            <div
              className="mt-2 w-[152px] sm:w-[196px] p-2 rounded-lg border border-emerald-400/70 bg-[#082216]/95 text-emerald-200 text-xs shadow-lg space-y-1.5 pointer-events-auto animate-pulse"
            >
              <div className="font-semibold truncate">
                {hud.nearRemoteToBoard.name}
              </div>
              <div className="text-[10px] text-slate-300 truncate">
                {hud.nearRemoteToBoard.truckName}
              </div>
              <button
                type="button"
                onClick={() => hud.nearRemoteToBoard && onBoardRemotePassenger(hud.nearRemoteToBoard.id)}
                className="w-full py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer text-center shadow"
              >
                Yolcu Bin [F]
              </button>
            </div>
          )}

          {!hud.ridingDriverId && hud.onFoot && hud.nearBoardableVehicle && (
            <div
              className="mt-2 w-[152px] sm:w-[196px] p-2 rounded-lg border border-amber-400/80 bg-[#241a08]/95 text-amber-200 text-xs shadow-lg space-y-1.5 pointer-events-auto animate-pulse"
            >
              <div className="font-semibold truncate">
                {hud.nearBoardableVehicle.name}
              </div>
              <button
                type="button"
                onClick={() => onToggleOnFoot?.()}
                className="w-full py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer text-center shadow"
              >
                [E] Direksiyona Geç
              </button>
            </div>
          )}
        </div>

        {/* Top-Right Cluster: Quick utility buttons + Phone / Menu / Pause + Digital Instrument Cluster */}
        <div ref={menuContainerRef} className="relative flex flex-col items-end pointer-events-none">
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1 sm:gap-1.5">
            {/* Utility Strip (Horn / Lights / Handbrake / Camera / On-Foot) */}
            {onHorn && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Korna"
                title="Korna (H)"
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg border border-white/15 text-amber-300 flex items-center justify-center active:bg-amber-500 active:text-slate-950 cursor-pointer shadow-md"
                style={{ backgroundColor: 'rgba(14, 19, 27, 0.90)' }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  onHorn(true);
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  onHorn(false);
                }}
                onPointerCancel={() => onHorn(false)}
                onLostPointerCapture={() => onHorn(false)}
                onContextMenu={(e) => e.preventDefault()}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            )}
            {onToggleLights && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Farlar"
                title="Farlar (L)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleLights();
                }}
                className={`h-9 w-9 sm:h-10 sm:w-10 rounded-lg border flex items-center justify-center cursor-pointer shadow-md ${
                  hud.headlights
                    ? 'border-amber-400/80 text-amber-300'
                    : 'border-white/15 text-slate-400'
                }`}
                style={{ backgroundColor: 'rgba(14, 19, 27, 0.90)' }}
              >
                <Lightbulb className="w-4 h-4" />
              </button>
            )}
            {onToggleHandbrake && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="El Freni"
                title="El Freni (Space)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleHandbrake();
                }}
                className={`h-9 w-9 sm:h-10 sm:w-10 rounded-lg border flex items-center justify-center cursor-pointer shadow-md ${
                  hud.handbrake
                    ? 'border-red-400/85 text-red-400'
                    : 'border-white/15 text-slate-300'
                }`}
                style={{ backgroundColor: 'rgba(14, 19, 27, 0.90)' }}
              >
                <OctagonAlert className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Kamera"
              title="Kamera (C)"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer shadow-md"
              style={{ backgroundColor: 'rgba(14, 19, 27, 0.90)' }}
            >
              <Camera className="w-4 h-4" />
            </button>
            {onToggleTraffic && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Trafik Sistemi Aç/Kapat"
                title={
                  hud.trafficEnabled !== false
                    ? 'Trafik Sistemi: Açık (Kapatmak için tıkla)'
                    : 'Trafik Sistemi: Kapalı (Açmak için tıkla)'
                }
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleTraffic();
                }}
                className={`h-9 px-2 sm:h-10 sm:px-2.5 rounded-lg border flex items-center justify-center gap-1 text-[11px] font-bold cursor-pointer shadow-md transition-colors ${
                  hud.trafficEnabled !== false
                    ? 'border-emerald-400/70 text-emerald-300 bg-[#0e1916]/90'
                    : 'border-rose-400/60 text-rose-300 bg-[#1a1014]/90'
                }`}
              >
                <Car className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline">
                  {hud.trafficEnabled !== false ? 'Trafik Açık' : 'Trafik Kapalı'}
                </span>
              </button>
            )}
            {onToggleOnFoot && (
              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.onFoot ? 'Tıra Bin' : 'Tırdan İn'}
                title={hud.onFoot ? 'Tıra Bin (E)' : 'Tırdan İn ve Gez (E)'}
                data-testid={hud.onFoot ? 'hud-onfoot-banner' : 'hud-exit-truck-pill'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleOnFoot();
                }}
                className={`h-9 px-2.5 sm:h-10 sm:px-3 rounded-lg border flex items-center justify-center gap-1 text-[11px] font-bold cursor-pointer shadow-md ${
                  hud.onFoot
                    ? hud.nearTruckToBoard
                      ? 'border-emerald-400/80 text-emerald-300'
                      : 'border-white/15 text-slate-300'
                    : 'border-amber-400/70 text-amber-300'
                }`}
                style={{ backgroundColor: 'rgba(14, 19, 27, 0.90)' }}
              >
                <Footprints className="w-4 h-4 shrink-0" />
                <span>{hud.onFoot ? 'BİN' : 'İN'}</span>
              </button>
            )}
            {hud.isBus && !hud.onFoot && onToggleBusDoors && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Otobüs Kapıları"
                title={hud.busDoorsOpen ? 'Otobüs Kapılarını Kapat' : 'Otobüs Kapılarını Aç'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleBusDoors();
                }}
                className={`h-9 px-2 sm:h-10 sm:px-2.5 rounded-lg border flex items-center justify-center gap-1 text-[11px] font-bold cursor-pointer shadow-md transition-colors ${
                  hud.busDoorsOpen
                    ? 'border-sky-400/80 text-sky-200 bg-sky-950/90'
                    : 'border-white/15 text-slate-200 bg-[#0e131b]/90'
                }`}
              >
                <DoorOpen className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Kapı</span>
              </button>
            )}
            {mpConnected && onSendCbRadio && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Telsiz CB"
                title="Konvoy Telsizi (CB Kanal 19)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMenuOpen(false);
                  setCbOpen((prev) => !prev);
                }}
                className={`relative h-9 px-2 sm:h-10 sm:px-2.5 rounded-lg border flex items-center justify-center gap-1 text-[11px] font-bold cursor-pointer shadow-md transition-colors ${
                  cbOpen
                    ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                    : 'bg-[#0e131b]/92 hover:bg-[#1a2230] border-cyan-400/50 text-cyan-300'
                }`}
              >
                <Radio className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Telsiz</span>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-mp-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                setMenuOpen(false);
                setCbOpen(false);
                onOpenMultiplayer();
              }}
              className={`relative flex items-center justify-center gap-1 h-9 px-2 sm:h-10 sm:px-2.5 rounded-lg border text-xs font-semibold cursor-pointer shadow-md ${
                mpConnected
                  ? 'bg-emerald-950/92 hover:bg-emerald-900 border-emerald-400/70 text-emerald-200'
                  : 'bg-[#0e131b]/92 hover:bg-[#1a2230] border-white/15 text-slate-100'
              }`}
              aria-label="Çevrimiçi Konvoy"
              title="Çevrimiçi Konvoy — Oda Kur / Katıl"
            >
              <Users className={`w-4 h-4 shrink-0 ${mpConnected ? 'text-emerald-300' : 'text-amber-400'}`} />
              {mpConnected ? (
                <span className="font-mono-num text-[11px]">{onlineCount}</span>
              ) : (
                <span className="hidden md:inline text-[11px]">Online</span>
              )}
            </button>

            {onOpenPhone && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-phone-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMenuOpen(false);
                  onOpenPhone();
                }}
                className={`relative flex items-center justify-center h-9 w-9 sm:h-10 sm:w-10 rounded-lg border cursor-pointer shadow-md ${
                  hasIncomingCall
                    ? 'bg-emerald-900 border-emerald-400 text-emerald-100'
                    : 'bg-[#0e131b]/92 hover:bg-[#1a2230] border-white/15 text-slate-100'
                }`}
                aria-label="YolTelefon (T)"
                title="YolTelefon — Selfie, YolGram & Arama (T)"
              >
                <Phone className={`w-4 h-4 ${hasIncomingCall ? 'text-emerald-300' : 'text-pink-400'}`} />
                {hasIncomingCall ? (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-[#0b0f14]" />
                ) : socialBadgeCount > 0 ? (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-bold flex items-center justify-center border border-[#0b0f14]">
                    {socialBadgeCount > 9 ? '9+' : socialBadgeCount}
                  </span>
                ) : null}
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-menu-toggle"
              aria-expanded={menuOpen}
              aria-label="Menüyü Aç/Kapat"
              title="Tüm Özellikler"
              onClick={(e) => {
                e.currentTarget.blur();
                setCbOpen(false);
                setMenuOpen((prev) => !prev);
              }}
              className={`relative flex items-center justify-center gap-1.5 h-9 px-2.5 sm:h-10 sm:px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors shadow-md ${
                menuOpen
                  ? 'bg-amber-500 border-amber-300 text-[#0d1014]'
                  : 'bg-[#0e131b]/92 hover:bg-[#1a2230] border-white/15 text-slate-100'
              }`}
            >
              {menuOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <LayoutGrid className="w-4 h-4 text-amber-400" />
              )}
              <span className="hidden sm:inline">Menü</span>
              {!menuOpen && (mpConnected || musicPlaying) && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setMenuOpen(false);
                setCbOpen(false);
                onPause();
              }}
              className="flex items-center justify-center h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-[#0e131b]/92 hover:bg-[#1a2230] border border-white/15 text-slate-100 cursor-pointer transition-colors shadow-md"
              aria-label="Duraklat"
              title="Duraklat (P / Esc)"
            >
              <Pause className="w-4 h-4 text-slate-200" />
            </button>
          </div>

          {/* Collapsible CB Radio Drawer OR Feature Drawer */}
          {cbOpen && mpConnected && onSendCbRadio ? (
            <div
              className="pointer-events-auto mt-1.5 w-[256px] sm:w-[290px] p-2.5 rounded-xl border border-cyan-400/40 bg-[#0b121b]/96 shadow-2xl flex flex-col gap-2"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                  <Radio className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Telsiz · CB Kanal 19</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCbOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Telsizi Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div
                ref={cbScrollRef}
                className="h-32 overflow-y-auto space-y-1.5 pr-1 text-[11px]"
              >
                {mpChatMessages.length === 0 ? (
                  <div className="text-slate-500 text-center py-8">
                    Kanal sessiz... Telsizden anons geçebilirsin.
                  </div>
                ) : (
                  mpChatMessages.slice(-24).map((msg) => {
                    const isMine = selfMpId && msg.senderId === selfMpId;
                    return (
                      <div
                        key={msg.id}
                        className={`rounded px-2 py-1 leading-snug ${
                          msg.system
                            ? 'bg-amber-500/10 text-amber-200 border border-amber-400/20 text-[10px]'
                            : msg.channel === 'radio'
                            ? isMine
                              ? 'bg-cyan-500/20 border border-cyan-400/35 text-cyan-100'
                              : 'bg-slate-800/80 border border-cyan-500/25 text-slate-100'
                            : 'bg-white/5 text-slate-200'
                        }`}
                      >
                        {!msg.system && (
                          <span className="font-bold text-cyan-300 mr-1">
                            {msg.channel === 'radio' ? '📻 ' : ''}
                            {msg.senderName}:
                          </span>
                        )}
                        <span>{msg.text}</span>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex flex-wrap gap-1">
                {[
                  'İyi Yollar Kaptan 👋',
                  'Dikkat Radar Var! 🚓',
                  'Mola Verelim ☕',
                  'Konvoy Hazır 🚚',
                ].map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSendCbRadio(phrase);
                    }}
                    className="px-1.5 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/30 text-[10px] text-cyan-200 cursor-pointer"
                  >
                    {phrase}
                  </button>
                ))}
              </div>

              <form
                className="flex items-center gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = cbInput.trim();
                  if (!clean) return;
                  onSendCbRadio(clean);
                  setCbInput('');
                }}
              >
                <input
                  type="text"
                  value={cbInput}
                  maxLength={140}
                  onChange={(e) => setCbInput(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  onKeyUp={(e) => e.stopPropagation()}
                  placeholder="Telsiz mesajı yaz..."
                  className="flex-1 min-w-0 px-2 py-1.5 rounded bg-black/40 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  className="h-7 w-7 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Telsiz Gönder"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          ) : menuOpen ? (
            <div
              data-testid="hud-menu-drawer"
              className="pointer-events-auto mt-1.5 w-[248px] sm:w-[272px] p-2.5 rounded-xl border border-white/14 bg-[#0d131d]/96 shadow-2xl grid grid-cols-2 gap-1.5"
            >
              <button
                type="button"
                onClick={() => { setMenuOpen(false); onOpenMap(); }}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/8 text-left text-xs font-medium text-slate-100 cursor-pointer transition-colors"
                aria-label="Türkiye Haritası (M)"
              >
                <MapIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">Harita</span>
              </button>

              <button
                type="button"
                onClick={() => { setMenuOpen(false); onOpenJobs(); }}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/8 text-left text-xs font-medium text-slate-100 cursor-pointer transition-colors"
                aria-label="Sefer Pazarı"
              >
                <Package className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">Seferler</span>
              </button>

              <button
                type="button"
                onClick={() => { setMenuOpen(false); onOpenGarage(); }}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/8 text-left text-xs font-medium text-slate-100 cursor-pointer transition-colors"
                aria-label="Garaj ve Galeri"
              >
                <Warehouse className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">Garaj</span>
              </button>

              <button
                type="button"
                onClick={() => { setMenuOpen(false); onOpenSettings(); }}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/8 text-left text-xs font-medium text-slate-100 cursor-pointer transition-colors"
                aria-label="Direksiyon Ayarları"
              >
                <Sliders className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">Direksiyon</span>
              </button>

              <button
                type="button"
                onClick={() => { setMenuOpen(false); onOpenMultiplayer(); }}
                className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-left text-xs font-medium cursor-pointer transition-colors ${
                  mpConnected
                    ? 'bg-emerald-950/85 border-emerald-400/50 text-emerald-200 hover:bg-emerald-900/90'
                    : 'bg-white/5 hover:bg-white/12 border-white/8 text-slate-100'
                }`}
                aria-label="Konvoy Multiplayer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Users className={`w-4 h-4 shrink-0 ${mpConnected ? 'text-emerald-400' : 'text-amber-400'}`} />
                  <span className="truncate">Konvoy</span>
                </span>
                {mpConnected && <span className="font-mono text-[10px] shrink-0">{onlineCount}</span>}
              </button>

              <button
                type="button"
                onClick={() => { setMenuOpen(false); onOpenMusic(); }}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left text-xs font-medium cursor-pointer transition-colors ${
                  musicPlaying
                    ? 'bg-[#2b200a]/95 border-amber-400/80 text-amber-300'
                    : 'bg-white/5 hover:bg-white/12 border-white/8 text-slate-100'
                }`}
                aria-label="Kabin Radyo ve Müzik (N)"
              >
                <Music2 className={`w-4 h-4 shrink-0 ${musicPlaying ? 'text-amber-300' : 'text-slate-300'}`} />
                <span className="truncate">Müzik</span>
              </button>

              <button
                type="button"
                onClick={() => onCycleCamera()}
                className="flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/8 text-left text-xs font-medium text-slate-100 cursor-pointer transition-colors"
                aria-label="Kamera Değiştir"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Camera className="w-4 h-4 text-sky-300 shrink-0" />
                  <span className="truncate">{CAMERA_LABELS[hud.cameraMode]}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => onCycleWeather?.()}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/8 text-left text-xs font-medium text-slate-100 cursor-pointer transition-colors"
                aria-label="Hava Durumu Değiştir"
              >
                {hud.weather === 'storm' ? (
                  <CloudLightning className="w-4 h-4 text-amber-300 shrink-0" />
                ) : hud.weather === 'rain' ? (
                  <CloudRain className="w-4 h-4 text-sky-300 shrink-0" />
                ) : hud.weather === 'fog' ? (
                  <CloudFog className="w-4 h-4 text-slate-300 shrink-0" />
                ) : hud.weather === 'cloudy' ? (
                  <Cloud className="w-4 h-4 text-slate-200 shrink-0" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-300 shrink-0" />
                )}
                <span className="truncate">{WEATHER_LABELS[hud.weather]}</span>
              </button>

              {onToggleTraffic && (
                <button
                  type="button"
                  onClick={() => onToggleTraffic()}
                  className={`col-span-2 flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    hud.trafficEnabled !== false
                      ? 'bg-emerald-950/85 border-emerald-400/60 text-emerald-200 hover:bg-emerald-900/90'
                      : 'bg-rose-950/80 border-rose-400/50 text-rose-200 hover:bg-rose-900/80'
                  }`}
                  aria-label="Trafik Sistemi Aç/Kapat"
                >
                  <span className="flex items-center gap-2">
                    <Car className="w-4 h-4 shrink-0" />
                    <span>Trafik Sistemi</span>
                  </span>
                  <span className="font-mono-num text-[11px] uppercase">
                    {hud.trafficEnabled !== false ? 'Açık' : 'Kapalı'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleTouch()}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left text-xs font-medium cursor-pointer transition-colors ${
                  touchEnabled
                    ? 'bg-amber-500/90 border-amber-300 text-slate-950 font-semibold'
                    : 'bg-white/5 hover:bg-white/12 border-white/8 text-slate-200'
                }`}
                aria-label="Dokunmatik Kontroller"
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span className="truncate">Dokunmatik</span>
              </button>

              <button
                type="button"
                onClick={() => { setMenuOpen(false); onCapturePhoto?.(); }}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/8 text-left text-xs font-medium text-slate-100 cursor-pointer transition-colors"
                aria-label="Ekran Görüntüsü Kaydet"
              >
                <ImageIcon className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate">Fotoğraf</span>
              </button>

              {onToggleOnFoot && (
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); onToggleOnFoot(); }}
                  className={`col-span-2 flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    hud.onFoot
                      ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200 hover:bg-emerald-900'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25'
                  }`}
                  aria-label={hud.onFoot ? 'Tıra Bin (E)' : 'Tırdan İn (E)'}
                >
                  <Footprints className="w-4 h-4 shrink-0" />
                  <span>{hud.onFoot ? 'Tıra Bin (E)' : 'Tırdan İn ve Gez (E)'}</span>
                </button>
              )}

              {onOpenCharacter && (
                <button
                  type="button"
                  data-testid="hud-menu-character"
                  onClick={() => { setMenuOpen(false); onOpenCharacter(); }}
                  className="col-span-2 flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg border border-sky-400/35 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-xs font-semibold cursor-pointer transition-colors"
                  aria-label="Şoför Özelleştirme"
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span>Karakter / Şoför Özelleştir</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleMute()}
                className="col-span-2 flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/8 text-xs font-medium text-slate-100 cursor-pointer transition-colors"
                aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
              >
                {muted ? (
                  <>
                    <VolumeX className="w-4 h-4 text-rose-400" />
                    <span>Ses Kapalı (Aç)</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                    <span>Ses Açık (Kapat)</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            /* Digital Truck Instrument Cluster (top-right directly under controls, leaving bottom clean for pedals) */
            <div
              className="mt-1.5 rounded-lg border border-white/12 px-2.5 py-1.5 sm:px-3 sm:py-2 w-[212px] sm:w-[244px]"
              style={{ backgroundColor: 'rgba(12, 16, 23, 0.88)' }}
            >
              {/* Indicator lamps & quick switches row */}
              <div className="flex items-center justify-between mb-1 sm:mb-1.5">
                <div className="flex items-center gap-1">
                  <ChevronLeft
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                      (hud.leftSignal || hud.hazards) && blinkVisible ? 'text-emerald-400' : 'text-slate-700'
                    }`}
                  />
                  <Sun className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${hud.headlights ? 'text-amber-300' : 'text-slate-700'}`} />
                  <span
                    className={`text-[10px] font-bold px-0.5 rounded ${
                      hud.handbrake ? 'text-rose-400' : 'text-slate-700'
                    }`}
                  >
                    P
                  </span>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleWipers?.();
                    }}
                    title="Silecekler (V)"
                    className={`pointer-events-auto flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-mono-num cursor-pointer transition-colors ${
                      hud.wipersOn ? 'bg-cyan-500/25 text-cyan-300' : 'text-slate-600 hover:text-slate-300'
                    }`}
                  >
                    <CloudRain className="w-3 h-3" />
                    <span>V</span>
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleBeacons?.();
                    }}
                    title="Tepe Lambası (O)"
                    className={`pointer-events-auto flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-mono-num cursor-pointer transition-colors ${
                      hud.beaconsOn ? 'bg-amber-500/25 text-amber-300' : 'text-slate-600 hover:text-slate-300'
                    }`}
                  >
                    <Siren className="w-3 h-3" />
                    <span>O</span>
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleRetarder?.();
                    }}
                    title="Motor Freni / Retarder (B)"
                    className={`pointer-events-auto px-1 py-0.5 rounded text-[9px] font-mono-num font-bold cursor-pointer transition-colors ${
                      hud.retarderOn ? 'bg-rose-500/25 text-rose-300' : 'text-slate-600 hover:text-slate-300'
                    }`}
                  >
                    RET
                  </button>
                  {onCycleSuspension && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onCycleSuspension();
                      }}
                      title={`Havalı Süspansiyon Yüksekliği (U) · ${
                        hud.suspensionHeight === 'low'
                          ? 'Alçak'
                          : hud.suspensionHeight === 'high'
                          ? 'Yüksek'
                          : 'Normal'
                      } (${hud.suspensionTravelCm ?? 0} cm)`}
                      className={`pointer-events-auto px-1 py-0.5 rounded text-[9px] font-mono-num font-bold cursor-pointer transition-colors ${
                        hud.suspensionHeight === 'low'
                          ? 'bg-sky-500/25 text-sky-300'
                          : hud.suspensionHeight === 'high'
                          ? 'bg-amber-500/25 text-amber-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {hud.suspensionHeight === 'low'
                        ? 'ALC'
                        : hud.suspensionHeight === 'high'
                        ? 'YÜK'
                        : 'SÜS'}
                    </button>
                  )}
                  {hud.cruiseControl && (
                    <span className="text-[10px] font-mono-num font-bold text-cyan-400">
                      CC {hud.cruiseTargetKmh}
                    </span>
                  )}
                  <ChevronRight
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                      (hud.rightSignal || hud.hazards) && blinkVisible ? 'text-emerald-400' : 'text-slate-700'
                    }`}
                  />
                </div>
                <span className="text-[9px] sm:text-[10px] tracking-wide text-slate-400">
                  {hud.activeSource === 'wheel' ? 'Direksiyon' : touchEnabled ? 'Dokunmatik' : 'Klavye'}
                </span>
              </div>

              {/* Speed & Gear hero readout */}
              <div className="flex items-baseline justify-between">
                <div className="flex items-baseline gap-1">
                  <span
                    data-testid="hud-speed"
                    className={`font-display font-bold text-3xl sm:text-4xl leading-none tabular-nums ${
                      speedOver ? 'text-rose-400' : 'text-slate-50'
                    }`}
                  >
                    {hud.speedKmh}
                  </span>
                  <span className="text-[11px] sm:text-xs text-slate-400 font-medium">km/s</span>
                </div>

                <div className="flex flex-col items-end gap-0.5 sm:gap-1">
                  <div className="flex items-center gap-1">
                    {onShiftDown && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="hud-shift-down"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onShiftDown();
                        }}
                        title="Vites Düşür (Ctrl / [)"
                        aria-label="Vites Düşür"
                        className="pointer-events-auto w-6 h-6 rounded bg-white/10 hover:bg-amber-500/30 border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                    )}
                    <div
                      className="font-mono-num text-xl sm:text-2xl font-bold text-amber-400 leading-none min-w-[32px] sm:min-w-[36px] text-center"
                      data-testid="hud-gear"
                    >
                      {hud.gearLabel}
                    </div>
                    {onShiftUp && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="hud-shift-up"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onShiftUp();
                        }}
                        title="Vites Yükselt (Shift / ])"
                        aria-label="Vites Yükselt"
                        className="pointer-events-auto w-6 h-6 rounded bg-white/10 hover:bg-amber-500/30 border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="hud-trans-mode"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleTransmission?.();
                      }}
                      title="Şanzıman Modu Değiştir (OTO / SEQ / H-Vites)"
                      className="pointer-events-auto px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold border border-white/15 bg-white/5 hover:bg-amber-500/20 text-amber-300 cursor-pointer transition-colors"
                    >
                      {hud.transmission === 'h-shifter'
                        ? 'H'
                        : hud.transmission === 'sequential'
                        ? 'SEQ'
                        : 'OTO'}
                    </button>
                    {hud.transmission && hud.transmission !== 'automatic' && onToggleRange && (
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onToggleRange();
                        }}
                        title="Alt/Üst Vites Grubu Değiştir (X)"
                        className={`pointer-events-auto px-1.5 py-0.5 rounded text-[9px] font-mono-num font-bold border cursor-pointer transition-colors ${
                          hud.rangeHigh
                            ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                            : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {hud.rangeHigh ? '7-12' : '1-6'}
                      </button>
                    )}
                    <span className="text-[9px] sm:text-[10px] text-slate-400 font-mono-num">
                      {hud.rpm} d/d
                    </span>
                  </div>
                </div>
              </div>

              {/* RPM Bar */}
              <div className="mt-1.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full ${
                    rpmPct > 84 ? 'bg-rose-500' : rpmPct > 65 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${rpmPct}%` }}
                />
              </div>

              {/* Fuel, Dirt, Damage & Steering mini readouts */}
              <div className="mt-1.5 grid grid-cols-4 gap-1.5 sm:gap-2 text-[9px] sm:text-[10px]">
                <div>
                  <div className="flex justify-between gap-0.5 text-slate-400 mb-0.5">
                    <span className="truncate">Yakıt</span>
                    <span className="font-mono-num text-slate-200 shrink-0">{hud.fuelPercent}%</span>
                  </div>
                  <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${hud.fuelPercent < 20 ? 'bg-rose-500' : 'bg-amber-400'}`}
                      style={{ width: `${hud.fuelPercent}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between gap-0.5 text-slate-400 mb-0.5">
                    <span className="truncate">Kir</span>
                    <span className="font-mono-num text-slate-200 shrink-0">{hud.dirtPercent}%</span>
                  </div>
                  <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${hud.dirtPercent > 60 ? 'bg-orange-400' : hud.dirtPercent > 25 ? 'bg-yellow-600' : 'bg-cyan-400'}`}
                      style={{ width: `${hud.dirtPercent}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between gap-0.5 text-slate-400 mb-0.5">
                    <span className="truncate">Hasar</span>
                    <span className="font-mono-num text-slate-200 shrink-0">{hud.damagePercent}%</span>
                  </div>
                  <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${hud.damagePercent > 35 ? 'bg-rose-500' : 'bg-slate-300'}`}
                      style={{ width: `${hud.damagePercent}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between gap-0.5 text-slate-400 mb-0.5">
                    <span className="truncate">Açı</span>
                    <span className="font-mono-num text-slate-200 shrink-0">
                      {Math.round(hud.steerAngle * Math.min(62, wheelRotationDeg * 0.175))}°
                    </span>
                  </div>
                  <div className="h-1 bg-white/10 rounded-full relative overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 w-2 bg-amber-400 rounded-full -translate-x-1/2"
                      style={{ left: `${50 + hud.steerAngle * 45}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Transient Station / Delivery / Warning / Character action banner directly below dashboard/drawer */}
          {hud.boardingAvailable ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onBoardPassengers?.();
              }}
              className="pointer-events-auto mt-1.5 flex items-center gap-2 px-3 py-1.5 rounded-md border font-display font-semibold text-xs tracking-wide bg-blue-950/95 hover:bg-blue-900 border-blue-400/70 text-blue-100 cursor-pointer shadow-lg animate-pulse"
            >
              <Users className="w-3.5 h-3.5 text-blue-300 shrink-0" />
              <span>Yolcuları Otobüse Al ({hud.passengerCount}/{hud.maxPassengers}) [P]</span>
            </button>
          ) : hud.activeJob?.inDeliveryZone ? (
            <div className="mt-1.5 px-3 py-1.5 rounded-md border font-display font-semibold text-xs sm:text-sm tracking-wide bg-emerald-950/95 border-emerald-400/60 text-emerald-200">
              Teslimat Alanındasınız — Yavaşlayın ve Durun
            </div>
          ) : hud.nearStation ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onStationAction?.();
              }}
              className={`pointer-events-auto mt-1.5 flex items-center gap-2 px-3 py-1.5 rounded-md border font-display font-semibold text-xs tracking-wide cursor-pointer transition-colors shadow-lg ${
                hud.nearStation.kind === 'fuel'
                  ? 'bg-amber-950/95 hover:bg-amber-900 border-amber-400/70 text-amber-100'
                  : 'bg-cyan-950/95 hover:bg-cyan-900 border-cyan-400/70 text-cyan-100'
              }`}
            >
              {hud.nearStation.kind === 'fuel' ? (
                <Fuel className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              ) : (
                <Droplets className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              )}
              <span>
                {hud.nearStation.kind === 'fuel'
                  ? hud.nearStation.cost > 0
                    ? `${hud.nearStation.name} · Benzin ${formatMoneyTRY(hud.nearStation.cost)} (G)`
                    : `${hud.nearStation.name} · Depo Dolu`
                  : hud.nearStation.cost > 0
                  ? `${hud.nearStation.name} · Yıka ${formatMoneyTRY(hud.nearStation.cost)} (Y)`
                  : `${hud.nearStation.name} · Araç Temiz`}
              </span>
            </button>
          ) : hud.onFoot && onOpenCharacter ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCharacter();
              }}
              aria-label="Şoför Özelleştirme"
              className="pointer-events-auto mt-1.5 flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-amber-400/55 bg-[#0e141e]/95 hover:bg-amber-950/90 text-amber-200 font-display font-semibold text-xs cursor-pointer shadow-lg"
            >
              <User className="w-3.5 h-3.5 text-amber-300" />
              <span>Karakter</span>
            </button>
          ) : hud.jackknifeWarning || hud.offRoadWarning ? (
            <div className="mt-1.5 px-3 py-1.5 rounded-md border font-display font-semibold text-xs tracking-wide bg-amber-950/95 border-amber-400/60 text-amber-200">
              {hud.jackknifeWarning
                ? 'Dorse Açısı Riskli — Direksiyonu Düzeltin'
                : 'Asfalt Dışı — Hızınız Düşüyor'}
            </div>
          ) : null}

          {/* Cargo Forklift Loading Progress */}
          {hud.loadingProgress !== null && hud.loadingProgress !== undefined && (
            <div className="mt-1.5 w-[212px] sm:w-[244px] px-2.5 py-1.5 rounded-md border border-amber-400/60 bg-[#1a1408]/95 text-amber-200 text-xs shadow-lg">
              <div className="flex items-center justify-between font-semibold mb-1">
                <span className="flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-amber-400" />
                  <span>Yük Yükleniyor...</span>
                </span>
                <span className="font-mono-num">{hud.loadingProgress}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{ width: `${hud.loadingProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Police Speed Radar Alert */}
          {hud.policeRadarAlert?.active && (
            <div
              className={`mt-1.5 px-3 py-1.5 rounded-md border font-display font-semibold text-xs tracking-wide flex items-center gap-2 shadow-lg ${
                hud.policeRadarAlert.finedRecently ||
                hud.speedKmh > hud.policeRadarAlert.speedLimitKmh + 10
                  ? 'bg-rose-950/95 border-rose-400/80 text-rose-100 animate-pulse'
                  : 'bg-sky-950/95 border-sky-400/65 text-sky-100'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-rose-400" />
              <span>
                POLİS RADAR · {hud.policeRadarAlert.speedLimitKmh} km/s · {hud.policeRadarAlert.distanceM}m
              </span>
            </div>
          )}

          {/* Traffic Signal Ahead Indicator */}
          {hud.trafficLightAhead && (
            <div className="mt-1.5 px-3 py-1.5 rounded-md border border-white/15 bg-[#0e141f]/95 text-slate-100 font-display font-semibold text-xs flex items-center gap-2 shadow-lg">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  hud.trafficLightAhead.state === 'red'
                    ? 'bg-rose-500 shadow-[0_0_8px_#f43f5e]'
                    : hud.trafficLightAhead.state === 'yellow'
                    ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                    : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                }`}
              />
              <span>
                {hud.trafficLightAhead.state === 'red'
                  ? `Kırmızı Işık · Dur (${hud.trafficLightAhead.distanceM}m)`
                  : hud.trafficLightAhead.state === 'yellow'
                  ? `Sarı Işık · Dikkat (${hud.trafficLightAhead.distanceM}m)`
                  : `Yeşil Işık · Geç (${hud.trafficLightAhead.distanceM}m)`}
              </span>
            </div>
          )}

          {/* HGS Toll Plaza Ahead Indicator */}
          {hud.tollPlazaAhead && (
            <div
              className={`mt-1.5 px-3 py-1.5 rounded-md border font-display font-semibold text-xs flex items-center gap-2 shadow-lg ${
                hud.tollPlazaAhead.paidRecently
                  ? 'bg-emerald-950/95 border-emerald-400/70 text-emerald-200'
                  : 'bg-amber-950/95 border-amber-400/65 text-amber-100'
              }`}
            >
              <span>
                {hud.tollPlazaAhead.paidRecently
                  ? '✓ HGS Geçişi Ödendi'
                  : `🛃 HGS Gişe · ${formatMoneyTRY(hud.tollPlazaAhead.feeTry)} (${hud.tollPlazaAhead.distanceM}m)`}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

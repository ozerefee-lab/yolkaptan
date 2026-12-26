import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  Droplets,
  Footprints,
  Fuel,
  Image as ImageIcon,
  LayoutGrid,
  Map as MapIcon,
  Minus,
  Music2,
  Package,
  Pause,
  Phone,
  Plus,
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
import type { HudSnapshot, RemotePlayerState, WeatherType } from '../game/types';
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
  activeDestinationId?: string;
  remotePlayers?: RemotePlayerState[];
  wheelRotationDeg?: number;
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

export function DrivingHud({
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
  activeDestinationId,
  remotePlayers = [],
  wheelRotationDeg = 900,
}: DrivingHudProps) {
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Close side feature menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [menuOpen]);

  // Draw crisp live Turkey GPS minimap with all 9 branching highways + Dijkstra route
  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#0c121b';
    ctx.fillRect(0, 0, w, h);

    const worldW = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
    const worldH = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
    const pad = 16;
    const scale = Math.min((w - pad * 2) / worldW, (h - pad * 2) / worldH);
    const centerWX = (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) * 0.5;
    const centerWZ = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) * 0.5;
    const toX = (wx: number) => w * 0.5 + (wx - centerWX) * scale;
    const toY = (wz: number) => h * 0.5 + (wz - centerWZ) * scale;

    // Subtle map grid
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let gx = 30; gx < w; gx += 35) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 25; gy < h; gy += 30) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    const activeRouteSegIds = new Set<string>();
    if (activeDestinationId && hud.activeJob?.originId) {
      const route = findRouteBetweenCities(hud.activeJob.originId, activeDestinationId);
      route.segmentIds.forEach((id) => activeRouteSegIds.add(id));
    }

    // Draw all 9 branching inter-province highway corridors
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const seg of ROAD_SEGMENTS) {
      const isRoute = activeRouteSegIds.has(seg.id);
      ctx.strokeStyle = isRoute ? 'rgba(16,185,129,0.92)' : '#475569';
      ctx.lineWidth = isRoute ? 3.8 : 2.6;
      ctx.beginPath();
      seg.samples.forEach((s, i) => {
        const mx = toX(s.x);
        const my = toY(s.z);
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.stroke();
    }

    // Fuel stations (amber diamond)
    for (const fs of FUEL_STATIONS) {
      const fx = toX(fs.pos.x);
      const fy = toY(fs.pos.z);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(fx, fy - 2.6);
      ctx.lineTo(fx + 2.6, fy);
      ctx.lineTo(fx, fy + 2.6);
      ctx.lineTo(fx - 2.6, fy);
      ctx.closePath();
      ctx.fill();
    }

    // Wash stations (cyan circle)
    for (const ws of WASH_STATIONS) {
      const wx = toX(ws.pos.x);
      const wy = toY(ws.pos.z);
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(wx, wy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Province nodes + compact labels
    ctx.font = '600 8px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const city of CITY_HUBS) {
      const mx = toX(city.x);
      const my = toY(city.z);
      const isDest = activeDestinationId === city.id;

      ctx.fillStyle = isDest ? '#10b981' : city.accentColor;
      ctx.beginPath();
      ctx.arc(mx, my, isDest ? 4.4 : 2.9, 0, Math.PI * 2);
      ctx.fill();

      if (isDest) {
        ctx.strokeStyle = 'rgba(16,185,129,0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx, my, 7.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = isDest ? '#a7f3d0' : 'rgba(226,232,240,0.85)';
      ctx.fillText(city.plateCode, mx, my - 5.5);
    }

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
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter Row */}
      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Location, Balance & Truck Name */}
        <div
          className="px-3 py-2 sm:px-4 sm:py-2.5 rounded-lg border border-white/10 text-xs sm:text-sm"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.88)' }}
        >
          <div className="flex items-center gap-3">
            <span className="font-mono-num text-amber-400 font-bold text-base">
              {formatMoneyTRY(money)}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-200 font-medium text-xs sm:text-sm whitespace-nowrap">
              {hud.nearestCityName}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
            <span>{activeTruckName}</span>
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
        </div>

        {/* Top-Center Transient Warning or Station Action */}
        {hud.activeJob?.inDeliveryZone ? (
          <div className="px-4 py-2 rounded-md border font-display font-semibold text-sm tracking-wide bg-emerald-950/95 border-emerald-400/60 text-emerald-200">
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
            className={`pointer-events-auto flex items-center gap-2 px-4 py-2 rounded-md border font-display font-semibold text-sm tracking-wide cursor-pointer transition-colors shadow-lg ${
              hud.nearStation.kind === 'fuel'
                ? 'bg-amber-950/95 hover:bg-amber-900 border-amber-400/70 text-amber-100'
                : 'bg-cyan-950/95 hover:bg-cyan-900 border-cyan-400/70 text-cyan-100'
            }`}
          >
            {hud.nearStation.kind === 'fuel' ? (
              <Fuel className="w-4 h-4 text-amber-300 shrink-0" />
            ) : (
              <Droplets className="w-4 h-4 text-cyan-300 shrink-0" />
            )}
            <span>
              {hud.nearStation.kind === 'fuel'
                ? hud.nearStation.cost > 0
                  ? `${hud.nearStation.name} · Benzin Doldur ${formatMoneyTRY(hud.nearStation.cost)} (G)`
                  : `${hud.nearStation.name} · Depo Dolu`
                : hud.nearStation.cost > 0
                ? `${hud.nearStation.name} · Tırı Yıka ${formatMoneyTRY(hud.nearStation.cost)} (Y)`
                : `${hud.nearStation.name} · Araç Temiz`}
            </span>
          </button>
        ) : hud.onFoot ? (
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-onfoot-banner"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleOnFoot?.();
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-md border font-display font-semibold text-sm tracking-wide cursor-pointer transition-colors shadow-lg ${
                hud.nearTruckToBoard
                  ? 'bg-emerald-950/95 hover:bg-emerald-900 border-emerald-400/75 text-emerald-100'
                  : 'bg-slate-900/92 border-white/20 text-slate-200'
              }`}
            >
              <Footprints className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                {hud.nearTruckToBoard
                  ? 'Tıra Bin (E)'
                  : 'Yürüyüş Modu'}
              </span>
            </button>
            {onOpenCharacter && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCharacter();
                }}
                aria-label="Şoför Özelleştirme"
                className="flex items-center gap-1.5 px-3 py-2 rounded-md border border-amber-400/55 bg-[#0e141e]/95 hover:bg-amber-950/90 text-amber-200 font-display font-semibold text-xs cursor-pointer shadow-lg"
              >
                <User className="w-3.5 h-3.5 text-amber-300" />
                <span>Karakter</span>
              </button>
            )}
          </div>
        ) : hud.speedKmh === 0 && onToggleOnFoot ? (
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-exit-truck-pill"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleOnFoot();
            }}
            className="pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-md border border-amber-400/50 bg-[#0e141e]/90 hover:bg-amber-950/90 text-amber-200 font-display font-semibold text-xs tracking-wide cursor-pointer transition-colors shadow-md"
          >
            <Footprints className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>Tırdan İn ve Gez (E)</span>
          </button>
        ) : (hud.jackknifeWarning || hud.offRoadWarning) ? (
          <div className="px-4 py-2 rounded-md border font-display font-semibold text-sm tracking-wide bg-amber-950/95 border-amber-400/60 text-amber-200">
            {hud.jackknifeWarning
              ? 'Dorse Açısı Riskli — Direksiyonu Düzeltin'
              : 'Asfalt Dışı — Hızınız Düşüyor'}
          </div>
        ) : null}

        {/* Top-Right: Ultra-clean compact corner cluster + collapsible side drawer */}
        <div ref={menuContainerRef} className="relative flex flex-col items-end pointer-events-auto">
          <div className="flex items-center gap-1.5">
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
                className={`relative flex items-center justify-center h-9 w-9 sm:h-10 sm:w-10 rounded-lg border cursor-pointer transition-colors shadow-md backdrop-blur-sm ${
                  hasIncomingCall
                    ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200 animate-pulse'
                    : 'bg-[#0e131b]/88 hover:bg-[#1a2230] border-white/14 text-slate-100'
                }`}
                aria-label="YolTelefon (T)"
                title="YolTelefon — Selfie, YolGram & Arama (T)"
              >
                <Phone className={`w-4 h-4 ${hasIncomingCall ? 'text-emerald-300' : 'text-pink-400'}`} />
                {hasIncomingCall && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-[#0b0f14]" />
                )}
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
                setMenuOpen((prev) => !prev);
              }}
              className={`relative flex items-center justify-center gap-1.5 h-9 px-2.5 sm:h-10 sm:px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors shadow-md backdrop-blur-sm ${
                menuOpen
                  ? 'bg-amber-500 border-amber-300 text-[#0d1014]'
                  : 'bg-[#0e131b]/88 hover:bg-[#1a2230] border-white/14 text-slate-100'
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
                onPause();
              }}
              className="flex items-center justify-center h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-[#0e131b]/88 hover:bg-[#1a2230] border border-white/14 text-slate-100 cursor-pointer transition-colors shadow-md backdrop-blur-sm"
              aria-label="Duraklat"
              title="Duraklat (P / Esc)"
            >
              <Pause className="w-4 h-4 text-slate-200" />
            </button>
          </div>

          {/* Collapsible Feature Drawer */}
          {menuOpen && (
            <div
              data-testid="hud-menu-drawer"
              className="mt-2 w-[248px] sm:w-[272px] p-2.5 rounded-xl border border-white/14 bg-[#0d131d]/95 backdrop-blur-md shadow-2xl grid grid-cols-2 gap-1.5"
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
          )}
        </div>
      </div>

      {/* Bottom Perimeter Row */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: GPS Minimap + Active Job Info */}
        <div
          className="rounded-lg border border-white/12 overflow-hidden flex flex-col w-[188px] sm:w-[210px]"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.90)' }}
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
              className="w-full h-[120px] sm:h-[138px] block"
            />
            <div className="absolute top-2 left-2 flex items-center gap-1 text-[10px] font-medium text-slate-300 bg-black/65 group-hover:bg-amber-500 group-hover:text-[#0d1014] px-1.5 py-0.5 rounded transition-colors">
              <Compass className="w-3 h-3" />
              <span>GPS · M</span>
            </div>
            <div className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-white text-slate-900 border-2 border-red-600 flex items-center justify-center font-mono-num text-[11px] font-bold">
              {hud.speedLimitKmh}
            </div>
          </button>

          <div className="px-3 py-2 border-t border-white/10 text-xs">
            {hud.activeJob ? (
              <div>
                <div className="flex items-center justify-between text-emerald-400 font-semibold">
                  <span className="truncate">{hud.activeJob.destinationName}</span>
                  <span className="font-mono-num shrink-0 ml-2">{hud.activeJob.distanceRemainingM}m</span>
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {hud.activeJob.cargoName} · {formatMoneyTRY(hud.activeJob.reward)}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between text-slate-400">
                <span>Serbest Sürüş</span>
                <button
                  type="button"
                  onClick={onOpenJobs}
                  className="pointer-events-auto text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                >
                  Yük Al
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom-Right: Digital Truck Instrument Cluster */}
        <div
          className="rounded-lg border border-white/12 px-4 py-3 w-[250px] sm:w-[278px]"
          style={{ backgroundColor: 'rgba(12, 16, 23, 0.90)' }}
        >
          {/* Indicator lamps & quick switches row */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <ChevronLeft
                className={`w-4 h-4 ${
                  (hud.leftSignal || hud.hazards) && blinkVisible ? 'text-emerald-400' : 'text-slate-700'
                }`}
              />
              <Sun className={`w-3.5 h-3.5 ${hud.headlights ? 'text-amber-300' : 'text-slate-700'}`} />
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
              {hud.cruiseControl && (
                <span className="text-[10px] font-mono-num font-bold text-cyan-400">
                  CC {hud.cruiseTargetKmh}
                </span>
              )}
              <ChevronRight
                className={`w-4 h-4 ${
                  (hud.rightSignal || hud.hazards) && blinkVisible ? 'text-emerald-400' : 'text-slate-700'
                }`}
              />
            </div>
            <span className="text-[10px] tracking-wide text-slate-400">
              {hud.activeSource === 'wheel' ? 'Direksiyon' : touchEnabled ? 'Dokunmatik' : 'Klavye'}
            </span>
          </div>

          {/* Speed & Gear hero readout */}
          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-1.5">
              <span
                data-testid="hud-speed"
                className={`font-display font-bold text-5xl leading-none tabular-nums ${
                  speedOver ? 'text-rose-400' : 'text-slate-50'
                }`}
              >
                {hud.speedKmh}
              </span>
              <span className="text-xs text-slate-400 font-medium">km/s</span>
            </div>

            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5">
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
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                )}
                <div className="font-mono-num text-2xl font-bold text-amber-400 leading-none min-w-[38px] text-center" data-testid="hud-gear">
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
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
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
                <span className="text-[10px] text-slate-400 font-mono-num">
                  {hud.rpm} d/d
                </span>
              </div>
            </div>
          </div>

          {/* RPM Bar */}
          <div className="mt-2.5 h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                rpmPct > 84 ? 'bg-rose-500' : rpmPct > 65 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${rpmPct}%` }}
            />
          </div>

          {/* Fuel, Dirt, Damage & Steering mini readouts */}
          <div className="mt-2.5 grid grid-cols-4 gap-2 text-[9px] sm:text-[10px]">
            <div>
              <div className="flex justify-between gap-1 text-slate-400 mb-0.5">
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
              <div className="flex justify-between gap-1 text-slate-400 mb-0.5">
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
              <div className="flex justify-between gap-1 text-slate-400 mb-0.5">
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
              <div className="flex justify-between gap-1 text-slate-400 mb-0.5">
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
      </div>
    </div>
  );
}

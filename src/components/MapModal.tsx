import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Droplets,
  Fuel,
  Layers,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  WifiOff,
  X,
} from 'lucide-react';
import type { HudSnapshot, RemotePlayerState } from '../game/types';
import {
  CITY_HUBS,
  findRouteBetweenCities,
  FUEL_STATIONS,
  getCityById,
  MAP_REF_LAT,
  MAP_REF_LON,
  ROAD_SEGMENTS,
  WASH_STATIONS,
  worldToLatLon,
} from '../game/world';

interface MapModalProps {
  hud: HudSnapshot;
  activeDestinationId?: string;
  remotePlayers: RemotePlayerState[];
  onFastTravel: (cityId: string) => void;
  onClose: () => void;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 6;
const MAX_ZOOM = 9;

type TileStyle = 'dark' | 'satellite' | 'osm';

const TILE_PROVIDERS: Record<TileStyle, { label: string; url: (z: number, x: number, y: number) => string; bg: string; attr: string }> = {
  dark: {
    label: 'Koyu',
    url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${z}/${y}/${x}`,
    bg: '#10151d',
    attr: '© Esri · World Dark Gray Canvas',
  },
  satellite: {
    label: 'Uydu',
    url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
    bg: '#0d1a26',
    attr: '© Esri · World Imagery (Uydu)',
  },
  osm: {
    label: 'OSM',
    url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
    bg: '#16202a',
    attr: '© OpenStreetMap contributors',
  },
};

function latLonToWorldPixel(lat: number, lon: number, zoom: number): { px: number; py: number } {
  const n = Math.pow(2, zoom);
  const px = ((lon + 180) / 360) * n * TILE_SIZE;
  const latRad = (lat * Math.PI) / 180;
  const py =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n * TILE_SIZE;
  return { px, py };
}

function worldPixelToLatLon(px: number, py: number, zoom: number): { lat: number; lon: number } {
  const n = Math.pow(2, zoom);
  const lon = (px / (n * TILE_SIZE)) * 360 - 180;
  const mercN = Math.PI * (1 - (2 * py) / (n * TILE_SIZE));
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(mercN));
  return { lat, lon };
}

export function MapModal({
  hud,
  activeDestinationId,
  remotePlayers,
  onFastTravel,
  onClose,
}: MapModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 960, h: 540 });
  const [zoom, setZoom] = useState(7);
  const [center, setCenter] = useState({ lat: MAP_REF_LAT + 0.15, lon: MAP_REF_LON + 0.05 });
  const [tileStyle, setTileStyle] = useState<TileStyle>('dark');
  const [selectedCityId, setSelectedCityId] = useState<string>(
    activeDestinationId ?? 'istanbul'
  );
  const [failedTiles, setFailedTiles] = useState(0);
  const [loadedTiles, setLoadedTiles] = useState(0);

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; startPx: number; startPy: number }>({
    active: false,
    startX: 0,
    startY: 0,
    startPx: 0,
    startPy: 0,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      setSize({
        w: Math.max(320, el.clientWidth),
        h: Math.max(260, el.clientHeight),
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const centerPx = useMemo(
    () => latLonToWorldPixel(center.lat, center.lon, zoom),
    [center.lat, center.lon, zoom]
  );

  const projectLatLon = useCallback(
    (lat: number, lon: number) => {
      const p = latLonToWorldPixel(lat, lon, zoom);
      return {
        x: size.w / 2 + (p.px - centerPx.px),
        y: size.h / 2 + (p.py - centerPx.py),
      };
    },
    [centerPx.px, centerPx.py, size.h, size.w, zoom]
  );

  const projectWorld = useCallback(
    (wx: number, wz: number) => {
      const ll = worldToLatLon(wx, wz);
      return projectLatLon(ll.lat, ll.lon);
    },
    [projectLatLon]
  );

  const playerLatLon = useMemo(
    () => worldToLatLon(hud.truckX, hud.truckZ),
    [hud.truckX, hud.truckZ]
  );

  const activeRouteSegs = useMemo(() => {
    if (!activeDestinationId || !hud.activeJob?.originId) return new Set<string>();
    const route = findRouteBetweenCities(hud.activeJob.originId, activeDestinationId);
    return new Set(route.segmentIds);
  }, [activeDestinationId, hud.activeJob?.originId]);

  // Compute visible slippy map tiles
  const tiles = useMemo(() => {
    const maxIndex = Math.pow(2, zoom);
    const minTileX = Math.floor((centerPx.px - size.w / 2) / TILE_SIZE);
    const maxTileX = Math.floor((centerPx.px + size.w / 2) / TILE_SIZE);
    const minTileY = Math.floor((centerPx.py - size.h / 2) / TILE_SIZE);
    const maxTileY = Math.floor((centerPx.py + size.h / 2) / TILE_SIZE);

    const out: Array<{ key: string; url: string; left: number; top: number }> = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        if (ty < 0 || ty >= maxIndex) continue;
        const wrappedX = ((tx % maxIndex) + maxIndex) % maxIndex;
        out.push({
          key: `${tileStyle}-${zoom}-${wrappedX}-${ty}`,
          url: TILE_PROVIDERS[tileStyle].url(zoom, wrappedX, ty),
          left: Math.round(size.w / 2 + tx * TILE_SIZE - centerPx.px),
          top: Math.round(size.h / 2 + ty * TILE_SIZE - centerPx.py),
        });
      }
    }
    return out;
  }, [centerPx.px, centerPx.py, size.h, size.w, tileStyle, zoom]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startPx: centerPx.px,
      startPy: centerPx.py,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const next = worldPixelToLatLon(dragRef.current.startPx - dx, dragRef.current.startPy - dy, zoom);
    setCenter({
      lat: Math.max(35.5, Math.min(43.2, next.lat)),
      lon: Math.max(24.5, Math.min(37.5, next.lon)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    setZoom((z) => {
      if (e.deltaY < 0) return Math.min(MAX_ZOOM, z + 1);
      return Math.max(MIN_ZOOM, z - 1);
    });
  };

  const selectedCity = getCityById(selectedCityId);
  const playerScreen = projectLatLon(playerLatLon.lat, playerLatLon.lon);

  const playerRoadSummary = useMemo(() => {
    if (!activeDestinationId) return null;
    const dest = getCityById(activeDestinationId);
    return { destName: dest.name, plate: dest.plateCode };
  }, [activeDestinationId]);

  const provider = TILE_PROVIDERS[tileStyle];
  const isOfflineTiles = loadedTiles === 0 && failedTiles >= 4;

  const focusTurkey = () => {
    setZoom(7);
    setCenter({ lat: MAP_REF_LAT + 0.15, lon: MAP_REF_LON + 0.05 });
  };

  const focusPlayer = () => {
    setZoom(8);
    setCenter({ lat: playerLatLon.lat, lon: playerLatLon.lon });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-black/80">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Türkiye Yol Haritası"
        className="w-full max-w-6xl h-[90dvh] flex flex-col rounded-xl border border-white/15 bg-[#0e131b] text-slate-100 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-white/10 bg-[#111722]">
          <div className="flex items-center gap-3 min-w-0">
            <Compass className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-bold text-lg sm:text-xl leading-tight truncate">
                Türkiye Açık Dünya Haritası
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                7 İl · 9 Ana Otoyol Koridoru · Canlı Uydu/Harita Karoları (M)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tile layer switcher */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5 border border-white/10">
              <Layers className="w-3.5 h-3.5 text-slate-400 ml-1 mr-0.5 hidden sm:block" />
              {(['dark', 'satellite', 'osm'] as TileStyle[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setFailedTiles(0);
                    setTileStyle(st);
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                    tileStyle === st
                      ? 'bg-amber-500 text-[#0b0f14] font-semibold'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {TILE_PROVIDERS[st].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Haritayı Kapat"
              className="w-9 h-9 rounded-md flex items-center justify-center hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Interactive Map Body */}
        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* Interactive Slippy Map Canvas */}
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            className="relative flex-1 overflow-hidden cursor-grab active:cursor-grabbing select-none touch-none"
            style={{ backgroundColor: provider.bg }}
          >
            {/* Subtle vector fallback grid when offline */}
            <div
              className="absolute inset-0 pointer-events-none opacity-20"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />

            {/* Real Internet Slippy Map Tiles (CARTO / OpenStreetMap) */}
            <div className="absolute inset-0 pointer-events-none">
              {tiles.map((t) => (
                <img
                  key={t.key}
                  src={t.url}
                  alt=""
                  draggable={false}
                  crossOrigin="anonymous"
                  onLoad={() => setLoadedTiles((n) => n + 1)}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    setFailedTiles((n) => n + 1);
                  }}
                  style={{
                    position: 'absolute',
                    left: t.left,
                    top: t.top,
                    width: TILE_SIZE,
                    height: TILE_SIZE,
                  }}
                  className="opacity-92 transition-opacity duration-200"
                />
              ))}
            </div>

            {/* SVG Highway Network Overlay (exact projected game roads + Dijkstra route) */}
            <svg
              width={size.w}
              height={size.h}
              className="absolute inset-0 pointer-events-none"
            >
              {/* All 9 branching highway segments */}
              {ROAD_SEGMENTS.map((seg) => {
                const points = seg.samples
                  .filter((_, idx) => idx % 2 === 0 || idx === seg.samples.length - 1)
                  .map((s) => {
                    const pt = projectWorld(s.x, s.z);
                    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
                  })
                  .join(' ');
                const isRoute = activeRouteSegs.has(seg.id);
                const midSample = seg.samples[Math.floor(seg.samples.length / 2)];
                const mid = projectWorld(midSample.x, midSample.z);

                return (
                  <g key={seg.id}>
                    {/* Outer road casing */}
                    <polyline
                      points={points}
                      fill="none"
                      stroke={isRoute ? 'rgba(16,185,129,0.45)' : 'rgba(15,23,42,0.85)'}
                      strokeWidth={isRoute ? 9 : 6.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Core road line */}
                    <polyline
                      points={points}
                      fill="none"
                      stroke={isRoute ? '#10b981' : '#f59e0b'}
                      strokeOpacity={isRoute ? 1 : 0.82}
                      strokeWidth={isRoute ? 4.2 : 2.6}
                      strokeDasharray={seg.isBridge ? '6 4' : undefined}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Highway code label offset slightly away from city nodes */}
                    {zoom >= 7 && seg.id !== 'istanbul-kocaeli' && seg.id !== 'kocaeli-bursa' && (
                      <g transform={`translate(${mid.x.toFixed(1)}, ${(mid.y - 14).toFixed(1)})`}>
                        <rect
                          x={-16}
                          y={-8}
                          width={32}
                          height={16}
                          rx={3}
                          fill="#0f172a"
                          fillOpacity={0.92}
                          stroke={isRoute ? '#10b981' : '#f59e0b'}
                          strokeWidth={1}
                        />
                        <text
                          textAnchor="middle"
                          y={3.5}
                          fontSize={9}
                          fontWeight={700}
                          fill={isRoute ? '#6ee7b7' : '#fcd34d'}
                          fontFamily="'JetBrains Mono', monospace"
                        >
                          {seg.highwayCode}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Fuel Stations */}
              {FUEL_STATIONS.map((fs) => {
                const pt = projectWorld(fs.pos.x, fs.pos.z);
                return (
                  <g key={fs.id} transform={`translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`}>
                    <polygon
                      points="0,-6 6,0 0,6 -6,0"
                      fill="#f59e0b"
                      stroke="#0d1014"
                      strokeWidth={1.5}
                    />
                  </g>
                );
              })}

              {/* Wash Stations */}
              {WASH_STATIONS.map((ws) => {
                const pt = projectWorld(ws.pos.x, ws.pos.z);
                return (
                  <g key={ws.id} transform={`translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`}>
                    <circle
                      r={5}
                      fill="#06b6d4"
                      stroke="#0d1014"
                      strokeWidth={1.5}
                    />
                  </g>
                );
              })}

              {/* Remote Convoy Drivers */}
              {remotePlayers.map((rp) => {
                const pt = projectWorld(rp.x, rp.z);
                return (
                  <g key={rp.id} transform={`translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`}>
                    <circle r={6} fill="#22d3ee" stroke="#083344" strokeWidth={2} />
                    <text
                      y={-10}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={700}
                      fill="#a5f3fc"
                    >
                      {rp.name}
                    </text>
                  </g>
                );
              })}

              {/* Player Live Heading Marker */}
              <g
                transform={`translate(${playerScreen.x.toFixed(1)}, ${playerScreen.y.toFixed(1)}) rotate(${((-hud.truckHeading + Math.PI) * 180) / Math.PI})`}
              >
                <circle r={12} fill="rgba(245,158,11,0.22)" stroke="#fbbf24" strokeWidth={1.2} />
                <polygon
                  points="0,-8 6,6 0,3 -6,6"
                  fill="#fbbf24"
                  stroke="#0b0f14"
                  strokeWidth={1.4}
                />
              </g>
            </svg>

            {/* Interactive Province Markers (HTML buttons for crisp click/tap) */}
            {CITY_HUBS.map((city) => {
              const pt = projectLatLon(city.lat, city.lon);
              const isSelected = selectedCityId === city.id;
              const isDest = activeDestinationId === city.id;
              return (
                <button
                  key={city.id}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setSelectedCityId(city.id)}
                  style={{ left: pt.x, top: pt.y }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition-transform hover:scale-105 shadow-lg whitespace-nowrap ${
                    isDest
                      ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100 scale-105 z-10'
                      : isSelected
                      ? 'bg-amber-500 border-amber-200 text-[#0d1014] scale-105 z-10'
                      : 'bg-[#0f172a]/92 border-white/25 text-slate-100 hover:border-amber-400'
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] px-1 rounded ${
                      isSelected ? 'bg-black/20 text-[#0d1014]' : 'bg-white/10 text-amber-300'
                    }`}
                  >
                    {city.plateCode}
                  </span>
                  <span>{city.name}</span>
                </button>
              );
            })}

            {/* Map Controls (bottom-right of map area) */}
            <div className="absolute right-3 bottom-3 flex flex-col gap-1.5 z-10">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
                className="w-9 h-9 rounded-md bg-[#0e131b]/92 hover:bg-[#1e293b] border border-white/15 flex items-center justify-center cursor-pointer"
                aria-label="Yakınlaştır"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
                className="w-9 h-9 rounded-md bg-[#0e131b]/92 hover:bg-[#1e293b] border border-white/15 flex items-center justify-center cursor-pointer"
                aria-label="Uzaklaştır"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={focusPlayer}
                title="Tırıma Odaklan"
                className="w-9 h-9 rounded-md bg-[#0e131b]/92 hover:bg-[#1e293b] border border-white/15 flex items-center justify-center text-amber-400 cursor-pointer"
                aria-label="Tırıma Odaklan"
              >
                <Navigation className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={focusTurkey}
                title="Tüm Türkiye'yi Göster"
                className="w-9 h-9 rounded-md bg-[#0e131b]/92 hover:bg-[#1e293b] border border-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
                aria-label="Sıfırla"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Map Legend & Attribution (bottom-left) */}
            <div className="absolute left-3 bottom-3 px-2.5 py-1.5 rounded-md bg-[#0e131b]/88 border border-white/12 text-[10px] text-slate-300 space-y-1 pointer-events-none z-10">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <span className="flex items-center gap-1">
                  <Fuel className="w-3 h-3 text-amber-400" /> Benzinlik ({FUEL_STATIONS.length})
                </span>
                <span className="flex items-center gap-1">
                  <Droplets className="w-3 h-3 text-cyan-400" /> Yıkama ({WASH_STATIONS.length})
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> Konumunuz
                </span>
              </div>
              <div className="text-[9px] text-slate-400 flex items-center gap-1.5">
                <span>{provider.attr}</span>
                {isOfflineTiles && (
                  <span className="text-rose-300 flex items-center gap-0.5">
                    <WifiOff className="w-2.5 h-2.5" /> Çevrimdışı vektör görünüm
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Sidebar: Province Details & Fast Travel */}
          <aside className="w-full lg:w-[290px] border-t lg:border-t-0 lg:border-l border-white/10 bg-[#111722] p-4 flex flex-col gap-3 overflow-y-auto sim-scroll shrink-0 max-h-[38vh] lg:max-h-none">
            {/* Selected City Card */}
            <div className="p-3.5 rounded-lg bg-[#161e2b] border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 font-mono text-xs font-bold">
                    {selectedCity.plateCode}
                  </span>
                  <h3 className="font-display font-bold text-lg text-white">
                    {selectedCity.name}
                  </h3>
                </div>
                <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
              </div>
              <p className="text-xs text-slate-400 mt-1">{selectedCity.district}</p>
              <div className="mt-2 text-[10px] font-mono text-slate-500">
                {selectedCity.lat.toFixed(4)}° K · {selectedCity.lon.toFixed(4)}° D
              </div>

              <button
                type="button"
                onClick={() => onFastTravel(selectedCity.id)}
                className="mt-3 w-full py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-[#0d1014] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>{selectedCity.name} İline Hızlı Git</span>
              </button>
            </div>

            {playerRoadSummary && (
              <div className="px-3 py-2.5 rounded-lg bg-emerald-950/50 border border-emerald-400/35 text-xs">
                <div className="text-emerald-300 font-semibold">Aktif Rota Hedefi</div>
                <div className="text-slate-200 mt-0.5">
                  {playerRoadSummary.plate} · {playerRoadSummary.destName}
                </div>
                <div className="text-[11px] text-emerald-400 font-mono mt-0.5">
                  {hud.activeJob?.distanceRemainingM ?? 0} m kaldı
                </div>
              </div>
            )}

            {/* Quick Province List */}
            <div>
              <div className="text-[11px] font-semibold text-slate-400 mb-2">
                İller Arası Hızlı Geçiş
              </div>
              <div className="space-y-1">
                {CITY_HUBS.map((city) => {
                  const isSel = city.id === selectedCityId;
                  const isDest = city.id === activeDestinationId;
                  return (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => {
                        setSelectedCityId(city.id);
                        setCenter({ lat: city.lat, lon: city.lon });
                      }}
                      className={`w-full px-2.5 py-2 rounded-md border flex items-center justify-between text-xs cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-amber-500/18 border-amber-400/60 text-amber-100'
                          : isDest
                          ? 'bg-emerald-500/12 border-emerald-400/40 text-emerald-100'
                          : 'bg-[#0e131b] border-white/8 text-slate-200 hover:border-white/25'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-amber-300 font-bold">
                          {city.plateCode}
                        </span>
                        <span className="font-medium">{city.name}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 truncate max-w-[110px]">
                        {isDest ? 'Hedef' : city.district.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

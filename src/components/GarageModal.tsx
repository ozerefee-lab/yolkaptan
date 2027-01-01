import { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Download,
  Eye,
  Fuel,
  Pause,
  Play,
  RotateCw,
  Search,
  Sliders,
  Sparkles,
  Speaker,
  Store,
  Volume2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  ACCESSORY_ITEMS,
  DEFAULT_ACCESSORIES,
  ENGINE_TIERS,
  getEffectiveHorsepower,
  getEffectiveTopSpeedKmh,
  LIVERY_PRESETS,
  PAINT_PRESETS,
  TRUCK_CATALOG,
  type AccessoryCategory,
} from '../game/catalog';
import { formatMoneyTRY, isVipMoney } from '../game/economy';
import {
  DEFAULT_SOUND_SYSTEM_SETTINGS,
  getSoundSystemById,
  SOUND_SYSTEM_CATALOG,
  SOUND_SYSTEM_CATEGORIES,
} from '../game/soundSystems';
import type {
  LiveryId,
  SaveData,
  SoundSystemCategory,
  SoundSystemLedMode,
  SoundSystemSettings,
  SuspensionHeightMode,
  SuspensionSettings,
  SuspensionStiffnessMode,
  TruckAccessories,
} from '../game/types';
import { GarageShowroom3D, type GarageShowroom3DHandle } from './GarageShowroom3D';

interface GarageModalProps {
  save: SaveData;
  initialTab?: 'dealer' | 'customize' | 'sound';
  bassPulseProvider?: () => number;
  musicPlaying?: boolean;
  viewMode?: 'exterior' | 'interior';
  onChangeViewMode?: (mode: 'exterior' | 'interior') => void;
  onToggleMusicPlay?: () => void;
  onPlayBassTest?: () => void;
  onClose: () => void;
  onSelectTruck: (truckId: string) => void;
  onBuyTruck: (truckId: string) => void;
  onChangePaint: (truckId: string, colorHex: string) => void;
  onSelectLivery: (truckId: string, liveryId: LiveryId) => void;
  onToggleAccessory: (truckId: string, key: keyof TruckAccessories) => void;
  onUpgradeEngine: (truckId: string, targetTier: number) => void;
  onChangeSuspension: (truckId: string, settings: SuspensionSettings) => void;
  onSelectSoundSystem: (truckId: string, systemId: string | null) => void;
  onChangeSoundSettings: (settings: SoundSystemSettings) => void;
  onRepairRefuel: () => void;
}

const ACCESSORY_TABS: Array<{ id: 'all' | AccessoryCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'exterior', label: 'Dış & Gövde' },
  { id: 'lighting', label: 'Aydınlatma' },
  { id: 'chassis', label: 'Şasi & Jant' },
  { id: 'interior', label: 'Kabin & İç' },
];

export function GarageModal({
  save,
  initialTab = 'dealer',
  bassPulseProvider,
  musicPlaying = false,
  viewMode: controlledViewMode,
  onChangeViewMode,
  onToggleMusicPlay,
  onPlayBassTest,
  onClose,
  onSelectTruck,
  onBuyTruck,
  onChangePaint,
  onSelectLivery,
  onToggleAccessory,
  onUpgradeEngine,
  onChangeSuspension,
  onSelectSoundSystem,
  onChangeSoundSettings,
  onRepairRefuel,
}: GarageModalProps) {
  const [tab, setTab] = useState<'dealer' | 'customize' | 'sound'>(initialTab);
  const [vehicleFilter, setVehicleFilter] = useState<'all' | 'truck' | 'bus'>('all');
  const [accFilter, setAccFilter] = useState<'all' | AccessoryCategory>('all');
  const [soundCategory, setSoundCategory] = useState<'all' | SoundSystemCategory>('all');
  const [soundSearch, setSoundSearch] = useState('');
  const [showSoundSettings, setShowSoundSettings] = useState(false);
  const [localViewMode, setLocalViewMode] = useState<'exterior' | 'interior'>('exterior');
  const viewMode = controlledViewMode ?? localViewMode;
  const setViewMode = (updater: 'exterior' | 'interior' | ((prev: 'exterior' | 'interior') => 'exterior' | 'interior')) => {
    const next = typeof updater === 'function' ? updater(viewMode) : updater;
    setLocalViewMode(next);
    onChangeViewMode?.(next);
  };
  const [dockOpen, setDockOpen] = useState(true);
  const [previewTruckId, setPreviewTruckId] = useState<string>(save.activeTruckId);
  const [exportState, setExportState] = useState<'idle' | 'busy' | 'done'>('idle');
  const showroomRef = useRef<GarageShowroom3DHandle | null>(null);

  const previewTruck =
    TRUCK_CATALOG.find((t) => t.id === previewTruckId) ?? TRUCK_CATALOG[0];
  const isBus = previewTruck.vehicleType === 'bus';
  const isOwned = save.ownedTruckIds.includes(previewTruck.id);
  const isActive = save.activeTruckId === previewTruck.id;
  const canAffordTruck = isVipMoney(save.money) || save.money >= previewTruck.price;

  const currentTier = save.truckEngineTiers[previewTruck.id] ?? 0;
  const activePaint = save.truckPaints[previewTruck.id] ?? previewTruck.defaultColor;
  const activeLivery: LiveryId = save.truckLiveries[previewTruck.id] ?? 'solid';
  const activeAccessories: TruckAccessories = {
    ...DEFAULT_ACCESSORIES,
    ...(save.truckAccessories[previewTruck.id] ?? {}),
  };
  const ownedAccList = save.ownedAccessories[previewTruck.id] ?? [];
  const activeSuspension: SuspensionSettings = save.truckSuspensions?.[previewTruck.id] ?? {
    height: 'normal',
    stiffness: 'balanced',
  };
  const installedSoundId = save.truckSoundSystems?.[previewTruck.id] ?? null;
  const activeSoundSpec = useMemo(() => getSoundSystemById(installedSoundId), [installedSoundId]);
  const soundSettings: SoundSystemSettings = save.soundSystemSettings ?? DEFAULT_SOUND_SYSTEM_SETTINGS;
  const ownedSoundIds = save.ownedSoundSystemIds ?? [];

  const filteredSoundSystems = useMemo(() => {
    const q = soundSearch.trim().toLocaleLowerCase('tr-TR');
    return SOUND_SYSTEM_CATALOG.filter((s) => {
      if (soundCategory !== 'all' && s.category !== soundCategory) return false;
      if (!q) return true;
      return (
        s.name.toLocaleLowerCase('tr-TR').includes(q) ||
        s.brand.toLocaleLowerCase('tr-TR').includes(q) ||
        String(s.rmsWatts).includes(q) ||
        `${s.subInch}"`.includes(q) ||
        s.description.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [soundCategory, soundSearch]);

  const filteredCatalog = TRUCK_CATALOG.filter((t) =>
    vehicleFilter === 'all'
      ? true
      : vehicleFilter === 'bus'
      ? t.vehicleType === 'bus'
      : t.vehicleType !== 'bus'
  );
  const truckCount = TRUCK_CATALOG.filter((t) => t.vehicleType !== 'bus').length;
  const busCount = TRUCK_CATALOG.filter((t) => t.vehicleType === 'bus').length;
  const filteredAccessories =
    accFilter === 'all'
      ? ACCESSORY_ITEMS
      : ACCESSORY_ITEMS.filter((a) => a.category === accFilter);

  const handleOpenCustomize = () => {
    setTab('customize');
    if (!isOwned) {
      setPreviewTruckId(save.activeTruckId);
    }
  };

  const handleOpenSound = () => {
    setTab('sound');
    if (!isOwned) {
      setPreviewTruckId(save.activeTruckId);
    }
    setViewMode('interior');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="3D Garaj, Tır & Otobüs Galerisi"
      className="fixed inset-0 z-30 overflow-hidden bg-[#131922] text-slate-100 select-none"
    >
      {/* Full-Screen Live Interactive 3D Showroom */}
      <GarageShowroom3D
        ref={showroomRef}
        selectedTruck={previewTruck}
        paintHex={activePaint}
        livery={activeLivery}
        accessories={activeAccessories}
        suspension={activeSuspension}
        soundSystem={activeSoundSpec}
        soundSettings={soundSettings}
        viewMode={viewMode}
        bassPulseProvider={bassPulseProvider}
        onSelectBgTruck={(id) => {
          setPreviewTruckId(id);
          setDockOpen(true);
        }}
      />

      {/* Top Bar */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-10 flex items-start justify-between p-4 gap-3">
        {/* Left: Compact Showroom Title & Balance */}
        <div
          className="pointer-events-auto px-4 py-2.5 rounded-xl border border-white/15 shadow-xl"
          style={{ backgroundColor: 'rgba(13, 18, 26, 0.90)' }}
        >
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-amber-400" />
            <h2 className="font-display font-bold text-base tracking-wide">
              3D Tır &amp; Otobüs Galerisi
            </h2>
          </div>
          <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-2 flex-wrap">
            <span>
              Sahip olunan: {save.ownedTruckIds.length}/{TRUCK_CATALOG.length}
            </span>
            <span className="text-white/25">·</span>
            <span className="font-mono-num text-amber-400 font-semibold">
              {formatMoneyTRY(save.money)}
            </span>
            <span className="hidden sm:inline text-white/25">·</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-400">
              <RotateCw className="w-3 h-3" /> Sürükleyerek 360° incele · Tekerlek yakınlaştır
            </span>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="pointer-events-auto flex items-center gap-2 flex-wrap justify-end">
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'interior' ? 'exterior' : 'interior'))}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer hover:brightness-115 shadow-lg ${
              viewMode === 'interior'
                ? 'border-fuchsia-400/70 text-fuchsia-100'
                : 'border-amber-400/55 text-amber-100'
            }`}
            style={{
              backgroundColor:
                viewMode === 'interior' ? 'rgba(112, 26, 117, 0.90)' : 'rgba(120, 53, 15, 0.88)',
            }}
          >
            {viewMode === 'interior' ? <Eye className="w-3.5 h-3.5" /> : <DoorOpen className="w-3.5 h-3.5" />}
            <span>{viewMode === 'interior' ? 'Dışa Çık' : 'İçe Gir'}</span>
          </button>
          <button
            type="button"
            disabled={exportState === 'busy'}
            onClick={async () => {
              if (!showroomRef.current) return;
              setExportState('busy');
              try {
                await showroomRef.current.exportActiveGlb(`yolkaptan-${previewTruck.id}`);
                setExportState('done');
                setTimeout(() => setExportState('idle'), 2200);
              } catch {
                setExportState('idle');
              }
            }}
            title="Aktif aracı ve ses sistemini PBR materyalleriyle Blender için .glb olarak indir"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-sky-500/45 text-sky-200 text-xs font-semibold cursor-pointer hover:brightness-110 disabled:opacity-60 shadow-lg"
            style={{ backgroundColor: 'rgba(12, 74, 110, 0.88)' }}
          >
            {exportState === 'done' ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {exportState === 'busy'
                ? 'Hazırlanıyor...'
                : exportState === 'done'
                ? 'İndirildi'
                : 'Blender (.glb)'}
            </span>
          </button>
          <button
            type="button"
            onClick={onRepairRefuel}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/45 text-emerald-200 text-xs font-semibold cursor-pointer hover:brightness-110 shadow-lg"
            style={{ backgroundColor: 'rgba(6, 78, 59, 0.88)' }}
          >
            <Fuel className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Bakım &amp; Yakıt</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/20 text-slate-100 text-xs font-semibold cursor-pointer hover:brightness-125 shadow-lg"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.90)' }}
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Sürüşe Dön</span>
          </button>
        </div>
      </div>

      {/* Interior Walk-In Floating Controls (visible when inside cabin/bus!) */}
      {viewMode === 'interior' && (
        <div
          className="pointer-events-auto absolute top-20 right-4 z-10 p-2.5 rounded-xl border border-fuchsia-400/35 shadow-2xl flex flex-col items-center gap-1.5"
          style={{ backgroundColor: 'rgba(13, 18, 26, 0.90)' }}
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-300">
            İç Mekan Gezintisi
          </div>
          <div className="grid grid-cols-3 gap-1">
            <div />
            <button
              type="button"
              onClick={() => showroomRef.current?.stepInterior(1, 0)}
              aria-label="İleri Yürü"
              className="w-8 h-8 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div />
            <button
              type="button"
              onClick={() => showroomRef.current?.stepInterior(0, -1)}
              aria-label="Sola Adım"
              className="w-8 h-8 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => showroomRef.current?.stepInterior(-1, 0)}
              aria-label="Geri Yürü"
              className="w-8 h-8 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => showroomRef.current?.stepInterior(0, 1)}
              aria-label="Sağa Adım"
              className="w-8 h-8 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[9px] text-slate-400">Ekrana dokunup etrafa bak</div>
          <div className="flex items-center gap-1 pt-1 border-t border-white/10 w-full">
            {onToggleMusicPlay && (
              <button
                type="button"
                onClick={onToggleMusicPlay}
                className={`flex-1 px-2 py-1 rounded text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer border ${
                  musicPlaying
                    ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-100'
                    : 'bg-fuchsia-500/25 border-fuchsia-400/70 text-fuchsia-100'
                }`}
              >
                {musicPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{musicPlaying ? 'Durdur' : 'Sesi Aç'}</span>
              </button>
            )}
            {onPlayBassTest && (
              <button
                type="button"
                onClick={onPlayBassTest}
                className="px-2 py-1 rounded bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/70 text-amber-100 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
              >
                <Zap className="w-3 h-3" />
                <span>Bass</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Compact Top-Left Selected Truck Spec Card (hidden on tiny viewports when inside cabin so sound system stays clear!) */}
      {viewMode === 'exterior' && (
      <div
        className="pointer-events-auto absolute top-20 left-4 z-10 w-[264px] sm:w-[290px] max-w-[calc(100vw-2rem)] p-3.5 rounded-xl border border-white/15 shadow-2xl space-y-2.5"
        style={{ backgroundColor: 'rgba(13, 18, 26, 0.90)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
              {previewTruck.categoryLabel}
            </div>
            <h3 className="font-display font-bold text-base leading-tight truncate">
              {previewTruck.brand} {previewTruck.model}
            </h3>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {isBus && previewTruck.passengerCapacity && (
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-[10px] font-mono-num text-sky-200 border border-sky-400/35">
                {previewTruck.passengerCapacity} Yolcu
              </span>
            )}
            <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono-num text-slate-200 border border-white/12">
              {previewTruck.chassis}
            </span>
          </div>
        </div>

        <p className="text-[11px] text-slate-300 leading-snug">
          {previewTruck.description}
        </p>

        <div className="p-2 rounded-lg border border-amber-400/25 bg-amber-500/8">
          <div className="text-[10px] font-semibold text-amber-300">
            {previewTruck.uniqueTitle}
          </div>
          <div className="text-[10px] text-slate-300 mt-0.5">
            {previewTruck.uniqueStats.join(' · ')}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="py-1.5 px-1 rounded bg-white/5 border border-white/10">
            <div className="text-[9px] text-slate-400">Güç</div>
            <div className="font-mono-num text-xs font-bold">
              {getEffectiveHorsepower(previewTruck, currentTier)} BG
            </div>
          </div>
          <div className="py-1.5 px-1 rounded bg-white/5 border border-white/10">
            <div className="text-[9px] text-slate-400">Tork</div>
            <div className="font-mono-num text-xs font-bold">
              {previewTruck.torqueNm} Nm
            </div>
          </div>
          <div className="py-1.5 px-1 rounded bg-white/5 border border-white/10">
            <div className="text-[9px] text-slate-400">Maks. Hız</div>
            <div className="font-mono-num text-xs font-bold">
              {getEffectiveTopSpeedKmh(previewTruck, currentTier)} km/s
            </div>
          </div>
        </div>

        {isActive ? (
          <button
            type="button"
            onClick={handleOpenCustomize}
            className="w-full py-2 rounded-lg bg-emerald-600/25 border border-emerald-400/50 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-emerald-600/35"
          >
            <Check className="w-3.5 h-3.5" />
            Kullanılıyor · Modifiye Et
          </button>
        ) : isOwned ? (
          <button
            type="button"
            onClick={() => onSelectTruck(previewTruck.id)}
            className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            {isBus ? 'Bu Otobüsü Kullan' : 'Bu Çekiciyi Kullan'}
          </button>
        ) : (
          <button
            type="button"
            disabled={!canAffordTruck}
            onClick={() => onBuyTruck(previewTruck.id)}
            className={`w-full py-2 rounded-lg text-xs font-bold transition-colors ${
              canAffordTruck
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                : 'bg-white/10 text-slate-400 border border-white/10 cursor-not-allowed'
            }`}
          >
            {canAffordTruck
              ? `Satın Al · ${formatMoneyTRY(previewTruck.price)}`
              : `Yetersiz Bakiye (${formatMoneyTRY(previewTruck.price)})`}
          </button>
        )}
      </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(1040px,96vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1.5 px-3 py-1 rounded-full border border-white/18 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer hover:brightness-125 shadow-lg"
          style={{ backgroundColor: 'rgba(13, 18, 26, 0.92)' }}
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" /> Paneli Gizle
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" /> Galeri &amp; Modifiye Paneli
            </>
          )}
        </button>

        {dockOpen && (
          <div
            className="pointer-events-auto w-full rounded-xl border border-white/15 shadow-2xl overflow-hidden"
            style={{ backgroundColor: 'rgba(13, 18, 26, 0.93)' }}
          >
            {/* Dock Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-white/10">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setTab('dealer')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border cursor-pointer ${
                    tab === 'dealer'
                      ? 'bg-amber-500/22 border-amber-400/70 text-amber-200'
                      : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  Galeri ({TRUCK_CATALOG.length})
                </button>
                <button
                  type="button"
                  onClick={handleOpenCustomize}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border cursor-pointer ${
                    tab === 'customize'
                      ? 'bg-emerald-500/22 border-emerald-400/70 text-emerald-200'
                      : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Modifiye, Motor &amp; Süspansiyon
                </button>
                <button
                  type="button"
                  onClick={handleOpenSound}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border cursor-pointer ${
                    tab === 'sound'
                      ? 'bg-fuchsia-500/24 border-fuchsia-400/75 text-fuchsia-100'
                      : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                  }`}
                >
                  <Speaker className="w-3.5 h-3.5" />
                  Ses Sistemleri ({SOUND_SYSTEM_CATALOG.length})
                </button>
                {tab === 'dealer' && (
                  <div className="flex items-center gap-1 ml-1 pl-2 border-l border-white/10">
                    {(
                      [
                        { id: 'all', label: `Tümü (${TRUCK_CATALOG.length})` },
                        { id: 'truck', label: `Tır (${truckCount})` },
                        { id: 'bus', label: `Otobüs (${busCount})` },
                      ] as const
                    ).map((vf) => (
                      <button
                        key={vf.id}
                        type="button"
                        onClick={() => setVehicleFilter(vf.id)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                          vehicleFilter === vf.id
                            ? 'bg-sky-500/25 border border-sky-400/60 text-sky-200'
                            : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-transparent'
                        }`}
                      >
                        {vf.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span className="hidden md:inline text-[11px] text-slate-400">
                Seçilen: <strong className="text-slate-100">{previewTruck.brand} {previewTruck.model}</strong>
              </span>
            </div>

            {/* Tab 1: Horizontal 3D Dealership Picker (All Trucks + Luxury Buses) */}
            {tab === 'dealer' && (
              <div className="p-2.5 flex gap-2 overflow-x-auto sim-scroll">
                {filteredCatalog.map((truck) => {
                  const owned = save.ownedTruckIds.includes(truck.id);
                  const active = save.activeTruckId === truck.id;
                  const selected = previewTruck.id === truck.id;
                  const tPaint = save.truckPaints[truck.id] ?? truck.defaultColor;
                  const tBus = truck.vehicleType === 'bus';
                  return (
                    <button
                      key={truck.id}
                      type="button"
                      onClick={() => setPreviewTruckId(truck.id)}
                      className={`shrink-0 w-[172px] p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-500/18 border-amber-400 text-slate-50'
                          : 'bg-white/4 hover:bg-white/9 border-white/10 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-1">
                        <div className="flex items-center gap-1">
                          <span
                            className="w-4 h-4 rounded-sm border border-white/30 shrink-0"
                            style={{ backgroundColor: tPaint }}
                          />
                          {tBus && (
                            <span className="px-1 py-0.5 rounded bg-sky-500/20 text-[9px] font-bold text-sky-300 border border-sky-400/30">
                              OTOBÜS
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-mono-num text-slate-300">
                          {truck.chassis} · {truck.horsepower} BG
                        </span>
                      </div>
                      <div className="text-xs font-bold truncate leading-tight">
                        {truck.brand} {truck.model}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-mono-num">
                        {active ? (
                          <span className="text-emerald-300 font-semibold">Aktif</span>
                        ) : owned ? (
                          <span className="text-sky-300 font-semibold">Garajda</span>
                        ) : (
                          <span className="text-amber-300 font-semibold">
                            {formatMoneyTRY(truck.price)}
                          </span>
                        )}
                        <span className="text-slate-400">
                          {tBus && truck.passengerCapacity ? `${truck.passengerCapacity}Y · ` : ''}
                          {truck.topSpeedKmh} km/s
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Tab 2: Live 3D Customization Workshop */}
            {tab === 'customize' && (
              <div className="p-3 space-y-2.5 max-h-[38vh] overflow-y-auto sim-scroll">
                {!isOwned ? (
                  <div className="text-xs text-amber-200 flex items-center justify-between gap-3 py-2">
                    <span>
                      Modifiye yapmak için önce bu aracı satın al veya sahip olduğun araca geç.
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewTruckId(save.activeTruckId)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Aktif Aracıma Dön
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Row 1: Paint + Engine Upgrades (Stage 1..6) */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-slate-400 mr-1">Boya:</span>
                        {PAINT_PRESETS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            title={p.label}
                            aria-label={`Boya: ${p.label}`}
                            onClick={() => onChangePaint(previewTruck.id, p.hex)}
                            className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform hover:scale-110 ${
                              activePaint.toLowerCase() === p.hex.toLowerCase()
                                ? 'border-amber-400 scale-110'
                                : 'border-white/25'
                            }`}
                            style={{ backgroundColor: p.hex }}
                          />
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-[11px] text-slate-400">Motor:</span>
                        {ENGINE_TIERS.slice(1).map((t) => {
                          const ownedTier = currentTier >= t.tier;
                          const canAfford = save.money >= t.cost;
                          return (
                            <button
                              key={t.tier}
                              type="button"
                              disabled={ownedTier || !canAfford}
                              onClick={() => onUpgradeEngine(previewTruck.id, t.tier)}
                              className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                                ownedTier
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                                  : canAfford
                                  ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/45 cursor-pointer'
                                  : 'bg-white/5 text-slate-500 border border-white/10 cursor-not-allowed'
                              }`}
                            >
                              {ownedTier
                                ? `${t.label} ✓`
                                : `+${t.hpBonus} BG · +${t.topSpeedBonus}km/s (${formatMoneyTRY(t.cost)})`}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Row 1b: Havalı Süspansiyon (ECAS) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/4 border border-white/10">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-sky-300 font-semibold mr-1">
                          Süspansiyon Yükseklik (ECAS):
                        </span>
                        {(
                          [
                            { id: 'low', label: 'Alçak (-6cm)' },
                            { id: 'normal', label: 'Normal' },
                            { id: 'high', label: 'Yüksek (+7cm)' },
                          ] as Array<{ id: SuspensionHeightMode; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onChangeSuspension(previewTruck.id, {
                                ...activeSuspension,
                                height: opt.id,
                              })
                            }
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer border ${
                              activeSuspension.height === opt.id
                                ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-amber-300 font-semibold mr-1">Sertlik:</span>
                        {(
                          [
                            { id: 'comfort', label: 'Konfor (Yumuşak)' },
                            { id: 'balanced', label: 'Dengeli' },
                            { id: 'sport', label: 'Spor (Sert)' },
                          ] as Array<{ id: SuspensionStiffnessMode; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onChangeSuspension(previewTruck.id, {
                                ...activeSuspension,
                                stiffness: opt.id,
                              })
                            }
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer border ${
                              activeSuspension.stiffness === opt.id
                                ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Row 2: Liveries */}
                    <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                      <span className="flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Kaplama:
                      </span>
                      {LIVERY_PRESETS.map((l) => {
                        const ownedLiv = save.ownedLiveries.includes(l.id);
                        const selected = activeLivery === l.id;
                        const canAfford = save.money >= l.cost;
                        return (
                          <button
                            key={l.id}
                            type="button"
                            disabled={!ownedLiv && !canAfford}
                            onClick={() => onSelectLivery(previewTruck.id, l.id)}
                            className={`shrink-0 px-2.5 py-1 rounded-md border flex items-center gap-2 text-[11px] ${
                              selected
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200 cursor-pointer'
                                : ownedLiv || canAfford
                                ? 'bg-white/5 hover:bg-white/10 border-white/12 text-slate-200 cursor-pointer'
                                : 'bg-white/4 border-white/8 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <span
                              className="w-4 h-3 rounded-sm border border-white/25"
                              style={{ background: l.preview }}
                            />
                            <span className="font-semibold">{l.label}</span>
                            {!ownedLiv && (
                              <span className="font-mono-num text-[10px] text-amber-300">
                                {formatMoneyTRY(l.cost)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Row 3: Categorized Accessories (22 items) */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                        <span className="text-[11px] text-slate-400 shrink-0 mr-1">
                          Eklentiler ({ACCESSORY_ITEMS.length}):
                        </span>
                        {ACCESSORY_TABS.map((at) => (
                          <button
                            key={at.id}
                            type="button"
                            onClick={() => setAccFilter(at.id)}
                            className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer border ${
                              accFilter === at.id
                                ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-100'
                                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                            }`}
                          >
                            {at.label}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
                        {filteredAccessories.map((item) => {
                          const ownedAcc = ownedAccList.includes(item.key);
                          const enabled = activeAccessories[item.key];
                          const canAfford = save.money >= item.cost;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              title={item.desc}
                              disabled={!ownedAcc && !canAfford}
                              onClick={() => onToggleAccessory(previewTruck.id, item.key)}
                              className={`px-2 py-1.5 rounded-md border text-left transition-colors ${
                                ownedAcc && enabled
                                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100 cursor-pointer'
                                  : ownedAcc || canAfford
                                  ? 'bg-white/5 hover:bg-white/10 border-white/12 text-slate-200 cursor-pointer'
                                  : 'bg-white/4 border-white/8 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <div className="text-[11px] font-semibold truncate">
                                {item.label}
                              </div>
                              <div className="text-[10px] font-mono-num text-slate-300">
                                {ownedAcc
                                  ? enabled
                                    ? 'Açık'
                                    : 'Kapalı'
                                  : formatMoneyTRY(item.cost)}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 3: 300-Model Blender-PBR Sound System Store + Quick Bass & DSP Settings */}
            {tab === 'sound' && (
              <div className="p-3 space-y-2.5 max-h-[42vh] overflow-y-auto sim-scroll">
                {!isOwned ? (
                  <div className="text-xs text-amber-200 flex items-center justify-between gap-3 py-2">
                    <span>
                      Ses sistemi kurmak için önce bu aracı satın al veya garajdaki aracına geç.
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewTruckId(save.activeTruckId)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Aktif Aracıma Dön
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Search, Categories & Quick Bass Settings Toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="relative flex-1 min-w-[180px] max-w-xs">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={soundSearch}
                          onChange={(e) => setSoundSearch(e.target.value)}
                          placeholder="Marka, model, watt, inç ara..."
                          className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-white/6 border border-white/12 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-fuchsia-400/70"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {SOUND_SYSTEM_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSoundCategory(cat.id)}
                            className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer border ${
                              soundCategory === cat.id
                                ? 'bg-fuchsia-500/25 border-fuchsia-400/70 text-fuchsia-100'
                                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {onToggleMusicPlay && (
                          <button
                            type="button"
                            onClick={onToggleMusicPlay}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                              musicPlaying
                                ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-100'
                                : 'bg-fuchsia-500/25 hover:bg-fuchsia-500/35 border-fuchsia-400/70 text-fuchsia-100'
                            }`}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            {musicPlaying ? 'Sesi Durdur' : 'Sesi Aç (Çal)'}
                          </button>
                        )}
                        {onPlayBassTest && (
                          <button
                            type="button"
                            onClick={onPlayBassTest}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-500/22 hover:bg-amber-500/32 border border-amber-400/60 text-amber-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            Bass Testi
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowSoundSettings((s) => !s)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                            showSoundSettings
                              ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                              : 'bg-white/8 hover:bg-white/14 border-white/15 text-slate-200'
                          }`}
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          Bass &amp; Ses Ayarları
                        </button>
                        {installedSoundId && (
                          <button
                            type="button"
                            onClick={() => onSelectSoundSystem(previewTruck.id, null)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-500/18 hover:bg-rose-500/28 border border-rose-400/45 text-[11px] font-semibold text-rose-200 cursor-pointer"
                          >
                            Sök
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Bass / EQ / LED Quick Settings Drawer */}
                    {showSoundSettings && (
                      <div className="rounded-xl bg-white/5 border border-fuchsia-400/35 p-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <label className="text-[11px] space-y-1">
                          <div className="flex justify-between">
                            <span className="text-fuchsia-300 font-semibold">Bass Boost</span>
                            <span className="font-mono-num text-slate-200">
                              {soundSettings.bassGainDb >= 0 ? '+' : ''}{soundSettings.bassGainDb} dB
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-6}
                            max={15}
                            value={soundSettings.bassGainDb}
                            onChange={(e) =>
                              onChangeSoundSettings({ ...soundSettings, bassGainDb: Number(e.target.value) })
                            }
                            className="w-full accent-fuchsia-500 cursor-pointer"
                          />
                        </label>
                        <label className="text-[11px] space-y-1">
                          <div className="flex justify-between">
                            <span className="text-amber-300 font-semibold">Sub Frekans</span>
                            <span className="font-mono-num text-slate-200">{soundSettings.subFreqHz} Hz</span>
                          </div>
                          <input
                            type="range"
                            min={35}
                            max={120}
                            value={soundSettings.subFreqHz}
                            onChange={(e) =>
                              onChangeSoundSettings({ ...soundSettings, subFreqHz: Number(e.target.value) })
                            }
                            className="w-full accent-amber-500 cursor-pointer"
                          />
                        </label>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {(
                            [
                              { id: 'bass_pulse', label: 'Bass LED' },
                              { id: 'rainbow', label: 'RGB' },
                              { id: 'solid', label: 'Sabit' },
                              { id: 'off', label: 'LED Yok' },
                            ] as Array<{ id: SoundSystemLedMode; label: string }>
                          ).map((lm) => (
                            <button
                              key={lm.id}
                              type="button"
                              onClick={() => onChangeSoundSettings({ ...soundSettings, ledMode: lm.id })}
                              className={`px-2 py-1 rounded text-[10px] font-semibold border cursor-pointer ${
                                soundSettings.ledMode === lm.id
                                  ? 'bg-fuchsia-500/25 border-fuchsia-400 text-fuchsia-100'
                                  : 'bg-white/5 border-white/10 text-slate-300'
                              }`}
                            >
                              {lm.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 300 Sound Systems Catalog Grid (Horizontal Scrollable Showcase Strip) */}
                    <div className="text-[11px] text-slate-400 flex items-center justify-between">
                      <span>
                        Gösterilen: <strong className="text-slate-200">{filteredSoundSystems.length}</strong> / {SOUND_SYSTEM_CATALOG.length} sistem
                        {activeSoundSpec && (
                          <span className="ml-2 text-fuchsia-300">
                            · Takılı: <strong>{activeSoundSpec.name}</strong> ({activeSoundSpec.rmsWatts}W RMS)
                          </span>
                        )}
                      </span>
                      <span className="hidden sm:inline text-slate-400">
                        Blender PBR Karbon / Kevlar / Alüminyum
                      </span>
                    </div>

                    <div className="flex gap-2 overflow-x-auto pb-1.5 sim-scroll">
                      {filteredSoundSystems.map((snd) => {
                        const ownedSnd = ownedSoundIds.includes(snd.id);
                        const activeSnd = installedSoundId === snd.id;
                        const canAfford = isVipMoney(save.money) || save.money >= snd.price;
                        return (
                          <button
                            key={snd.id}
                            type="button"
                            disabled={!ownedSnd && !canAfford}
                            onClick={() => onSelectSoundSystem(previewTruck.id, snd.id)}
                            title={snd.description}
                            className={`shrink-0 w-[206px] p-2.5 rounded-lg border text-left transition-colors ${
                              activeSnd
                                ? 'bg-fuchsia-500/22 border-fuchsia-400 text-slate-50 cursor-pointer'
                                : ownedSnd || canAfford
                                ? 'bg-white/5 hover:bg-white/10 border-white/12 text-slate-200 cursor-pointer'
                                : 'bg-white/4 border-white/8 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5 mb-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-300 truncate">
                                {snd.brand}
                              </span>
                              <span
                                className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                                style={{ backgroundColor: snd.ledHex }}
                              />
                            </div>
                            <div className="text-xs font-bold truncate leading-tight">
                              {snd.name}
                            </div>
                            <div className="mt-1 text-[10px] font-mono-num text-slate-300 flex items-center justify-between">
                              <span>{snd.rmsWatts}W RMS</span>
                              <span>
                                {snd.subCount}x{snd.subInch}&quot; · {snd.ampCount} Amfi
                              </span>
                            </div>
                            <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono-num">
                              {activeSnd ? (
                                <span className="text-emerald-300 font-bold">Takılı ✓</span>
                              ) : ownedSnd ? (
                                <span className="text-sky-300 font-semibold">Envanterde · Tak</span>
                              ) : (
                                <span className="text-amber-300 font-semibold">
                                  Satın Al · {formatMoneyTRY(snd.price)}
                                </span>
                              )}
                              <span className="text-[9px] text-slate-400">
                                {snd.slot === 'overhead_bar' ? 'Tavan' : 'Kabin'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

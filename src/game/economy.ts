import { ACCESSORY_ITEMS, DEFAULT_ACCESSORIES, DEFAULT_WHEEL_SETTINGS, ENGINE_TIERS, LIVERY_PRESETS, getTruckById } from './catalog';
import { DEFAULT_DRIVER_APPEARANCE, sanitizeDriverAppearance } from './character';
import { DEFAULT_SOUND_SYSTEM_SETTINGS, getSoundSystemById } from './soundSystems';
import type { DeliverySummary, FreightJob, LiveryId, SaveData, SoundSystemSettings, TruckAccessories, WheelSettings } from './types';

export const SAVE_STORAGE_KEY = 'yolkaptan_save_v1';
export const VIP_MONEY_THRESHOLD = 100_000_000_000;
export const VIP_UNLIMITED_MONEY = 999_999_999_999;

export function isVipMoney(amount: number): boolean {
  return !Number.isFinite(amount) || amount >= VIP_MONEY_THRESHOLD;
}

export function isLikelyMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return (
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (window.matchMedia?.('(pointer: coarse)').matches &&
      Math.min(window.screen.width, window.screen.height) <= 900)
  );
}

export function sanitizeDriverName(raw: unknown, fallback = 'Kaptan'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[<>]/g, '').trim().slice(0, 20);
  return cleaned || fallback;
}

export function getDefaultWheelSettings(mobile = isLikelyMobileDevice()): WheelSettings {
  return mobile
    ? {
        ...DEFAULT_WHEEL_SETTINGS,
        graphicsPreset: 'high',
        shadowQuality: 'off',
        upscaleMode: 'quality',
        casSharpness: 0.35,
        cinematicGrade: false,
        volumetricBeams: false,
        particlesEnabled: true,
      }
    : { ...DEFAULT_WHEEL_SETTINGS };
}

export function createDefaultSave(): SaveData {
  const mobile = isLikelyMobileDevice();
  let storedName = '';
  try {
    storedName = typeof localStorage !== 'undefined' ? localStorage.getItem('yolkaptan_driver_name') ?? '' : '';
  } catch {
    storedName = '';
  }
  const driverName = sanitizeDriverName(
    storedName,
    `Kaptan${Math.floor(10 + Math.random() * 89)}`
  );
  return {
    version: 1,
    money: VIP_UNLIMITED_MONEY,
    xp: 0,
    completedJobs: 0,
    totalDistanceKm: 0,
    ownedTruckIds: ['toros-420'],
    activeTruckId: 'toros-420',
    truckPaints: {
      'toros-420': '#7c96bd',
    },
    truckEngineTiers: {
      'toros-420': 0,
    },
    truckSuspensions: {
      'toros-420': { height: 'normal', stiffness: 'balanced' },
    },
    truckLiveries: {
      'toros-420': 'solid',
    },
    truckAccessories: {
      'toros-420': { ...DEFAULT_ACCESSORIES },
    },
    ownedLiveries: ['solid'],
    ownedAccessories: {},
    ownedSoundSystemIds: [],
    truckSoundSystems: {},
    soundSystemSettings: { ...DEFAULT_SOUND_SYSTEM_SETTINGS },
    wheelSettings: getDefaultWheelSettings(mobile),
    driverName,
    driverAppearance: { ...DEFAULT_DRIVER_APPEARANCE },
    mobilePerfV2: mobile ? true : undefined,
    mobilePerfV3: mobile ? true : undefined,
    mobilePerfV4: mobile ? true : undefined,
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const base = createDefaultSave();
    const mobile = isLikelyMobileDevice();
    const needsMobilePerfMigration = mobile && !parsed.mobilePerfV3;
    const needsMobileCrispUpgrade = mobile && !parsed.mobilePerfV4;
    const safeNum = (v: unknown, fallback: number, min = 0) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(min, v) : fallback;
    const ownedTruckIds =
      Array.isArray(parsed.ownedTruckIds) && parsed.ownedTruckIds.length > 0
        ? Array.from(new Set(parsed.ownedTruckIds.filter((id): id is string => typeof id === 'string' && getTruckById(id).id === id)))
        : base.ownedTruckIds;
    const finalOwned = ownedTruckIds.length > 0 ? ownedTruckIds : base.ownedTruckIds;
    const activeTruckId =
      typeof parsed.activeTruckId === 'string' && finalOwned.includes(parsed.activeTruckId)
        ? parsed.activeTruckId
        : finalOwned[0];
    const validModes = ['performance', 'balanced', 'quality', 'ultra'] as const;
    const rawMode = parsed.wheelSettings?.upscaleMode;
    let upscaleMode = needsMobilePerfMigration
      ? base.wheelSettings.upscaleMode
      : validModes.includes(rawMode as typeof validModes[number])
        ? (rawMode as typeof validModes[number])
        : base.wheelSettings.upscaleMode;
    if (needsMobileCrispUpgrade && (upscaleMode === 'balanced' || upscaleMode === 'performance')) {
      upscaleMode = 'quality';
    }
    const rawTod = parsed.wheelSettings?.timeOfDay;
    const timeOfDay =
      rawTod === 'morning' || rawTod === 'sunset' || rawTod === 'night'
        ? rawTod
        : base.wheelSettings.timeOfDay;

    const validGfx = ['low', 'medium', 'high', 'ultra'] as const;
    const rawGfx = parsed.wheelSettings?.graphicsPreset;
    let graphicsPreset = needsMobilePerfMigration
      ? base.wheelSettings.graphicsPreset
      : validGfx.includes(rawGfx as typeof validGfx[number])
        ? (rawGfx as typeof validGfx[number])
        : base.wheelSettings.graphicsPreset;
    if (needsMobileCrispUpgrade && (graphicsPreset === 'low' || graphicsPreset === 'medium')) {
      graphicsPreset = 'high';
    }
    const validShadow = ['off', 'medium', 'high', 'ultra'] as const;
    const rawShadow = parsed.wheelSettings?.shadowQuality;
    const shadowQuality = needsMobilePerfMigration
      ? base.wheelSettings.shadowQuality
      : validShadow.includes(rawShadow as typeof validShadow[number])
        ? (rawShadow as typeof validShadow[number])
        : base.wheelSettings.shadowQuality;
    const validWeather = ['clear', 'cloudy', 'rain', 'storm', 'fog'] as const;
    const rawWeather = parsed.wheelSettings?.weather;
    const weather = validWeather.includes(rawWeather as typeof validWeather[number])
      ? (rawWeather as typeof validWeather[number])
      : base.wheelSettings.weather;

    const mergedAccessories: Record<string, TruckAccessories> = { ...base.truckAccessories };
    if (parsed.truckAccessories && typeof parsed.truckAccessories === 'object') {
      for (const [tid, acc] of Object.entries(parsed.truckAccessories)) {
        if (acc && typeof acc === 'object') {
          mergedAccessories[tid] = { ...DEFAULT_ACCESSORIES, ...acc };
        }
      }
    }

    return {
      ...base,
      ...parsed,
      mobilePerfV2: mobile ? true : parsed.mobilePerfV2,
      mobilePerfV3: mobile ? true : parsed.mobilePerfV3,
      mobilePerfV4: mobile ? true : parsed.mobilePerfV4,
      money: VIP_UNLIMITED_MONEY,
      xp: safeNum(parsed.xp, base.xp, 0),
      completedJobs: Math.round(safeNum(parsed.completedJobs, base.completedJobs, 0)),
      totalDistanceKm: Math.round(safeNum(parsed.totalDistanceKm, base.totalDistanceKm, 0)),
      ownedTruckIds: finalOwned,
      activeTruckId,
      truckPaints: { ...base.truckPaints, ...(parsed.truckPaints ?? {}) },
      truckEngineTiers: { ...base.truckEngineTiers, ...(parsed.truckEngineTiers ?? {}) },
      truckSuspensions: { ...base.truckSuspensions, ...(parsed.truckSuspensions ?? {}) },
      truckLiveries: { ...base.truckLiveries, ...(parsed.truckLiveries ?? {}) },
      truckAccessories: mergedAccessories,
      ownedLiveries: Array.isArray(parsed.ownedLiveries) && parsed.ownedLiveries.length > 0
        ? Array.from(new Set(['solid', ...parsed.ownedLiveries]))
        : base.ownedLiveries,
      ownedAccessories: parsed.ownedAccessories && typeof parsed.ownedAccessories === 'object'
        ? parsed.ownedAccessories
        : {},
      ownedSoundSystemIds: Array.isArray(parsed.ownedSoundSystemIds)
        ? parsed.ownedSoundSystemIds.filter((id): id is string => typeof id === 'string')
        : [],
      truckSoundSystems: parsed.truckSoundSystems && typeof parsed.truckSoundSystems === 'object'
        ? { ...parsed.truckSoundSystems }
        : {},
      soundSystemSettings: {
        ...DEFAULT_SOUND_SYSTEM_SETTINGS,
        ...(parsed.soundSystemSettings && typeof parsed.soundSystemSettings === 'object' ? parsed.soundSystemSettings : {}),
      } as SoundSystemSettings,
      driverName: sanitizeDriverName(parsed.driverName, base.driverName ?? 'Kaptan'),
      driverAppearance: sanitizeDriverAppearance(parsed.driverAppearance),
      wheelSettings: {
        ...base.wheelSettings,
        ...(parsed.wheelSettings ?? {}),
        upscaleMode,
        timeOfDay,
        graphicsPreset,
        shadowQuality,
        weather,
        casSharpness: needsMobilePerfMigration
          ? (base.wheelSettings.casSharpness ?? 0.35)
          : Math.min(1, safeNum(parsed.wheelSettings?.casSharpness, base.wheelSettings.casSharpness ?? 0.44, 0)),
        ambientVolume: Math.min(1, safeNum(parsed.wheelSettings?.ambientVolume, base.wheelSettings.ambientVolume ?? 0.75, 0)),
        autoDayNight: typeof parsed.wheelSettings?.autoDayNight === 'boolean' ? parsed.wheelSettings.autoDayNight : base.wheelSettings.autoDayNight,
        cinematicGrade: needsMobilePerfMigration
          ? base.wheelSettings.cinematicGrade
          : typeof parsed.wheelSettings?.cinematicGrade === 'boolean'
            ? parsed.wheelSettings.cinematicGrade
            : base.wheelSettings.cinematicGrade,
        volumetricBeams: needsMobilePerfMigration
          ? base.wheelSettings.volumetricBeams
          : typeof parsed.wheelSettings?.volumetricBeams === 'boolean'
            ? parsed.wheelSettings.volumetricBeams
            : base.wheelSettings.volumetricBeams,
        particlesEnabled: typeof parsed.wheelSettings?.particlesEnabled === 'boolean' ? parsed.wheelSettings.particlesEnabled : base.wheelSettings.particlesEnabled,
        trafficEnabled: typeof parsed.wheelSettings?.trafficEnabled === 'boolean' ? parsed.wheelSettings.trafficEnabled : base.wheelSettings.trafficEnabled,
        hShifterButtons:
          parsed.wheelSettings?.hShifterButtons && typeof parsed.wheelSettings.hShifterButtons === 'object'
            ? { ...parsed.wheelSettings.hShifterButtons }
            : {},
        steeringAxis: {
          ...base.wheelSettings.steeringAxis,
          ...(parsed.wheelSettings?.steeringAxis ?? {}),
        },
        throttleAxis: {
          ...base.wheelSettings.throttleAxis,
          ...(parsed.wheelSettings?.throttleAxis ?? {}),
        },
        brakeAxis: {
          ...base.wheelSettings.brakeAxis,
          ...(parsed.wheelSettings?.brakeAxis ?? {}),
        },
        clutchAxis: {
          ...base.wheelSettings.clutchAxis,
          ...(parsed.wheelSettings?.clutchAxis ?? {}),
        },
      },
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors safely
  }
}

export interface PurchaseResult {
  ok: boolean;
  reason?: 'already-owned' | 'insufficient-funds' | 'not-found';
  nextSave: SaveData;
}

export function purchaseTruck(save: SaveData, truckId: string): PurchaseResult {
  const truck = getTruckById(truckId);
  if (!truck || truck.id !== truckId) {
    return { ok: false, reason: 'not-found', nextSave: save };
  }
  if (save.ownedTruckIds.includes(truckId)) {
    return { ok: false, reason: 'already-owned', nextSave: save };
  }
  if (!isVipMoney(save.money) && save.money < truck.price) {
    return { ok: false, reason: 'insufficient-funds', nextSave: save };
  }
  const nextSave: SaveData = {
    ...save,
    money: isVipMoney(save.money) ? VIP_UNLIMITED_MONEY : save.money - truck.price,
    ownedTruckIds: [...save.ownedTruckIds, truckId],
    activeTruckId: truckId,
    truckPaints: {
      ...save.truckPaints,
      [truckId]: save.truckPaints[truckId] ?? truck.defaultColor,
    },
    truckEngineTiers: {
      ...save.truckEngineTiers,
      [truckId]: save.truckEngineTiers[truckId] ?? 0,
    },
  };
  return { ok: true, nextSave };
}

export function upgradeTruckEngine(save: SaveData, truckId: string, targetTier: number): PurchaseResult {
  if (!save.ownedTruckIds.includes(truckId)) {
    return { ok: false, reason: 'not-found', nextSave: save };
  }
  const currentTier = save.truckEngineTiers[truckId] ?? 0;
  if (targetTier <= currentTier || targetTier >= ENGINE_TIERS.length) {
    return { ok: false, reason: 'already-owned', nextSave: save };
  }
  const tierDef = ENGINE_TIERS[targetTier];
  if (!isVipMoney(save.money) && save.money < tierDef.cost) {
    return { ok: false, reason: 'insufficient-funds', nextSave: save };
  }
  const nextSave: SaveData = {
    ...save,
    money: isVipMoney(save.money) ? VIP_UNLIMITED_MONEY : save.money - tierDef.cost,
    truckEngineTiers: {
      ...save.truckEngineTiers,
      [truckId]: targetTier,
    },
  };
  return { ok: true, nextSave };
}

export function calculateDeliverySummary(
  job: FreightJob,
  currentMoney: number,
  elapsedSec: number,
  damageDeltaPercent: number,
  fuelUsedL: number
): DeliverySummary {
  const clampedDamage = Math.max(0, Math.min(100, damageDeltaPercent));
  const timeBonus =
    elapsedSec <= job.timeBonusSec
      ? Math.round(job.baseReward * 0.2 * (1 - elapsedSec / Math.max(1, job.timeBonusSec * 1.4)))
      : 0;
  const penaltyRate = job.fragile ? 0.012 : 0.006;
  const damagePenalty = Math.round(job.baseReward * clampedDamage * penaltyRate);
  const totalEarned = Math.max(Math.round(job.baseReward * 0.35), job.baseReward + timeBonus - damagePenalty);

  return {
    job,
    baseReward: job.baseReward,
    timeBonus,
    damagePenalty,
    totalEarned,
    elapsedSec: Math.round(elapsedSec),
    damagePercent: Math.round(clampedDamage),
    fuelUsedL: Math.round(Math.max(0, fuelUsedL)),
    newBalance: isVipMoney(currentMoney) ? VIP_UNLIMITED_MONEY : currentMoney + totalEarned,
  };
}

export function formatMoneyTRY(amount: number): string {
  if (isVipMoney(amount)) {
    return 'VIP · ∞ ₺';
  }
  return `₺${Math.round(amount).toLocaleString('tr-TR')}`;
}

export function selectOrBuyLivery(
  save: SaveData,
  truckId: string,
  liveryId: LiveryId
): PurchaseResult {
  const preset = LIVERY_PRESETS.find((l) => l.id === liveryId);
  if (!preset) return { ok: false, reason: 'not-found', nextSave: save };
  const owned = save.ownedLiveries.includes(liveryId);
  if (!owned && !isVipMoney(save.money) && save.money < preset.cost) {
    return { ok: false, reason: 'insufficient-funds', nextSave: save };
  }
  return {
    ok: true,
    nextSave: {
      ...save,
      money: owned ? save.money : isVipMoney(save.money) ? VIP_UNLIMITED_MONEY : save.money - preset.cost,
      ownedLiveries: owned ? save.ownedLiveries : [...save.ownedLiveries, liveryId],
      truckLiveries: { ...save.truckLiveries, [truckId]: liveryId },
    },
  };
}

export function toggleOrBuyAccessory(
  save: SaveData,
  truckId: string,
  key: keyof TruckAccessories
): PurchaseResult & { enabled?: boolean } {
  const item = ACCESSORY_ITEMS.find((a) => a.key === key);
  if (!item) return { ok: false, reason: 'not-found', nextSave: save };
  const ownedList = save.ownedAccessories[truckId] ?? [];
  const isOwned = ownedList.includes(key);
  const currentAcc = { ...DEFAULT_ACCESSORIES, ...(save.truckAccessories[truckId] ?? {}) };
  if (!isOwned && !isVipMoney(save.money) && save.money < item.cost) {
    return { ok: false, reason: 'insufficient-funds', nextSave: save };
  }
  const nextEnabled = isOwned ? !currentAcc[key] : true;
  return {
    ok: true,
    enabled: nextEnabled,
    nextSave: {
      ...save,
      money: isOwned ? save.money : isVipMoney(save.money) ? VIP_UNLIMITED_MONEY : save.money - item.cost,
      ownedAccessories: {
        ...save.ownedAccessories,
        [truckId]: isOwned ? ownedList : [...ownedList, key],
      },
      truckAccessories: {
        ...save.truckAccessories,
        [truckId]: { ...currentAcc, [key]: nextEnabled },
      },
    },
  };
}

export function buyOrSelectSoundSystem(
  save: SaveData,
  truckId: string,
  systemId: string | null
): PurchaseResult & { installedId: string | null } {
  const currentMap = save.truckSoundSystems ?? {};
  if (!systemId) {
    return {
      ok: true,
      installedId: null,
      nextSave: {
        ...save,
        truckSoundSystems: { ...currentMap, [truckId]: null },
      },
    };
  }

  const spec = getSoundSystemById(systemId);
  if (!spec) {
    return { ok: false, reason: 'not-found', installedId: currentMap[truckId] ?? null, nextSave: save };
  }

  const owned = save.ownedSoundSystemIds ?? [];
  const isOwned = owned.includes(systemId);
  if (!isOwned && !isVipMoney(save.money) && save.money < spec.price) {
    return { ok: false, reason: 'insufficient-funds', installedId: currentMap[truckId] ?? null, nextSave: save };
  }

  return {
    ok: true,
    installedId: systemId,
    nextSave: {
      ...save,
      money: isOwned ? save.money : isVipMoney(save.money) ? VIP_UNLIMITED_MONEY : save.money - spec.price,
      ownedSoundSystemIds: isOwned ? owned : [...owned, systemId],
      truckSoundSystems: { ...currentMap, [truckId]: systemId },
    },
  };
}

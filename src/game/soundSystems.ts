import type {
  SoundSystemCategory,
  SoundSystemChassisStyle,
  SoundSystemSettings,
  SoundSystemSpec,
} from './types';

export const DEFAULT_SOUND_SYSTEM_SETTINGS: SoundSystemSettings = {
  enabled: true,
  bassGainDb: 7,
  subFreqHz: 68,
  midGainDb: 1,
  trebleGainDb: 3,
  loudness: true,
  cabReverb: 0.24,
  ledMode: 'bass_pulse',
  exteriorAudible: true,
};

export const SOUND_SYSTEM_CATEGORIES: Array<{ id: 'all' | SoundSystemCategory; label: string }> = [
  { id: 'all', label: 'Tümü (300)' },
  { id: 'cabin_sub', label: 'Kabin Bass' },
  { id: 'spl_wall', label: 'SPL Duvar' },
  { id: 'line_array', label: 'Tavan Line Array' },
  { id: 'hi_fi', label: 'Hi-Fi & Stüdyo' },
  { id: 'exterior_show', label: 'Dış Show & Horn' },
];

interface BrandDef {
  brand: string;
  origin: string;
  accentHex: string;
  ledHex: string;
  cabinetColor: string;
  coneColor: string;
  finish: SoundSystemSpec['finish'];
}

const BRAND_DEFS: BrandDef[] = [
  { brand: 'Pioneer', origin: 'JP', accentHex: '#ef4444', ledHex: '#ef4444', cabinetColor: '#13161d', coneColor: '#232834', finish: 'carbon' },
  { brand: 'Kicker', origin: 'US', accentHex: '#f97316', ledHex: '#fb923c', cabinetColor: '#141519', coneColor: '#1e2028', finish: 'matte_kevlar' },
  { brand: 'JBL', origin: 'US', accentHex: '#f59e0b', ledHex: '#f59e0b', cabinetColor: '#161920', coneColor: '#262b36', finish: 'piano_black' },
  { brand: 'Alpine', origin: 'JP', accentHex: '#38bdf8', ledHex: '#0ea5e9', cabinetColor: '#111824', coneColor: '#1e293b', finish: 'brushed_alu' },
  { brand: 'Reiss Audio', origin: 'TR', accentHex: '#22c55e', ledHex: '#22c55e', cabinetColor: '#121815', coneColor: '#1a2420', finish: 'carbon' },
  { brand: 'For-X', origin: 'TR', accentHex: '#a855f7', ledHex: '#c084fc', cabinetColor: '#17121f', coneColor: '#231c30', finish: 'custom_acrylic' },
  { brand: 'Soundmax', origin: 'TR', accentHex: '#ec4899', ledHex: '#f472b6', cabinetColor: '#1a131b', coneColor: '#2a1d2c', finish: 'piano_black' },
  { brand: 'Focal', origin: 'FR', accentHex: '#eab308', ledHex: '#facc15', cabinetColor: '#1b1a16', coneColor: '#b48a1e', finish: 'matte_kevlar' },
  { brand: 'Rockford Fosgate', origin: 'US', accentHex: '#dc2626', ledHex: '#f87171', cabinetColor: '#121318', coneColor: '#1f222a', finish: 'brushed_alu' },
  { brand: 'Hertz', origin: 'IT', accentHex: '#fb923c', ledHex: '#fdba74', cabinetColor: '#171513', coneColor: '#2b241f', finish: 'carbon' },
  { brand: 'Audison', origin: 'IT', accentHex: '#06b6d4', ledHex: '#22d3ee', cabinetColor: '#10181d', coneColor: '#1c2b33', finish: 'brushed_alu' },
  { brand: 'Sundown Audio', origin: 'US', accentHex: '#3b82f6', ledHex: '#60a5fa', cabinetColor: '#12151f', coneColor: '#1d2434', finish: 'custom_acrylic' },
  { brand: 'DD Audio', origin: 'US', accentHex: '#e11d48', ledHex: '#fb7185', cabinetColor: '#161217', coneColor: '#261d28', finish: 'carbon' },
  { brand: 'Kenwood', origin: 'JP', accentHex: '#14b8a6', ledHex: '#2dd4bf', cabinetColor: '#121a1a', coneColor: '#1e2c2c', finish: 'piano_black' },
  { brand: 'Mobass', origin: 'TR', accentHex: '#84cc16', ledHex: '#a3e635', cabinetColor: '#151912', coneColor: '#242b1c', finish: 'matte_kevlar' },
];

interface SeriesTierDef {
  series: string;
  category: SoundSystemCategory;
  chassisStyle: SoundSystemChassisStyle;
  slot: SoundSystemSpec['slot'];
  rmsBase: number;
  subCount: number;
  subInch: number;
  tweeterCount: number;
  ampCount: number;
  priceBase: number;
  desc: string;
}

const SERIES_TIERS: SeriesTierDef[] = [
  {
    series: 'Street Compact 8"',
    category: 'cabin_sub',
    chassisStyle: 'corner_bass_cannon',
    slot: 'sleeper_wall',
    rmsBase: 450,
    subCount: 1,
    subInch: 8,
    tweeterCount: 2,
    ampCount: 1,
    priceBase: 8500,
    desc: 'Kompakt kabin köşesi tüp subwoofer ve 2x neodimyum tweeter',
  },
  {
    series: 'Champion Twin 10"',
    category: 'cabin_sub',
    chassisStyle: 'twin_sub_box',
    slot: 'sleeper_wall',
    rmsBase: 900,
    subCount: 2,
    subInch: 10,
    tweeterCount: 2,
    ampCount: 1,
    priceBase: 16000,
    desc: 'Çift 10 inç portlu refleks kabin ve alüminyum monoblok amfi',
  },
  {
    series: 'Anadol Punch 12"',
    category: 'cabin_sub',
    chassisStyle: 'twin_sub_box',
    slot: 'sleeper_wall',
    rmsBase: 1450,
    subCount: 2,
    subInch: 12,
    tweeterCount: 4,
    ampCount: 2,
    priceBase: 26500,
    desc: 'Kevlar konili çift 12 inç bass kabini ve çift soğutuculu amfi',
  },
  {
    series: 'Studio Reference Hi-Res',
    category: 'hi_fi',
    chassisStyle: 'trunk_amp_rack',
    slot: 'sleeper_wall',
    rmsBase: 1100,
    subCount: 2,
    subInch: 10,
    tweeterCount: 4,
    ampCount: 2,
    priceBase: 31000,
    desc: 'Class-AB audiophile amfi rafı, karbon orta frekans ve ipek kubbe tizler',
  },
  {
    series: 'Hi-Fi Reference MK2',
    category: 'hi_fi',
    chassisStyle: 'trunk_amp_rack',
    slot: 'sleeper_wall',
    rmsBase: 1600,
    subCount: 2,
    subInch: 12,
    tweeterCount: 6,
    ampCount: 3,
    priceBase: 44000,
    desc: 'Üç amfili DSP kontrollü stüdyo duvarı ve yüksek çözünürlüklü crossover',
  },
  {
    series: 'Overhead Line Array X4',
    category: 'line_array',
    chassisStyle: 'overhead_line_array',
    slot: 'overhead_bar',
    rmsBase: 1850,
    subCount: 2,
    subInch: 8,
    tweeterCount: 6,
    ampCount: 2,
    priceBase: 38000,
    desc: 'Tavan üstü alüminyum line-array bar, 4x midrange ve LED VU metre',
  },
  {
    series: 'Tourismo Roof Array',
    category: 'line_array',
    chassisStyle: 'overhead_line_array',
    slot: 'overhead_bar',
    rmsBase: 2400,
    subCount: 4,
    subInch: 8,
    tweeterCount: 8,
    ampCount: 2,
    priceBase: 54000,
    desc: 'Yüksek tavan kabin ve otobüs salonu için 360° surround tavan array',
  },
  {
    series: 'SPL Quad Wall 12"',
    category: 'spl_wall',
    chassisStyle: 'quad_spl_wall',
    slot: 'sleeper_wall',
    rmsBase: 3200,
    subCount: 4,
    subInch: 12,
    tweeterCount: 4,
    ampCount: 2,
    priceBase: 69000,
    desc: '4x12 inç yarışma tipi SPL bass duvarı, bakır sargılı çift mıknatıs',
  },
  {
    series: 'Extreme Quad 15"',
    category: 'spl_wall',
    chassisStyle: 'quad_spl_wall',
    slot: 'sleeper_wall',
    rmsBase: 4600,
    subCount: 4,
    subInch: 15,
    tweeterCount: 6,
    ampCount: 3,
    priceBase: 98000,
    desc: '4x15 inç dev ekskürsiyonlu karbon bass duvarı ve 3x dijital amfi',
  },
  {
    series: 'Horn Show Outdoor PRO',
    category: 'exterior_show',
    chassisStyle: 'overhead_line_array',
    slot: 'overhead_bar',
    rmsBase: 3600,
    subCount: 4,
    subInch: 10,
    tweeterCount: 8,
    ampCount: 3,
    priceBase: 76000,
    desc: 'Dış mekan konvoy & şov amaçlı titanium compression horn hoparlör grubu',
  },
  {
    series: 'Convoy Mega Horn 15"',
    category: 'exterior_show',
    chassisStyle: 'quad_spl_wall',
    slot: 'sleeper_wall',
    rmsBase: 5400,
    subCount: 4,
    subInch: 15,
    tweeterCount: 8,
    ampCount: 3,
    priceBase: 118000,
    desc: 'Açık hava festival basıncında kabin & dış yayına özel horn + sub kule',
  },
  {
    series: 'Octa Concert Wall 6000',
    category: 'spl_wall',
    chassisStyle: 'octa_concert_wall',
    slot: 'sleeper_wall',
    rmsBase: 6500,
    subCount: 8,
    subInch: 12,
    tweeterCount: 8,
    ampCount: 4,
    priceBase: 148000,
    desc: '8x12 inç dev konser duvarı, 4x köprülü monoblok amfi ve tam RGB spektrum',
  },
  {
    series: 'Titanium Bass Cannon V1',
    category: 'cabin_sub',
    chassisStyle: 'corner_bass_cannon',
    slot: 'sleeper_wall',
    rmsBase: 1200,
    subCount: 1,
    subInch: 15,
    tweeterCount: 4,
    ampCount: 1,
    priceBase: 22000,
    desc: 'Derin frekanslı 15 inç akustik bass topu ve titanyum dome tizler',
  },
  {
    series: 'Diamond Showcase Octa',
    category: 'exterior_show',
    chassisStyle: 'octa_concert_wall',
    slot: 'sleeper_wall',
    rmsBase: 8200,
    subCount: 8,
    subInch: 15,
    tweeterCount: 10,
    ampCount: 4,
    priceBase: 195000,
    desc: 'Akrilik pencereli 8x15 inç şov duvarı, dev port tüpleri ve 16kW peak güç',
  },
  {
    series: 'Audiophile Lounge Array',
    category: 'hi_fi',
    chassisStyle: 'overhead_line_array',
    slot: 'rear_lounge',
    rmsBase: 2100,
    subCount: 2,
    subInch: 12,
    tweeterCount: 6,
    ampCount: 2,
    priceBase: 48500,
    desc: 'Yatakhane / arka salon için sıcak tonal balanslı hi-fi kabin seti',
  },
  {
    series: 'SPL Dragster Twin 18"',
    category: 'spl_wall',
    chassisStyle: 'twin_sub_box',
    slot: 'sleeper_wall',
    rmsBase: 5100,
    subCount: 2,
    subInch: 18,
    tweeterCount: 4,
    ampCount: 3,
    priceBase: 112000,
    desc: 'Çift 18 inç yarışma subwooferı — 28 Hz sub-bass sarsıntı canavarı',
  },
  {
    series: 'Neon Club Rack 12"',
    category: 'hi_fi',
    chassisStyle: 'trunk_amp_rack',
    slot: 'sleeper_wall',
    rmsBase: 2800,
    subCount: 2,
    subInch: 12,
    tweeterCount: 6,
    ampCount: 3,
    priceBase: 62000,
    desc: 'Neon akrilik soğutmalı amfi raflı kulüp kalitesi kabin sistemi',
  },
  {
    series: 'Anatolia Road Show',
    category: 'exterior_show',
    chassisStyle: 'twin_sub_box',
    slot: 'sleeper_wall',
    rmsBase: 3900,
    subCount: 2,
    subInch: 15,
    tweeterCount: 8,
    ampCount: 2,
    priceBase: 84000,
    desc: 'Uzun yol mola buluşmaları için 8x bullet tweeter + çift 15 inç sub',
  },
  {
    series: 'SkyLine Bar PRO',
    category: 'line_array',
    chassisStyle: 'overhead_line_array',
    slot: 'overhead_bar',
    rmsBase: 3100,
    subCount: 4,
    subInch: 10,
    tweeterCount: 8,
    ampCount: 2,
    priceBase: 71000,
    desc: 'Karbon kasa tavan üstü line-array bar ve dijital ses işlemcisi',
  },
  {
    series: 'Titan Master 10K Edition',
    category: 'spl_wall',
    chassisStyle: 'octa_concert_wall',
    slot: 'sleeper_wall',
    rmsBase: 9800,
    subCount: 8,
    subInch: 15,
    tweeterCount: 12,
    ampCount: 4,
    priceBase: 245000,
    desc: '8x15 inç efsanevi Titan amiral gemisi — maksimum dB SPL ve RGB ışık şovu',
  },
];

const EDITIONS = ['Black', 'Pro', 'Carbon', 'Titanium', 'Ultra', 'Stage', 'Apex', 'Legend', 'Studio', 'SPL'];
const FINISH_CYCLE: SoundSystemSpec['finish'][] = ['carbon', 'piano_black', 'brushed_alu', 'matte_kevlar', 'custom_acrylic'];

function buildCatalog300(): SoundSystemSpec[] {
  const list: SoundSystemSpec[] = [];
  for (let b = 0; b < BRAND_DEFS.length; b++) {
    const brand = BRAND_DEFS[b];
    for (let t = 0; t < SERIES_TIERS.length; t++) {
      const tier = SERIES_TIERS[t];
      const idx = b * SERIES_TIERS.length + t;
      const edition = EDITIONS[(idx * 3 + t) % EDITIONS.length];
      const wattsScale = 0.88 + ((b % 5) * 0.06) + ((idx % 3) * 0.03);
      const rmsWatts = Math.round((tier.rmsBase * wattsScale) / 50) * 50;
      const peakWatts = Math.round((rmsWatts * 2.15) / 100) * 100;
      const priceScale = 0.85 + (b % 6) * 0.055;
      const price = Math.round((tier.priceBase * priceScale) / 250) * 250;
      const modelCode = `${tier.series.split(' ')[0].toUpperCase()}-${(b + 1) * 100 + t * 5}`;
      const finish = idx % 4 === 0 ? brand.finish : FINISH_CYCLE[(idx + b) % FINISH_CYCLE.length];

      const id = `snd-${String(idx + 1).padStart(3, '0')}-${brand.brand.toLowerCase().replace(/[^a-z0-9]+/g, '')}-${t + 1}`;
      const name = `${brand.brand} ${tier.series} ${edition}`;
      list.push({
        id,
        brand: brand.brand,
        model: `${modelCode} ${edition}`,
        name,
        category: tier.category,
        chassisStyle: tier.chassisStyle,
        rmsWatts,
        peakWatts,
        subCount: tier.subCount,
        subInch: tier.subInch,
        tweeterCount: tier.tweeterCount,
        ampCount: tier.ampCount,
        price,
        cabinetColor: brand.cabinetColor,
        coneColor: brand.coneColor,
        accentHex: brand.accentHex,
        ledHex: brand.ledHex,
        finish,
        slot: tier.slot,
        description: `${brand.brand} · ${rmsWatts.toLocaleString('tr-TR')}W RMS (${peakWatts.toLocaleString('tr-TR')}W Peak) · ${tier.desc}`,
      });
    }
  }
  return list;
}

export const SOUND_SYSTEM_CATALOG: SoundSystemSpec[] = buildCatalog300();

const BY_ID = new Map<string, SoundSystemSpec>(SOUND_SYSTEM_CATALOG.map((s) => [s.id, s]));

export function getSoundSystemById(id: string | null | undefined): SoundSystemSpec | null {
  if (!id) return null;
  return BY_ID.get(id) ?? null;
}

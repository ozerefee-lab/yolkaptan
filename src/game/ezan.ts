export type PrayerKey = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export interface PrayerSchedule {
  city: string;
  dateKey: string;
  timings: Record<PrayerKey, string>;
  source: 'diyanet-api' | 'fallback';
}

export interface NextPrayerInfo {
  nextKey: PrayerKey;
  nextLabel: string;
  nextTime: string;
  minutesUntil: number;
  lastPrayerKey: PrayerKey;
  lastPrayerLabel: string;
  minutesSinceLastPrayer: number;
  matchingKey: PrayerKey | null;
  matchingLabel: string | null;
  nowHHMM: string;
  dateKey: string;
}

export const PRAYER_META: Array<{ key: PrayerKey; label: string }> = [
  { key: 'Fajr', label: 'İmsak / Sabah' },
  { key: 'Dhuhr', label: 'Öğle' },
  { key: 'Asr', label: 'İkindi' },
  { key: 'Maghrib', label: 'Akşam' },
  { key: 'Isha', label: 'Yatsı' },
];

const PRAYER_CACHE_KEY = 'yolkaptan_diyanet_prayer_cache_v1';

const DEFAULT_TURKEY_TIMINGS: Record<PrayerKey, string> = {
  Fajr: '05:42',
  Dhuhr: '13:08',
  Asr: '16:12',
  Maghrib: '18:54',
  Isha: '20:16',
};

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function cleanTimeString(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const match = raw.match(/(\d{1,2}):(\d{2})/);
  if (!match) return fallback;
  const hh = String(Math.min(23, Math.max(0, parseInt(match[1], 10)))).padStart(2, '0');
  const mm = String(Math.min(59, Math.max(0, parseInt(match[2], 10)))).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getFallbackSchedule(city = 'Istanbul', now = new Date()): PrayerSchedule {
  return {
    city,
    dateKey: getLocalDateKey(now),
    timings: { ...DEFAULT_TURKEY_TIMINGS },
    source: 'fallback',
  };
}

/**
 * Fetches live real-world Turkish Diyanet İşleri Başkanlığı (method=13) prayer times
 * from the CORS-enabled AlAdhan API, cached daily per city in localStorage.
 */
export async function fetchDiyanetPrayerTimes(city = 'Istanbul'): Promise<PrayerSchedule> {
  const now = new Date();
  const dateKey = getLocalDateKey(now);

  try {
    const rawCache = localStorage.getItem(PRAYER_CACHE_KEY);
    if (rawCache) {
      const parsed = JSON.parse(rawCache) as PrayerSchedule;
      if (parsed && parsed.dateKey === dateKey && parsed.city === city && parsed.timings?.Maghrib) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5500);
    const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(
      city
    )}&country=Turkey&method=13`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as {
        data?: { timings?: Record<string, string> };
      };
      const t = json?.data?.timings;
      if (t) {
        const schedule: PrayerSchedule = {
          city,
          dateKey,
          timings: {
            Fajr: cleanTimeString(t.Fajr, DEFAULT_TURKEY_TIMINGS.Fajr),
            Dhuhr: cleanTimeString(t.Dhuhr, DEFAULT_TURKEY_TIMINGS.Dhuhr),
            Asr: cleanTimeString(t.Asr, DEFAULT_TURKEY_TIMINGS.Asr),
            Maghrib: cleanTimeString(t.Maghrib, DEFAULT_TURKEY_TIMINGS.Maghrib),
            Isha: cleanTimeString(t.Isha, DEFAULT_TURKEY_TIMINGS.Isha),
          },
          source: 'diyanet-api',
        };
        try {
          localStorage.setItem(PRAYER_CACHE_KEY, JSON.stringify(schedule));
        } catch {
          // ignore storage errors
        }
        return schedule;
      }
    }
  } catch {
    // Fall back silently offline or if blocked
  }

  return getFallbackSchedule(city, now);
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

export function getNextPrayerInfo(schedule: PrayerSchedule, now = new Date()): NextPrayerInfo {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const nowHHMM = `${hh}:${mm}`;
  const dateKey = getLocalDateKey(now);

  let matchingKey: PrayerKey | null = null;
  let matchingLabel: string | null = null;

  let lastPrayerKey: PrayerKey = PRAYER_META[PRAYER_META.length - 1].key;
  let lastPrayerLabel: string = PRAYER_META[PRAYER_META.length - 1].label;
  let minSince = 1440;

  for (const p of PRAYER_META) {
    const tStr = schedule.timings[p.key];
    if (tStr === nowHHMM) {
      matchingKey = p.key;
      matchingLabel = p.label;
    }
    const pMin = parseMinutes(tStr);
    const diff = pMin <= nowMin ? nowMin - pMin : 1440 - pMin + nowMin;
    if (diff < minSince) {
      minSince = diff;
      lastPrayerKey = p.key;
      lastPrayerLabel = p.label;
    }
  }

  for (const p of PRAYER_META) {
    const tStr = schedule.timings[p.key];
    const pMin = parseMinutes(tStr);
    if (pMin >= nowMin) {
      return {
        nextKey: p.key,
        nextLabel: p.label,
        nextTime: tStr,
        minutesUntil: pMin - nowMin,
        lastPrayerKey,
        lastPrayerLabel,
        minutesSinceLastPrayer: minSince,
        matchingKey,
        matchingLabel,
        nowHHMM,
        dateKey,
      };
    }
  }

  // After Isha: next prayer is tomorrow's Fajr
  const fajrTime = schedule.timings.Fajr;
  return {
    nextKey: 'Fajr',
    nextLabel: 'İmsak / Sabah',
    nextTime: fajrTime,
    minutesUntil: 1440 - nowMin + parseMinutes(fajrTime),
    lastPrayerKey,
    lastPrayerLabel,
    minutesSinceLastPrayer: minSince,
    matchingKey,
    matchingLabel,
    nowHHMM,
    dateKey,
  };
}

/**
 * Authentic Segah Makamı Ezan Player using real acoustic recording of the
 * famous Istanbul Segah Ezan, spatial distance attenuation, and smooth dome acoustics.
 */
export class PeacefulEzanPlayer {
  private audioEl: HTMLAudioElement | null = null;
  private active = false;
  private currentLabel = '';
  private muted = false;
  private masterVolume = 0.75;
  private spatialFactor = 0.65;
  private fadeMultiplier = 0;
  private fadeRafId: number | null = null;
  private fadeStartMs = 0;
  private onEndedCb: (() => void) | null = null;
  private endTimeout: number | null = null;

  constructor() {
    this.initAudioElement();
  }

  private initAudioElement(): void {
    if (typeof window === 'undefined') return;
    try {
      const el = new Audio();
      el.src = '/assets/audio/ezan_segah.mp3';
      el.preload = 'auto';
      el.volume = 0;
      el.onended = () => {
        const cb = this.onEndedCb;
        this.stop();
        cb?.();
      };
      this.audioEl = el;
    } catch {
      this.audioEl = null;
    }
  }

  public isPlaying(): boolean {
    return this.active;
  }

  public getCurrentLabel(): string {
    return this.currentLabel;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncVolume();
  }

  public setVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    this.syncVolume();
  }

  public setSpatialFactor(factor: number): void {
    this.spatialFactor = Math.max(0.18, Math.min(1, factor));
    this.syncVolume();
  }

  private syncVolume(): void {
    const targetVol =
      this.muted || !this.active
        ? 0
        : Math.max(0, Math.min(1, this.masterVolume * this.spatialFactor * 0.78 * this.fadeMultiplier));
    if (this.audioEl) {
      this.audioEl.volume = targetVol;
    }
  }

  private runFadeIn(): void {
    if (this.fadeRafId !== null) {
      window.cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
    const durationMs = 1800;
    this.fadeStartMs = performance.now();
    this.fadeMultiplier = 0;

    const step = (now: number) => {
      if (!this.active) {
        this.fadeRafId = null;
        return;
      }
      const t = Math.min(1, (now - this.fadeStartMs) / durationMs);
      this.fadeMultiplier = t * t * (3 - 2 * t);
      this.syncVolume();
      if (t < 1) {
        this.fadeRafId = window.requestAnimationFrame(step);
      } else {
        this.fadeRafId = null;
      }
    };

    this.fadeRafId = window.requestAnimationFrame(step);
  }

  public start(label: string, onEnded?: () => void): void {
    this.stop();
    this.active = true;
    this.currentLabel = label;
    this.onEndedCb = onEnded ?? null;

    if (!this.audioEl) {
      this.initAudioElement();
    }

    if (this.audioEl) {
      try {
        this.audioEl.currentTime = 0;
        this.fadeMultiplier = 0;
        this.syncVolume();
        const playPromise = this.audioEl.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              if (this.active) {
                this.runFadeIn();
              }
            })
            .catch(() => {
              this.stop();
            });
        } else {
          this.runFadeIn();
        }
      } catch {
        this.stop();
      }
    }

    // Safety auto-stop slightly after the 110.6s recording finishes
    if (this.endTimeout !== null) {
      window.clearTimeout(this.endTimeout);
    }
    this.endTimeout = window.setTimeout(() => {
      const cb = this.onEndedCb;
      this.stop();
      cb?.();
    }, 115000);
  }

  public stop(): void {
    this.active = false;
    this.currentLabel = '';
    this.fadeMultiplier = 0;
    this.onEndedCb = null;
    if (this.fadeRafId !== null) {
      window.cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
    if (this.endTimeout !== null) {
      window.clearTimeout(this.endTimeout);
      this.endTimeout = null;
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.audioEl.volume = 0;
      } catch {
        // ignore
      }
    }
  }

  public dispose(): void {
    this.stop();
    if (this.audioEl) {
      this.audioEl.onended = null;
      this.audioEl = null;
    }
  }
}


export type PhotoFilterId = 'natural' | 'sunset' | 'neon' | 'bw' | 'retro';

export interface YolGramComment {
  id: string;
  author: string;
  text: string;
  createdAt: number;
}

export interface YolGramPost {
  id: string;
  imageDataUrl: string;
  caption: string;
  city: string;
  truckName: string;
  authorName: string;
  filter: PhotoFilterId;
  createdAt: number;
  likes: number;
  likedByMe: boolean;
  comments: YolGramComment[];
}

export const PHOTO_FILTERS: Array<{ id: PhotoFilterId; label: string; cssFilter: string }> = [
  { id: 'natural', label: 'Doğal', cssFilter: 'none' },
  { id: 'sunset', label: 'Gün Batımı', cssFilter: 'sepia(0.28) saturate(1.38) contrast(1.06) brightness(1.03)' },
  { id: 'neon', label: 'Gece Neon', cssFilter: 'saturate(1.45) contrast(1.16) hue-rotate(-14deg)' },
  { id: 'bw', label: 'Siyah-Beyaz', cssFilter: 'grayscale(1) contrast(1.18)' },
  { id: 'retro', label: 'Retro Yol', cssFilter: 'sepia(0.45) contrast(0.95) brightness(0.98) saturate(0.9)' },
];

export function getPhotoFilterCss(id: PhotoFilterId): string {
  return PHOTO_FILTERS.find((f) => f.id === id)?.cssFilter ?? 'none';
}

const STORAGE_KEY = 'yolkaptan_yolgram_v1';
const MAX_POSTS = 24;

export function loadYolGramPosts(): YolGramPost[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is YolGramPost =>
        Boolean(p) &&
        typeof p.id === 'string' &&
        typeof p.imageDataUrl === 'string' &&
        p.imageDataUrl.startsWith('data:image/')
    );
  } catch {
    return [];
  }
}

export function saveYolGramPosts(posts: YolGramPost[]): boolean {
  const trimmed = posts.slice(0, MAX_POSTS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    return true;
  } catch {
    // If localStorage quota is tight on older phones, drop oldest posts safely
    for (let keep = Math.min(12, trimmed.length - 1); keep >= 1; keep -= 2) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed.slice(0, keep)));
        return true;
      } catch {
        // try smaller
      }
    }
    return false;
  }
}

export function applyFilterAndCompress(
  source: HTMLCanvasElement | HTMLVideoElement,
  filterId: PhotoFilterId,
  mirror = false,
  watermark?: { city: string; truckName: string }
): string {
  const srcW = (source instanceof HTMLVideoElement ? source.videoWidth : source.width) || 640;
  const srcH = (source instanceof HTMLVideoElement ? source.videoHeight : source.height) || 480;

  // Center-crop to crisp 4:3 framing so preview, feed, and shared file match 1:1
  const targetAspect = 4 / 3;
  const srcAspect = srcW / srcH;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcAspect > targetAspect) {
    sw = Math.round(srcH * targetAspect);
    sx = Math.round((srcW - sw) * 0.5);
  } else if (srcAspect < targetAspect) {
    sh = Math.round(srcW / targetAspect);
    sy = Math.round((srcH - sh) * 0.5);
  }

  const cw = Math.min(720, Math.max(480, sw));
  const ch = Math.round(cw / targetAspect);

  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const ctx = out.getContext('2d');
  if (!ctx) return '';

  ctx.save();
  ctx.filter = getPhotoFilterCss(filterId);
  if (mirror) {
    ctx.translate(cw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, cw, ch);
  ctx.restore();

  // Dynamically sized bottom-left stamp so city & truck name are never clipped
  if (watermark) {
    ctx.save();
    ctx.font = 'bold 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const rawLabel = `YOLGRAM · ${watermark.city} · ${watermark.truckName}`;
    const maxTextW = cw - 52;
    let label = rawLabel;
    while (label.length > 10 && ctx.measureText(label).width > maxTextW) {
      label = label.slice(0, -1);
    }
    if (label !== rawLabel) label = `${label.trimEnd()}…`;
    const pillW = Math.min(cw - 28, Math.ceil(ctx.measureText(label).width) + 24);
    ctx.fillStyle = 'rgba(10, 15, 23, 0.68)';
    ctx.beginPath();
    ctx.roundRect(14, ch - 44, pillW, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(label, 26, ch - 29);
    ctx.restore();
  }

  return out.toDataURL('image/jpeg', 0.84);
}

export async function shareOrDownloadPhoto(
  dataUrl: string,
  title: string,
  caption: string
): Promise<'shared' | 'downloaded' | 'failed'> {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const ext = blob.type.includes('png') ? 'png' : 'jpg';
    const file = new File([blob], `yolgram-${Date.now()}.${ext}`, { type: blob.type });

    if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        title,
        text: caption || 'YolKaptan Selfie!',
        files: [file],
      });
      return 'shared';
    }

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = file.name;
    a.click();
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

export function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'az önce';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min} dk önce`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} sa önce`;
  return `${Math.floor(hr / 24)} g önce`;
}

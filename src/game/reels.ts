import type { YolGramPost } from './yolgram';

export type ReelSceneKind =
  | 'bosphorus-sunset'
  | 'tunnel-night'
  | 'yolpet-tea'
  | 'mountain-curves'
  | 'kahvehane-break'
  | 'convoy-lights'
  | 'cockpit-night'
  | 'uludag-morning'
  | 'photo';

export interface ReelComment {
  id: string;
  author: string;
  text: string;
  createdAt: number;
}

export interface ReelItem {
  id: string;
  authorName: string;
  authorHandle: string;
  avatarBg: string;
  location: string;
  truckTag: string;
  caption: string;
  musicTitle: string;
  durationSec: number;
  likes: number;
  likedByMe: boolean;
  followed: boolean;
  comments: ReelComment[];
  sceneKind: ReelSceneKind;
  accentHex: string;
  gradientCss: string;
  imageDataUrl?: string;
  isUserPost?: boolean;
  createdAt: number;
}

const REELS_STORAGE_KEY = 'yolkaptan_reels_v1';

interface SavedReelState {
  likes: Record<string, { count: number; liked: boolean }>;
  followed: Record<string, boolean>;
  comments: Record<string, ReelComment[]>;
  userReels: ReelItem[];
}

export const BUILTIN_REELS: ReelItem[] = [
  {
    id: 'reel-bosphorus',
    authorName: 'Kaptan Emre 34',
    authorHandle: '@kaptan.emre34',
    avatarBg: '#d97706',
    location: '15 Temmuz Köprüsü · İstanbul',
    truckTag: 'Scania V8',
    caption: 'Boğaz üstünde gün batımı bir başka güzel... Yolculara selam, uzun yolcuya kolay gelsin! #istanbul #uzunyol',
    musicTitle: 'İstanbul Yolları · Orijinal Ses',
    durationSec: 18,
    likes: 1248,
    likedByMe: false,
    followed: false,
    comments: [
      { id: 'rc-1', author: 'Mehmet 06', text: 'Maşallah kaptan, ışığın bol olsun!', createdAt: Date.now() - 3_600_000 },
      { id: 'rc-2', author: 'Yusuf 16', text: 'Bu köprünün manzarası efsane gerçekten', createdAt: Date.now() - 1_800_000 },
    ],
    sceneKind: 'bosphorus-sunset',
    accentHex: '#f59e0b',
    gradientCss: 'linear-gradient(180deg, #1b1138 0%, #7c2d12 42%, #ea580c 66%, #0f172a 100%)',
    createdAt: Date.now() - 7_200_000,
  },
  {
    id: 'reel-tunnel',
    authorName: 'Bolu Gece Ekibi',
    authorHandle: '@bolu.gece',
    avatarBg: '#0284c7',
    location: 'Bolu Dağı Tüneli · Düzce',
    truckTag: 'Volvo FH16',
    caption: 'Gece 03:00 tünel geçişi... Turbo ıslığı yankılanıyor, kulaklıkları takın! #gecesürüşü #bolutüneli',
    musicTitle: 'Gece Vardiya Bass · Konvoy Mix',
    durationSec: 15,
    likes: 2894,
    likedByMe: false,
    followed: false,
    comments: [
      { id: 'rc-3', author: 'Ali 35', text: 'Egzoz sesi tünelde titretiyor 🔥', createdAt: Date.now() - 5_400_000 },
    ],
    sceneKind: 'tunnel-night',
    accentHex: '#38bdf8',
    gradientCss: 'linear-gradient(180deg, #020617 0%, #0f172a 55%, #1e293b 100%)',
    createdAt: Date.now() - 14_400_000,
  },
  {
    id: 'reel-tea',
    authorName: 'Usta Hasan',
    authorHandle: '@ustahasan.yol',
    avatarBg: '#b91c1c',
    location: 'YolPet Dinlenme Tesisi · Kocaeli',
    truckTag: 'Mercedes Actros',
    caption: '300 km sonra tırdan indik, ince bellide tavşan kanı çay molası! Yola devam etmeden nefes şart.',
    musicTitle: 'Uzun İnce Bir Yoldayım · Akustik',
    durationSec: 14,
    likes: 983,
    likedByMe: false,
    followed: false,
    comments: [
      { id: 'rc-4', author: 'Burak 41', text: 'Afiyet olsun abi, ben de 10 dk’ya geliyorum', createdAt: Date.now() - 4_200_000 },
    ],
    sceneKind: 'yolpet-tea',
    accentHex: '#fb7185',
    gradientCss: 'linear-gradient(180deg, #27131a 0%, #451a03 52%, #111827 100%)',
    createdAt: Date.now() - 21_600_000,
  },
  {
    id: 'reel-convoy',
    authorName: 'Marmara Konvoy',
    authorHandle: '@marmara.konvoy',
    avatarBg: '#7c3aed',
    location: 'TEM Otoyolu · Gebze',
    truckTag: '5 Araçlık Konvoy',
    caption: 'Tepe lambaları yandı, 5 tır tek sıra gidiyoruz! Katılmak isteyen Konvoy odasına gelsin #konvoy #yolkaptan',
    musicTitle: 'Hızlı Şerit · Elektronik Mix',
    durationSec: 21,
    likes: 3412,
    likedByMe: false,
    followed: false,
    comments: [
      { id: 'rc-5', author: 'Kaan 34', text: 'Oda kodu ne abi ben de geliyom', createdAt: Date.now() - 2_700_000 },
    ],
    sceneKind: 'convoy-lights',
    accentHex: '#a78bfa',
    gradientCss: 'linear-gradient(180deg, #09061a 0%, #1e1b4b 48%, #0c0a09 100%)',
    createdAt: Date.now() - 28_800_000,
  },
  {
    id: 'reel-curves',
    authorName: 'Ege Rüzgarı',
    authorHandle: '@ege.ruzgari35',
    avatarBg: '#059669',
    location: 'Bursa–İzmir Otoyolu',
    truckTag: 'DAF XG+',
    caption: 'Virajlarda dorseyi çizgide tutmanın keyfi... Retarder açık, manzara şahane #ege #izmir',
    musicTitle: 'Ege Akşamı · Synth',
    durationSec: 17,
    likes: 1620,
    likedByMe: false,
    followed: false,
    comments: [],
    sceneKind: 'mountain-curves',
    accentHex: '#34d399',
    gradientCss: 'linear-gradient(180deg, #064e3b 0%, #0f766e 38%, #1e293b 75%, #090d16 100%)',
    createdAt: Date.now() - 43_200_000,
  },
  {
    id: 'reel-cockpit',
    authorName: 'Kaptan Tarık 06',
    authorHandle: '@tarik.06',
    avatarBg: '#ea580c',
    location: 'Ankara Girişi · O-4',
    truckTag: 'MAN TGX',
    caption: 'Kabinde müzik açık, hız sabitleyici 88’de... Bu huzur başka hiçbir yerde yok #kokpit #tır',
    musicTitle: 'Ankara Gecesi · Lo-Fi Beat',
    durationSec: 19,
    likes: 2105,
    likedByMe: false,
    followed: false,
    comments: [
      { id: 'rc-6', author: 'Deniz 06', text: 'Sağ sağlim gel kaptan!', createdAt: Date.now() - 7_000_000 },
    ],
    sceneKind: 'cockpit-night',
    accentHex: '#fb923c',
    gradientCss: 'linear-gradient(180deg, #020617 0%, #172554 45%, #111827 100%)',
    createdAt: Date.now() - 57_600_000,
  },
  {
    id: 'reel-kahve',
    authorName: 'Yol Dostları',
    authorHandle: '@yoldostlari',
    avatarBg: '#ca8a04',
    location: 'Yol Boyu Kahvehanesi · Tekirdağ',
    truckTag: 'Iveco S-Way',
    caption: 'Tırı park edip kahvehaneye indik, iki el tavla ve bol muhabbet... Şoförlüğün en güzel yanı!',
    musicTitle: 'Kahvehane Havası · Saz',
    durationSec: 16,
    likes: 874,
    likedByMe: false,
    followed: false,
    comments: [],
    sceneKind: 'kahvehane-break',
    accentHex: '#facc15',
    gradientCss: 'linear-gradient(180deg, #1f160a 0%, #451a03 55%, #0c0a09 100%)',
    createdAt: Date.now() - 72_000_000,
  },
  {
    id: 'reel-uludag',
    authorName: 'Kaptan Selim 16',
    authorHandle: '@selim.bursa16',
    avatarBg: '#0ea5e9',
    location: 'Uludağ Etekleri · Bursa',
    truckTag: 'Renault T-High',
    caption: 'Sabah ayazında Uludağ’a karşı yola çıktık... Hava cam gibi, motor saat gibi! #bursa #uludağ',
    musicTitle: 'Sabah Serinliği · Akustik',
    durationSec: 15,
    likes: 1456,
    likedByMe: false,
    followed: false,
    comments: [],
    sceneKind: 'uludag-morning',
    accentHex: '#7dd3fc',
    gradientCss: 'linear-gradient(180deg, #0c4a6e 0%, #0284c7 36%, #bae6fd 62%, #1e293b 100%)',
    createdAt: Date.now() - 86_400_000,
  },
];

function readSavedState(): SavedReelState {
  try {
    const raw = localStorage.getItem(REELS_STORAGE_KEY);
    if (!raw) return { likes: {}, followed: {}, comments: {}, userReels: [] };
    const parsed = JSON.parse(raw) as Partial<SavedReelState>;
    return {
      likes: parsed.likes ?? {},
      followed: parsed.followed ?? {},
      comments: parsed.comments ?? {},
      userReels: Array.isArray(parsed.userReels) ? parsed.userReels : [],
    };
  } catch {
    return { likes: {}, followed: {}, comments: {}, userReels: [] };
  }
}

export function loadReels(): ReelItem[] {
  const saved = readSavedState();
  const applyState = (r: ReelItem): ReelItem => {
    const likeState = saved.likes[r.id];
    const extraComments = saved.comments[r.id] ?? [];
    return {
      ...r,
      likes: likeState ? likeState.count : r.likes,
      likedByMe: likeState ? likeState.liked : r.likedByMe,
      followed: saved.followed[r.id] ?? r.followed,
      comments: extraComments.length > 0 ? extraComments : r.comments,
    };
  };
  const userList = saved.userReels.map(applyState);
  const builtinList = BUILTIN_REELS.map(applyState);
  return [...userList, ...builtinList];
}

export function saveReels(reels: ReelItem[]): void {
  try {
    const likes: SavedReelState['likes'] = {};
    const followed: SavedReelState['followed'] = {};
    const comments: SavedReelState['comments'] = {};
    const userReels: ReelItem[] = [];

    for (const r of reels) {
      likes[r.id] = { count: r.likes, liked: r.likedByMe };
      if (r.followed) followed[r.id] = true;
      if (r.comments.length > 0) comments[r.id] = r.comments;
      if (r.isUserPost) userReels.push(r);
    }

    const payload: SavedReelState = {
      likes,
      followed,
      comments,
      userReels: userReels.slice(0, 15),
    };
    localStorage.setItem(REELS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function createReelFromPost(post: YolGramPost): ReelItem {
  const cleanHandle =
    '@' +
    post.authorName
      .toLowerCase()
      .replace(/[^a-z0-9çğıöşü]+/gi, '.')
      .replace(/^\.+|\.+$/g, '') || 'kaptan';
  return {
    id: `reel-user-${post.id}`,
    authorName: post.authorName,
    authorHandle: cleanHandle,
    avatarBg: '#f59e0b',
    location: post.city,
    truckTag: post.truckName,
    caption: post.caption,
    musicTitle: 'YolKaptan · Orijinal Ses',
    durationSec: 12,
    likes: 1,
    likedByMe: true,
    followed: false,
    comments: [],
    sceneKind: 'photo',
    accentHex: '#f59e0b',
    gradientCss: 'linear-gradient(180deg, #0b1018 0%, #111827 100%)',
    imageDataUrl: post.imageDataUrl,
    isUserPost: true,
    createdAt: post.createdAt,
  };
}

export function formatCompactCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace('.0', '')}B`;
  return String(n);
}

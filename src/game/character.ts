import * as THREE from 'three';
import type {
  DriverAppearance,
  DriverFacialHair,
  DriverHeadStyle,
  DriverOutfitStyle,
} from './types';

export const DEFAULT_DRIVER_APPEARANCE: DriverAppearance = {
  skinColor: '#e0ac84',
  shirtColor: '#1d4ed8',
  accentColor: '#f59e0b',
  pantsColor: '#1e293b',
  shoeColor: '#18181b',
  headStyle: 'cap',
  headColor: '#1e293b',
  hairColor: '#2a1f18',
  outfitStyle: 'jacket',
  facialHair: 'mustache',
  sunglasses: false,
};

export interface ColorSwatch {
  hex: string;
  label: string;
}

export const SKIN_TONES: ColorSwatch[] = [
  { hex: '#f1c7a6', label: 'Açık' },
  { hex: '#e0ac84', label: 'Buğday' },
  { hex: '#c88c63', label: 'Kumral' },
  { hex: '#a16b47', label: 'Esmer' },
  { hex: '#6f452d', label: 'Koyu' },
];

export const SHIRT_COLORS: ColorSwatch[] = [
  { hex: '#1d4ed8', label: 'Lacivert' },
  { hex: '#b91c1c', label: 'Bordo' },
  { hex: '#0f766e', label: 'Zümrüt' },
  { hex: '#d97706', label: 'Amber' },
  { hex: '#1e293b', label: 'Siyah' },
  { hex: '#f1f5f9', label: 'Beyaz' },
  { hex: '#ea580c', label: 'Turuncu' },
  { hex: '#6d28d9', label: 'Mor' },
];

export const ACCENT_COLORS: ColorSwatch[] = [
  { hex: '#f59e0b', label: 'Altın' },
  { hex: '#ef4444', label: 'Kırmızı' },
  { hex: '#38bdf8', label: 'Buz Mavi' },
  { hex: '#84cc16', label: 'Fosfor' },
  { hex: '#f8fafc', label: 'Beyaz' },
  { hex: '#111827', label: 'Siyah' },
];

export const PANTS_COLORS: ColorSwatch[] = [
  { hex: '#1e293b', label: 'Koyu Gri' },
  { hex: '#1e3a8a', label: 'Kot Mavi' },
  { hex: '#111827', label: 'Siyah' },
  { hex: '#3f4f28', label: 'Haki' },
  { hex: '#6b7280', label: 'Açık Gri' },
];

export const SHOE_COLORS: ColorSwatch[] = [
  { hex: '#18181b', label: 'Siyah' },
  { hex: '#713f12', label: 'Kahve' },
  { hex: '#e5e7eb', label: 'Beyaz' },
  { hex: '#991b1b', label: 'Bordo' },
];

export const HEAD_COLORS: ColorSwatch[] = [
  { hex: '#1e293b', label: 'Siyah' },
  { hex: '#1d4ed8', label: 'Lacivert' },
  { hex: '#b91c1c', label: 'Kırmızı' },
  { hex: '#d97706', label: 'Amber' },
  { hex: '#15803d', label: 'Yeşil' },
  { hex: '#f8fafc', label: 'Beyaz' },
];

export const HAIR_COLORS: ColorSwatch[] = [
  { hex: '#1c1917', label: 'Siyah' },
  { hex: '#3b2416', label: 'Kestane' },
  { hex: '#78350f', label: 'Kumral' },
  { hex: '#d4a359', label: 'Sarı' },
  { hex: '#9ca3af', label: 'Kır' },
];

export const HEAD_STYLE_OPTIONS: Array<{ id: DriverHeadStyle; label: string }> = [
  { id: 'cap', label: 'Şapka' },
  { id: 'beanie', label: 'Bere' },
  { id: 'hair', label: 'Açık Saç' },
];

export const OUTFIT_STYLE_OPTIONS: Array<{ id: DriverOutfitStyle; label: string }> = [
  { id: 'jacket', label: 'Ceket' },
  { id: 'hoodie', label: 'Kapüşonlu' },
  { id: 'vest', label: 'Yelek' },
  { id: 'casual', label: 'Tişört' },
];

export const FACIAL_HAIR_OPTIONS: Array<{ id: DriverFacialHair; label: string }> = [
  { id: 'none', label: 'Tıraşlı' },
  { id: 'mustache', label: 'Bıyık' },
  { id: 'beard', label: 'Sakal' },
];

export interface DriverPreset {
  id: string;
  label: string;
  appearance: DriverAppearance;
}

export const DRIVER_PRESETS: DriverPreset[] = [
  {
    id: 'bogaz-kaptani',
    label: 'Boğaz Kaptanı',
    appearance: { ...DEFAULT_DRIVER_APPEARANCE },
  },
  {
    id: 'gece-vardiyasi',
    label: 'Gece Vardiyası',
    appearance: {
      skinColor: '#c88c63',
      shirtColor: '#1e293b',
      accentColor: '#ef4444',
      pantsColor: '#111827',
      shoeColor: '#18181b',
      headStyle: 'beanie',
      headColor: '#b91c1c',
      hairColor: '#1c1917',
      outfitStyle: 'hoodie',
      facialHair: 'beard',
      sunglasses: true,
    },
  },
  {
    id: 'yol-ustasi',
    label: 'Yol Ustası',
    appearance: {
      skinColor: '#e0ac84',
      shirtColor: '#0f766e',
      accentColor: '#84cc16',
      pantsColor: '#3f4f28',
      shoeColor: '#713f12',
      headStyle: 'cap',
      headColor: '#d97706',
      hairColor: '#3b2416',
      outfitStyle: 'vest',
      facialHair: 'beard',
      sunglasses: false,
    },
  },
  {
    id: 'ege-rahati',
    label: 'Ege Rahatı',
    appearance: {
      skinColor: '#f1c7a6',
      shirtColor: '#f1f5f9',
      accentColor: '#38bdf8',
      pantsColor: '#1e3a8a',
      shoeColor: '#e5e7eb',
      headStyle: 'hair',
      headColor: '#1d4ed8',
      hairColor: '#78350f',
      outfitStyle: 'casual',
      facialHair: 'none',
      sunglasses: true,
    },
  },
];

export function sanitizeDriverAppearance(raw: unknown): DriverAppearance {
  const base = DEFAULT_DRIVER_APPEARANCE;
  if (!raw || typeof raw !== 'object') return { ...base };
  const obj = raw as Partial<DriverAppearance>;
  const safeHex = (val: unknown, fallback: string) =>
    typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
  const headStyle: DriverHeadStyle =
    obj.headStyle === 'cap' || obj.headStyle === 'beanie' || obj.headStyle === 'hair'
      ? obj.headStyle
      : base.headStyle;
  const outfitStyle: DriverOutfitStyle =
    obj.outfitStyle === 'casual' ||
    obj.outfitStyle === 'jacket' ||
    obj.outfitStyle === 'hoodie' ||
    obj.outfitStyle === 'vest'
      ? obj.outfitStyle
      : base.outfitStyle;
  const facialHair: DriverFacialHair =
    obj.facialHair === 'none' || obj.facialHair === 'mustache' || obj.facialHair === 'beard'
      ? obj.facialHair
      : base.facialHair;

  return {
    skinColor: safeHex(obj.skinColor, base.skinColor),
    shirtColor: safeHex(obj.shirtColor, base.shirtColor),
    accentColor: safeHex(obj.accentColor, base.accentColor),
    pantsColor: safeHex(obj.pantsColor, base.pantsColor),
    shoeColor: safeHex(obj.shoeColor, base.shoeColor),
    headStyle,
    headColor: safeHex(obj.headColor, base.headColor),
    hairColor: safeHex(obj.hairColor, base.hairColor),
    outfitStyle,
    facialHair,
    sunglasses: typeof obj.sunglasses === 'boolean' ? obj.sunglasses : base.sunglasses,
  };
}

export function randomDriverAppearance(): DriverAppearance {
  const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
  return {
    skinColor: pick(SKIN_TONES).hex,
    shirtColor: pick(SHIRT_COLORS).hex,
    accentColor: pick(ACCENT_COLORS).hex,
    pantsColor: pick(PANTS_COLORS).hex,
    shoeColor: pick(SHOE_COLORS).hex,
    headStyle: pick(HEAD_STYLE_OPTIONS).id,
    headColor: pick(HEAD_COLORS).hex,
    hairColor: pick(HAIR_COLORS).hex,
    outfitStyle: pick(OUTFIT_STYLE_OPTIONS).id,
    facialHair: pick(FACIAL_HAIR_OPTIONS).id,
    sunglasses: Math.random() > 0.45,
  };
}

export interface BuiltDriverRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  dispose: () => void;
}

export function buildDriverCharacterMesh(appearance: DriverAppearance): BuiltDriverRig {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.skinColor, roughness: 0.65 }));
  const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.shirtColor, roughness: 0.82 }));
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.accentColor, roughness: 0.5 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.pantsColor, roughness: 0.88 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.shoeColor, roughness: 0.72 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.hairColor, roughness: 0.9 }));
  const headWearMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.headColor, roughness: 0.65 }));
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 }));
  const vestMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      emissive: 0x4d7c0f,
      emissiveIntensity: 0.22,
      roughness: 0.52,
    })
  );
  const reflectiveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      emissive: 0xcbd5e1,
      emissiveIntensity: 0.25,
      roughness: 0.25,
      metalness: 0.4,
    })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      roughness: 0.12,
      metalness: 0.85,
    })
  );

  // Legs pivoted at hip height (y = 0.82)
  const legGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.72, 0.2));
  const shoeGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.13, 0.31));
  const soleGeo = trackGeo(new THREE.BoxGeometry(0.21, 0.04, 0.32));
  const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }));
  const makeLeg = (ox: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(ox, 0.82, 0);
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.y = -0.36;
    pivot.add(leg);
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.75, 0.05);
    pivot.add(shoe);
    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.80, 0.05);
    pivot.add(sole);
    root.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-0.12);
  const rightLeg = makeLeg(0.12);

  // Torso & belt
  const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.47, 0.07, 0.27)), trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 })));
  belt.position.y = 0.83;
  root.add(belt);
  const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.06, 0.04)), accentMat);
  buckle.position.set(0, 0.83, 0.13);
  root.add(buckle);

  const torsoMat = appearance.outfitStyle === 'vest' ? vestMat : shirtMat;
  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.58, 0.26)), torsoMat);
  torso.position.y = 1.13;
  root.add(torso);

  if (appearance.outfitStyle === 'vest') {
    const stripeLow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.065, 0.28)), reflectiveMat);
    stripeLow.position.y = 1.02;
    root.add(stripeLow);
    const stripeHigh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.05, 0.28)), reflectiveMat);
    stripeHigh.position.y = 1.24;
    root.add(stripeHigh);
  } else if (appearance.outfitStyle === 'jacket') {
    // Open zipper & crisp accent collar
    const collar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.08, 0.28)), accentMat);
    collar.position.y = 1.40;
    root.add(collar);
    const zip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.52, 0.03)), reflectiveMat);
    zip.position.set(0, 1.13, 0.125);
    root.add(zip);
    const chestPatch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.06, 0.025)), accentMat);
    chestPatch.position.set(-0.12, 1.24, 0.128);
    root.add(chestPatch);
  } else if (appearance.outfitStyle === 'hoodie') {
    // Hood resting behind neck + front pocket & drawstrings
    const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.18, 0.16)), shirtMat);
    hood.position.set(0, 1.44, -0.1);
    root.add(hood);
    const pocket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.30, 0.16, 0.04)), accentMat);
    pocket.position.set(0, 0.99, 0.125);
    root.add(pocket);
    const cordGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.2, 0.025));
    for (const cx of [-0.055, 0.055]) {
      const cord = new THREE.Mesh(cordGeo, accentMat);
      cord.position.set(cx, 1.29, 0.135);
      root.add(cord);
    }
  } else {
    // Casual t-shirt neck trim
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.055, 0.27)), accentMat);
    trim.position.y = 1.405;
    root.add(trim);
  }

  // Arms pivoted at shoulder height (y = 1.36)
  const isLongSleeve = appearance.outfitStyle === 'jacket' || appearance.outfitStyle === 'hoodie';
  const sleeveGeo = trackGeo(new THREE.BoxGeometry(0.145, isLongSleeve ? 0.50 : 0.28, 0.145));
  const forearmGeo = trackGeo(new THREE.BoxGeometry(0.125, isLongSleeve ? 0.16 : 0.34, 0.125));
  const cuffGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.055, 0.15));
  const makeArm = (ox: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(ox, 1.36, 0);
    const sleeve = new THREE.Mesh(sleeveGeo, shirtMat);
    sleeve.position.y = isLongSleeve ? -0.24 : -0.13;
    pivot.add(sleeve);
    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.position.y = isLongSleeve ? -0.54 : -0.43;
    pivot.add(forearm);
    if (isLongSleeve) {
      const cuff = new THREE.Mesh(cuffGeo, accentMat);
      cuff.position.y = -0.48;
      pivot.add(cuff);
    }
    root.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-0.31);
  const rightArm = makeArm(0.31);

  // Head
  const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.31, 0.29)), skinMat);
  head.position.y = 1.6;
  root.add(head);

  // Eyes (or Sunglasses)
  if (appearance.sunglasses) {
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.07, 0.035));
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.025, 0.035)), accentMat);
    bridge.position.set(0, 1.63, 0.152);
    root.add(bridge);
    for (const ex of [-0.072, 0.072]) {
      const lens = new THREE.Mesh(lensGeo, glassMat);
      lens.position.set(ex, 1.625, 0.152);
      root.add(lens);
    }
    const templeGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.028, 0.16));
    for (const tx of [-0.148, 0.148]) {
      const temple = new THREE.Mesh(templeGeo, glassMat);
      temple.position.set(tx, 1.63, 0.08);
      root.add(temple);
    }
  } else {
    const eyeGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.042, 0.025));
    for (const ex of [-0.065, 0.065]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 1.625, 0.148);
      root.add(eye);
    }
    const browGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.022, 0.026));
    for (const ex of [-0.065, 0.065]) {
      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(ex, 1.665, 0.148);
      root.add(brow);
    }
  }

  // Facial hair
  if (appearance.facialHair === 'mustache') {
    const stache = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.038, 0.03)), hairMat);
    stache.position.set(0, 1.545, 0.148);
    root.add(stache);
  } else if (appearance.facialHair === 'beard') {
    const jawBeard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.11, 0.11)), hairMat);
    jawBeard.position.set(0, 1.5, 0.105);
    root.add(jawBeard);
    const stache = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.04, 0.03)), hairMat);
    stache.position.set(0, 1.548, 0.15);
    root.add(stache);
  }

  // Headwear / Hair
  if (appearance.headStyle === 'cap') {
    const capCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.31, 0.12, 0.31)), headWearMat);
    capCrown.position.y = 1.76;
    root.add(capCrown);
    const brim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.04, 0.15)), headWearMat);
    brim.position.set(0, 1.715, 0.18);
    root.add(brim);
    const badge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.055, 0.02)), accentMat);
    badge.position.set(0, 1.765, 0.158);
    root.add(badge);
    // Subtle hair peek at back/sides
    const hairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.295, 0.08, 0.1)), hairMat);
    hairBack.position.set(0, 1.66, -0.105);
    root.add(hairBack);
  } else if (appearance.headStyle === 'beanie') {
    const dome = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.315, 0.15, 0.315)), headWearMat);
    dome.position.y = 1.78;
    root.add(dome);
    const fold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.33, 0.075, 0.33)), headWearMat);
    fold.position.y = 1.72;
    root.add(fold);
    const pom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 6)), accentMat);
    pom.position.y = 1.88;
    root.add(pom);
  } else {
    const topHair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.31, 0.11, 0.31)), hairMat);
    topHair.position.y = 1.765;
    root.add(topHair);
    const fringe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.06, 0.06)), hairMat);
    fringe.position.set(0, 1.71, 0.135);
    root.add(fringe);
    const backHair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.14, 0.09)), hairMat);
    backHair.position.set(0, 1.66, -0.115);
    root.add(backHair);
  }

  return {
    root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

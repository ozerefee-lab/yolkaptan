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
  torsoGroup?: THREE.Group;
  headGroup?: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin?: THREE.Group;
  rightShin?: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm?: THREE.Group;
  rightForearm?: THREE.Group;
  dispose: () => void;
}

/**
 * Smooth hierarchical skeletal animation for player and remote driver rigs:
 * idle breathing, subtle head look sway, torso counter-twist, hip-knee stride bend,
 * shoulder-elbow swing, sprint forward lean, and seated cab driving posture.
 */
export function animateDriverRig(
  rig: BuiltDriverRig,
  opts: {
    phase: number;
    speedRatio: number;
    sprinting?: boolean;
    sitting?: boolean;
    boardingProgress?: number; // 0 = ground outside door, 1 = seated inside cab
    boardingDir?: 'enter' | 'exit';
    idleTime: number;
  }
): void {
  const {
    phase,
    speedRatio,
    sprinting = false,
    sitting = false,
    boardingProgress,
    boardingDir = 'enter',
    idleTime,
  } = opts;

  if (boardingProgress !== undefined) {
    const rawU = Math.min(1, Math.max(0, boardingProgress));
    const u = boardingDir === 'exit' ? 1 - rawU : rawU;
    const smoothstep = (a: number, b: number, x: number) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };

    // Phase 1 (0..0.38): Reach hand for cab handle/grab bar & raise left foot onto step 1
    // Phase 2 (0.38..0.75): Pull torso up via A-pillar grab rail & climb right foot onto step 2
    // Phase 3 (0.75..1.0): Swing cleanly into seated steering-wheel driving posture
    const reachT = smoothstep(0.0, 0.34, u);
    const climbT = smoothstep(0.28, 0.72, u);
    const seatT = smoothstep(0.68, 1.0, u);

    // Legs climb steps sequentially then fold smoothly into cab floor seat
    const leftClimbHip = -1.18 * smoothstep(0.08, 0.42, u) * (1 - seatT) + (-Math.PI * 0.45) * seatT;
    const leftClimbKnee = 1.24 * smoothstep(0.08, 0.42, u) * (1 - seatT) + (Math.PI * 0.42) * seatT;
    const rightClimbHip = -1.24 * smoothstep(0.36, 0.72, u) * (1 - seatT) + (-Math.PI * 0.45) * seatT;
    const rightClimbKnee = 1.3 * smoothstep(0.36, 0.72, u) * (1 - seatT) + (Math.PI * 0.42) * seatT;

    rig.leftLeg.rotation.x = leftClimbHip;
    rig.rightLeg.rotation.x = rightClimbHip;
    if (rig.leftShin) rig.leftShin.rotation.x = leftClimbKnee;
    if (rig.rightShin) rig.rightShin.rotation.x = rightClimbKnee;

    // Right hand reaches to pull door open, Left arm pulls up along cab grab-bar, then both settle to wheel
    const rArmReach = -1.32 * reachT * (1 - seatT) + -0.45 * seatT;
    const rForeReach = -0.78 * reachT * (1 - seatT) + -0.35 * seatT;
    const lArmPull = -1.52 * climbT * (1 - seatT) + -0.45 * seatT;
    const lForePull = -0.82 * climbT * (1 - seatT) + -0.35 * seatT;

    rig.rightArm.rotation.set(rArmReach, 0, 0.14 * reachT * (1 - seatT));
    rig.leftArm.rotation.set(lArmPull, 0, -0.18 * climbT * (1 - seatT));
    if (rig.rightForearm) rig.rightForearm.rotation.x = rForeReach;
    if (rig.leftForearm) rig.leftForearm.rotation.x = lForePull;

    if (rig.torsoGroup) {
      const leanFwd = 0.24 * climbT * (1 - seatT) + 0.04 * seatT;
      const twist = (boardingDir === 'enter' ? -0.18 : 0.18) * reachT * (1 - seatT);
      rig.torsoGroup.rotation.set(leanFwd, twist, 0);
      rig.torsoGroup.position.y = 0.83;
      rig.torsoGroup.scale.set(1, 1, 1);
    }
    if (rig.headGroup) {
      rig.headGroup.rotation.set(-0.14 * climbT * (1 - seatT), (boardingDir === 'enter' ? -0.15 : 0.15) * (1 - seatT), 0);
    }
    return;
  }

  if (sitting) {
    rig.leftLeg.rotation.x = -Math.PI * 0.45;
    rig.rightLeg.rotation.x = -Math.PI * 0.45;
    if (rig.leftShin) rig.leftShin.rotation.x = Math.PI * 0.42;
    if (rig.rightShin) rig.rightShin.rotation.x = Math.PI * 0.42;
    rig.leftArm.rotation.x = -0.45;
    rig.rightArm.rotation.x = -0.45;
    if (rig.leftForearm) rig.leftForearm.rotation.x = -0.35;
    if (rig.rightForearm) rig.rightForearm.rotation.x = -0.35;
    if (rig.torsoGroup) {
      rig.torsoGroup.rotation.set(0.04, 0, 0);
      rig.torsoGroup.position.y = 0.83 + Math.sin(idleTime * 2.2) * 0.008;
    }
    if (rig.headGroup) {
      rig.headGroup.rotation.set(0, Math.sin(idleTime * 0.65) * 0.09, 0);
    }
    return;
  }

  const moveBlend = Math.min(1, Math.max(0, speedRatio));
  const amp = sprinting ? 0.78 : 0.52;
  const s = Math.sin(phase);
  const c = Math.cos(phase);

  // Hips / thighs
  rig.leftLeg.rotation.x = s * amp * moveBlend;
  rig.rightLeg.rotation.x = -s * amp * moveBlend;

  // Knees / shins flex naturally backward on trailing & lift phases
  if (rig.leftShin) {
    const lKnee = Math.max(0, -c) * (sprinting ? 0.95 : 0.58) * moveBlend;
    rig.leftShin.rotation.x = lKnee;
  }
  if (rig.rightShin) {
    const rKnee = Math.max(0, c) * (sprinting ? 0.95 : 0.58) * moveBlend;
    rig.rightShin.rotation.x = rKnee;
  }

  // Shoulders / upper arms counter-swing against legs with subtle idle droop
  const idleSway = Math.sin(idleTime * 1.8) * 0.03 * (1 - moveBlend);
  rig.leftArm.rotation.x = -s * amp * 0.85 * moveBlend + idleSway;
  rig.rightArm.rotation.x = s * amp * 0.85 * moveBlend - idleSway;
  rig.leftArm.rotation.z = -0.05 - moveBlend * 0.04;
  rig.rightArm.rotation.z = 0.05 + moveBlend * 0.04;

  // Elbows / forearms bend forward during walk & sharper during sprint
  if (rig.leftForearm) {
    const lElbow = -(0.12 + (sprinting ? 0.72 : 0.28) * moveBlend + Math.max(0, -s) * 0.26 * moveBlend);
    rig.leftForearm.rotation.x = lElbow;
  }
  if (rig.rightForearm) {
    const rElbow = -(0.12 + (sprinting ? 0.72 : 0.28) * moveBlend + Math.max(0, s) * 0.26 * moveBlend);
    rig.rightForearm.rotation.x = rElbow;
  }

  // Torso breathing, counter-twist & sprint lean
  if (rig.torsoGroup) {
    const breath = Math.sin(idleTime * 2.1) * 0.012;
    rig.torsoGroup.position.y = 0.83 + breath;
    rig.torsoGroup.rotation.x = (sprinting ? 0.14 : 0.045) * moveBlend;
    rig.torsoGroup.rotation.y = s * (sprinting ? 0.14 : 0.08) * moveBlend;
    rig.torsoGroup.rotation.z = c * 0.025 * moveBlend;
    rig.torsoGroup.scale.set(1 + breath * 0.6, 1, 1 + breath * 0.8);
  }

  // Head subtle stabilization & idle look-around
  if (rig.headGroup) {
    rig.headGroup.rotation.y = -s * 0.06 * moveBlend + Math.sin(idleTime * 0.72) * 0.11 * (1 - moveBlend * 0.7);
    rig.headGroup.rotation.x = Math.sin(idleTime * 1.1) * 0.03 * (1 - moveBlend) - (sprinting ? 0.06 : 0.02) * moveBlend;
  }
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
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: appearance.accentColor, roughness: 0.48, metalness: 0.15 }));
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

  // Hierarchical legs: Hip (y = 0.82) -> Thigh (0.37m) -> Knee (y = -0.37) -> Shin (0.35m) -> Shoe & Sole
  const thighGeo = trackGeo(new THREE.BoxGeometry(0.185, 0.38, 0.2));
  const shinGeo = trackGeo(new THREE.BoxGeometry(0.165, 0.36, 0.18));
  const shoeGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.13, 0.31));
  const soleGeo = trackGeo(new THREE.BoxGeometry(0.21, 0.04, 0.32));
  const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }));
  const makeLeg = (ox: number) => {
    const hip = new THREE.Group();
    hip.position.set(ox, 0.82, 0);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.19;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.37, 0);
    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.position.y = -0.175;
    knee.add(shin);
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.38, 0.05);
    knee.add(shoe);
    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.43, 0.05);
    knee.add(sole);

    hip.add(knee);
    root.add(hip);
    return { hip, knee };
  };
  const leftLegBuilt = makeLeg(-0.12);
  const rightLegBuilt = makeLeg(0.12);
  const leftLeg = leftLegBuilt.hip;
  const rightLeg = rightLegBuilt.hip;
  const leftShin = leftLegBuilt.knee;
  const rightShin = rightLegBuilt.knee;

  // Hierarchical torso group pivoted at waist/pelvis (y = 0.83)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.83, 0);
  root.add(torsoGroup);

  const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.47, 0.07, 0.27)), trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 })));
  torsoGroup.add(belt);
  const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.06, 0.04)), accentMat);
  buckle.position.set(0, 0, 0.13);
  torsoGroup.add(buckle);

  const torsoMat = appearance.outfitStyle === 'vest' ? vestMat : shirtMat;
  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.58, 0.26)), torsoMat);
  torso.position.y = 0.30;
  torsoGroup.add(torso);

  if (appearance.outfitStyle === 'vest') {
    const stripeLow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.065, 0.28)), reflectiveMat);
    stripeLow.position.y = 0.19;
    torsoGroup.add(stripeLow);
    const stripeHigh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.05, 0.28)), reflectiveMat);
    stripeHigh.position.y = 0.41;
    torsoGroup.add(stripeHigh);
  } else if (appearance.outfitStyle === 'jacket') {
    const collar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.08, 0.28)), accentMat);
    collar.position.y = 0.57;
    torsoGroup.add(collar);
    const zip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.52, 0.03)), reflectiveMat);
    zip.position.set(0, 0.30, 0.125);
    torsoGroup.add(zip);
    const chestPatch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.06, 0.025)), accentMat);
    chestPatch.position.set(-0.12, 0.41, 0.128);
    torsoGroup.add(chestPatch);
  } else if (appearance.outfitStyle === 'hoodie') {
    const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.18, 0.16)), shirtMat);
    hood.position.set(0, 0.61, -0.1);
    torsoGroup.add(hood);
    const pocket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.30, 0.16, 0.04)), accentMat);
    pocket.position.set(0, 0.16, 0.125);
    torsoGroup.add(pocket);
    const cordGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.2, 0.025));
    for (const cx of [-0.055, 0.055]) {
      const cord = new THREE.Mesh(cordGeo, accentMat);
      cord.position.set(cx, 0.46, 0.135);
      torsoGroup.add(cord);
    }
  } else {
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.055, 0.27)), accentMat);
    trim.position.y = 0.575;
    torsoGroup.add(trim);
  }

  // Hierarchical arms: Shoulder (local y = 0.53 on torsoGroup) -> Upper arm -> Elbow (y = -0.28) -> Forearm
  const isLongSleeve = appearance.outfitStyle === 'jacket' || appearance.outfitStyle === 'hoodie';
  const upperArmGeo = trackGeo(new THREE.BoxGeometry(0.145, 0.28, 0.145));
  const forearmGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.24, 0.13));
  const handGeo = trackGeo(new THREE.BoxGeometry(0.115, 0.11, 0.115));
  const cuffGeo = trackGeo(new THREE.BoxGeometry(0.148, 0.05, 0.148));
  const makeArm = (ox: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(ox, 0.53, 0);
    const upper = new THREE.Mesh(upperArmGeo, shirtMat);
    upper.position.y = -0.13;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    const lower = new THREE.Mesh(forearmGeo, isLongSleeve ? shirtMat : skinMat);
    lower.position.y = -0.115;
    elbow.add(lower);
    if (isLongSleeve) {
      const cuff = new THREE.Mesh(cuffGeo, accentMat);
      cuff.position.y = -0.22;
      elbow.add(cuff);
    }
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.29;
    elbow.add(hand);

    shoulder.add(elbow);
    torsoGroup.add(shoulder);
    return { shoulder, elbow };
  };
  const leftArmBuilt = makeArm(-0.31);
  const rightArmBuilt = makeArm(0.31);
  const leftArm = leftArmBuilt.shoulder;
  const rightArm = rightArmBuilt.shoulder;
  const leftForearm = leftArmBuilt.elbow;
  const rightForearm = rightArmBuilt.elbow;

  // Hierarchical head group pivoted at neck (local y = 0.62 on torsoGroup -> world y = 1.45)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.08, 0.13)), skinMat);
  neck.position.y = 0.02;
  headGroup.add(neck);

  const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.31, 0.29)), skinMat);
  head.position.y = 0.15;
  headGroup.add(head);

  // Eyes (or Sunglasses)
  if (appearance.sunglasses) {
    const lensGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.07, 0.035));
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.025, 0.035)), accentMat);
    bridge.position.set(0, 0.18, 0.152);
    headGroup.add(bridge);
    for (const ex of [-0.072, 0.072]) {
      const lens = new THREE.Mesh(lensGeo, glassMat);
      lens.position.set(ex, 0.175, 0.152);
      headGroup.add(lens);
    }
    const templeGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.028, 0.16));
    for (const tx of [-0.148, 0.148]) {
      const temple = new THREE.Mesh(templeGeo, glassMat);
      temple.position.set(tx, 0.18, 0.08);
      headGroup.add(temple);
    }
  } else {
    const eyeGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.042, 0.025));
    for (const ex of [-0.065, 0.065]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.175, 0.148);
      headGroup.add(eye);
    }
    const browGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.022, 0.026));
    for (const ex of [-0.065, 0.065]) {
      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(ex, 0.215, 0.148);
      headGroup.add(brow);
    }
  }

  // Facial hair
  if (appearance.facialHair === 'mustache') {
    const stache = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.038, 0.03)), hairMat);
    stache.position.set(0, 0.095, 0.148);
    headGroup.add(stache);
  } else if (appearance.facialHair === 'beard') {
    const jawBeard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.11, 0.11)), hairMat);
    jawBeard.position.set(0, 0.05, 0.105);
    headGroup.add(jawBeard);
    const stache = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.04, 0.03)), hairMat);
    stache.position.set(0, 0.098, 0.15);
    headGroup.add(stache);
  }

  // Headwear / Hair
  if (appearance.headStyle === 'cap') {
    const capCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.31, 0.12, 0.31)), headWearMat);
    capCrown.position.y = 0.31;
    headGroup.add(capCrown);
    const brim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.04, 0.15)), headWearMat);
    brim.position.set(0, 0.265, 0.18);
    headGroup.add(brim);
    const badge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.055, 0.02)), accentMat);
    badge.position.set(0, 0.315, 0.158);
    headGroup.add(badge);
    const hairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.295, 0.08, 0.1)), hairMat);
    hairBack.position.set(0, 0.21, -0.105);
    headGroup.add(hairBack);
  } else if (appearance.headStyle === 'beanie') {
    const dome = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.315, 0.15, 0.315)), headWearMat);
    dome.position.y = 0.33;
    headGroup.add(dome);
    const fold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.33, 0.075, 0.33)), headWearMat);
    fold.position.y = 0.27;
    headGroup.add(fold);
    const pom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 6)), accentMat);
    pom.position.y = 0.43;
    headGroup.add(pom);
  } else {
    const topHair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.31, 0.11, 0.31)), hairMat);
    topHair.position.y = 0.315;
    headGroup.add(topHair);
    const fringe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.06, 0.06)), hairMat);
    fringe.position.set(0, 0.26, 0.135);
    headGroup.add(fringe);
    const backHair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.14, 0.09)), hairMat);
    backHair.position.set(0, 0.21, -0.115);
    headGroup.add(backHair);
  }

  return {
    root,
    torsoGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  LiveryId,
  SoundSystemSettings,
  SoundSystemSpec,
  TrailerType,
  TruckAccessories,
  TruckSpec,
} from './types';
import { buildSoundSystemRig, type BuiltSoundSystemRig } from './soundSystemBuilder';
import {
  createAtaturkCrestTexture,
  createBusDestinationTexture,
  createDashboardController,
  createLicensePlateTexture,
  createLightboxNameplateTexture,
  createLiveryTexture,
  createMasallahBannerTexture,
  createTrailerRearDoorTexture,
  createTrailerSideTexture,
  createTurkishFlagTexture,
  type DashboardGaugeState,
} from './textures';
import { createBrushedMetalMaps, createTireTreadNormalMap } from './proceduralPBR';

export interface BuildTruckOptions {
  lightweight?: boolean;
  skipInterior?: boolean;
}

export interface BuildTrailerOptions {
  lightweight?: boolean;
}

export interface BuiltTruckRig {
  root: THREE.Group;
  chassisSpringGroup: THREE.Group;
  frontWheelPivots: THREE.Object3D[];
  spinWheels: THREE.Object3D[];
  headlightMeshes: THREE.MeshStandardMaterial[];
  brakeLightMat: THREE.MeshStandardMaterial;
  leftSignalMat: THREE.MeshStandardMaterial;
  rightSignalMat: THREE.MeshStandardMaterial;
  beaconLightMat: THREE.MeshStandardMaterial;
  paintMaterial: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  hitchLocalZ: number;
  cockpitCameraLocalPos: THREE.Vector3;
  hoodCameraLocalPos: THREE.Vector3;
  steeringWheelMesh: THREE.Group;
  updateDriverArms: (wheelRotZ: number) => void;
  updateDashboard: (state: DashboardGaugeState) => void;
  leftMirrorGlassMat: THREE.MeshBasicMaterial;
  rightMirrorGlassMat: THREE.MeshBasicMaterial;
  leftMirrorGlassMesh: THREE.Mesh;
  rightMirrorGlassMesh: THREE.Mesh;
  leftMirrorLocalPos: THREE.Vector3;
  rightMirrorLocalPos: THREE.Vector3;
  wiperPivots: THREE.Group[];
  cabFlagPivot: THREE.Group;
  accessoryGroups: Record<keyof TruckAccessories, THREE.Group>;
  applySuspensionVisual: (
    heaveM: number,
    pitchRad: number,
    rollRad: number,
    rideHeightM: number
  ) => void;
  applyAccessories: (acc: TruckAccessories) => void;
  applyLivery: (livery: LiveryId, baseHex: string) => void;
  applyDirt: (dirtPercent: number, baseHex: string, livery: LiveryId) => void;
  setBusDoorsOpen?: (open01: number) => void;
  setSoundSystem?: (spec: SoundSystemSpec | null) => void;
  updateSoundSystemAudio?: (bass01: number, timeSec: number, settings?: SoundSystemSettings) => void;
  interiorFocusLocalPos?: THREE.Vector3;
  interiorStandLocalPos?: THREE.Vector3;
  dispose: () => void;
}

export interface BuiltTrailerRig {
  root: THREE.Group;
  spinWheels: THREE.Object3D[];
  brakeLightMat: THREE.MeshStandardMaterial;
  leftSignalMat: THREE.MeshStandardMaterial;
  rightSignalMat: THREE.MeshStandardMaterial;
  setLandingGear?: (retracted01: number) => void;
  dispose: () => void;
}

// Shared high-craft wheel geometries (reused across all axles & trailers)
const wheelTireGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.37, 20);
wheelTireGeo.rotateZ(Math.PI / 2);
const wheelSidewallGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.39, 18);
wheelSidewallGeo.rotateZ(Math.PI / 2);
const wheelRimOuterGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.40, 16);
wheelRimOuterGeo.rotateZ(Math.PI / 2);
const wheelDishGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.415, 14);
wheelDishGeo.rotateZ(Math.PI / 2);
const wheelHubGeo = new THREE.CylinderGeometry(0.13, 0.14, 0.45, 10);
wheelHubGeo.rotateZ(Math.PI / 2);
const wheelChromeCapGeo = new THREE.CylinderGeometry(0.29, 0.31, 0.435, 16);
wheelChromeCapGeo.rotateZ(Math.PI / 2);
const lugNutsGeo: THREE.BufferGeometry = (() => {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ly = Math.cos(a) * 0.21;
    const lz = Math.sin(a) * 0.21;
    for (const sx of [0.205, -0.205]) {
      const g = new THREE.CylinderGeometry(0.025, 0.025, 0.06, 6);
      g.rotateZ(Math.PI / 2);
      g.translate(sx, ly, lz);
      parts.push(g);
    }
  }
  return mergeGeometries(parts, false) ?? new THREE.BoxGeometry(0.01, 0.01, 0.01);
})();

const tireTreadNormal = createTireTreadNormalMap(4);
const chassisMetalMaps = createBrushedMetalMaps(4);
const tireMat = new THREE.MeshStandardMaterial({
  color: 0x15181c,
  normalMap: tireTreadNormal,
  normalScale: new THREE.Vector2(1.05, 1.05),
  roughness: 0.9,
  metalness: 0.05,
});
const sidewallMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.82, metalness: 0.08 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe8, roughness: 0.14, metalness: 0.95, envMapIntensity: 1.32 });
const dishMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.18 });
const hubMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.42, metalness: 0.72 });
const chassisMat = new THREE.MeshStandardMaterial({
  color: 0x1b2028,
  normalMap: chassisMetalMaps.normalMap,
  normalScale: new THREE.Vector2(0.42, 0.42),
  roughnessMap: chassisMetalMaps.roughnessMap,
  roughness: 1.0,
  metalness: 0.58,
});
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.06, metalness: 0.99, envMapIntensity: 1.48 });
const brushedSteelMat = new THREE.MeshStandardMaterial({
  color: 0xa4b2c4,
  normalMap: chassisMetalMaps.normalMap,
  normalScale: new THREE.Vector2(0.48, 0.48),
  roughnessMap: chassisMetalMaps.roughnessMap,
  roughness: 0.9,
  metalness: 0.88,
  envMapIntensity: 1.22,
});
const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1f252e, roughness: 0.68, metalness: 0.22 });
const airBellowMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.78, metalness: 0.12 });
const damperStrutMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.68 });

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0x4585bd,
  roughness: 0.04,
  metalness: 0.18,
  transparent: true,
  opacity: 0.28,
  depthWrite: false,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  envMapIntensity: 1.48,
  side: THREE.DoubleSide,
});
const glassMatLite = new THREE.MeshStandardMaterial({
  color: 0x4585bd,
  roughness: 0.06,
  metalness: 0.35,
  transparent: true,
  opacity: 0.32,
  depthWrite: false,
  envMapIntensity: 1.38,
  side: THREE.DoubleSide,
});

function createWheel(
  spinList: THREE.Object3D[],
  lightweight = false,
  wheelCapList?: THREE.Mesh[]
): THREE.Group {
  const wg = new THREE.Group();
  const tire = new THREE.Mesh(wheelTireGeo, tireMat);
  if (!lightweight) tire.castShadow = true;
  wg.add(tire);
  if (lightweight) {
    wg.add(new THREE.Mesh(wheelRimOuterGeo, rimMat));
  } else {
    wg.add(new THREE.Mesh(wheelSidewallGeo, sidewallMat));
    wg.add(new THREE.Mesh(wheelRimOuterGeo, rimMat));
    wg.add(new THREE.Mesh(wheelDishGeo, dishMat));
    wg.add(new THREE.Mesh(wheelHubGeo, hubMat));
    wg.add(new THREE.Mesh(lugNutsGeo, chromeMat));
  }
  if (wheelCapList) {
    const cap = new THREE.Mesh(wheelChromeCapGeo, chromeMat);
    cap.visible = false;
    wg.add(cap);
    wheelCapList.push(cap);
  }
  spinList.push(wg);
  return wg;
}

function addSuspensionCorner(
  parent: THREE.Group,
  sideX: number,
  zPos: number,
  lightweight: boolean
): void {
  if (lightweight) return;
  const innerX = sideX - Math.sign(sideX) * 0.28;
  // ECAS air suspension bellow (körük)
  const bellow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.155, 0.34, 10),
    airBellowMat
  );
  bellow.position.set(innerX, 0.72, zPos);
  parent.add(bellow);

  // Metallic shock damper strut angled alongside bellow
  const strut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.042, 0.44, 8),
    damperStrutMat
  );
  strut.position.set(innerX, 0.74, zPos + 0.21);
  strut.rotation.x = 0.22;
  parent.add(strut);

  const piston = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.24, 6),
    chromeMat
  );
  piston.position.set(innerX, 0.90, zPos + 0.24);
  piston.rotation.x = 0.22;
  parent.add(piston);
}

const frontPlateTex = createLicensePlateTexture('34 YKP 01');
const trailerPlateTex = createLicensePlateTexture('34 TRS 42');
const lightboxTex = createLightboxNameplateTexture('Yolkaptan');
const rearDoorTex = createTrailerRearDoorTexture();
const flagDecalTex = createTurkishFlagTexture();
const masallahTex = createMasallahBannerTexture();
const ataturkCrestTex = createAtaturkCrestTexture();

const SHARED_GEOS = new Set<THREE.BufferGeometry>([
  wheelTireGeo,
  wheelSidewallGeo,
  wheelRimOuterGeo,
  wheelDishGeo,
  wheelHubGeo,
  wheelChromeCapGeo,
  lugNutsGeo,
]);
const SHARED_MATS = new Set<THREE.Material>([
  tireMat,
  sidewallMat,
  rimMat,
  dishMat,
  hubMat,
  chassisMat,
  chromeMat,
  brushedSteelMat,
  darkTrimMat,
  airBellowMat,
  damperStrutMat,
  glassMat,
  glassMatLite,
]);
const SHARED_TEXS = new Set<THREE.Texture>([
  frontPlateTex,
  trailerPlateTex,
  lightboxTex,
  rearDoorTex,
  flagDecalTex,
  masallahTex,
  ataturkCrestTex,
]);

function disposeRigObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !SHARED_GEOS.has(mesh.geometry)) {
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const m of mats) {
      if (!m || SHARED_MATS.has(m)) continue;
      const std = m as THREE.MeshStandardMaterial;
      if (std.map && !SHARED_TEXS.has(std.map)) {
        std.map.dispose();
      }
      if (std.emissiveMap && std.emissiveMap !== std.map && !SHARED_TEXS.has(std.emissiveMap)) {
        std.emissiveMap.dispose();
      }
      m.dispose();
    }
  });
}

function makeCabBoxGeo(
  w: number,
  h: number,
  d: number,
  segments: number,
  radius: number,
  lightweight: boolean
): THREE.BufferGeometry {
  return lightweight
    ? new THREE.BoxGeometry(w, h, d)
    : new RoundedBoxGeometry(w, h, d, segments, radius);
}

interface VehicleAccessoryAnchor {
  bodyW: number;
  bodyLen: number;
  frontZ: number;
  rearZ: number;
  cabZ: number;
  cabLen: number;
  roofY: number;
  wsY: number;
  wsH: number;
  wsZ: number;
  liftY: number;
  isBus: boolean;
  interiorCeilY: number;
  wheelCapMeshes: THREE.Mesh[];
  cabFlagPivot: THREE.Group;
}

function attachVehicleAccessories(
  chassisSpringGroup: THREE.Group,
  anchor: VehicleAccessoryAnchor,
  materials: {
    markerAmberMat: THREE.MeshStandardMaterial;
    beaconLightMat: THREE.MeshStandardMaterial;
    brakeLightMat: THREE.MeshStandardMaterial;
    paintMaterial: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
    accentMat: THREE.MeshStandardMaterial;
  },
  lightweight: boolean
): Record<keyof TruckAccessories, THREE.Group> {
  const {
    bodyW,
    bodyLen,
    frontZ,
    rearZ,
    cabZ,
    cabLen,
    roofY,
    wsY,
    wsH,
    wsZ,
    liftY,
    isBus,
    interiorCeilY,
    wheelCapMeshes,
    cabFlagPivot,
  } = anchor;

  const ledWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  // 1. Extra Chrome Bull-Bar + rally spots
  const bullBarGroup = new THREE.Group();
  const bbLowY = isBus ? 0.92 : 1.06 + liftY;
  const bbHighY = isBus ? 1.32 : 1.56 + liftY;
  const bbZ = frontZ + (isBus ? 0.16 : 0.32);
  const bbTop = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 2.02, 10), chromeMat);
  bbTop.rotation.z = Math.PI / 2;
  bbTop.position.set(0, bbHighY, bbZ);
  bullBarGroup.add(bbTop);
  const bbMid = bbTop.clone();
  bbMid.position.y = bbLowY;
  bullBarGroup.add(bbMid);
  [-0.95, -0.36, 0.36, 0.95].forEach((px) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, bbHighY - bbLowY + 0.14, 8),
      chromeMat
    );
    post.position.set(px, (bbHighY + bbLowY) * 0.5, bbZ);
    bullBarGroup.add(post);
  });
  [-0.55, 0.55].forEach((sx) => {
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.12, 12), chromeMat);
    spot.rotation.x = Math.PI / 2;
    spot.position.set(sx, bbHighY, bbZ + 0.02);
    bullBarGroup.add(spot);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), ledWhiteMat);
    lens.position.set(sx, bbHighY, bbZ + 0.085);
    bullBarGroup.add(lens);
  });
  bullBarGroup.visible = false;
  chassisSpringGroup.add(bullBarGroup);

  // 2. Flashing Roof Beacon Bar
  const beaconGroup = new THREE.Group();
  const beaconZ = isBus ? frontZ - 1.3 : cabZ + 0.1;
  const beaconY = isBus ? roofY + 0.12 : roofY + 0.28;
  const bbBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.07, 0.24), darkTrimMat);
  bbBase.position.set(0, beaconY, beaconZ);
  beaconGroup.add(bbBase);
  const bbLens = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.13, 0.2), materials.beaconLightMat);
  bbLens.position.set(0, beaconY + 0.09, beaconZ);
  beaconGroup.add(bbLens);
  beaconGroup.visible = false;
  chassisSpringGroup.add(beaconGroup);

  // 3. Chrome Sun Visor with LED Brow Lights
  const sunVisorLedGroup = new THREE.Group();
  const visorZ = isBus ? frontZ + 0.08 : cabZ + cabLen * 0.5 + 0.18;
  const visorY = isBus ? wsY + wsH * 0.54 : roofY + 0.03;
  const chromeVisor = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.08, 0.12, 0.34), chromeMat);
  chromeVisor.position.set(0, visorY, visorZ);
  chromeVisor.rotation.x = 0.22;
  sunVisorLedGroup.add(chromeVisor);
  [-0.78, -0.26, 0.26, 0.78].forEach((lx) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.06), ledWhiteMat);
    l.position.set(lx, visorY - 0.03, visorZ + 0.16);
    sunVisorLedGroup.add(l);
  });
  sunVisorLedGroup.visible = false;
  chassisSpringGroup.add(sunVisorLedGroup);

  // 4. LED Grille Trim Strip
  const ledGrilleGroup = new THREE.Group();
  const lgY = isBus ? 0.96 : 1.62 + liftY;
  const lgH = isBus ? 0.52 : 1.24;
  const lgZ = frontZ + (isBus ? 0.09 : 0.1);
  const ledLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, lgH, 0.06), materials.markerAmberMat);
  ledLeft.position.set(-bodyW * 0.37, lgY, lgZ);
  ledGrilleGroup.add(ledLeft);
  const ledRight = ledLeft.clone();
  ledRight.position.x = bodyW * 0.37;
  ledGrilleGroup.add(ledRight);
  const ledBottom = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.76, 0.045, 0.06),
    materials.markerAmberMat
  );
  ledBottom.position.set(0, lgY - lgH * 0.5, lgZ);
  ledGrilleGroup.add(ledBottom);
  ledGrilleGroup.visible = false;
  chassisSpringGroup.add(ledGrilleGroup);

  // 5. Side Skirt Amber LEDs
  const sideSkirtLightGroup = new THREE.Group();
  const markerCount = isBus ? 7 : 4;
  const markerSpan = isBus ? bodyLen * 0.84 : 2.8;
  [-1, 1].forEach((side) => {
    for (let i = 0; i < markerCount; i++) {
      const dz = -markerSpan * 0.5 + (i / Math.max(1, markerCount - 1)) * markerSpan;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.14), materials.markerAmberMat);
      m.position.set(side * (bodyW * 0.5 + 0.04), 0.58 + liftY, dz);
      sideSkirtLightGroup.add(m);
    }
  });
  sideSkirtLightGroup.visible = false;
  chassisSpringGroup.add(sideSkirtLightGroup);

  // 6. Interior hanging Turkish Pennant Flag
  const cabFlagGroup = new THREE.Group();
  cabFlagPivot.position.set(0, wsY + wsH * 0.40, wsZ - 0.15);
  const flagCord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 4), darkTrimMat);
  flagCord.position.y = -0.07;
  cabFlagPivot.add(flagCord);
  const flagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.12),
    new THREE.MeshBasicMaterial({ map: flagDecalTex, side: THREE.DoubleSide })
  );
  flagMesh.position.y = -0.18;
  cabFlagPivot.add(flagMesh);
  cabFlagGroup.add(cabFlagPivot);
  cabFlagGroup.visible = false;
  chassisSpringGroup.add(cabFlagGroup);

  // 7. Turkish Nazar Boncuğu & Golden Windshield Tassels
  const nazarDecorGroup = new THREE.Group();
  const nazarBlueMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.16, metalness: 0.25 });
  const nazarSkyMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const nazarWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const tasselGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.35 });
  const tasselCount = 13;
  for (let i = 0; i < tasselCount; i++) {
    const u = i / (tasselCount - 1) - 0.5;
    const tx = u * (bodyW * 0.78);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 6), tasselGoldMat);
    tassel.rotation.x = Math.PI;
    tassel.position.set(tx, wsY + wsH * 0.42 - Math.abs(u) * 0.04, wsZ - 0.04);
    nazarDecorGroup.add(tassel);
  }
  const nazarCord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), tasselGoldMat);
  nazarCord.position.set(0.18, wsY + wsH * 0.32, wsZ - 0.09);
  nazarDecorGroup.add(nazarCord);
  const eyeOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.022, 16), nazarBlueMat);
  eyeOuter.rotation.x = Math.PI / 2;
  eyeOuter.position.set(0.18, wsY + wsH * 0.19, wsZ - 0.09);
  nazarDecorGroup.add(eyeOuter);
  const eyeWhite = new THREE.Mesh(new THREE.CircleGeometry(0.062, 14), nazarWhiteMat);
  eyeWhite.position.set(0.18, wsY + wsH * 0.19, wsZ - 0.077);
  nazarDecorGroup.add(eyeWhite);
  const eyeWhiteBack = eyeWhite.clone();
  eyeWhiteBack.position.z = wsZ - 0.103;
  eyeWhiteBack.rotation.y = Math.PI;
  nazarDecorGroup.add(eyeWhiteBack);
  const eyeSky = new THREE.Mesh(new THREE.CircleGeometry(0.042, 14), nazarSkyMat);
  eyeSky.position.set(0.18, wsY + wsH * 0.19, wsZ - 0.075);
  nazarDecorGroup.add(eyeSky);
  const eyeSkyBack = eyeSky.clone();
  eyeSkyBack.position.z = wsZ - 0.105;
  eyeSkyBack.rotation.y = Math.PI;
  nazarDecorGroup.add(eyeSkyBack);
  const eyePupil = new THREE.Mesh(new THREE.CircleGeometry(0.021, 10), new THREE.MeshBasicMaterial({ color: 0x090d16 }));
  eyePupil.position.set(0.18, wsY + wsH * 0.19, wsZ - 0.073);
  nazarDecorGroup.add(eyePupil);
  nazarDecorGroup.visible = false;
  chassisSpringGroup.add(nazarDecorGroup);

  // 8. Illuminated "MAŞALLAH" Brow Plaque
  const masallahBannerGroup = new THREE.Group();
  const masY = isBus ? roofY - 0.14 : roofY + 0.17;
  const masZ = isBus ? frontZ + 0.06 : cabZ + cabLen * 0.5 + 0.12;
  const masallahFrame = new THREE.Mesh(new RoundedBoxGeometry(1.74, 0.34, 0.12, 2, 0.025), darkTrimMat);
  masallahFrame.position.set(0, masY, masZ);
  masallahBannerGroup.add(masallahFrame);
  const masallahFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.66, 0.28),
    new THREE.MeshBasicMaterial({ map: masallahTex })
  );
  masallahFace.position.set(0, masY, masZ + 0.068);
  masallahBannerGroup.add(masallahFace);
  masallahBannerGroup.visible = false;
  chassisSpringGroup.add(masallahBannerGroup);

  // 9. Chrome Roof Rally Light Bar
  const roofLightBarGroup = new THREE.Group();
  const rlbY = isBus ? roofY + 0.22 : roofY + 0.50;
  const rlbZ = isBus ? frontZ - 0.55 : cabZ + cabLen * 0.36;
  const barTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, bodyW * 0.86, 12), chromeMat);
  barTube.rotation.z = Math.PI / 2;
  barTube.position.set(0, rlbY, rlbZ);
  roofLightBarGroup.add(barTube);
  [-bodyW * 0.38, bodyW * 0.38].forEach((sx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 8), chromeMat);
    leg.position.set(sx, rlbY - 0.15, rlbZ - 0.02);
    leg.rotation.x = 0.2;
    roofLightBarGroup.add(leg);
  });
  [-0.72, -0.24, 0.24, 0.72].forEach((lx) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.13, 14), chromeMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(lx, rlbY + 0.08, rlbZ + 0.04);
    roofLightBarGroup.add(pod);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.098, 14), ledWhiteMat);
    lens.position.set(lx, rlbY + 0.08, rlbZ + 0.11);
    roofLightBarGroup.add(lens);
  });
  roofLightBarGroup.visible = false;
  chassisSpringGroup.add(roofLightBarGroup);

  // 10. Under-Chassis Cyan-Amber Show Neon Strips
  const wheelNeonGroup = new THREE.Group();
  const neonStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const neonGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const neonLen = isBus ? bodyLen * 0.85 : 3.8;
  const neonCenterZ = isBus ? 0 : -0.35;
  [-1, 1].forEach((side) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, neonLen), neonStripMat);
    strip.position.set(side * (bodyW * 0.46), 0.36 + liftY, neonCenterZ);
    wheelNeonGroup.add(strip);
    const groundGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, neonLen + 0.3), neonGlowMat);
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.set(side * (bodyW * 0.48), 0.06, neonCenterZ);
    wheelNeonGroup.add(groundGlow);
  });
  wheelNeonGroup.visible = false;
  chassisSpringGroup.add(wheelNeonGroup);

  // 11. Aero Roof Spoiler Wing
  const roofSpoilerGroup = new THREE.Group();
  const spoilerZ = isBus ? rearZ + 0.55 : cabZ - cabLen * 0.42;
  const spoilerBaseY = isBus ? roofY + 0.16 : roofY + 0.68;
  const wing = new THREE.Mesh(makeCabBoxGeo(bodyW * 0.96, 0.12, 0.44, 2, 0.03, lightweight), materials.paintMaterial);
  wing.position.set(0, spoilerBaseY, spoilerZ);
  wing.rotation.x = -0.14;
  roofSpoilerGroup.add(wing);
  const wingTrim = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.92, 0.03, 0.12), materials.accentMat);
  wingTrim.position.set(0, spoilerBaseY + 0.06, spoilerZ - 0.16);
  roofSpoilerGroup.add(wingTrim);
  [-bodyW * 0.38, bodyW * 0.38].forEach((px) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.24), darkTrimMat);
    pylon.position.set(px, spoilerBaseY - 0.11, spoilerZ);
    roofSpoilerGroup.add(pylon);
  });
  roofSpoilerGroup.visible = false;
  chassisSpringGroup.add(roofSpoilerGroup);

  // 12. Dual Chrome Exhaust Stacks (vertical cab stacks for trucks / twin dual tips for buses)
  const dualExhaustStacksGroup = new THREE.Group();
  if (isBus) {
    [-0.78, -0.62, 0.62, 0.78].forEach((ex) => {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.28, 10), chromeMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(ex, 0.50, rearZ - 0.08);
      dualExhaustStacksGroup.add(tip);
    });
  } else {
    const stackH = 2.65;
    [-1, 1].forEach((side) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.092, stackH, 12), chromeMat);
      pipe.position.set(side * (bodyW * 0.5 + 0.14), roofY - stackH * 0.28, cabZ - cabLen * 0.5 - 0.10);
      dualExhaustStacksGroup.add(pipe);
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.35, 10), chromeMat);
      shield.position.set(side * (bodyW * 0.5 + 0.14), roofY - 0.55, cabZ - cabLen * 0.5 - 0.10);
      dualExhaustStacksGroup.add(shield);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 10), darkTrimMat);
      cap.position.set(side * (bodyW * 0.5 + 0.14), roofY + 1.06, cabZ - cabLen * 0.5 - 0.16);
      cap.rotation.x = -0.35;
      dualExhaustStacksGroup.add(cap);
    });
  }
  dualExhaustStacksGroup.visible = false;
  chassisSpringGroup.add(dualExhaustStacksGroup);

  // 13. 4-Trumpet Chrome Air Horns
  const chromeAirHornsGroup = new THREE.Group();
  const hornY = isBus ? roofY + 0.09 : roofY + 0.44;
  const hornZ = isBus ? frontZ - 0.95 : cabZ + 0.15;
  [-0.95, -0.78, 0.78, 0.95].forEach((hx, idx) => {
    const len = idx === 1 || idx === 2 ? 0.74 : 0.56;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.025, len, 10), chromeMat);
    tr.rotation.x = Math.PI / 2;
    tr.position.set(hx, hornY, hornZ);
    chromeAirHornsGroup.add(tr);
  });
  chromeAirHornsGroup.visible = false;
  chassisSpringGroup.add(chromeAirHornsGroup);

  // 14. Side Chrome Skirts & Beltline Moldings
  const sideChromeSkirtsGroup = new THREE.Group();
  const skirtLen = isBus ? bodyLen * 0.88 : 2.35;
  const skirtZ = isBus ? 0 : 0.05;
  [-1, 1].forEach((side) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, skirtLen), chromeMat);
    bar.position.set(side * (bodyW * 0.5 + 0.03), 0.74 + liftY, skirtZ);
    sideChromeSkirtsGroup.add(bar);
    const upperTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, skirtLen), chromeMat);
    upperTrim.position.set(side * (bodyW * 0.5 + 0.03), 1.48 + liftY, skirtZ);
    sideChromeSkirtsGroup.add(upperTrim);
  });
  sideChromeSkirtsGroup.visible = false;
  chassisSpringGroup.add(sideChromeSkirtsGroup);

  // 15. Lower Bumper 4x Rally Fog Spotlights
  const fogSpotlightsGroup = new THREE.Group();
  const fogY = isBus ? 0.52 : 0.58 + liftY;
  const fogZ = frontZ + (isBus ? 0.12 : 0.28);
  const amberFogMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  [-0.78, -0.34, 0.34, 0.78].forEach((fx) => {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.10, 12), chromeMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(fx, fogY, fogZ);
    fogSpotlightsGroup.add(housing);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.078, 12), amberFogMat);
    lens.position.set(fx, fogY, fogZ + 0.055);
    fogSpotlightsGroup.add(lens);
  });
  fogSpotlightsGroup.visible = false;
  chassisSpringGroup.add(fogSpotlightsGroup);

  // 16. Rear Work Floodlights + Wide Upper LED Brake Bar
  const rearWorkLightsGroup = new THREE.Group();
  const rwY = isBus ? roofY - 0.16 : 1.38 + liftY;
  const rwZ = rearZ - 0.08;
  [-0.86, 0.86].forEach((rx) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.09), darkTrimMat);
    pod.position.set(rx, rwY, rwZ);
    rearWorkLightsGroup.add(pod);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.02), ledWhiteMat);
    lens.position.set(rx, rwY, rwZ - 0.045);
    rearWorkLightsGroup.add(lens);
  });
  const thirdBrakeBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.065, 0.05), materials.brakeLightMat);
  thirdBrakeBar.position.set(0, isBus ? roofY - 0.16 : 1.24 + liftY, rwZ);
  rearWorkLightsGroup.add(thirdBrakeBar);
  rearWorkLightsGroup.visible = false;
  chassisSpringGroup.add(rearWorkLightsGroup);

  // 17. Chrome Wheel Caps (synced directly to spinning wheel cap meshes!)
  const chromeWheelCapsGroup = new THREE.Group();
  chromeWheelCapsGroup.visible = false;
  chassisSpringGroup.add(chromeWheelCapsGroup);

  // 18. Wide Sport Rear Mudflaps
  const mudflapsGroup = new THREE.Group();
  const flapZ = isBus ? rearZ + 0.25 : rearZ + 0.18;
  [-bodyW * 0.42, bodyW * 0.42].forEach((fx) => {
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.56, 0.06), darkTrimMat);
    flap.position.set(fx, 0.42 + liftY, flapZ);
    mudflapsGroup.add(flap);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.07), chromeMat);
    trim.position.set(fx, 0.24 + liftY, flapZ);
    mudflapsGroup.add(trim);
  });
  mudflapsGroup.visible = false;
  chassisSpringGroup.add(mudflapsGroup);

  // 19. VIP Interior Mood LED Strip
  const interiorMoodLedGroup = new THREE.Group();
  const moodMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
  const moodLen = isBus ? bodyLen * 0.80 : cabLen * 0.72;
  const moodZ = isBus ? 0 : cabZ;
  [-bodyW * 0.34, bodyW * 0.34].forEach((mx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.025, moodLen), moodMat);
    strip.position.set(mx, interiorCeilY - 0.06, moodZ);
    interiorMoodLedGroup.add(strip);
  });
  interiorMoodLedGroup.visible = false;
  chassisSpringGroup.add(interiorMoodLedGroup);

  // 20. Atatürk Crest Plaque (Front Brow / Interior Plaque)
  const ataturkCrestGroup = new THREE.Group();
  const crestW = 0.62;
  const crestH = 0.31;
  const crestBacking = new THREE.Mesh(new THREE.BoxGeometry(crestW + 0.04, crestH + 0.04, 0.06), darkTrimMat);
  const crestY = isBus ? wsY + wsH * 0.36 : roofY - 0.14;
  const crestZ = isBus ? frontZ + 0.04 : cabZ + cabLen * 0.5 + 0.07;
  crestBacking.position.set(-bodyW * 0.26, crestY, crestZ);
  ataturkCrestGroup.add(crestBacking);
  const crestFace = new THREE.Mesh(
    new THREE.PlaneGeometry(crestW, crestH),
    new THREE.MeshBasicMaterial({ map: ataturkCrestTex })
  );
  crestFace.position.set(-bodyW * 0.26, crestY, crestZ + 0.034);
  ataturkCrestGroup.add(crestFace);
  ataturkCrestGroup.visible = false;
  chassisSpringGroup.add(ataturkCrestGroup);

  // 21. Rooftop Aero Luggage / Satellite Pod
  const busRoofPodGroup = new THREE.Group();
  const podLen = isBus ? 2.6 : 1.35;
  const podZ = isBus ? 0.8 : cabZ - 0.15;
  const podShell = new THREE.Mesh(
    makeCabBoxGeo(1.18, 0.28, podLen, 3, 0.10, lightweight),
    materials.paintMaterial
  );
  podShell.position.set(0, roofY + 0.18, podZ);
  busRoofPodGroup.add(podShell);
  const podStripe = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.05, podLen * 0.86), chromeMat);
  podStripe.position.set(0, roofY + 0.16, podZ);
  busRoofPodGroup.add(podStripe);
  busRoofPodGroup.visible = false;
  chassisSpringGroup.add(busRoofPodGroup);

  // 22. Rear Chrome Service Ladder
  const rearLadderGroup = new THREE.Group();
  const ladderH = isBus ? roofY - 0.9 : 1.95;
  const ladderX = 0.62;
  const ladderZ = rearZ - 0.10;
  [-0.18, 0.18].forEach((dx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, ladderH, 8), chromeMat);
    rail.position.set(ladderX + dx, 0.88 + ladderH * 0.5, ladderZ);
    rearLadderGroup.add(rail);
  });
  const rungCount = isBus ? 7 : 5;
  for (let r = 0; r < rungCount; r++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 6), chromeMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(ladderX, 1.05 + (r / Math.max(1, rungCount - 1)) * (ladderH - 0.35), ladderZ);
    rearLadderGroup.add(rung);
  }
  rearLadderGroup.visible = false;
  chassisSpringGroup.add(rearLadderGroup);

  const accessoryGroups: Record<keyof TruckAccessories, THREE.Group> = {
    bullBar: bullBarGroup,
    roofBeacons: beaconGroup,
    sunVisorLed: sunVisorLedGroup,
    ledGrille: ledGrilleGroup,
    sideSkirtLights: sideSkirtLightGroup,
    cabFlag: cabFlagGroup,
    nazarDecor: nazarDecorGroup,
    masallahBanner: masallahBannerGroup,
    roofLightBar: roofLightBarGroup,
    wheelNeon: wheelNeonGroup,
    roofSpoiler: roofSpoilerGroup,
    dualExhaustStacks: dualExhaustStacksGroup,
    chromeAirHorns: chromeAirHornsGroup,
    sideChromeSkirts: sideChromeSkirtsGroup,
    fogSpotlights: fogSpotlightsGroup,
    rearWorkLights: rearWorkLightsGroup,
    chromeWheelCaps: chromeWheelCapsGroup,
    mudflaps: mudflapsGroup,
    interiorMoodLed: interiorMoodLedGroup,
    ataturkCrest: ataturkCrestGroup,
    busRoofPod: busRoofPodGroup,
    rearLadder: rearLadderGroup,
  };

  // Expose helper via userData so wheel caps stay synced without cluttering return type
  chromeWheelCapsGroup.userData.wheelCapMeshes = wheelCapMeshes;

  return accessoryGroups;
}

function buildBusRig(
  spec: TruckSpec,
  paintHex: string,
  options: BuildTruckOptions
): BuiltTruckRig {
  const lightweight = Boolean(options.lightweight);
  const skipInterior = Boolean(options.skipInterior);

  const root = new THREE.Group();
  const chassisSpringGroup = new THREE.Group();
  root.add(chassisSpringGroup);

  const frontWheelPivots: THREE.Object3D[] = [];
  const spinWheels: THREE.Object3D[] = [];
  const wheelCapMeshes: THREE.Mesh[] = [];
  const headlightMeshes: THREE.MeshStandardMaterial[] = [];

  const paintMaterial: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial = lightweight
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(paintHex),
        roughness: 0.2,
        metalness: 0.52,
        envMapIntensity: 1.24,
      })
    : new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(paintHex),
        roughness: 0.14,
        metalness: 0.56,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.38,
      });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.accentColor),
    roughness: 0.28,
    metalness: 0.46,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.78,
    roughness: 0.1,
  });
  headlightMeshes.push(headlightMat);

  const markerAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991111,
    emissive: 0xff1a1a,
    emissiveIntensity: 0.28,
    roughness: 0.26,
  });
  const leftSignalMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a03,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
    roughness: 0.22,
  });
  const rightSignalMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a03,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
    roughness: 0.22,
  });
  const beaconLightMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
    roughness: 0.15,
  });

  const coachGlassMat = lightweight ? glassMatLite : glassMat;
  const glossyBlackMat = new THREE.MeshStandardMaterial({
    color: 0x0b1118,
    roughness: 0.16,
    metalness: 0.48,
  });

  const busStyle = spec.busStyle ?? 'vip-coach';
  const isDoubleDecker = busStyle === 'double-decker';
  const isTopSky = busStyle === 'luxury-tourer';
  const bodyLen = spec.bodyLength ?? 13.0;
  const bodyW = spec.cabWidth;
  const roofY = spec.cabHeight;
  const frontZ = bodyLen * 0.5;
  const rearZ = -bodyLen * 0.5;
  const skirtBotY = 0.44;
  const beltlineY = isDoubleDecker ? 1.56 : 1.78;
  const winTopY = roofY - 0.22;

  // 1. Grounded Chassis Undercarriage & Wheel Setup
  const underRail = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.26, bodyLen * 0.90), chassisMat);
  underRail.position.set(0, 0.62, 0);
  chassisSpringGroup.add(underRail);

  const frontAxleZ = frontZ - 2.35;
  const rearAxleZ = rearZ + 2.75;
  const trackHalf = bodyW * 0.445;

  const addFrontBusAxle = (zPos: number) => {
    [-trackHalf, trackHalf].forEach((sx) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx, 0.55, zPos);
      pivot.add(createWheel(spinWheels, lightweight, wheelCapMeshes));
      root.add(pivot);
      frontWheelPivots.push(pivot);
      addSuspensionCorner(root, sx, zPos, lightweight);
    });
  };
  const addRearBusAxle = (zPos: number) => {
    [-trackHalf, trackHalf].forEach((sx) => {
      const w = createWheel(spinWheels, lightweight, wheelCapMeshes);
      w.position.set(sx, 0.55, zPos);
      root.add(w);
      addSuspensionCorner(root, sx, zPos, lightweight);
    });
  };

  addFrontBusAxle(frontAxleZ);
  addRearBusAxle(rearAxleZ);
  if (spec.chassis === '6x2' || spec.chassis === '6x4') {
    addRearBusAxle(rearAxleZ - 1.38);
  }

  // 2. Lower Skirt & Luggage Compartment Body Shell
  const lowerH = beltlineY - skirtBotY;
  const lowerMidY = skirtBotY + lowerH * 0.5;
  const wallThick = 0.14;
  const cabIntMat = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    roughness: 0.92,
    metalness: 0.04,
  });

  // Lower floor deck + luggage bay side walls (hollow above beltlineY for panoramic windows!)
  const mainFloorY = isDoubleDecker ? 0.62 : 1.44;
  const floorDeck = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW - 0.12, 0.16, bodyLen - 0.24),
    cabIntMat
  );
  floorDeck.position.set(0, mainFloorY, 0);
  chassisSpringGroup.add(floorDeck);

  // Exterior front lower nose cowl
  const frontNoseH = isDoubleDecker ? 1.05 : 1.24;
  const frontNose = new THREE.Mesh(
    makeCabBoxGeo(bodyW, frontNoseH, 0.42, 3, 0.12, lightweight),
    paintMaterial
  );
  frontNose.position.set(0, skirtBotY + frontNoseH * 0.5, frontZ - 0.21);
  frontNose.castShadow = !lightweight;
  chassisSpringGroup.add(frontNose);

  // Exterior left & right lower skirt panels + luggage bay seam lines + chrome handles
  [-1, 1].forEach((side) => {
    const sideLower = new THREE.Mesh(
      makeCabBoxGeo(wallThick, lowerH, bodyLen, 2, 0.06, lightweight),
      paintMaterial
    );
    sideLower.position.set(side * (bodyW * 0.5 - wallThick * 0.5), lowerMidY, 0);
    sideLower.castShadow = !lightweight;
    chassisSpringGroup.add(sideLower);

    // Wheel arch dark sculpted flares
    [frontAxleZ, rearAxleZ].forEach((wz) => {
      const arch = new THREE.Mesh(makeCabBoxGeo(0.16, 0.16, 1.38, 2, 0.05, lightweight), darkTrimMat);
      arch.position.set(side * (bodyW * 0.5 + 0.02), 1.08, wz);
      chassisSpringGroup.add(arch);
    });
    if (spec.chassis === '6x2' || spec.chassis === '6x4') {
      const tagArch = new THREE.Mesh(makeCabBoxGeo(0.16, 0.16, 1.34, 2, 0.05, lightweight), darkTrimMat);
      tagArch.position.set(side * (bodyW * 0.5 + 0.02), 1.08, rearAxleZ - 1.38);
      chassisSpringGroup.add(tagArch);
    }

    // Luggage compartment vertical divider seams + chrome door handles between axles
    if (!lightweight && !isDoubleDecker) {
      for (let dz = rearAxleZ + 1.25; dz <= frontAxleZ - 1.05; dz += 1.55) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, lowerH * 0.72, 0.025), darkTrimMat);
        seam.position.set(side * (bodyW * 0.5 + 0.01), lowerMidY + 0.04, dz);
        chassisSpringGroup.add(seam);

        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.045, 0.16), chromeMat);
        latch.position.set(side * (bodyW * 0.5 + 0.015), skirtBotY + 0.24, dz + 0.45);
        chassisSpringGroup.add(latch);
      }
    }

    // Iconic Setra / Travego sculpted side shoulder accent spear
    const beltStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.08, bodyLen * 0.96),
      isTopSky ? chromeMat : accentMat
    );
    beltStripe.position.set(side * (bodyW * 0.5 + 0.01), beltlineY - 0.03, 0);
    chassisSpringGroup.add(beltStripe);
  });

  // 2B. Animated Curbside (-X) Pneumatic Passenger Boarding Doors (Front + Mid)
  const doorFrontZ = frontZ - 1.28;
  const doorMidZ = -0.68;
  const doorH = Math.min(2.05, winTopY - skirtBotY - 0.16);
  const doorW = 0.88;
  const doorBaseX = -bodyW * 0.5 - 0.018;
  const busDoorPivots: Array<{ pivot: THREE.Group; baseZ: number }> = [];

  [doorFrontZ, doorMidZ].forEach((dz) => {
    // Dark recessed doorway frame inside bus curb wall
    const frameRecess = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, doorH + 0.06, doorW + 0.08),
      glossyBlackMat
    );
    frameRecess.position.set(-bodyW * 0.5 + 0.005, skirtBotY + 0.06 + doorH * 0.5, dz);
    chassisSpringGroup.add(frameRecess);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(doorBaseX, skirtBotY + 0.06, dz);

    // Lower painted panel
    const lowerDoorH = (beltlineY - skirtBotY) * 0.88;
    const lowerLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, lowerDoorH, doorW),
      paintMaterial
    );
    lowerLeaf.position.set(0, lowerDoorH * 0.5, 0);
    doorPivot.add(lowerLeaf);

    // Upper panoramic glass door window
    const upperDoorH = Math.max(0.65, doorH - lowerDoorH - 0.08);
    const upperLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, upperDoorH, doorW - 0.08),
      coachGlassMat
    );
    upperLeaf.position.set(0, lowerDoorH + upperDoorH * 0.5 + 0.02, 0);
    doorPivot.add(upperLeaf);

    // Door frame perimeter & chrome boarding handle
    const edgeBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.062, doorH, 0.06),
      glossyBlackMat
    );
    edgeBar.position.set(-0.005, doorH * 0.5, -doorW * 0.46);
    doorPivot.add(edgeBar);

    const handleBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.42, 0.035),
      chromeMat
    );
    handleBar.position.set(-0.035, lowerDoorH * 0.72, -doorW * 0.25);
    doorPivot.add(handleBar);

    chassisSpringGroup.add(doorPivot);
    busDoorPivots.push({ pivot: doorPivot, baseZ: dz });
  });

  const setBusDoorsOpen = (open01: number) => {
    const t = Math.max(0, Math.min(1, open01));
    for (let i = 0; i < busDoorPivots.length; i++) {
      const dp = busDoorPivots[i];
      // Outward plug-swing motion along -X curb and rotated slightly forward
      dp.pivot.position.x = doorBaseX - t * 0.16;
      dp.pivot.position.z = dp.baseZ + t * 0.34;
      dp.pivot.rotation.y = t * 1.18;
    }
  };

  // 3. Rear Engine Bulkhead & Full-Width LED Taillight Assembly
  const rearWall = new THREE.Mesh(
    makeCabBoxGeo(bodyW, roofY - skirtBotY, 0.44, 3, 0.12, lightweight),
    paintMaterial
  );
  rearWall.position.set(0, skirtBotY + (roofY - skirtBotY) * 0.5, rearZ + 0.22);
  rearWall.castShadow = !lightweight;
  chassisSpringGroup.add(rearWall);

  // Rear dark engine louvers & window trim
  const rearGrill = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.78, 0.62, 0.06), darkTrimMat);
  rearGrill.position.set(0, 1.02, rearZ - 0.01);
  chassisSpringGroup.add(rearGrill);

  const rearWinTint = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.74, 0.68, 0.05), glossyBlackMat);
  rearWinTint.position.set(0, roofY - 0.72, rearZ - 0.01);
  chassisSpringGroup.add(rearWinTint);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.06, 0.36, 0.24), darkTrimMat);
  rearBumper.position.set(0, 0.56, rearZ - 0.04);
  chassisSpringGroup.add(rearBumper);

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.70, 0.16),
    new THREE.MeshBasicMaterial({ map: trailerPlateTex })
  );
  rearPlate.position.set(0, 0.62, rearZ - 0.17);
  rearPlate.rotation.y = Math.PI;
  chassisSpringGroup.add(rearPlate);

  // Sleek Coach Rear LED Taillight Blades + Turn Signals
  [-0.92, 0.92].forEach((tx) => {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.08), brakeLightMat);
    blade.position.set(tx, 1.02, rearZ - 0.04);
    chassisSpringGroup.add(blade);
  });
  const sigRL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.09), leftSignalMat);
  sigRL.position.set(-1.14, 0.84, rearZ - 0.04);
  chassisSpringGroup.add(sigRL);
  const sigRR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.09), rightSignalMat);
  sigRR.position.set(1.14, 0.84, rearZ - 0.04);
  chassisSpringGroup.add(sigRR);

  // 4. Aerodynamic Roof Cap, Twin HVAC Units & Brow Header
  const roofThickness = 0.22;
  const roofShell = new THREE.Mesh(
    makeCabBoxGeo(bodyW * 0.97, roofThickness, bodyLen * 0.98, 3, 0.10, lightweight),
    paintMaterial
  );
  roofShell.position.set(0, roofY - roofThickness * 0.4, 0);
  roofShell.castShadow = !lightweight;
  chassisSpringGroup.add(roofShell);

  // Twin Roof HVAC Air Conditioning Pods (essential Travego/Tourismo/Setra silhouette!)
  [-bodyLen * 0.16, bodyLen * 0.18].forEach((hz) => {
    const hvac = new THREE.Mesh(makeCabBoxGeo(1.72, 0.24, 2.35, 3, 0.08, lightweight), paintMaterial);
    hvac.position.set(0, roofY + 0.11, hz);
    hvac.castShadow = !lightweight;
    chassisSpringGroup.add(hvac);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.05, 1.75), darkTrimMat);
    grille.position.set(0, roofY + 0.23, hz);
    chassisSpringGroup.add(grille);
  });

  // 5. Window Pillars & Flush Panoramic Coach Glazing (Hollow & See-Through!)
  const winHeight = winTopY - beltlineY;
  const winMidY = beltlineY + winHeight * 0.5;
  const pillarCount = Math.max(4, Math.round(bodyLen / 2.2));
  const usableSideZ = bodyLen - 0.9;

  // Front A-pillars
  [-1, 1].forEach((side) => {
    const aPillar = new THREE.Mesh(
      makeCabBoxGeo(0.14, winHeight + 0.14, 0.18, 2, 0.04, lightweight),
      glossyBlackMat
    );
    aPillar.position.set(side * (bodyW * 0.5 - 0.07), winMidY, frontZ - 0.09);
    chassisSpringGroup.add(aPillar);

    // Side structural dark window mullions
    for (let p = 0; p <= pillarCount; p++) {
      const pz = frontZ - 0.45 - (p / pillarCount) * usableSideZ;
      const mullionW = p === 0 || p === pillarCount ? 0.22 : 0.11;
      const mullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.10, winHeight + 0.06, mullionW),
        glossyBlackMat
      );
      mullion.position.set(side * (bodyW * 0.5 - 0.04), winMidY, pz);
      chassisSpringGroup.add(mullion);
    }

    // Continuous tinted panoramic side glass
    const sideGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, winHeight - 0.04, bodyLen - 0.72),
      coachGlassMat
    );
    sideGlass.position.set(side * (bodyW * 0.5 - 0.02), winMidY, -0.05);
    chassisSpringGroup.add(sideGlass);
  });

  // Double-decker horizontal deck divider beltline (or TopSky horizontal divider)
  if (isDoubleDecker) {
    const midDeckBand = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW + 0.03, 0.26, bodyLen - 0.16),
      paintMaterial
    );
    midDeckBand.position.set(0, 2.58, 0);
    chassisSpringGroup.add(midDeckBand);
  } else if (isTopSky) {
    const topSkyBar = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.12, 0.11, 0.14), glossyBlackMat);
    topSkyBar.position.set(0, roofY - 0.62, frontZ - 0.04);
    chassisSpringGroup.add(topSkyBar);
  }

  // Front Panoramic Windshield
  const wsH = isDoubleDecker ? 1.04 : winHeight - 0.08;
  const wsY = isDoubleDecker ? 2.02 : winMidY - 0.04;
  const wsZ = frontZ - 0.04;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.90, wsH, 0.04), coachGlassMat);
  windshield.position.set(0, wsY, wsZ);
  chassisSpringGroup.add(windshield);

  if (isDoubleDecker) {
    const upperWindshield = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.90, 0.96, 0.04),
      coachGlassMat
    );
    upperWindshield.position.set(0, 3.36, wsZ);
    chassisSpringGroup.add(upperWindshield);
  }

  // Dual animated windshield wipers
  const wiperPivots: THREE.Group[] = [];
  if (!skipInterior) {
    const wiperGeo = new THREE.BoxGeometry(0.68, 0.026, 0.035);
    [-0.68, 0.24].forEach((wx) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wsY - wsH * 0.44, wsZ + 0.048);
      const blade = new THREE.Mesh(wiperGeo, darkTrimMat);
      blade.position.set(0.28, 0.02, 0);
      pivot.add(blade);
      pivot.rotation.z = 0.05;
      chassisSpringGroup.add(pivot);
      wiperPivots.push(pivot);
    });
  }

  // Glowing Front LED Destination Route Signboard!
  const destTex = createBusDestinationTexture(
    `${spec.brand.toLocaleUpperCase('tr-TR')} · VIP SEFER`,
    spec.accentColor
  );
  const destBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(1.44, 0.24),
    new THREE.MeshBasicMaterial({ map: destTex })
  );
  destBoard.position.set(0, isDoubleDecker ? 2.58 : winTopY - 0.16, frontZ + 0.01);
  chassisSpringGroup.add(destBoard);

  // Turkish Flag corner decal
  const flagDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.175),
    new THREE.MeshBasicMaterial({ map: flagDecalTex, side: THREE.DoubleSide })
  );
  flagDecal.position.set(bodyW * 0.36, wsY + wsH * 0.36, frontZ + 0.02);
  chassisSpringGroup.add(flagDecal);

  // 6. Front Bumper, Grille, Multi-Projector LED Headlights & Turn Signals
  const bumper = new THREE.Mesh(
    makeCabBoxGeo(bodyW + 0.08, 0.42, 0.28, 3, 0.10, lightweight),
    paintMaterial
  );
  bumper.position.set(0, 0.62, frontZ + 0.03);
  chassisSpringGroup.add(bumper);

  const chinSplitter = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.04, 0.10, 0.30), darkTrimMat);
  chinSplitter.position.set(0, 0.41, frontZ + 0.04);
  chassisSpringGroup.add(chinSplitter);

  const frontGrille = new THREE.Mesh(
    makeCabBoxGeo(bodyW * 0.56, 0.42, 0.08, 2, 0.03, lightweight),
    glossyBlackMat
  );
  frontGrille.position.set(0, 1.02, frontZ + 0.02);
  chassisSpringGroup.add(frontGrille);

  const chromeBrandBar = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.58, 0.09, 0.10), chromeMat);
  chromeBrandBar.position.set(0, 1.24, frontZ + 0.025);
  chassisSpringGroup.add(chromeBrandBar);

  const frontPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.17),
    new THREE.MeshBasicMaterial({ map: frontPlateTex })
  );
  frontPlate.position.set(0, 0.62, frontZ + 0.18);
  chassisSpringGroup.add(frontPlate);

  [-1, 1].forEach((side) => {
    const hx = side * (bodyW * 0.37);
    const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.08), glossyBlackMat);
    hlHousing.position.set(hx, 0.94, frontZ + 0.02);
    chassisSpringGroup.add(hlHousing);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.09), headlightMat);
    hl.position.set(hx, 0.95, frontZ + 0.028);
    chassisSpringGroup.add(hl);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.032, 0.095), markerAmberMat);
    drl.position.set(hx, 0.86, frontZ + 0.028);
    chassisSpringGroup.add(drl);
  });

  const sigGeo = new THREE.BoxGeometry(0.15, 0.14, 0.09);
  const sigFL = new THREE.Mesh(sigGeo, leftSignalMat);
  sigFL.position.set(-bodyW * 0.48, 0.94, frontZ + 0.02);
  chassisSpringGroup.add(sigFL);
  const sigFR = new THREE.Mesh(sigGeo, rightSignalMat);
  sigFR.position.set(bodyW * 0.48, 0.94, frontZ + 0.02);
  chassisSpringGroup.add(sigFR);

  // 7. Swept Long-Arm Coach Wing Mirrors (mapped to live mirror RTs!)
  const leftMirrorGlassMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  const rightMirrorGlassMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  let leftMirrorGlassMesh!: THREE.Mesh;
  let rightMirrorGlassMesh!: THREE.Mesh;
  const leftMirrorLocalPos = new THREE.Vector3();
  const rightMirrorLocalPos = new THREE.Vector3();

  [-1, 1].forEach((side) => {
    const mx = side * (bodyW * 0.5 + 0.24);
    const mz = frontZ + 0.24;
    const my = wsY - 0.08;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.44), paintMaterial);
    arm.position.set(side * (bodyW * 0.5 + 0.10), my + 0.14, mz - 0.18);
    arm.rotation.y = side * -0.45;
    chassisSpringGroup.add(arm);

    const mGroup = new THREE.Group();
    mGroup.position.set(mx, my, mz);
    mGroup.rotation.y = side > 0 ? 0.40 : -0.34;
    const housing = new THREE.Mesh(makeCabBoxGeo(0.28, 0.52, 0.10, 3, 0.03, lightweight), paintMaterial);
    mGroup.add(housing);
    const mat = side > 0 ? leftMirrorGlassMat : rightMirrorGlassMat;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.46), mat);
    glass.position.set(0, 0, -0.056);
    glass.rotation.y = Math.PI;
    mGroup.add(glass);

    if (side > 0) {
      leftMirrorGlassMesh = glass;
      leftMirrorLocalPos.set(mx, my, mz - 0.16);
    } else {
      rightMirrorGlassMesh = glass;
      rightMirrorLocalPos.set(mx, my, mz - 0.16);
    }
    chassisSpringGroup.add(mGroup);
  });

  // 8. Rich Coach Interior: Driver Cockpit + Plush Passenger Seats + Aisle + Overhead Racks
  let dashCtrl: ReturnType<typeof createDashboardController> | null = null;
  const steeringWheelMesh = new THREE.Group();
  let updateDriverArms: (wheelRotZ: number) => void = () => {};
  let updateDashboard: (state: DashboardGaugeState) => void = () => {};

  const interiorCeilY = isDoubleDecker ? 2.42 : roofY - 0.24;

  if (!skipInterior) {
    dashCtrl = createDashboardController();
    const dashMat = new THREE.MeshStandardMaterial({
      map: dashCtrl.texture,
      emissive: 0xffffff,
      emissiveMap: dashCtrl.texture,
      emissiveIntensity: 0.48,
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.08,
    });

    const cockpitFloorY = isDoubleDecker ? 0.72 : 1.44;
    const drvX = 0.56;
    const dashZ = frontZ - 0.42;

    const dashBoard = new THREE.Mesh(makeCabBoxGeo(bodyW * 0.88, 0.44, 0.52, 2, 0.06, lightweight), cabIntMat);
    dashBoard.position.set(0, cockpitFloorY + 0.54, dashZ);
    chassisSpringGroup.add(dashBoard);

    const dashCluster = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.22), dashMat);
    dashCluster.position.set(drvX, cockpitFloorY + 0.82, dashZ - 0.24);
    dashCluster.rotation.y = Math.PI;
    dashCluster.rotation.x = 0.14;
    chassisSpringGroup.add(dashCluster);

    const wheelPosY = cockpitFloorY + 0.74;
    const wheelPosZ = frontZ - 0.78;
    const wheelTiltX = 0.48;

    const steerColMount = new THREE.Group();
    steerColMount.position.set(drvX, wheelPosY, wheelPosZ);
    steerColMount.rotation.x = wheelTiltX;
    const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.058, 0.36, 10), cabIntMat);
    steerCol.rotation.x = Math.PI / 2;
    steerCol.position.set(0, 0, 0.18);
    steerColMount.add(steerCol);
    chassisSpringGroup.add(steerColMount);

    steeringWheelMesh.position.set(drvX, wheelPosY, wheelPosZ);
    steeringWheelMesh.rotation.x = wheelTiltX;
    const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 10, 24), cabIntMat);
    steeringWheelMesh.add(swRim);
    const swSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.044, 0.03), brushedSteelMat);
    steeringWheelMesh.add(swSpoke);
    const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), cabIntMat);
    swHub.rotation.x = Math.PI / 2;
    steeringWheelMesh.add(swHub);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0aa82, roughness: 0.6 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x252d38, roughness: 0.52 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.82 });
    const handGripMarkers: THREE.Object3D[] = [];
    const wristMeshes: THREE.Mesh[] = [];
    [-1, 1].forEach((side) => {
      const hg = new THREE.Group();
      hg.position.set(side * 0.21, -0.015, 0.005);
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.076, 0.058), gloveMat);
      hg.add(palm);
      steeringWheelMesh.add(hg);
      handGripMarkers.push(hg);
    });
    chassisSpringGroup.add(steeringWheelMesh);

    const armGeo = new THREE.CylinderGeometry(0.027, 0.036, 1.0, 8);
    const wristGeo = new THREE.CylinderGeometry(0.024, 0.026, 0.055, 8);
    const armMeshes: THREE.Mesh[] = [];
    const shoulderAnchors = [
      new THREE.Vector3(drvX - 0.34, cockpitFloorY + 0.52, frontZ - 1.20),
      new THREE.Vector3(drvX + 0.34, cockpitFloorY + 0.52, frontZ - 1.20),
    ];
    for (let i = 0; i < 2; i++) {
      const arm = new THREE.Mesh(armGeo, sleeveMat);
      chassisSpringGroup.add(arm);
      armMeshes.push(arm);
      const wrist = new THREE.Mesh(wristGeo, skinMat);
      chassisSpringGroup.add(wrist);
      wristMeshes.push(wrist);
    }
    const _upAxis = new THREE.Vector3(0, 1, 0);
    const _gripLocal = new THREE.Vector3();
    const _armDir = new THREE.Vector3();
    updateDriverArms = (wheelRotZ: number) => {
      steeringWheelMesh.rotation.z = wheelRotZ;
      steeringWheelMesh.updateMatrix();
      for (let i = 0; i < 2; i++) {
        _gripLocal.copy(handGripMarkers[i].position);
        _gripLocal.z -= 0.028;
        _gripLocal.applyMatrix4(steeringWheelMesh.matrix);
        const anchor = shoulderAnchors[i];
        _armDir.subVectors(_gripLocal, anchor);
        const totalLen = Math.max(0.08, _armDir.length());
        const unitDir = _armDir.normalize();
        const sleeveLen = Math.max(0.05, totalLen - 0.045);

        wristMeshes[i].position.copy(_gripLocal).addScaledVector(unitDir, -0.026);
        wristMeshes[i].quaternion.setFromUnitVectors(_upAxis, unitDir);
        armMeshes[i].position.copy(anchor).addScaledVector(unitDir, sleeveLen * 0.5);
        armMeshes[i].scale.set(1, sleeveLen, 1);
        armMeshes[i].quaternion.setFromUnitVectors(_upAxis, unitDir);
      }
    };
    updateDriverArms(0);
    updateDashboard = dashCtrl.update;

    // Driver seat
    const seatFabricMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.accentColor).lerp(new THREE.Color('#1e293b'), 0.45),
      roughness: 0.85,
    });
    const seatTrimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });

    const drvBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.52), seatTrimMat);
    drvBase.position.set(drvX, cockpitFloorY + 0.34, frontZ - 1.24);
    chassisSpringGroup.add(drvBase);
    const drvBack = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.84, 0.14), seatTrimMat);
    drvBack.position.set(drvX, cockpitFloorY + 0.78, frontZ - 1.48);
    chassisSpringGroup.add(drvBack);

    // Center aisle carpet strip & warm cabin ceiling LED strip
    const aisleCarpet = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.02, bodyLen - 2.4),
      new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.95 })
    );
    aisleCarpet.position.set(0, mainFloorY + 0.09, -0.35);
    chassisSpringGroup.add(aisleCarpet);

    const ceilLedStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.025, bodyLen - 2.2),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    ceilLedStrip.position.set(0, interiorCeilY - 0.04, -0.35);
    chassisSpringGroup.add(ceilLedStrip);

    // Overhead parcel racks on lower deck
    if (!lightweight) {
      [-bodyW * 0.34, bodyW * 0.34].forEach((rx) => {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, bodyLen - 2.4), seatTrimMat);
        rack.position.set(rx, interiorCeilY - 0.34, -0.35);
        chassisSpringGroup.add(rack);
      });
    }

    // Passenger seat rows (plush 2+1 / 2+2 rows visible through windows!)
    const seatGeo = new THREE.BoxGeometry(0.44, 0.12, 0.44);
    const backGeo = new THREE.BoxGeometry(0.44, 0.68, 0.11);
    const headGeo = new THREE.BoxGeometry(0.30, 0.16, 0.09);

    const addSeatDeck = (deckFloorY: number, startZ: number, endZ: number, spacingZ: number) => {
      const seatXs = [-0.88, -0.40, 0.42, 0.88];
      for (let sz = startZ; sz >= endZ; sz -= spacingZ) {
        for (const sx of seatXs) {
          const base = new THREE.Mesh(seatGeo, seatFabricMat);
          base.position.set(sx, deckFloorY + 0.36, sz);
          chassisSpringGroup.add(base);
          const back = new THREE.Mesh(backGeo, seatFabricMat);
          back.position.set(sx, deckFloorY + 0.72, sz - 0.18);
          back.rotation.x = -0.10;
          chassisSpringGroup.add(back);
          if (!lightweight) {
            const head = new THREE.Mesh(headGeo, seatTrimMat);
            head.position.set(sx, deckFloorY + 1.12, sz - 0.21);
            chassisSpringGroup.add(head);
          }
        }
      }
    };

    const rowStep = lightweight ? 1.55 : 1.08;
    addSeatDeck(mainFloorY, frontZ - 2.35, rearZ + 1.15, rowStep);

    if (isDoubleDecker) {
      const upperFloor = new THREE.Mesh(
        new THREE.BoxGeometry(bodyW - 0.20, 0.12, bodyLen - 0.75),
        cabIntMat
      );
      upperFloor.position.set(0, 2.58, 0);
      chassisSpringGroup.add(upperFloor);
      addSeatDeck(2.64, frontZ - 1.1, rearZ + 1.25, lightweight ? 1.65 : 1.12);
    }
  }

  const coachCockpitY = isDoubleDecker ? 1.72 : 2.48;
  const coachCockpitZ = frontZ - 1.12;

  const accessoryGroups = attachVehicleAccessories(
    chassisSpringGroup,
    {
      bodyW,
      bodyLen,
      frontZ,
      rearZ,
      cabZ: 0,
      cabLen: bodyLen,
      roofY,
      wsY,
      wsH,
      wsZ,
      liftY: 0,
      isBus: true,
      interiorCeilY,
      wheelCapMeshes,
      cabFlagPivot: new THREE.Group(),
    },
    {
      markerAmberMat,
      beaconLightMat,
      brakeLightMat,
      paintMaterial,
      accentMat,
    },
    lightweight
  );

  // Grab the cabFlagPivot that attachVehicleAccessories actually added
  const cabFlagPivot =
    (accessoryGroups.cabFlag.children[0] as THREE.Group) ?? new THREE.Group();

  let currentLiveryTex: THREE.CanvasTexture | null = null;
  const applyAccessories = (acc: TruckAccessories) => {
    (Object.keys(accessoryGroups) as Array<keyof TruckAccessories>).forEach((k) => {
      accessoryGroups[k].visible = Boolean(acc[k]);
    });
    const showCaps = Boolean(acc.chromeWheelCaps);
    for (const c of wheelCapMeshes) c.visible = showCaps;
  };

  const applyLivery = (livery: LiveryId, baseHex: string) => {
    if (currentLiveryTex) {
      currentLiveryTex.dispose();
      currentLiveryTex = null;
    }
    const nextTex = createLiveryTexture(livery, baseHex);
    currentLiveryTex = nextTex;
    paintMaterial.map = nextTex;
    paintMaterial.color.set(nextTex ? '#ffffff' : baseHex);
    paintMaterial.needsUpdate = true;
  };

  const dustColor = new THREE.Color('#8a7254');
  const applyDirt = (dirtPercent: number, baseHex: string, livery: LiveryId) => {
    const t = Math.max(0, Math.min(1, dirtPercent / 100));
    const base = new THREE.Color(livery === 'solid' ? baseHex : '#ffffff');
    paintMaterial.color.copy(base).lerp(dustColor, t * 0.62);
    paintMaterial.roughness = 0.24 + t * 0.56;
    if (paintMaterial instanceof THREE.MeshPhysicalMaterial) {
      paintMaterial.clearcoat = 0.68 * (1 - t * 0.85);
      paintMaterial.clearcoatRoughness = 0.12 + t * 0.45;
    }
    paintMaterial.metalness = 0.46 * (1 - t * 0.5);
  };

  const applySuspensionVisual = (
    heaveM: number,
    pitchRad: number,
    rollRad: number,
    rideHeightM: number
  ) => {
    chassisSpringGroup.position.y = rideHeightM + heaveM;
    chassisSpringGroup.rotation.x = pitchRad;
    chassisSpringGroup.rotation.z = rollRad;
  };

  let soundRig: BuiltSoundSystemRig | null = null;
  const setSoundSystem = (sndSpec: SoundSystemSpec | null) => {
    if (soundRig) {
      chassisSpringGroup.remove(soundRig.root);
      soundRig.dispose();
      soundRig = null;
    }
    if (!sndSpec || skipInterior) return;
    soundRig = buildSoundSystemRig(
      sndSpec,
      {
        cabW: bodyW - 0.16,
        floorY: mainFloorY + 0.08,
        ceilY: interiorCeilY - 0.06,
        sleeperFrontZ: frontZ - 1.85,
        sleeperBackZ: rearZ + 0.48,
        cabFrontZ: frontZ - 0.35,
        isBus: true,
      },
      lightweight
    );
    chassisSpringGroup.add(soundRig.root);
  };
  const updateSoundSystemAudio = (
    bass01: number,
    timeSec: number,
    settings?: SoundSystemSettings
  ) => {
    soundRig?.updateAudio(bass01, timeSec, settings);
  };

  const dispose = () => {
    if (soundRig) {
      chassisSpringGroup.remove(soundRig.root);
      soundRig.dispose();
      soundRig = null;
    }
    if (currentLiveryTex) {
      currentLiveryTex.dispose();
      currentLiveryTex = null;
    }
    dashCtrl?.texture.dispose();
    paintMaterial.dispose();
    disposeRigObject(root);
  };

  return {
    root,
    chassisSpringGroup,
    frontWheelPivots,
    spinWheels,
    headlightMeshes,
    brakeLightMat,
    leftSignalMat,
    rightSignalMat,
    beaconLightMat,
    paintMaterial,
    hitchLocalZ: 0,
    cockpitCameraLocalPos: new THREE.Vector3(0.56, coachCockpitY, coachCockpitZ),
    hoodCameraLocalPos: new THREE.Vector3(0, 1.56, frontZ + 0.22),
    interiorStandLocalPos: new THREE.Vector3(0, mainFloorY + 1.58, rearZ + 3.2),
    interiorFocusLocalPos: new THREE.Vector3(0, mainFloorY + 1.25, rearZ + 0.72),
    steeringWheelMesh,
    updateDriverArms,
    updateDashboard,
    leftMirrorGlassMat,
    rightMirrorGlassMat,
    leftMirrorGlassMesh,
    rightMirrorGlassMesh,
    leftMirrorLocalPos,
    rightMirrorLocalPos,
    wiperPivots,
    cabFlagPivot,
    accessoryGroups,
    applySuspensionVisual,
    applyAccessories,
    applyLivery,
    applyDirt,
    setBusDoorsOpen,
    setSoundSystem,
    updateSoundSystemAudio,
    dispose,
  };
}

export function buildTruckRig(
  spec: TruckSpec,
  paintHex: string,
  options: BuildTruckOptions = {}
): BuiltTruckRig {
  if (spec.vehicleType === 'bus') {
    return buildBusRig(spec, paintHex, options);
  }

  const lightweight = Boolean(options.lightweight);
  const skipInterior = Boolean(options.skipInterior);
  const root = new THREE.Group();
  const chassisSpringGroup = new THREE.Group();
  root.add(chassisSpringGroup);

  const frontWheelPivots: THREE.Object3D[] = [];
  const spinWheels: THREE.Object3D[] = [];
  const wheelCapMeshes: THREE.Mesh[] = [];
  const headlightMeshes: THREE.MeshStandardMaterial[] = [];

  const paintMaterial: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial = lightweight
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(paintHex),
        roughness: 0.2,
        metalness: 0.54,
        envMapIntensity: 1.24,
      })
    : new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(paintHex),
        roughness: 0.15,
        metalness: 0.6,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.38,
      });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.accentColor),
    roughness: 0.30,
    metalness: 0.45,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xfff0aa,
    emissiveIntensity: 0.65,
    roughness: 0.12,
  });
  headlightMeshes.push(headlightMat);

  const markerAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991111,
    emissive: 0xff1a1a,
    emissiveIntensity: 0.25,
    roughness: 0.28,
  });
  const leftSignalMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a03,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
    roughness: 0.22,
  });
  const rightSignalMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a03,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
    roughness: 0.22,
  });
  const beaconLightMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity:
      spec.cabStyle === 'heavy-construction' || spec.cabStyle === 'expedition-offroad' ? 2.2 : 0.0,
    roughness: 0.15,
  });

  const isLongNose = spec.cabStyle === 'american-longnose';
  const isHeavy = spec.cabStyle === 'heavy-construction';
  const isOffroad = spec.cabStyle === 'expedition-offroad';
  const isAero = spec.cabStyle === 'aero-cruiser';
  const isV8 = spec.cabStyle === 'scandinavian-v8';

  const frameLen = isLongNose ? 7.9 : isHeavy ? 7.35 : 6.35;
  const cabW = spec.cabWidth;
  const cabH = spec.cabHeight - 1.05;
  const liftY = isOffroad ? 0.18 : 0;

  // Main chassis twin C-channel rails & crossmembers (inside chassisSpringGroup!)
  const railGeo = new THREE.BoxGeometry(0.2, 0.34, frameLen);
  const leftRail = new THREE.Mesh(railGeo, chassisMat);
  leftRail.position.set(-0.56, 0.92 + liftY, -0.2);
  leftRail.castShadow = !lightweight;
  chassisSpringGroup.add(leftRail);
  const rightRail = leftRail.clone();
  rightRail.position.x = 0.56;
  chassisSpringGroup.add(rightRail);

  const crossGeo = new THREE.BoxGeometry(1.12, 0.18, 0.18);
  [-2.6, -1.2, 0.2, 1.5].forEach((cz) => {
    const cm = new THREE.Mesh(crossGeo, chassisMat);
    cm.position.set(0, 0.9 + liftY, cz);
    chassisSpringGroup.add(cm);
  });

  // Side fuel tanks with chrome retaining straps
  const tankRadius = 0.33;
  const tankLen = isLongNose ? 2.15 : 1.72;
  const tankGeo = new THREE.CylinderGeometry(tankRadius, tankRadius, tankLen, lightweight ? 10 : 18);
  tankGeo.rotateX(Math.PI / 2);
  const tankMat = isLongNose || isV8 ? chromeMat : brushedSteelMat;
  [-1, 1].forEach((side) => {
    const tx = side * 1.02;
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(tx, 0.78 + liftY, 0.15);
    tank.castShadow = !lightweight;
    chassisSpringGroup.add(tank);

    if (!lightweight) {
      const strapGeo = new THREE.CylinderGeometry(tankRadius + 0.015, tankRadius + 0.015, 0.09, 18);
      strapGeo.rotateX(Math.PI / 2);
      [-0.55, 0.55].forEach((dz) => {
        const strap = new THREE.Mesh(strapGeo, darkTrimMat);
        strap.position.set(tx, 0.78 + liftY, 0.15 + dz);
        chassisSpringGroup.add(strap);
      });
    }

    if (isAero || isV8) {
      const skirtPanel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 2.05), paintMaterial);
      skirtPanel.position.set(side * (cabW * 0.49), 0.76 + liftY, 0.12);
      skirtPanel.castShadow = !lightweight;
      chassisSpringGroup.add(skirtPanel);
      const amberDot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.16), markerAmberMat);
      amberDot.position.set(side * (cabW * 0.49), 0.56 + liftY, 0.12);
      chassisSpringGroup.add(amberDot);
    }
  });

  // Rear catwalk aluminum diamond deck & 5th-wheel locking plate
  const hitchLocalZ = isLongNose ? -2.35 : -1.85;
  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.1, 2.55), brushedSteelMat);
  rearDeck.position.set(0, 1.08 + liftY, hitchLocalZ + 0.35);
  chassisSpringGroup.add(rearDeck);

  const hitchBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.1), chassisMat);
  hitchBase.position.set(0, 1.15 + liftY, hitchLocalZ);
  chassisSpringGroup.add(hitchBase);
  const hitchPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.14, 20), chassisMat);
  hitchPlate.position.set(0, 1.24 + liftY, hitchLocalZ);
  chassisSpringGroup.add(hitchPlate);

  // Sculpted rear wheel fender arches
  const rearFenderGeo = new THREE.BoxGeometry(0.52, 0.14, 1.65);
  [-1, 1].forEach((side) => {
    const rf = new THREE.Mesh(rearFenderGeo, darkTrimMat);
    rf.position.set(side * (cabW * 0.44), 1.18 + liftY, -2.05);
    chassisSpringGroup.add(rf);
  });

  // Rear bumper, license plate, taillights & mudflaps
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.32, 0.24), darkTrimMat);
  rearBumper.position.set(0, 0.68 + liftY, -frameLen * 0.5 - 0.1);
  chassisSpringGroup.add(rearBumper);

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.16),
    new THREE.MeshBasicMaterial({ map: frontPlateTex })
  );
  rearPlate.position.set(0, 0.68 + liftY, -frameLen * 0.5 - 0.23);
  rearPlate.rotation.y = Math.PI;
  chassisSpringGroup.add(rearPlate);

  const tailGeo = new THREE.BoxGeometry(0.46, 0.16, 0.08);
  const tailL = new THREE.Mesh(tailGeo, brakeLightMat);
  tailL.position.set(-0.88, 0.68 + liftY, -frameLen * 0.5 - 0.23);
  chassisSpringGroup.add(tailL);
  const tailR = tailL.clone();
  tailR.position.x = 0.88;
  chassisSpringGroup.add(tailR);

  const flapGeo = new THREE.BoxGeometry(0.56, 0.5, 0.06);
  [-cabW * 0.42, cabW * 0.42].forEach((fx) => {
    const flap = new THREE.Mesh(flapGeo, darkTrimMat);
    flap.position.set(fx, 0.46 + liftY, -frameLen * 0.5 + 0.16);
    chassisSpringGroup.add(flap);
  });

  // Cab placement
  const cabZ = isLongNose ? 0.55 : 1.55;
  const cabLen = isLongNose ? 2.55 : isV8 ? 2.62 : 2.38;

  const skirt = new THREE.Mesh(makeCabBoxGeo(cabW + 0.08, 0.52, cabLen + 0.06, 3, 0.1, lightweight), paintMaterial);
  skirt.position.set(0, 1.32 + liftY, cabZ);
  skirt.castShadow = !lightweight;
  chassisSpringGroup.add(skirt);

  [-1, 1].forEach((side) => {
    const stepGeo = new THREE.BoxGeometry(0.18, 0.065, 0.65);
    const s1 = new THREE.Mesh(stepGeo, brushedSteelMat);
    s1.position.set(side * (cabW * 0.52), 0.72 + liftY, cabZ + 0.45);
    chassisSpringGroup.add(s1);
    const s2 = s1.clone();
    s2.position.y = 1.0 + liftY;
    chassisSpringGroup.add(s2);
  });

  // Hollow open-window painted cab shell
  const cabYBot = 1.48 + liftY;
  const cabRoofY = 1.48 + cabH + liftY;
  const winBotY = cabRoofY - 0.97;
  const winTopY = cabRoofY - 0.07;
  const lowerCabH = Math.max(0.55, winBotY - cabYBot);
  const cabFrontZEdge = cabZ + cabLen * 0.5;
  const cabBackZEdge = cabZ - cabLen * 0.5;
  const winOpenLen = 1.24;

  const cabWallThick = 0.14;
  const cabIntMat = new THREE.MeshStandardMaterial({
    color: 0x1e232b,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.05,
  });
  if (!skipInterior) {
    const lowerFloor = new THREE.Mesh(
      new THREE.BoxGeometry(cabW - 0.04, 0.24, cabLen - 0.04),
      cabIntMat
    );
    lowerFloor.position.set(0, cabYBot + 0.12, cabZ);
    chassisSpringGroup.add(lowerFloor);
  }
  const lowerFront = new THREE.Mesh(
    makeCabBoxGeo(cabW, lowerCabH + 0.08, 0.28, 2, 0.06, lightweight),
    paintMaterial
  );
  lowerFront.position.set(0, cabYBot + lowerCabH * 0.5, cabFrontZEdge - 0.14);
  lowerFront.castShadow = !lightweight;
  chassisSpringGroup.add(lowerFront);
  [-1, 1].forEach((side) => {
    const doorPanel = new THREE.Mesh(
      makeCabBoxGeo(cabWallThick, lowerCabH + 0.08, cabLen, 2, 0.05, lightweight),
      paintMaterial
    );
    doorPanel.position.set(side * (cabW * 0.5 - cabWallThick * 0.5), cabYBot + lowerCabH * 0.5, cabZ);
    doorPanel.castShadow = !lightweight;
    chassisSpringGroup.add(doorPanel);
    if (!skipInterior) {
      const innerCard = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, lowerCabH + 0.02, cabLen - 0.28),
        cabIntMat
      );
      innerCard.position.set(side * (cabW * 0.5 - cabWallThick - 0.01), cabYBot + lowerCabH * 0.5, cabZ);
      chassisSpringGroup.add(innerCard);
    }
  });
  if (!skipInterior) {
    const innerFirewall = new THREE.Mesh(
      new THREE.BoxGeometry(cabW - 0.22, lowerCabH + 0.06, 0.08),
      cabIntMat
    );
    innerFirewall.position.set(0, cabYBot + lowerCabH * 0.5, cabFrontZEdge - 0.27);
    chassisSpringGroup.add(innerFirewall);
  }

  const rearSecLen = Math.max(0.6, cabLen - winOpenLen);
  const rearSecZ = cabBackZEdge + rearSecLen * 0.5;
  const upperWallH = cabRoofY - winBotY + 0.08;
  const rearBody = new THREE.Mesh(
    makeCabBoxGeo(cabW, upperWallH, rearSecLen, 3, 0.10, lightweight),
    paintMaterial
  );
  rearBody.position.set(0, winBotY + upperWallH * 0.5 - 0.02, rearSecZ);
  rearBody.castShadow = !lightweight;
  chassisSpringGroup.add(rearBody);

  [-1, 1].forEach((side) => {
    const extAPillar = new THREE.Mesh(
      makeCabBoxGeo(0.14, upperWallH + 0.06, 0.16, 2, 0.04, lightweight),
      paintMaterial
    );
    extAPillar.position.set(side * (cabW * 0.5 - 0.065), winBotY + upperWallH * 0.5, cabFrontZEdge - 0.07);
    extAPillar.castShadow = !lightweight;
    chassisSpringGroup.add(extAPillar);
  });

  const browH = Math.max(0.14, cabRoofY - winTopY + 0.10);
  const browHeader = new THREE.Mesh(
    makeCabBoxGeo(cabW, browH, winOpenLen + 0.12, 2, 0.04, lightweight),
    paintMaterial
  );
  browHeader.position.set(0, winTopY + browH * 0.5 - 0.02, cabFrontZEdge - winOpenLen * 0.5);
  browHeader.castShadow = !lightweight;
  chassisSpringGroup.add(browHeader);

  const spotBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.12), darkTrimMat);
  spotBar.position.set(0, cabRoofY + 0.56, cabFrontZEdge - 0.20);
  chassisSpringGroup.add(spotBar);
  [-0.42, -0.14, 0.14, 0.42].forEach((sx) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.09), chromeMat);
    pod.position.set(sx, cabRoofY + 0.57, cabFrontZEdge - 0.14);
    chassisSpringGroup.add(pod);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.03), headlightMat);
    lens.position.set(sx, cabRoofY + 0.57, cabFrontZEdge - 0.095);
    chassisSpringGroup.add(lens);
  });

  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.03, 0.09, cabLen - 0.35), darkTrimMat);
  sideStripe.position.set(0, 1.72 + liftY, cabZ);
  chassisSpringGroup.add(sideStripe);

  [-1, 1].forEach((side) => {
    const sx = side * (cabW * 0.5 + 0.012);
    const handle = new THREE.Mesh(makeCabBoxGeo(0.055, 0.055, 0.24, 2, 0.015, lightweight), chromeMat);
    handle.position.set(sx, 1.9 + liftY, cabZ + 0.18);
    chassisSpringGroup.add(handle);

    if (!lightweight) {
      const doorSeamFront = new THREE.Mesh(new THREE.BoxGeometry(0.02, cabH * 0.68, 0.022), darkTrimMat);
      doorSeamFront.position.set(sx, 1.48 + cabH * 0.42 + liftY, cabZ + cabLen * 0.42);
      chassisSpringGroup.add(doorSeamFront);
      const doorSeamRear = doorSeamFront.clone();
      doorSeamRear.position.z = cabZ - 0.08;
      chassisSpringGroup.add(doorSeamRear);

      const repeater = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.15), markerAmberMat);
      repeater.position.set(sx, 1.38 + liftY, cabZ + 0.52);
      chassisSpringGroup.add(repeater);
    }

    if (!isLongNose) {
      const arch = new THREE.Mesh(makeCabBoxGeo(0.18, 0.18, 1.34, 3, 0.06, lightweight), darkTrimMat);
      arch.position.set(side * (cabW * 0.5 + 0.04), 1.18 + liftY, cabZ + 0.34);
      chassisSpringGroup.add(arch);
    }
  });

  const roofY = 1.48 + cabH + liftY;
  const roofCap = new THREE.Mesh(makeCabBoxGeo(cabW * 0.96, 0.28, cabLen * 0.96, 4, 0.12, lightweight), paintMaterial);
  roofCap.position.set(0, roofY + 0.1, cabZ - 0.02);
  roofCap.castShadow = !lightweight;
  chassisSpringGroup.add(roofCap);

  if (isAero) {
    const fairing = new THREE.Mesh(makeCabBoxGeo(cabW * 0.95, 0.78, 2.0, 4, 0.18, lightweight), paintMaterial);
    fairing.position.set(0, roofY + 0.36, cabZ - 0.26);
    fairing.rotation.x = -0.18;
    fairing.castShadow = !lightweight;
    chassisSpringGroup.add(fairing);
  } else if (isV8 || isLongNose) {
    const sleeper = new THREE.Mesh(makeCabBoxGeo(cabW * 0.96, 0.74, 1.72, 4, 0.16, lightweight), paintMaterial);
    sleeper.position.set(0, roofY + 0.38, cabZ - 0.32);
    sleeper.castShadow = !lightweight;
    chassisSpringGroup.add(sleeper);
  } else {
    const crown = new THREE.Mesh(makeCabBoxGeo(cabW * 0.95, 0.62, 1.92, 4, 0.18, lightweight), paintMaterial);
    crown.position.set(0, roofY + 0.32, cabZ - 0.24);
    crown.castShadow = !lightweight;
    chassisSpringGroup.add(crown);

    [-0.92, 0.92].forEach((lx) => {
      const pod = new THREE.Mesh(makeCabBoxGeo(0.32, 0.12, 0.14, 2, 0.03, lightweight), darkTrimMat);
      pod.position.set(lx, roofY + 0.26, cabZ + cabLen * 0.5 - 0.18);
      chassisSpringGroup.add(pod);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.15), headlightMat);
      lens.position.set(lx, roofY + 0.26, cabZ + cabLen * 0.5 - 0.175);
      chassisSpringGroup.add(lens);
    });
  }

  if (!isLongNose) {
    [-1, 1].forEach((side) => {
      const ext = new THREE.Mesh(makeCabBoxGeo(0.16, cabH + 0.55, 0.68, 3, 0.06, lightweight), paintMaterial);
      ext.position.set(side * (cabW * 0.5 - 0.08), 1.48 + cabH * 0.58 + liftY, cabZ - cabLen * 0.5 - 0.28);
      ext.castShadow = !lightweight;
      chassisSpringGroup.add(ext);
    });
  }

  const hornGeo = new THREE.CylinderGeometry(0.065, 0.03, 0.62, 10);
  hornGeo.rotateX(Math.PI / 2);
  [-0.78, 0.78].forEach((hx) => {
    const horn = new THREE.Mesh(hornGeo, chromeMat);
    horn.position.set(hx, roofY + 0.2, cabZ + 0.35);
    chassisSpringGroup.add(horn);
  });

  [-0.86, -0.43, 0, 0.43, 0.86].forEach((mx) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.07), markerAmberMat);
    lamp.position.set(mx, roofY + 0.14, cabZ + cabLen * 0.5 + 0.03);
    chassisSpringGroup.add(lamp);
  });

  const lightboxFrame = new THREE.Mesh(makeCabBoxGeo(1.42, 0.28, 0.10, 2, 0.02, lightweight), darkTrimMat);
  lightboxFrame.position.set(0, roofY + 0.28, cabZ + cabLen * 0.5 - 0.04);
  chassisSpringGroup.add(lightboxFrame);
  const lightboxFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.34, 0.24),
    new THREE.MeshBasicMaterial({ map: lightboxTex })
  );
  lightboxFace.position.set(0, roofY + 0.28, cabZ + cabLen * 0.5 + 0.015);
  chassisSpringGroup.add(lightboxFace);

  if (!lightweight) {
    [-1, 1].forEach((side) => {
      [-0.65, 0.0, 0.65].forEach((lz) => {
        const mPod = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.09), markerAmberMat);
        mPod.position.set(side * (cabW * 0.5 + 0.045), 1.18 + liftY, cabZ + lz);
        chassisSpringGroup.add(mPod);
      });
    });
  }

  const flagDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.175),
    new THREE.MeshBasicMaterial({ map: flagDecalTex, side: THREE.DoubleSide })
  );
  flagDecal.position.set(cabW * 0.34, roofY - 0.22, cabZ + cabLen * 0.5 + 0.058);
  chassisSpringGroup.add(flagDecal);

  if (isLongNose) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.74, 1.18, 2.28), paintMaterial);
    hood.position.set(0, 1.58 + liftY, cabZ + cabLen * 0.5 + 1.06);
    hood.castShadow = !lightweight;
    chassisSpringGroup.add(hood);

    const hoodOrnament = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.32), chromeMat);
    hoodOrnament.position.set(0, 2.2 + liftY, cabZ + cabLen * 0.5 + 2.02);
    chassisSpringGroup.add(hoodOrnament);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.14, 0.12), chromeMat);
    grille.position.set(0, 1.58 + liftY, cabZ + cabLen * 0.5 + 2.22);
    chassisSpringGroup.add(grille);

    const grilleCore = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.96, 0.14), darkTrimMat);
    grilleCore.position.set(0, 1.58 + liftY, cabZ + cabLen * 0.5 + 2.23);
    chassisSpringGroup.add(grilleCore);

    for (let v = -0.52; v <= 0.52; v += 0.17) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.94, 0.16), chromeMat);
      bar.position.set(v, 1.58 + liftY, cabZ + cabLen * 0.5 + 2.24);
      chassisSpringGroup.add(bar);
    }

    const fenderGeo = new THREE.BoxGeometry(0.56, 0.36, 1.62);
    [-1.12, 1.12].forEach((fx) => {
      const f = new THREE.Mesh(fenderGeo, paintMaterial);
      f.position.set(fx, 1.2 + liftY, cabZ + cabLen * 0.5 + 1.2);
      chassisSpringGroup.add(f);
    });
  }

  const frontZ = isLongNose ? cabZ + cabLen * 0.5 + 2.28 : cabZ + cabLen * 0.5 + 0.02;

  const bumper = new THREE.Mesh(
    makeCabBoxGeo(cabW + 0.14, 0.5, isHeavy ? 0.48 : 0.36, 4, 0.12, lightweight),
    isLongNose ? chromeMat : isHeavy || isOffroad ? darkTrimMat : paintMaterial
  );
  bumper.position.set(0, 0.78 + liftY, frontZ + 0.06);
  bumper.castShadow = !lightweight;
  chassisSpringGroup.add(bumper);

  const splitter = new THREE.Mesh(
    makeCabBoxGeo(cabW + 0.08, 0.12, isHeavy ? 0.52 : 0.4, 3, 0.04, lightweight),
    darkTrimMat
  );
  splitter.position.set(0, 0.5 + liftY, frontZ + 0.08);
  chassisSpringGroup.add(splitter);

  [-0.86, 0.86].forEach((fx) => {
    const fogHousing = new THREE.Mesh(makeCabBoxGeo(0.28, 0.13, 0.08, 2, 0.02, lightweight), darkTrimMat);
    fogHousing.position.set(fx, 0.64 + liftY, frontZ + (isHeavy ? 0.29 : 0.23));
    chassisSpringGroup.add(fogHousing);
    const fogLens = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.065, 0.09), headlightMat);
    fogLens.position.set(fx, 0.64 + liftY, frontZ + (isHeavy ? 0.3 : 0.24));
    chassisSpringGroup.add(fogLens);
  });

  const frontPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.17),
    new THREE.MeshBasicMaterial({ map: frontPlateTex })
  );
  frontPlate.position.set(0, 0.66 + liftY, frontZ + (isHeavy ? 0.31 : 0.245));
  chassisSpringGroup.add(frontPlate);

  if (isHeavy || isOffroad || isV8) {
    const barTop = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 2.02, 10), chromeMat);
    barTop.rotation.z = Math.PI / 2;
    barTop.position.set(0, 1.56 + liftY, frontZ + 0.28);
    chassisSpringGroup.add(barTop);
    const barMid = barTop.clone();
    barMid.position.y = 1.18 + liftY;
    chassisSpringGroup.add(barMid);
    const barBot = barTop.clone();
    barBot.position.y = 0.78 + liftY;
    chassisSpringGroup.add(barBot);
    const postGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.84, 10);
    [-0.98, -0.36, 0.36, 0.98].forEach((px) => {
      const p = new THREE.Mesh(postGeo, chromeMat);
      p.position.set(px, 1.17 + liftY, frontZ + 0.28);
      chassisSpringGroup.add(p);
    });
    if (!lightweight) {
      [-0.67, 0.67].forEach((cx) => {
        const d1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.028, 0.028), chromeMat);
        d1.position.set(cx, 1.37 + liftY, frontZ + 0.29);
        d1.rotation.z = 0.55;
        chassisSpringGroup.add(d1);
        const d2 = d1.clone();
        d2.rotation.z = -0.55;
        chassisSpringGroup.add(d2);
      });
    }
    [-0.67, 0.67].forEach((lx) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.06), headlightMat);
      lamp.position.set(lx, 1.24 + liftY, frontZ + 0.30);
      chassisSpringGroup.add(lamp);
    });
  }

  if (!isLongNose) {
    const glossBlackMat = lightweight
      ? new THREE.MeshStandardMaterial({
          color: 0x0f141c,
          roughness: 0.22,
          metalness: 0.4,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x0f141c,
          roughness: 0.18,
          metalness: 0.45,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
        });
    const grilleBg = new THREE.Mesh(makeCabBoxGeo(cabW * 0.72, 1.38, 0.12, 3, 0.04, lightweight), glossBlackMat);
    grilleBg.position.set(0, 1.62 + liftY, frontZ + 0.03);
    chassisSpringGroup.add(grilleBg);

    for (let s = 0; s < 5; s++) {
      const width = cabW * (0.64 - s * 0.025);
      const yPos = 1.08 + s * 0.22 + liftY;
      const slat = new THREE.Mesh(makeCabBoxGeo(width, 0.09, 0.14, 2, 0.02, lightweight), darkTrimMat);
      slat.position.set(0, yPos, frontZ + 0.05);
      chassisSpringGroup.add(slat);
      if (s === 4) {
        const chromeTrim = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.028, 0.15), chromeMat);
        chromeTrim.position.set(0, yPos + 0.055, frontZ + 0.055);
        chassisSpringGroup.add(chromeTrim);
      }
      if (s >= 1 && s <= 3) {
        [-width * 0.36, width * 0.36].forEach((mx) => {
          const led = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.038, 0.155), markerAmberMat);
          led.position.set(mx, yPos, frontZ + 0.058);
          chassisSpringGroup.add(led);
        });
      }
    }

    const emblemBar = new THREE.Mesh(makeCabBoxGeo(0.68, 0.13, 0.14, 2, 0.02, lightweight), chromeMat);
    emblemBar.position.set(0, 2.22 + liftY, frontZ + 0.055);
    chassisSpringGroup.add(emblemBar);
  }

  const wsH = 0.9;
  const wsY = roofY - 0.52;
  const wsZ = cabZ + cabLen * 0.5 + 0.03;
  const frameT = 0.065;
  const frameW = cabW * 0.95;
  const wsTop = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameT, 0.08), darkTrimMat);
  wsTop.position.set(0, wsY + wsH * 0.5 + frameT * 0.3, wsZ);
  chassisSpringGroup.add(wsTop);
  const wsBot = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameT, 0.08), darkTrimMat);
  wsBot.position.set(0, wsY - wsH * 0.5 - frameT * 0.3, wsZ);
  chassisSpringGroup.add(wsBot);
  [-1, 1].forEach((side) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(frameT, wsH + frameT * 1.4, 0.09), darkTrimMat);
    pillar.position.set(side * (frameW * 0.5 - frameT * 0.5), wsY, wsZ);
    chassisSpringGroup.add(pillar);
  });

  const cabGlassMat = lightweight ? glassMatLite : glassMat;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.88, wsH, 0.04), cabGlassMat);
  windshield.position.set(0, wsY, wsZ);
  chassisSpringGroup.add(windshield);

  const wiperPivots: THREE.Group[] = [];
  if (!skipInterior) {
    const wiperGeo = new THREE.BoxGeometry(0.56, 0.026, 0.035);
    [-0.58, 0.28].forEach((wx) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wsY - wsH * 0.44, wsZ + 0.048);
      const blade = new THREE.Mesh(wiperGeo, darkTrimMat);
      blade.position.set(0.24, 0.02, 0);
      pivot.add(blade);
      pivot.rotation.z = 0.06;
      chassisSpringGroup.add(pivot);
      wiperPivots.push(pivot);
    });
  }

  const sideWinGeo = new THREE.BoxGeometry(0.08, 0.78, 1.12);
  [-1, 1].forEach((side) => {
    const sw = new THREE.Mesh(sideWinGeo, cabGlassMat);
    sw.position.set(side * (cabW * 0.5 + 0.01), wsY, cabZ + cabLen * 0.5 - 0.68);
    chassisSpringGroup.add(sw);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 1.18), darkTrimMat);
    sill.position.set(side * (cabW * 0.5 + 0.01), wsY - 0.41, cabZ + cabLen * 0.5 - 0.68);
    chassisSpringGroup.add(sill);
  });

  const visor = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.06, 0.14, 0.28), accentMat);
  visor.position.set(0, roofY + 0.05, cabZ + cabLen * 0.5 + 0.15);
  visor.rotation.x = 0.2;
  chassisSpringGroup.add(visor);

  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.56, 0.5, 0.06), darkTrimMat);
  rearWin.position.set(0, roofY - 0.6, cabZ - cabLen * 0.5 - 0.02);
  chassisSpringGroup.add(rearWin);
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.5, 0.4, 0.07), cabGlassMat);
  rearGlass.position.set(0, roofY - 0.6, cabZ - cabLen * 0.5 - 0.025);
  chassisSpringGroup.add(rearGlass);

  const ribGeo = new THREE.BoxGeometry(0.16, cabH * 0.86, 0.12);
  [-cabW * 0.39, cabW * 0.39].forEach((rx) => {
    const rib = new THREE.Mesh(ribGeo, darkTrimMat);
    rib.position.set(rx, 1.48 + cabH * 0.46 + liftY, cabZ - cabLen * 0.5 - 0.03);
    chassisSpringGroup.add(rib);
  });

  if (!lightweight) {
    const hoseGeo = new THREE.CylinderGeometry(0.038, 0.038, 1.05, 8);
    const redHose = new THREE.Mesh(hoseGeo, new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 }));
    redHose.position.set(-0.22, 1.48 + liftY, cabZ - cabLen * 0.5 - 0.14);
    redHose.rotation.x = 0.24;
    chassisSpringGroup.add(redHose);
    const amberHose = new THREE.Mesh(hoseGeo, new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 }));
    amberHose.position.set(0.22, 1.48 + liftY, cabZ - cabLen * 0.5 - 0.14);
    amberHose.rotation.x = 0.24;
    chassisSpringGroup.add(amberHose);
  }

  const leftMirrorGlassMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  const rightMirrorGlassMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  let leftMirrorGlassMesh!: THREE.Mesh;
  let rightMirrorGlassMesh!: THREE.Mesh;
  const leftMirrorLocalPos = new THREE.Vector3();
  const rightMirrorLocalPos = new THREE.Vector3();

  [-1, 1].forEach((side) => {
    const mx = side * (cabW * 0.5 + 0.25);
    const mz = cabZ + cabLen * 0.5 - 0.16;
    const armTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.048, 0.045), darkTrimMat);
    armTop.position.set(side * (cabW * 0.5 + 0.11), wsY + 0.28, mz + 0.04);
    chassisSpringGroup.add(armTop);
    const armBot = armTop.clone();
    armBot.position.y = wsY - 0.20;
    chassisSpringGroup.add(armBot);

    const mGroup = new THREE.Group();
    mGroup.position.set(mx, wsY + 0.08, mz);
    mGroup.rotation.y = side > 0 ? 0.42 : -0.36;

    const mirrorMain = new THREE.Mesh(makeCabBoxGeo(0.28, 0.50, 0.09, 3, 0.028, lightweight), darkTrimMat);
    mGroup.add(mirrorMain);

    const mat = side > 0 ? leftMirrorGlassMat : rightMirrorGlassMat;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.45), mat);
    glass.position.set(0, 0, -0.052);
    glass.rotation.y = Math.PI;
    mGroup.add(glass);

    if (side > 0) {
      leftMirrorGlassMesh = glass;
      leftMirrorLocalPos.set(mx, wsY + 0.08, mz - 0.16);
    } else {
      rightMirrorGlassMesh = glass;
      rightMirrorLocalPos.set(mx, wsY + 0.08, mz - 0.16);
    }

    const mirrorSub = new THREE.Mesh(makeCabBoxGeo(0.24, 0.18, 0.09, 3, 0.024, lightweight), darkTrimMat);
    mirrorSub.position.set(0, -0.35, 0);
    mGroup.add(mirrorSub);
    chassisSpringGroup.add(mGroup);
  });

  if (isLongNose || isV8 || isHeavy || isOffroad) {
    const stackGeo = new THREE.CylinderGeometry(0.082, 0.088, cabH + 1.05, 12);
    [-1, 1].forEach((side) => {
      const stack = new THREE.Mesh(stackGeo, chromeMat);
      stack.position.set(side * (cabW * 0.5 + 0.09), 1.68 + cabH * 0.5 + liftY, cabZ - cabLen * 0.5 - 0.08);
      chassisSpringGroup.add(stack);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.14, 12), darkTrimMat);
      tip.position.set(side * (cabW * 0.5 + 0.09), 1.68 + cabH + 0.56 + liftY, cabZ - cabLen * 0.5 - 0.14);
      tip.rotation.x = -0.35;
      chassisSpringGroup.add(tip);
    });
  }

  if (isHeavy || isOffroad) {
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 0.28), darkTrimMat);
    barBase.position.set(0, roofY + 0.18, cabZ + 0.26);
    chassisSpringGroup.add(barBase);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 0.24), beaconLightMat);
    bar.position.set(0, roofY + 0.28, cabZ + 0.26);
    chassisSpringGroup.add(bar);
  }

  if (isV8 || isOffroad || isAero) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 8), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, roofY + 0.56, cabZ + cabLen * 0.5 - 0.08);
    chassisSpringGroup.add(bar);
    const spotGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.13, 12);
    spotGeo.rotateX(Math.PI / 2);
    [-0.68, -0.23, 0.23, 0.68].forEach((sx) => {
      const sp = new THREE.Mesh(spotGeo, headlightMat);
      sp.position.set(sx, roofY + 0.60, cabZ + cabLen * 0.5 - 0.04);
      chassisSpringGroup.add(sp);
    });
  }

  [-1, 1].forEach((side) => {
    const hx = side * cabW * 0.36;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.08), darkTrimMat);
    housing.position.set(hx, 0.88 + liftY, frontZ + (isHeavy ? 0.25 : 0.18));
    chassisSpringGroup.add(housing);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.09), headlightMat);
    hl.position.set(hx, 0.88 + liftY, frontZ + (isHeavy ? 0.26 : 0.19));
    chassisSpringGroup.add(hl);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.035, 0.1), markerAmberMat);
    drl.position.set(hx, 0.77 + liftY, frontZ + (isHeavy ? 0.26 : 0.19));
    chassisSpringGroup.add(drl);
  });

  const sigGeo = new THREE.BoxGeometry(0.16, 0.16, 0.1);
  const sigFL = new THREE.Mesh(sigGeo, leftSignalMat);
  sigFL.position.set(-cabW * 0.49, 0.88 + liftY, frontZ + (isHeavy ? 0.25 : 0.18));
  chassisSpringGroup.add(sigFL);
  const sigFR = new THREE.Mesh(sigGeo, rightSignalMat);
  sigFR.position.set(cabW * 0.49, 0.88 + liftY, frontZ + (isHeavy ? 0.25 : 0.18));
  chassisSpringGroup.add(sigFR);

  const sigRL = new THREE.Mesh(sigGeo, leftSignalMat);
  sigRL.position.set(-1.14, 0.68 + liftY, -frameLen * 0.5 - 0.23);
  chassisSpringGroup.add(sigRL);
  const sigRR = new THREE.Mesh(sigGeo, rightSignalMat);
  sigRR.position.set(1.14, 0.68 + liftY, -frameLen * 0.5 - 0.23);
  chassisSpringGroup.add(sigRR);

  let dashCtrl: ReturnType<typeof createDashboardController> | null = null;
  let steeringWheelMesh = new THREE.Group();
  let updateDriverArms: (wheelRotZ: number) => void = () => {};
  let updateDashboard: (state: DashboardGaugeState) => void = () => {};
  const ceilY = roofY - 0.08;

  if (!skipInterior) {
    dashCtrl = createDashboardController();
    const dashMat = new THREE.MeshStandardMaterial({
      map: dashCtrl.texture,
      emissive: 0xffffff,
      emissiveMap: dashCtrl.texture,
      emissiveIntensity: 0.48,
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.08,
    });
    const dashBoard = new THREE.Mesh(makeCabBoxGeo(cabW * 0.90, 0.42, 0.52, 2, 0.06, lightweight), cabIntMat);
    dashBoard.position.set(0, 1.48 + cabH - 1.12 + liftY, cabZ + cabLen * 0.5 - 0.34);
    chassisSpringGroup.add(dashBoard);
    const dashCluster = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.22), dashMat);
    dashCluster.position.set(0.52, 1.48 + cabH - 0.77 + liftY, cabZ + cabLen * 0.5 - 0.57);
    dashCluster.rotation.y = Math.PI;
    dashCluster.rotation.x = 0.14;
    chassisSpringGroup.add(dashCluster);

    const wheelPosY = 1.48 + cabH - 0.93 + liftY;
    const wheelPosZ = cabZ + cabLen * 0.5 - 0.76;
    const wheelTiltX = 0.42;

    const steerColMount = new THREE.Group();
    steerColMount.position.set(0.52, wheelPosY, wheelPosZ);
    steerColMount.rotation.x = wheelTiltX;
    const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.058, 0.36, 10), cabIntMat);
    steerCol.rotation.x = Math.PI / 2;
    steerCol.position.set(0, 0, 0.18);
    steerColMount.add(steerCol);
    const stalkGeo = new THREE.CylinderGeometry(0.011, 0.013, 0.18, 6);
    stalkGeo.rotateZ(Math.PI / 2);
    const leftStalk = new THREE.Mesh(stalkGeo, darkTrimMat);
    leftStalk.position.set(0.10, 0.015, 0.09);
    steerColMount.add(leftStalk);
    const rightStalk = new THREE.Mesh(stalkGeo, darkTrimMat);
    rightStalk.position.set(-0.10, 0.015, 0.09);
    steerColMount.add(rightStalk);
    chassisSpringGroup.add(steerColMount);

    const shifterRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.42, 6), brushedSteelMat);
    shifterRod.position.set(0.08, 1.48 + cabH - 1.06 + liftY, cabZ + cabLen * 0.5 - 0.76);
    chassisSpringGroup.add(shifterRod);
    const shifterKnob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), accentMat);
    shifterKnob.position.set(0.08, 1.48 + cabH - 0.85 + liftY, cabZ + cabLen * 0.5 - 0.76);
    chassisSpringGroup.add(shifterKnob);

    steeringWheelMesh = new THREE.Group();
    steeringWheelMesh.position.set(0.52, wheelPosY, wheelPosZ);
    steeringWheelMesh.rotation.x = wheelTiltX;
    const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.025, lightweight ? 8 : 14, lightweight ? 18 : 36), cabIntMat);
    steeringWheelMesh.add(swRim);
    const topMarkMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65, metalness: 0.05 });
    const topMark = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.050, 0.052), topMarkMat);
    topMark.position.set(0, 0.196, 0);
    steeringWheelMesh.add(topMark);
    const swSpokeH = new THREE.Mesh(makeCabBoxGeo(0.38, 0.044, 0.030, 2, 0.008, lightweight), brushedSteelMat);
    steeringWheelMesh.add(swSpokeH);
    const swSpokeV = new THREE.Mesh(makeCabBoxGeo(0.046, 0.19, 0.030, 2, 0.008, lightweight), brushedSteelMat);
    swSpokeV.position.set(0, -0.095, 0);
    steeringWheelMesh.add(swSpokeV);
    const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.056, lightweight ? 10 : 18), cabIntMat);
    swHub.rotation.x = Math.PI / 2;
    swHub.position.set(0, 0, 0.008);
    steeringWheelMesh.add(swHub);
    const swBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 10), chromeMat);
    swBadge.rotation.x = Math.PI / 2;
    swBadge.position.set(0, 0, -0.022);
    steeringWheelMesh.add(swBadge);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0aa82, roughness: 0.6 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x252d38, roughness: 0.52, metalness: 0.1 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.82 });
    const handGripMarkers: THREE.Object3D[] = [];
    const wristMeshes: THREE.Mesh[] = [];
    [-1, 1].forEach((side) => {
      const handGroup = new THREE.Group();
      handGroup.position.set(side * 0.195, -0.015, 0.005);
      const palm = new THREE.Mesh(makeCabBoxGeo(0.064, 0.076, 0.058, 2, 0.018, lightweight), gloveMat);
      handGroup.add(palm);
      const thumb = new THREE.Mesh(makeCabBoxGeo(0.022, 0.040, 0.028, 2, 0.01, lightweight), gloveMat);
      thumb.position.set(side * -0.028, 0.020, 0.014);
      thumb.rotation.z = side * 0.35;
      handGroup.add(thumb);
      steeringWheelMesh.add(handGroup);
      handGripMarkers.push(handGroup);
    });
    chassisSpringGroup.add(steeringWheelMesh);

    const armGeo = new THREE.CylinderGeometry(0.027, 0.036, 1.0, 8);
    const wristGeo = new THREE.CylinderGeometry(0.024, 0.026, 0.055, 8);
    const armMeshes: THREE.Mesh[] = [];
    const shoulderAnchors = [
      new THREE.Vector3(0.52 - 0.34, 1.48 + cabH - 1.32 + liftY, cabZ + cabLen * 0.5 - 1.18),
      new THREE.Vector3(0.52 + 0.34, 1.48 + cabH - 1.32 + liftY, cabZ + cabLen * 0.5 - 1.18),
    ];
    for (let i = 0; i < 2; i++) {
      const arm = new THREE.Mesh(armGeo, sleeveMat);
      chassisSpringGroup.add(arm);
      armMeshes.push(arm);
      const wrist = new THREE.Mesh(wristGeo, skinMat);
      chassisSpringGroup.add(wrist);
      wristMeshes.push(wrist);
    }
    const _upAxis = new THREE.Vector3(0, 1, 0);
    const _gripLocal = new THREE.Vector3();
    const _armDir = new THREE.Vector3();
    updateDriverArms = (wheelRotZ: number) => {
      steeringWheelMesh.rotation.z = wheelRotZ;
      steeringWheelMesh.updateMatrix();
      for (let i = 0; i < 2; i++) {
        _gripLocal.copy(handGripMarkers[i].position);
        _gripLocal.z -= 0.028;
        _gripLocal.applyMatrix4(steeringWheelMesh.matrix);
        const anchor = shoulderAnchors[i];
        _armDir.subVectors(_gripLocal, anchor);
        const totalLen = Math.max(0.08, _armDir.length());
        const unitDir = _armDir.normalize();
        const sleeveLen = Math.max(0.05, totalLen - 0.045);

        const wrist = wristMeshes[i];
        wrist.position.copy(_gripLocal).addScaledVector(unitDir, -0.026);
        wrist.quaternion.setFromUnitVectors(_upAxis, unitDir);

        const arm = armMeshes[i];
        arm.position.copy(anchor).addScaledVector(unitDir, sleeveLen * 0.5);
        arm.scale.set(1, sleeveLen, 1);
        arm.quaternion.setFromUnitVectors(_upAxis, unitDir);
      }
    };
    updateDriverArms(0);
    updateDashboard = dashCtrl.update;

    const seatMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.85, metalness: 0.08 });
    [-0.52, 0.52].forEach((sx) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.52), seatMat);
      base.position.set(sx, 1.48 + cabH - 1.38 + liftY, cabZ + cabLen * 0.5 - 1.24);
      chassisSpringGroup.add(base);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.12), seatMat);
      back.position.set(sx, 1.48 + cabH - 1.0 + liftY, cabZ + cabLen * 0.5 - 1.48);
      back.rotation.x = -0.08;
      chassisSpringGroup.add(back);
      const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.1), seatMat);
      headRest.position.set(sx, 1.48 + cabH - 0.58 + liftY, cabZ + cabLen * 0.5 - 1.5);
      chassisSpringGroup.add(headRest);
    });
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.76), darkTrimMat);
    consoleBox.position.set(0, 1.48 + cabH - 1.3 + liftY, cabZ + cabLen * 0.5 - 1.05);
    chassisSpringGroup.add(consoleBox);

    const intWallMat = new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.94, metalness: 0.02, envMapIntensity: 0.12, side: THREE.DoubleSide });
    const intTrimMat = new THREE.MeshStandardMaterial({ color: 0x262f3b, roughness: 0.90, metalness: 0.04, envMapIntensity: 0.14, side: THREE.DoubleSide });
    const intRoofMat = new THREE.MeshStandardMaterial({ color: 0x333c49, roughness: 0.96, metalness: 0.02, envMapIntensity: 0.10, side: THREE.DoubleSide });
    const cabFrontZ = cabZ + cabLen * 0.5;
    const cabBackZ = cabZ - cabLen * 0.5;
    const floorY = 1.48 + cabH - 1.56 + liftY;
    const wallH = Math.max(1.2, ceilY - floorY);
    const innerHalfW = cabW * 0.475;

    const intFloor = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.96, 0.08, cabLen * 0.96), intWallMat);
    intFloor.position.set(0, floorY, cabZ);
    chassisSpringGroup.add(intFloor);

    const intCeil = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.96, 0.08, cabLen * 0.96), intRoofMat);
    intCeil.position.set(0, ceilY, cabZ);
    chassisSpringGroup.add(intCeil);
    const overheadBox = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.62, 0.14, 0.34), intTrimMat);
    overheadBox.position.set(0, ceilY - 0.09, cabFrontZ - 0.24);
    chassisSpringGroup.add(overheadBox);
    const cabDomeLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.04, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xffe4b5 })
    );
    cabDomeLight.position.set(0, ceilY - 0.06, cabZ);
    chassisSpringGroup.add(cabDomeLight);

    const frontCowl = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.96, 0.72, 0.26), intTrimMat);
    frontCowl.position.set(0, wsY - wsH * 0.5 - 0.34, cabFrontZ - 0.14);
    chassisSpringGroup.add(frontCowl);

    [-1, 1].forEach((side) => {
      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, wsH + 0.36, 0.14), intTrimMat);
      aPillar.position.set(side * (innerHalfW - 0.04), wsY + 0.02, cabFrontZ - 0.08);
      chassisSpringGroup.add(aPillar);

      const doorBotH = Math.max(0.55, (wsY - 0.42) - floorY);
      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, doorBotH, 1.32), intWallMat);
      doorPanel.position.set(side * innerHalfW, floorY + doorBotH * 0.5, cabFrontZ - 0.68);
      chassisSpringGroup.add(doorPanel);

      const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.72), intTrimMat);
      armrest.position.set(side * (innerHalfW - 0.08), wsY - 0.58, cabFrontZ - 0.72);
      chassisSpringGroup.add(armrest);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.18), chromeMat);
      handle.position.set(side * (innerHalfW - 0.06), wsY - 0.48, cabFrontZ - 0.48);
      chassisSpringGroup.add(handle);

      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.13, wallH, 0.16), intTrimMat);
      bPillar.position.set(side * innerHalfW, floorY + wallH * 0.5, cabFrontZ - 1.38);
      chassisSpringGroup.add(bPillar);
      const sleeperSideLen = Math.max(0.45, (cabFrontZ - 1.38) - cabBackZ);
      const sleeperSide = new THREE.Mesh(new THREE.BoxGeometry(0.09, wallH, sleeperSideLen + 0.10), intWallMat);
      sleeperSide.position.set(side * innerHalfW, floorY + wallH * 0.5, cabBackZ + sleeperSideLen * 0.5);
      chassisSpringGroup.add(sleeperSide);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, cabLen * 0.96), intTrimMat);
      topRail.position.set(side * innerHalfW, ceilY - 0.08, cabZ);
      chassisSpringGroup.add(topRail);
    });

    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.96, wallH, 0.10), intWallMat);
    rearWall.position.set(0, floorY + wallH * 0.5, cabBackZ + 0.08);
    chassisSpringGroup.add(rearWall);
    const bunkMattress = new THREE.Mesh(
      new THREE.BoxGeometry(cabW * 0.88, 0.16, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.92 })
    );
    bunkMattress.position.set(0, floorY + 0.36, cabBackZ + 0.40);
    chassisSpringGroup.add(bunkMattress);
    const bunkPillow = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.12, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.95 })
    );
    bunkPillow.position.set(0.66, floorY + 0.50, cabBackZ + 0.40);
    chassisSpringGroup.add(bunkPillow);
  }

  // Grounded Wheels + Air Bellows Suspension (mounted directly to root!)
  const frontZWheel = isLongNose ? cabZ + cabLen * 0.5 + 1.15 : cabZ + 0.34;
  const trackHalf = cabW * 0.445;

  const addFrontAxle = (zPos: number) => {
    [-trackHalf, trackHalf].forEach((sideX) => {
      const pivot = new THREE.Group();
      pivot.position.set(sideX, 0.55, zPos);
      pivot.add(createWheel(spinWheels, lightweight, wheelCapMeshes));
      root.add(pivot);
      frontWheelPivots.push(pivot);
      addSuspensionCorner(root, sideX, zPos, lightweight);
    });
  };

  const addRearAxle = (zPos: number) => {
    [-trackHalf, trackHalf].forEach((sideX) => {
      const w = createWheel(spinWheels, lightweight, wheelCapMeshes);
      w.position.set(sideX, 0.55, zPos);
      root.add(w);
      addSuspensionCorner(root, sideX, zPos, lightweight);
    });
  };

  addFrontAxle(frontZWheel);
  if (spec.chassis === '8x4') {
    addFrontAxle(frontZWheel - 1.38);
    addRearAxle(-1.45);
    addRearAxle(-2.78);
  } else if (spec.chassis === '6x4' || spec.chassis === '6x2') {
    addRearAxle(-1.45);
    addRearAxle(-2.75);
  } else {
    addRearAxle(-2.05);
  }

  // Attach all 22 customizable 3D accessories
  const accessoryGroups = attachVehicleAccessories(
    chassisSpringGroup,
    {
      bodyW: cabW,
      bodyLen: frameLen,
      frontZ,
      rearZ: -frameLen * 0.5,
      cabZ,
      cabLen,
      roofY,
      wsY,
      wsH,
      wsZ,
      liftY,
      isBus: false,
      interiorCeilY: ceilY,
      wheelCapMeshes,
      cabFlagPivot: new THREE.Group(),
    },
    {
      markerAmberMat,
      beaconLightMat,
      brakeLightMat,
      paintMaterial,
      accentMat,
    },
    lightweight
  );

  const cabFlagPivot =
    (accessoryGroups.cabFlag.children[0] as THREE.Group) ?? new THREE.Group();

  let currentLiveryTex: THREE.CanvasTexture | null = null;
  const applyAccessories = (acc: TruckAccessories) => {
    (Object.keys(accessoryGroups) as Array<keyof TruckAccessories>).forEach((k) => {
      accessoryGroups[k].visible = Boolean(acc[k]);
    });
    const showCaps = Boolean(acc.chromeWheelCaps);
    for (const c of wheelCapMeshes) c.visible = showCaps;
  };

  const applyLivery = (livery: LiveryId, baseHex: string) => {
    if (currentLiveryTex) {
      currentLiveryTex.dispose();
      currentLiveryTex = null;
    }
    const nextTex = createLiveryTexture(livery, baseHex);
    currentLiveryTex = nextTex;
    paintMaterial.map = nextTex;
    paintMaterial.color.set(nextTex ? '#ffffff' : baseHex);
    paintMaterial.needsUpdate = true;
  };

  const dustColor = new THREE.Color('#8a7254');
  const applyDirt = (dirtPercent: number, baseHex: string, livery: LiveryId) => {
    const t = Math.max(0, Math.min(1, dirtPercent / 100));
    const base = new THREE.Color(livery === 'solid' ? baseHex : '#ffffff');
    paintMaterial.color.copy(base).lerp(dustColor, t * 0.62);
    paintMaterial.roughness = 0.28 + t * 0.56;
    if (paintMaterial instanceof THREE.MeshPhysicalMaterial) {
      paintMaterial.clearcoat = 0.58 * (1 - t * 0.85);
      paintMaterial.clearcoatRoughness = 0.14 + t * 0.45;
    }
    paintMaterial.metalness = 0.42 * (1 - t * 0.5);
  };

  const applySuspensionVisual = (
    heaveM: number,
    pitchRad: number,
    rollRad: number,
    rideHeightM: number
  ) => {
    chassisSpringGroup.position.y = rideHeightM + heaveM;
    chassisSpringGroup.rotation.x = pitchRad;
    chassisSpringGroup.rotation.z = rollRad;
  };

  let soundRig: BuiltSoundSystemRig | null = null;
  const cabFloorY = 1.48 + cabH - 1.56 + liftY;
  const cabFrontZ = cabZ + cabLen * 0.5;
  const cabBackZ = cabZ - cabLen * 0.5;

  const setSoundSystem = (sndSpec: SoundSystemSpec | null) => {
    if (soundRig) {
      chassisSpringGroup.remove(soundRig.root);
      soundRig.dispose();
      soundRig = null;
    }
    if (!sndSpec || skipInterior) return;
    soundRig = buildSoundSystemRig(
      sndSpec,
      {
        cabW: cabW * 0.90,
        floorY: cabFloorY,
        ceilY: ceilY - 0.04,
        sleeperFrontZ: cabFrontZ - 1.38,
        sleeperBackZ: cabBackZ + 0.14,
        cabFrontZ,
        isBus: false,
      },
      lightweight
    );
    chassisSpringGroup.add(soundRig.root);
  };
  const updateSoundSystemAudio = (
    bass01: number,
    timeSec: number,
    settings?: SoundSystemSettings
  ) => {
    soundRig?.updateAudio(bass01, timeSec, settings);
  };

  const dispose = () => {
    if (soundRig) {
      chassisSpringGroup.remove(soundRig.root);
      soundRig.dispose();
      soundRig = null;
    }
    if (currentLiveryTex) {
      currentLiveryTex.dispose();
      currentLiveryTex = null;
    }
    dashCtrl?.texture.dispose();
    paintMaterial.dispose();
    disposeRigObject(root);
  };

  return {
    root,
    chassisSpringGroup,
    frontWheelPivots,
    spinWheels,
    headlightMeshes,
    brakeLightMat,
    leftSignalMat,
    rightSignalMat,
    beaconLightMat,
    paintMaterial,
    hitchLocalZ,
    cockpitCameraLocalPos: new THREE.Vector3(0.52, 1.48 + cabH - 0.50 + liftY, cabZ + cabLen * 0.5 - 1.16),
    hoodCameraLocalPos: new THREE.Vector3(0, 1.68 + liftY, frontZ + 0.25),
    interiorStandLocalPos: new THREE.Vector3(0.05, cabFloorY + 1.24, cabFrontZ - 0.62),
    interiorFocusLocalPos: new THREE.Vector3(0, cabFloorY + 0.92, cabBackZ + 0.34),
    steeringWheelMesh,
    updateDriverArms,
    updateDashboard,
    leftMirrorGlassMat,
    rightMirrorGlassMat,
    leftMirrorGlassMesh,
    rightMirrorGlassMesh,
    leftMirrorLocalPos,
    rightMirrorLocalPos,
    wiperPivots,
    cabFlagPivot,
    accessoryGroups,
    applySuspensionVisual,
    applyAccessories,
    applyLivery,
    applyDirt,
    setSoundSystem,
    updateSoundSystemAudio,
    dispose,
  };
}

export function buildTrailerRig(
  type: TrailerType,
  baseColor: string,
  label: string,
  options: BuildTrailerOptions = {}
): BuiltTrailerRig {
  const lightweight = Boolean(options.lightweight);
  const root = new THREE.Group();
  const spinWheels: THREE.Object3D[] = [];

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991111,
    emissive: 0xff1a1a,
    emissiveIntensity: 0.25,
    roughness: 0.28,
  });
  const leftSignalMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a03,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });
  const rightSignalMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a03,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });

  const length = type === 'lowbed' ? 12.8 : 12.0;
  const centerZ = -length * 0.5 + 1.0;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.24, length), chassisMat);
  deck.position.set(0, 1.18, centerZ);
  deck.castShadow = !lightweight;
  root.add(deck);

  [-1.24, 1.24].forEach((sx) => {
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 4.6), brushedSteelMat);
    railTop.position.set(sx, 0.88, -3.7);
    root.add(railTop);
    const railBot = railTop.clone();
    railBot.position.y = 0.64;
    root.add(railBot);
    [-1.7, -3.7, -5.7].forEach((sz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.58, 0.07), chassisMat);
      post.position.set(sx, 0.88, sz);
      root.add(post);
    });
  });

  const landingGearGroup = new THREE.Group();
  const legGeo = new THREE.BoxGeometry(0.15, 0.72, 0.15);
  [-0.94, 0.94].forEach((lx) => {
    const leg = new THREE.Mesh(legGeo, darkTrimMat);
    leg.position.set(lx, 0.82, -1.5);
    landingGearGroup.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.28), brushedSteelMat);
    foot.position.set(lx, 0.45, -1.5);
    landingGearGroup.add(foot);
  });
  root.add(landingGearGroup);
  const setLandingGear = (retracted01: number) => {
    const clamped = Math.max(0, Math.min(1, retracted01));
    landingGearGroup.position.y = clamped * 0.42;
  };

  if (type === 'box' || type === 'reefer' || type === 'container') {
    const sideTex = createTrailerSideTexture(
      baseColor,
      type === 'reefer'
        ? 'SOĞUK ZİNCİR'
        : type === 'container'
        ? 'DENİZ KARGO'
        : label.slice(0, 12).toLocaleUpperCase('tr-TR'),
      type === 'reefer' ? '#0284c7' : '#f59e0b'
    );
    const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.42, metalness: 0.22 });
    const rearMat = new THREE.MeshStandardMaterial({ map: rearDoorTex, roughness: 0.38, metalness: 0.28 });
    const plainMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(baseColor),
      roughness: 0.45,
      metalness: 0.22,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.56, 2.78, length - 0.1), [
      sideMat,
      sideMat,
      plainMat,
      plainMat,
      plainMat,
      rearMat,
    ]);
    box.position.set(0, 1.3 + 1.39, centerZ);
    box.castShadow = !lightweight;
    root.add(box);

    const ribMat = brushedSteelMat;
    for (let rz = centerZ - length * 0.45; rz < centerZ + length * 0.45; rz += 1.4) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.05, 0.09), ribMat);
      rib.position.set(0, 4.1, rz);
      root.add(rib);
    }

    if (type === 'reefer') {
      const unit = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 0.52), darkTrimMat);
      unit.position.set(0, 2.98, 0.92);
      root.add(unit);
      const fanGrille = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.54, 16), brushedSteelMat);
      fanGrille.rotation.x = Math.PI / 2;
      fanGrille.position.set(0, 3.05, 0.92);
      root.add(fanGrille);
    }
  } else if (type === 'tanker') {
    const tankGeo = new THREE.CylinderGeometry(1.18, 1.18, length - 1.4, lightweight ? 16 : 26);
    tankGeo.rotateX(Math.PI / 2);
    const tankMat = lightweight
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(baseColor),
          roughness: 0.2,
          metalness: 0.82,
        })
      : new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(baseColor),
          roughness: 0.14,
          metalness: 0.9,
          clearcoat: 0.9,
        });
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(0, 2.48, centerZ);
    tank.castShadow = !lightweight;
    root.add(tank);

    const capGeo = new THREE.SphereGeometry(1.18, 20, 14);
    capGeo.scale(1, 1, 0.35);
    const frontCap = new THREE.Mesh(capGeo, tankMat);
    frontCap.position.set(0, 2.48, centerZ + (length - 1.4) * 0.5);
    root.add(frontCap);
    const rearCap = frontCap.clone();
    rearCap.position.z = centerZ - (length - 1.4) * 0.5;
    root.add(rearCap);

    const catwalk = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, length - 2.2), brushedSteelMat);
    catwalk.position.set(0, 3.66, centerZ);
    root.add(catwalk);
    [-3.2, 0, 3.2].forEach((hz) => {
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.2, 12), darkTrimMat);
      hatch.position.set(0, 3.74, centerZ + hz);
      root.add(hatch);
    });

    [-0.18, 0.18].forEach((lx) => {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 6), chromeMat);
      rail.position.set(lx, 2.4, centerZ - (length - 1.4) * 0.5 - 0.32);
      root.add(rail);
    });

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 1.9, 26),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38 })
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 2.48, centerZ);
    root.add(band);
  } else if (type === 'timber') {
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.94 });
    const cutMat = new THREE.MeshStandardMaterial({ color: 0xd6b07c, roughness: 0.85 });
    const logGeo = new THREE.CylinderGeometry(0.32, 0.35, length - 0.9, 12);
    logGeo.rotateX(Math.PI / 2);

    const rows = [
      [-0.76, 1.62], [0, 1.62], [0.76, 1.62],
      [-0.45, 2.18], [0.45, 2.18],
      [-0.72, 2.72], [0, 2.72], [0.72, 2.72],
      [-0.36, 3.24], [0.36, 3.24],
    ];
    rows.forEach(([lx, ly]) => {
      const log = new THREE.Mesh(logGeo, [barkMat, cutMat, cutMat]);
      log.position.set(lx, ly, centerZ);
      log.castShadow = !lightweight;
      root.add(log);
    });

    const stanchGeo = new THREE.BoxGeometry(0.11, 2.4, 0.14);
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 });
    [-1.2, -4.5, -7.8, -10.2].forEach((sz) => {
      [-1.22, 1.22].forEach((sx) => {
        const st = new THREE.Mesh(stanchGeo, yellowMat);
        st.position.set(sx, 2.38, sz);
        root.add(st);
      });
    });
  } else if (type === 'lowbed') {
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.34, metalness: 0.25 });
    const tracks = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 4.0), chassisMat);
    tracks.position.set(0, 1.64, centerZ + 0.6);
    tracks.castShadow = !lightweight;
    root.add(tracks);
    [-1.12, 1.12].forEach((sx) => {
      [-1.4, -0.5, 0.4, 1.3].forEach((dz) => {
        const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12), brushedSteelMat);
        roller.rotation.z = Math.PI / 2;
        roller.position.set(sx, 1.56, centerZ + 0.6 + dz);
        root.add(roller);
      });
    });
    const cabBase = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.22, 2.45), yellowMat);
    cabBase.position.set(0, 2.6, centerZ + 0.5);
    cabBase.castShadow = !lightweight;
    root.add(cabBase);
    const opCab = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.18, 1.26), lightweight ? glassMatLite : glassMat);
    opCab.position.set(-0.42, 3.55, centerZ + 1.0);
    root.add(opCab);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.44, 4.6), yellowMat);
    boom.position.set(0.36, 3.2, centerZ - 1.9);
    boom.rotation.x = 0.3;
    boom.castShadow = !lightweight;
    root.add(boom);
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.3, 8), chromeMat);
    piston.position.set(0.36, 2.8, centerZ - 0.8);
    piston.rotation.x = 1.0;
    root.add(piston);
    const flagMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
    [-1.25, 1.25].forEach((fx) => {
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.35), flagMat);
      flag.position.set(fx, 1.45, -length + 0.98);
      root.add(flag);
    });
  }

  const rearZBase = -length + 2.85;
  [0, 1.28, 2.56].forEach((dz) => {
    [-1.08, 1.08].forEach((sx) => {
      const w = createWheel(spinWheels, lightweight);
      w.position.set(sx, 0.55, rearZBase + dz);
      root.add(w);
    });
  });

  const rearZ = -length + 1.0;
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.32, 0.18), darkTrimMat);
  bumper.position.set(0, 0.86, rearZ);
  root.add(bumper);

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.16),
    new THREE.MeshBasicMaterial({ map: trailerPlateTex })
  );
  rearPlate.position.set(0, 0.86, rearZ - 0.1);
  rearPlate.rotation.y = Math.PI;
  root.add(rearPlate);

  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.08), brakeLightMat);
  tlL.position.set(-0.88, 0.86, rearZ - 0.1);
  root.add(tlL);
  const tlR = tlL.clone();
  tlR.position.x = 0.88;
  root.add(tlR);

  const slL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.09), leftSignalMat);
  slL.position.set(-1.16, 0.86, rearZ - 0.1);
  root.add(slL);
  const slR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.09), rightSignalMat);
  slR.position.set(1.16, 0.86, rearZ - 0.1);
  root.add(slR);

  const dispose = () => {
    disposeRigObject(root);
  };

  return { root, spinWheels, brakeLightMat, leftSignalMat, rightSignalMat, setLandingGear, dispose };
}

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LiveryId, TrailerType, TruckAccessories, TruckSpec } from './types';
import {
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

export interface BuildTruckOptions {
  lightweight?: boolean;
  skipInterior?: boolean;
}

export interface BuildTrailerOptions {
  lightweight?: boolean;
}

export interface BuiltTruckRig {
  root: THREE.Group;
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
  applyAccessories: (acc: TruckAccessories) => void;
  applyLivery: (livery: LiveryId, baseHex: string) => void;
  applyDirt: (dirtPercent: number, baseHex: string, livery: LiveryId) => void;
  dispose: () => void;
}

export interface BuiltTrailerRig {
  root: THREE.Group;
  spinWheels: THREE.Object3D[];
  brakeLightMat: THREE.MeshStandardMaterial;
  leftSignalMat: THREE.MeshStandardMaterial;
  rightSignalMat: THREE.MeshStandardMaterial;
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

const tireMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.90, metalness: 0.05 });
const sidewallMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.82, metalness: 0.08 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe8, roughness: 0.22, metalness: 0.92 });
const dishMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.32, metalness: 0.85 });
const hubMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.45, metalness: 0.72 });
const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.62, metalness: 0.58 });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xedf2f7, roughness: 0.13, metalness: 0.96 });
const brushedSteelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.36, metalness: 0.82 });
const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1f252e, roughness: 0.72, metalness: 0.18 });
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0x3b78ad,
  roughness: 0.06,
  metalness: 0.12,
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
  clearcoat: 0.7,
  clearcoatRoughness: 0.08,
  envMapIntensity: 0.9,
  side: THREE.DoubleSide,
});

function createWheel(spinList: THREE.Object3D[], lightweight = false): THREE.Group {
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
  spinList.push(wg);
  return wg;
}

const frontPlateTex = createLicensePlateTexture('34 YKP 01');
const trailerPlateTex = createLicensePlateTexture('34 TRS 42');
const lightboxTex = createLightboxNameplateTexture('Yolkaptan');
const rearDoorTex = createTrailerRearDoorTexture();

const SHARED_GEOS = new Set<THREE.BufferGeometry>([
  wheelTireGeo,
  wheelSidewallGeo,
  wheelRimOuterGeo,
  wheelDishGeo,
  wheelHubGeo,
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
  glassMat,
]);
const SHARED_TEXS = new Set<THREE.Texture>([
  frontPlateTex,
  trailerPlateTex,
  lightboxTex,
  rearDoorTex,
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

export function buildTruckRig(
  spec: TruckSpec,
  paintHex: string,
  options: BuildTruckOptions = {}
): BuiltTruckRig {
  const lightweight = Boolean(options.lightweight);
  const skipInterior = Boolean(options.skipInterior);
  const root = new THREE.Group();
  const frontWheelPivots: THREE.Object3D[] = [];
  const spinWheels: THREE.Object3D[] = [];
  const headlightMeshes: THREE.MeshStandardMaterial[] = [];

  const paintMaterial: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial = lightweight
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(paintHex),
        roughness: 0.28,
        metalness: 0.44,
        envMapIntensity: 0.85,
      })
    : new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(paintHex),
        roughness: 0.22,
        metalness: 0.56,
        clearcoat: 0.88,
        clearcoatRoughness: 0.08,
        envMapIntensity: 0.92,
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

  // Main chassis twin C-channel rails & crossmembers
  const railGeo = new THREE.BoxGeometry(0.2, 0.34, frameLen);
  const leftRail = new THREE.Mesh(railGeo, chassisMat);
  leftRail.position.set(-0.56, 0.92 + liftY, -0.2);
  leftRail.castShadow = !lightweight;
  root.add(leftRail);
  const rightRail = leftRail.clone();
  rightRail.position.x = 0.56;
  root.add(rightRail);

  const crossGeo = new THREE.BoxGeometry(1.12, 0.18, 0.18);
  [-2.6, -1.2, 0.2, 1.5].forEach((cz) => {
    const cm = new THREE.Mesh(crossGeo, chassisMat);
    cm.position.set(0, 0.9 + liftY, cz);
    root.add(cm);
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
    root.add(tank);

    if (!lightweight) {
      // Tank straps
      const strapGeo = new THREE.CylinderGeometry(tankRadius + 0.015, tankRadius + 0.015, 0.09, 18);
      strapGeo.rotateX(Math.PI / 2);
      [-0.55, 0.55].forEach((dz) => {
        const strap = new THREE.Mesh(strapGeo, darkTrimMat);
        strap.position.set(tx, 0.78 + liftY, 0.15 + dz);
        root.add(strap);
      });
    }

    // Side aero skirt panel for modern cruisers
    if (isAero || isV8) {
      const skirtPanel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 2.05), paintMaterial);
      skirtPanel.position.set(side * (cabW * 0.49), 0.76 + liftY, 0.12);
      skirtPanel.castShadow = !lightweight;
      root.add(skirtPanel);
      const amberDot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.16), markerAmberMat);
      amberDot.position.set(side * (cabW * 0.49), 0.56 + liftY, 0.12);
      root.add(amberDot);
    }
  });

  // Rear catwalk aluminum diamond deck & 5th-wheel locking plate
  const hitchLocalZ = isLongNose ? -2.35 : -1.85;
  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.1, 2.55), brushedSteelMat);
  rearDeck.position.set(0, 1.08 + liftY, hitchLocalZ + 0.35);
  root.add(rearDeck);

  const hitchBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.1), chassisMat);
  hitchBase.position.set(0, 1.15 + liftY, hitchLocalZ);
  root.add(hitchBase);
  const hitchPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.14, 20), chassisMat);
  hitchPlate.position.set(0, 1.24 + liftY, hitchLocalZ);
  root.add(hitchPlate);

  // Sculpted rear wheel fender arches
  const rearFenderGeo = new THREE.BoxGeometry(0.52, 0.14, 1.65);
  [-1, 1].forEach((side) => {
    const rf = new THREE.Mesh(rearFenderGeo, darkTrimMat);
    rf.position.set(side * (cabW * 0.44), 1.18 + liftY, -2.05);
    root.add(rf);
  });

  // Rear bumper, license plate, taillights & mudflaps
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.32, 0.24), darkTrimMat);
  rearBumper.position.set(0, 0.68 + liftY, -frameLen * 0.5 - 0.1);
  root.add(rearBumper);

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.16),
    new THREE.MeshBasicMaterial({ map: frontPlateTex })
  );
  rearPlate.position.set(0, 0.68 + liftY, -frameLen * 0.5 - 0.23);
  rearPlate.rotation.y = Math.PI;
  root.add(rearPlate);

  const tailGeo = new THREE.BoxGeometry(0.46, 0.16, 0.08);
  const tailL = new THREE.Mesh(tailGeo, brakeLightMat);
  tailL.position.set(-0.88, 0.68 + liftY, -frameLen * 0.5 - 0.23);
  root.add(tailL);
  const tailR = tailL.clone();
  tailR.position.x = 0.88;
  root.add(tailR);

  const flapGeo = new THREE.BoxGeometry(0.56, 0.5, 0.06);
  [-cabW * 0.42, cabW * 0.42].forEach((fx) => {
    const flap = new THREE.Mesh(flapGeo, darkTrimMat);
    flap.position.set(fx, 0.46 + liftY, -frameLen * 0.5 + 0.16);
    root.add(flap);
  });

  // Cab placement
  const cabZ = isLongNose ? 0.55 : 1.55;
  const cabLen = isLongNose ? 2.55 : isV8 ? 2.62 : 2.38;

  // Lower cab skirt & chrome entry steps (beveled)
  const skirt = new THREE.Mesh(makeCabBoxGeo(cabW + 0.08, 0.52, cabLen + 0.06, 3, 0.1, lightweight), paintMaterial);
  skirt.position.set(0, 1.32 + liftY, cabZ);
  skirt.castShadow = !lightweight;
  root.add(skirt);

  [-1, 1].forEach((side) => {
    const stepGeo = new THREE.BoxGeometry(0.18, 0.065, 0.65);
    const s1 = new THREE.Mesh(stepGeo, brushedSteelMat);
    s1.position.set(side * (cabW * 0.52), 0.72 + liftY, cabZ + 0.45);
    root.add(s1);
    const s2 = s1.clone();
    s2.position.y = 1.0 + liftY;
    root.add(s2);
  });

  // Hollow open-window painted cab shell so windshield & side windows are 100% see-through (fixes solid red windshield!)
  const cabYBot = 1.48 + liftY;
  const cabRoofY = 1.48 + cabH + liftY;
  const winBotY = cabRoofY - 0.97;
  const winTopY = cabRoofY - 0.07;
  const lowerCabH = Math.max(0.55, winBotY - cabYBot);
  const cabFrontZEdge = cabZ + cabLen * 0.5;
  const cabBackZEdge = cabZ - cabLen * 0.5;
  const winOpenLen = 1.24; // side door window opening depth from front edge

  // 1. Hollow lower cab shell (painted exterior doors/front wall + matte dark cockpit tub so paint never slices into steering wheel!)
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
    root.add(lowerFloor);
  }
  // Exterior front bulkhead slab
  const lowerFront = new THREE.Mesh(
    makeCabBoxGeo(cabW, lowerCabH + 0.08, 0.28, 2, 0.06, lightweight),
    paintMaterial
  );
  lowerFront.position.set(0, cabYBot + lowerCabH * 0.5, cabFrontZEdge - 0.14);
  lowerFront.castShadow = !lightweight;
  root.add(lowerFront);
  // Exterior painted left & right lower door panels
  [-1, 1].forEach((side) => {
    const doorPanel = new THREE.Mesh(
      makeCabBoxGeo(cabWallThick, lowerCabH + 0.08, cabLen, 2, 0.05, lightweight),
      paintMaterial
    );
    doorPanel.position.set(side * (cabW * 0.5 - cabWallThick * 0.5), cabYBot + lowerCabH * 0.5, cabZ);
    doorPanel.castShadow = !lightweight;
    root.add(doorPanel);
    if (!skipInterior) {
      // Matte charcoal inner door card (prevents interior paint bleed & glare)
      const innerCard = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, lowerCabH + 0.02, cabLen - 0.28),
        cabIntMat
      );
      innerCard.position.set(side * (cabW * 0.5 - cabWallThick - 0.01), cabYBot + lowerCabH * 0.5, cabZ);
      root.add(innerCard);
    }
  });
  if (!skipInterior) {
    // Matte dark inner firewall panel behind dashboard (eliminates bright red interior glow)
    const innerFirewall = new THREE.Mesh(
      new THREE.BoxGeometry(cabW - 0.22, lowerCabH + 0.06, 0.08),
      cabIntMat
    );
    innerFirewall.position.set(0, cabYBot + lowerCabH * 0.5, cabFrontZEdge - 0.27);
    root.add(innerFirewall);
  }

  // 2. Rear sleeper section (left/right walls + lower/upper rear shell around rear window, behind driver seat!)
  const rearSecLen = Math.max(0.6, cabLen - winOpenLen);
  const rearSecZ = cabBackZEdge + rearSecLen * 0.5;
  const upperWallH = cabRoofY - winBotY + 0.08;
  const rearBody = new THREE.Mesh(
    makeCabBoxGeo(cabW, upperWallH, rearSecLen, 3, 0.10, lightweight),
    paintMaterial
  );
  rearBody.position.set(0, winBotY + upperWallH * 0.5 - 0.02, rearSecZ);
  rearBody.castShadow = !lightweight;
  root.add(rearBody);

  // 3. Sculpted painted exterior A-pillars framing the hollow panoramic windshield
  [-1, 1].forEach((side) => {
    const extAPillar = new THREE.Mesh(
      makeCabBoxGeo(0.14, upperWallH + 0.06, 0.16, 2, 0.04, lightweight),
      paintMaterial
    );
    extAPillar.position.set(side * (cabW * 0.5 - 0.065), winBotY + upperWallH * 0.5, cabFrontZEdge - 0.07);
    extAPillar.castShadow = !lightweight;
    root.add(extAPillar);
  });

  // 4. Painted front brow header bar sealing top of windshield cleanly to roof cap
  const browH = Math.max(0.14, cabRoofY - winTopY + 0.10);
  const browHeader = new THREE.Mesh(
    makeCabBoxGeo(cabW, browH, winOpenLen + 0.12, 2, 0.04, lightweight),
    paintMaterial
  );
  browHeader.position.set(0, winTopY + browH * 0.5 - 0.02, cabFrontZEdge - winOpenLen * 0.5);
  browHeader.castShadow = !lightweight;
  root.add(browHeader);

  // 5. Recessed front roof LED spot bar mounted cleanly above the Yolkaptan lightbox
  const spotBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.12), darkTrimMat);
  spotBar.position.set(0, cabRoofY + 0.56, cabFrontZEdge - 0.20);
  root.add(spotBar);
  [-0.42, -0.14, 0.14, 0.42].forEach((sx) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.09), chromeMat);
    pod.position.set(sx, cabRoofY + 0.57, cabFrontZEdge - 0.14);
    root.add(pod);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.03), headlightMat);
    lens.position.set(sx, cabRoofY + 0.57, cabFrontZEdge - 0.095);
    root.add(lens);
  });

  // Subtle decorative body beltline accent stripe wrapping cab sides
  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.03, 0.09, cabLen - 0.35), darkTrimMat);
  sideStripe.position.set(0, 1.72 + liftY, cabZ);
  root.add(sideStripe);

  // Door panel seam grooves, chrome door handles, side repeater blinkers & sculpted wheel arch flares
  [-1, 1].forEach((side) => {
    const sx = side * (cabW * 0.5 + 0.012);
    const handle = new THREE.Mesh(makeCabBoxGeo(0.055, 0.055, 0.24, 2, 0.015, lightweight), chromeMat);
    handle.position.set(sx, 1.9 + liftY, cabZ + 0.18);
    root.add(handle);

    if (!lightweight) {
      const doorSeamFront = new THREE.Mesh(new THREE.BoxGeometry(0.02, cabH * 0.68, 0.022), darkTrimMat);
      doorSeamFront.position.set(sx, 1.48 + cabH * 0.42 + liftY, cabZ + cabLen * 0.42);
      root.add(doorSeamFront);
      const doorSeamRear = doorSeamFront.clone();
      doorSeamRear.position.z = cabZ - 0.08;
      root.add(doorSeamRear);

      const repeater = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.15), markerAmberMat);
      repeater.position.set(sx, 1.38 + liftY, cabZ + 0.52);
      root.add(repeater);
    }

    if (!isLongNose) {
      const arch = new THREE.Mesh(makeCabBoxGeo(0.18, 0.18, 1.34, 3, 0.06, lightweight), darkTrimMat);
      arch.position.set(side * (cabW * 0.5 + 0.04), 1.18 + liftY, cabZ + 0.34);
      root.add(arch);
    }
  });

  // Sculpted high-roof sleeper cap & curved side aero extenders (Scania S-Series profile!)
  const roofY = 1.48 + cabH + liftY;
  const roofCap = new THREE.Mesh(makeCabBoxGeo(cabW * 0.96, 0.28, cabLen * 0.96, 4, 0.12, lightweight), paintMaterial);
  roofCap.position.set(0, roofY + 0.1, cabZ - 0.02);
  roofCap.castShadow = !lightweight;
  root.add(roofCap);

  if (isAero) {
    const fairing = new THREE.Mesh(makeCabBoxGeo(cabW * 0.95, 0.78, 2.0, 4, 0.18, lightweight), paintMaterial);
    fairing.position.set(0, roofY + 0.36, cabZ - 0.26);
    fairing.rotation.x = -0.18;
    fairing.castShadow = !lightweight;
    root.add(fairing);
  } else if (isV8 || isLongNose) {
    const sleeper = new THREE.Mesh(makeCabBoxGeo(cabW * 0.96, 0.74, 1.72, 4, 0.16, lightweight), paintMaterial);
    sleeper.position.set(0, roofY + 0.38, cabZ - 0.32);
    sleeper.castShadow = !lightweight;
    root.add(sleeper);
  } else {
    // Sleek Euro S-Series rounded high-roof crown + integrated upper eyebrow lights
    const crown = new THREE.Mesh(makeCabBoxGeo(cabW * 0.95, 0.62, 1.92, 4, 0.18, lightweight), paintMaterial);
    crown.position.set(0, roofY + 0.32, cabZ - 0.24);
    crown.castShadow = !lightweight;
    root.add(crown);

    [-0.92, 0.92].forEach((lx) => {
      const pod = new THREE.Mesh(makeCabBoxGeo(0.32, 0.12, 0.14, 2, 0.03, lightweight), darkTrimMat);
      pod.position.set(lx, roofY + 0.26, cabZ + cabLen * 0.5 - 0.18);
      root.add(pod);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.15), headlightMat);
      lens.position.set(lx, roofY + 0.26, cabZ + cabLen * 0.5 - 0.175);
      root.add(lens);
    });
  }

  // Sculpted side cab air-deflector extenders flanking rear cab edge
  if (!isLongNose) {
    [-1, 1].forEach((side) => {
      const ext = new THREE.Mesh(makeCabBoxGeo(0.16, cabH + 0.55, 0.68, 3, 0.06, lightweight), paintMaterial);
      ext.position.set(side * (cabW * 0.5 - 0.08), 1.48 + cabH * 0.58 + liftY, cabZ - cabLen * 0.5 - 0.28);
      ext.castShadow = !lightweight;
      root.add(ext);
    });
  }

  // Twin chrome air horn trumpets mounted on cab roof
  const hornGeo = new THREE.CylinderGeometry(0.065, 0.03, 0.62, 10);
  hornGeo.rotateX(Math.PI / 2);
  [-0.78, 0.78].forEach((hx) => {
    const horn = new THREE.Mesh(hornGeo, chromeMat);
    horn.position.set(hx, roofY + 0.2, cabZ + 0.35);
    root.add(horn);
  });

  // 5 amber roof clearance marker lamps across brow
  [-0.86, -0.43, 0, 0.43, 0.86].forEach((mx) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.07), markerAmberMat);
    lamp.position.set(mx, roofY + 0.14, cabZ + cabLen * 0.5 + 0.03);
    root.add(lamp);
  });

  // Illuminated cursive roof lightbox nameplate (inspired by ETS2 Turkish show-truck style!)
  const lightboxFrame = new THREE.Mesh(makeCabBoxGeo(1.42, 0.28, 0.10, 2, 0.02, lightweight), darkTrimMat);
  lightboxFrame.position.set(0, roofY + 0.28, cabZ + cabLen * 0.5 - 0.04);
  root.add(lightboxFrame);
  const lightboxFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.34, 0.24),
    new THREE.MeshBasicMaterial({ map: lightboxTex })
  );
  lightboxFace.position.set(0, roofY + 0.28, cabZ + cabLen * 0.5 + 0.015);
  root.add(lightboxFace);

  if (!lightweight) {
    // Compact amber LED marker pods along both lower cab skirts
    [-1, 1].forEach((side) => {
      [-0.65, 0.0, 0.65].forEach((lz) => {
        const mPod = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.09), markerAmberMat);
        mPod.position.set(side * (cabW * 0.5 + 0.045), 1.18 + liftY, cabZ + lz);
        root.add(mPod);
      });
    });
  }

  // Turkish crescent-and-star flag decal tucked neatly in upper-left windshield corner
  const flagDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.175),
    new THREE.MeshBasicMaterial({ map: createTurkishFlagTexture(), side: THREE.DoubleSide })
  );
  flagDecal.position.set(cabW * 0.34, roofY - 0.22, cabZ + cabLen * 0.5 + 0.058);
  root.add(flagDecal);

  // Distinct nose hood for American Long-Nose
  if (isLongNose) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.74, 1.18, 2.28), paintMaterial);
    hood.position.set(0, 1.58 + liftY, cabZ + cabLen * 0.5 + 1.06);
    hood.castShadow = !lightweight;
    root.add(hood);

    const hoodOrnament = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.32), chromeMat);
    hoodOrnament.position.set(0, 2.2 + liftY, cabZ + cabLen * 0.5 + 2.02);
    root.add(hoodOrnament);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.14, 0.12), chromeMat);
    grille.position.set(0, 1.58 + liftY, cabZ + cabLen * 0.5 + 2.22);
    root.add(grille);

    const grilleCore = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.96, 0.14), darkTrimMat);
    grilleCore.position.set(0, 1.58 + liftY, cabZ + cabLen * 0.5 + 2.23);
    root.add(grilleCore);

    for (let v = -0.52; v <= 0.52; v += 0.17) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.94, 0.16), chromeMat);
      bar.position.set(v, 1.58 + liftY, cabZ + cabLen * 0.5 + 2.24);
      root.add(bar);
    }

    const fenderGeo = new THREE.BoxGeometry(0.56, 0.36, 1.62);
    [-1.12, 1.12].forEach((fx) => {
      const f = new THREE.Mesh(fenderGeo, paintMaterial);
      f.position.set(fx, 1.2 + liftY, cabZ + cabLen * 0.5 + 1.2);
      root.add(f);
    });
  }

  const frontZ = isLongNose ? cabZ + cabLen * 0.5 + 2.28 : cabZ + cabLen * 0.5 + 0.02;

  // Front sculpted beveled bumper with lower chin splitter, fog lamps & TR license plate
  const bumper = new THREE.Mesh(
    makeCabBoxGeo(cabW + 0.14, 0.5, isHeavy ? 0.48 : 0.36, 4, 0.12, lightweight),
    isLongNose ? chromeMat : isHeavy || isOffroad ? darkTrimMat : paintMaterial
  );
  bumper.position.set(0, 0.78 + liftY, frontZ + 0.06);
  bumper.castShadow = !lightweight;
  root.add(bumper);

  const splitter = new THREE.Mesh(
    makeCabBoxGeo(cabW + 0.08, 0.12, isHeavy ? 0.52 : 0.4, 3, 0.04, lightweight),
    darkTrimMat
  );
  splitter.position.set(0, 0.5 + liftY, frontZ + 0.08);
  root.add(splitter);

  [-0.86, 0.86].forEach((fx) => {
    const fogHousing = new THREE.Mesh(makeCabBoxGeo(0.28, 0.13, 0.08, 2, 0.02, lightweight), darkTrimMat);
    fogHousing.position.set(fx, 0.64 + liftY, frontZ + (isHeavy ? 0.29 : 0.23));
    root.add(fogHousing);
    const fogLens = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.065, 0.09), headlightMat);
    fogLens.position.set(fx, 0.64 + liftY, frontZ + (isHeavy ? 0.3 : 0.24));
    root.add(fogLens);
  });

  const frontPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.17),
    new THREE.MeshBasicMaterial({ map: frontPlateTex })
  );
  frontPlate.position.set(0, 0.66 + liftY, frontZ + (isHeavy ? 0.31 : 0.245));
  root.add(frontPlate);

  // Heavy ETS2-style tubular chrome bullbar with recessed LEDs & cross-bars
  if (isHeavy || isOffroad || isV8) {
    const barTop = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 2.02, 10), chromeMat);
    barTop.rotation.z = Math.PI / 2;
    barTop.position.set(0, 1.56 + liftY, frontZ + 0.28);
    root.add(barTop);
    const barMid = barTop.clone();
    barMid.position.y = 1.18 + liftY;
    root.add(barMid);
    const barBot = barTop.clone();
    barBot.position.y = 0.78 + liftY;
    root.add(barBot);
    const postGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.84, 10);
    [-0.98, -0.36, 0.36, 0.98].forEach((px) => {
      const p = new THREE.Mesh(postGeo, chromeMat);
      p.position.set(px, 1.17 + liftY, frontZ + 0.28);
      root.add(p);
    });
    if (!lightweight) {
      // Cross-mesh diagonal chrome struts for authentic DAF/Scania show-truck look
      [-0.67, 0.67].forEach((cx) => {
        const d1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.028, 0.028), chromeMat);
        d1.position.set(cx, 1.37 + liftY, frontZ + 0.29);
        d1.rotation.z = 0.55;
        root.add(d1);
        const d2 = d1.clone();
        d2.rotation.z = -0.55;
        root.add(d2);
      });
    }
    // Twin bullbar auxiliary LED lamps
    [-0.67, 0.67].forEach((lx) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.06), headlightMat);
      lamp.position.set(lx, 1.24 + liftY, frontZ + 0.30);
      root.add(lamp);
    });
  }

  // Iconic Gloss-Black Tall V-Shield Euro Grille with Amber Grille Marker LEDs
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
    root.add(grilleBg);

    // Wide sculpted horizontal intake ribs + glowing amber corner marker LEDs
    for (let s = 0; s < 5; s++) {
      const width = cabW * (0.64 - s * 0.025);
      const yPos = 1.08 + s * 0.22 + liftY;
      const slat = new THREE.Mesh(makeCabBoxGeo(width, 0.09, 0.14, 2, 0.02, lightweight), darkTrimMat);
      slat.position.set(0, yPos, frontZ + 0.05);
      root.add(slat);
      if (s === 4) {
        const chromeTrim = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.028, 0.15), chromeMat);
        chromeTrim.position.set(0, yPos + 0.055, frontZ + 0.055);
        root.add(chromeTrim);
      }
      if (s >= 1 && s <= 3) {
        [-width * 0.36, width * 0.36].forEach((mx) => {
          const led = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.038, 0.155), markerAmberMat);
          led.position.set(mx, yPos, frontZ + 0.058);
          root.add(led);
        });
      }
    }

    // Sleek silver metallic emblem nameplate bar just below windshield
    const emblemBar = new THREE.Mesh(makeCabBoxGeo(0.68, 0.13, 0.14, 2, 0.02, lightweight), chromeMat);
    emblemBar.position.set(0, 2.22 + liftY, frontZ + 0.055);
    root.add(emblemBar);
  }

  // Panoramic windshield with hollow 4-bar rubber seal frame, A-pillars & dual wipers
  const wsH = 0.9;
  const wsY = roofY - 0.52;
  const wsZ = cabZ + cabLen * 0.5 + 0.03;
  const frameT = 0.065;
  const frameW = cabW * 0.95;
  const wsTop = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameT, 0.08), darkTrimMat);
  wsTop.position.set(0, wsY + wsH * 0.5 + frameT * 0.3, wsZ);
  root.add(wsTop);
  const wsBot = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameT, 0.08), darkTrimMat);
  wsBot.position.set(0, wsY - wsH * 0.5 - frameT * 0.3, wsZ);
  root.add(wsBot);
  [-1, 1].forEach((side) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(frameT, wsH + frameT * 1.4, 0.09), darkTrimMat);
    pillar.position.set(side * (frameW * 0.5 - frameT * 0.5), wsY, wsZ);
    root.add(pillar);
  });

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.88, wsH, 0.04), glassMat);
  windshield.position.set(0, wsY, wsZ);
  root.add(windshield);

  // Dual animated windshield wipers seated on lower rubber seal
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
      root.add(pivot);
      wiperPivots.push(pivot);
    });
  }

  // Side windows framed neatly
  const sideWinGeo = new THREE.BoxGeometry(0.08, 0.78, 1.12);
  [-1, 1].forEach((side) => {
    const sw = new THREE.Mesh(sideWinGeo, glassMat);
    sw.position.set(side * (cabW * 0.5 + 0.01), wsY, cabZ + cabLen * 0.5 - 0.68);
    root.add(sw);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 1.18), darkTrimMat);
    sill.position.set(side * (cabW * 0.5 + 0.01), wsY - 0.41, cabZ + cabLen * 0.5 - 0.68);
    root.add(sill);
  });

  // Slim aerodynamic sun visor
  const visor = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.06, 0.14, 0.28), accentMat);
  visor.position.set(0, roofY + 0.05, cabZ + cabLen * 0.5 + 0.15);
  visor.rotation.x = 0.2;
  root.add(visor);

  // Rear cab detailing (window, vertical snorkel ribs, dual coiled hoses)
  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.56, 0.5, 0.06), darkTrimMat);
  rearWin.position.set(0, roofY - 0.6, cabZ - cabLen * 0.5 - 0.02);
  root.add(rearWin);
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.5, 0.4, 0.07), glassMat);
  rearGlass.position.set(0, roofY - 0.6, cabZ - cabLen * 0.5 - 0.025);
  root.add(rearGlass);

  const ribGeo = new THREE.BoxGeometry(0.16, cabH * 0.86, 0.12);
  [-cabW * 0.39, cabW * 0.39].forEach((rx) => {
    const rib = new THREE.Mesh(ribGeo, darkTrimMat);
    rib.position.set(rx, 1.48 + cabH * 0.46 + liftY, cabZ - cabLen * 0.5 - 0.03);
    root.add(rib);
  });

  if (!lightweight) {
    const hoseGeo = new THREE.CylinderGeometry(0.038, 0.038, 1.05, 8);
    const redHose = new THREE.Mesh(hoseGeo, new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 }));
    redHose.position.set(-0.22, 1.48 + liftY, cabZ - cabLen * 0.5 - 0.14);
    redHose.rotation.x = 0.24;
    root.add(redHose);
    const amberHose = new THREE.Mesh(hoseGeo, new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 }));
    amberHose.position.set(0.22, 1.48 + liftY, cabZ - cabLen * 0.5 - 0.14);
    amberHose.rotation.x = 0.24;
    root.add(amberHose);
  }

  // Twin-arm European live rearview side mirrors (wide main mirror + blind-spot mirror, angled toward driver)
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
    root.add(armTop);
    const armBot = armTop.clone();
    armBot.position.y = wsY - 0.20;
    root.add(armBot);

    const mGroup = new THREE.Group();
    mGroup.position.set(mx, wsY + 0.08, mz);
    // Angle mirror face cleanly inward toward driver seat (+0.42 on left/+X side, -0.36 on right/-X side)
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
    root.add(mGroup);
  });

  // Dual vertical chrome exhaust stacks behind cab
  if (isLongNose || isV8 || isHeavy || isOffroad) {
    const stackGeo = new THREE.CylinderGeometry(0.082, 0.088, cabH + 1.05, 12);
    [-1, 1].forEach((side) => {
      const stack = new THREE.Mesh(stackGeo, chromeMat);
      stack.position.set(side * (cabW * 0.5 + 0.09), 1.68 + cabH * 0.5 + liftY, cabZ - cabLen * 0.5 - 0.08);
      root.add(stack);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.14, 12), darkTrimMat);
      tip.position.set(side * (cabW * 0.5 + 0.09), 1.68 + cabH + 0.56 + liftY, cabZ - cabLen * 0.5 - 0.14);
      tip.rotation.x = -0.35;
      root.add(tip);
    });
  }

  // Heavy amber roof warning beacon bar
  if (isHeavy || isOffroad) {
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 0.28), darkTrimMat);
    barBase.position.set(0, roofY + 0.18, cabZ + 0.26);
    root.add(barBase);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 0.24), beaconLightMat);
    bar.position.set(0, roofY + 0.28, cabZ + 0.26);
    root.add(bar);
  }

  // Roof rally spotlight bar mounted cleanly above the illuminated lightbox
  if (isV8 || isOffroad || isAero) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 8), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, roofY + 0.56, cabZ + cabLen * 0.5 - 0.08);
    root.add(bar);
    const spotGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.13, 12);
    spotGeo.rotateX(Math.PI / 2);
    [-0.68, -0.23, 0.23, 0.68].forEach((sx) => {
      const sp = new THREE.Mesh(spotGeo, headlightMat);
      sp.position.set(sx, roofY + 0.60, cabZ + cabLen * 0.5 - 0.04);
      root.add(sp);
    });
  }

  // Projector Headlight Bezels + DRL LED Strips + Turn Signals
  [-1, 1].forEach((side) => {
    const hx = side * cabW * 0.36;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.08), darkTrimMat);
    housing.position.set(hx, 0.88 + liftY, frontZ + (isHeavy ? 0.25 : 0.18));
    root.add(housing);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.09), headlightMat);
    hl.position.set(hx, 0.88 + liftY, frontZ + (isHeavy ? 0.26 : 0.19));
    root.add(hl);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.035, 0.1), markerAmberMat);
    drl.position.set(hx, 0.77 + liftY, frontZ + (isHeavy ? 0.26 : 0.19));
    root.add(drl);
  });

  const sigGeo = new THREE.BoxGeometry(0.16, 0.16, 0.1);
  const sigFL = new THREE.Mesh(sigGeo, leftSignalMat);
  sigFL.position.set(-cabW * 0.49, 0.88 + liftY, frontZ + (isHeavy ? 0.25 : 0.18));
  root.add(sigFL);
  const sigFR = new THREE.Mesh(sigGeo, rightSignalMat);
  sigFR.position.set(cabW * 0.49, 0.88 + liftY, frontZ + (isHeavy ? 0.25 : 0.18));
  root.add(sigFR);

  const sigRL = new THREE.Mesh(sigGeo, leftSignalMat);
  sigRL.position.set(-1.14, 0.68 + liftY, -frameLen * 0.5 - 0.23);
  root.add(sigRL);
  const sigRR = new THREE.Mesh(sigGeo, rightSignalMat);
  sigRR.position.set(1.14, 0.68 + liftY, -frameLen * 0.5 - 0.23);
  root.add(sigRR);

  // High-detail Interior Cockpit (skipped for background showroom / remote multiplayer trucks!)
  let dashCtrl: ReturnType<typeof createDashboardController> | null = null;
  let steeringWheelMesh = new THREE.Group();
  let updateDriverArms: (wheelRotZ: number) => void = () => {};
  let updateDashboard: (state: DashboardGaugeState) => void = () => {};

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
    root.add(dashBoard);
    const dashCluster = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.22), dashMat);
    dashCluster.position.set(0.52, 1.48 + cabH - 0.77 + liftY, cabZ + cabLen * 0.5 - 0.57);
    dashCluster.rotation.y = Math.PI;
    dashCluster.rotation.x = 0.14;
    root.add(dashCluster);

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
    root.add(steerColMount);

    const shifterRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.42, 6), brushedSteelMat);
    shifterRod.position.set(0.08, 1.48 + cabH - 1.06 + liftY, cabZ + cabLen * 0.5 - 0.76);
    root.add(shifterRod);
    const shifterKnob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), accentMat);
    shifterKnob.position.set(0.08, 1.48 + cabH - 0.85 + liftY, cabZ + cabLen * 0.5 - 0.76);
    root.add(shifterKnob);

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
    root.add(steeringWheelMesh);

    const armGeo = new THREE.CylinderGeometry(0.027, 0.036, 1.0, 8);
    const wristGeo = new THREE.CylinderGeometry(0.024, 0.026, 0.055, 8);
    const armMeshes: THREE.Mesh[] = [];
    const shoulderAnchors = [
      new THREE.Vector3(0.52 - 0.34, 1.48 + cabH - 1.32 + liftY, cabZ + cabLen * 0.5 - 1.18),
      new THREE.Vector3(0.52 + 0.34, 1.48 + cabH - 1.32 + liftY, cabZ + cabLen * 0.5 - 1.18),
    ];
    for (let i = 0; i < 2; i++) {
      const arm = new THREE.Mesh(armGeo, sleeveMat);
      root.add(arm);
      armMeshes.push(arm);
      const wrist = new THREE.Mesh(wristGeo, skinMat);
      root.add(wrist);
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
      root.add(base);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.12), seatMat);
      back.position.set(sx, 1.48 + cabH - 1.0 + liftY, cabZ + cabLen * 0.5 - 1.48);
      back.rotation.x = -0.08;
      root.add(back);
      const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.1), seatMat);
      headRest.position.set(sx, 1.48 + cabH - 0.58 + liftY, cabZ + cabLen * 0.5 - 1.5);
      root.add(headRest);
    });
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.76), darkTrimMat);
    consoleBox.position.set(0, 1.48 + cabH - 1.3 + liftY, cabZ + cabLen * 0.5 - 1.05);
    root.add(consoleBox);

    const intWallMat = new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.94, metalness: 0.02, envMapIntensity: 0.12, side: THREE.DoubleSide });
    const intTrimMat = new THREE.MeshStandardMaterial({ color: 0x262f3b, roughness: 0.90, metalness: 0.04, envMapIntensity: 0.14, side: THREE.DoubleSide });
    const intRoofMat = new THREE.MeshStandardMaterial({ color: 0x333c49, roughness: 0.96, metalness: 0.02, envMapIntensity: 0.10, side: THREE.DoubleSide });
    const cabFrontZ = cabZ + cabLen * 0.5;
    const cabBackZ = cabZ - cabLen * 0.5;
    const floorY = 1.48 + cabH - 1.56 + liftY;
    const ceilY = roofY - 0.08;
    const wallH = Math.max(1.2, ceilY - floorY);
    const innerHalfW = cabW * 0.475;

    const intFloor = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.96, 0.08, cabLen * 0.96), intWallMat);
    intFloor.position.set(0, floorY, cabZ);
    root.add(intFloor);

    const intCeil = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.96, 0.08, cabLen * 0.96), intRoofMat);
    intCeil.position.set(0, ceilY, cabZ);
    root.add(intCeil);
    const overheadBox = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.62, 0.14, 0.34), intTrimMat);
    overheadBox.position.set(0, ceilY - 0.09, cabFrontZ - 0.24);
    root.add(overheadBox);
    const cabDomeLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.04, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xffe4b5 })
    );
    cabDomeLight.position.set(0, ceilY - 0.06, cabZ);
    root.add(cabDomeLight);

    const frontCowl = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.96, 0.72, 0.26), intTrimMat);
    frontCowl.position.set(0, wsY - wsH * 0.5 - 0.34, cabFrontZ - 0.14);
    root.add(frontCowl);

    [-1, 1].forEach((side) => {
      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, wsH + 0.36, 0.14), intTrimMat);
      aPillar.position.set(side * (innerHalfW - 0.04), wsY + 0.02, cabFrontZ - 0.08);
      root.add(aPillar);

      const doorBotH = Math.max(0.55, (wsY - 0.42) - floorY);
      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, doorBotH, 1.32), intWallMat);
      doorPanel.position.set(side * innerHalfW, floorY + doorBotH * 0.5, cabFrontZ - 0.68);
      root.add(doorPanel);

      const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.72), intTrimMat);
      armrest.position.set(side * (innerHalfW - 0.08), wsY - 0.58, cabFrontZ - 0.72);
      root.add(armrest);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.18), chromeMat);
      handle.position.set(side * (innerHalfW - 0.06), wsY - 0.48, cabFrontZ - 0.48);
      root.add(handle);

      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.13, wallH, 0.16), intTrimMat);
      bPillar.position.set(side * innerHalfW, floorY + wallH * 0.5, cabFrontZ - 1.38);
      root.add(bPillar);
      const sleeperSideLen = Math.max(0.45, (cabFrontZ - 1.38) - cabBackZ);
      const sleeperSide = new THREE.Mesh(new THREE.BoxGeometry(0.09, wallH, sleeperSideLen + 0.10), intWallMat);
      sleeperSide.position.set(side * innerHalfW, floorY + wallH * 0.5, cabBackZ + sleeperSideLen * 0.5);
      root.add(sleeperSide);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, cabLen * 0.96), intTrimMat);
      topRail.position.set(side * innerHalfW, ceilY - 0.08, cabZ);
      root.add(topRail);
    });

    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.96, wallH, 0.10), intWallMat);
    rearWall.position.set(0, floorY + wallH * 0.5, cabBackZ + 0.08);
    root.add(rearWall);
    const bunkMattress = new THREE.Mesh(
      new THREE.BoxGeometry(cabW * 0.88, 0.16, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.92 })
    );
    bunkMattress.position.set(0, floorY + 0.36, cabBackZ + 0.40);
    root.add(bunkMattress);
    const bunkPillow = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.12, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.95 })
    );
    bunkPillow.position.set(0.66, floorY + 0.50, cabBackZ + 0.40);
    root.add(bunkPillow);
  }

  // Wheels according to chassis layout
  const frontZWheel = isLongNose ? cabZ + cabLen * 0.5 + 1.15 : cabZ + 0.34;
  const trackHalf = cabW * 0.445;

  const addFrontAxle = (zPos: number) => {
    [-trackHalf, trackHalf].forEach((sideX) => {
      const pivot = new THREE.Group();
      pivot.position.set(sideX, 0.55, zPos);
      pivot.add(createWheel(spinWheels, lightweight));
      root.add(pivot);
      frontWheelPivots.push(pivot);
    });
  };

  const addRearAxle = (zPos: number) => {
    [-trackHalf, trackHalf].forEach((sideX) => {
      const w = createWheel(spinWheels, lightweight);
      w.position.set(sideX, 0.55, zPos);
      root.add(w);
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

  // Optional Customizable 3D Accessories & Decorations (ETS2-style!)
  const ledWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  // 1. Extra Chrome Bull-Bar + rally spots
  const bullBarGroup = new THREE.Group();
  const bbTop = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 2.02, 10), chromeMat);
  bbTop.rotation.z = Math.PI / 2;
  bbTop.position.set(0, 1.56 + liftY, frontZ + 0.32);
  bullBarGroup.add(bbTop);
  const bbMid = bbTop.clone();
  bbMid.position.y = 1.06 + liftY;
  bullBarGroup.add(bbMid);
  [-0.95, -0.36, 0.36, 0.95].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8), chromeMat);
    post.position.set(px, 1.3 + liftY, frontZ + 0.32);
    bullBarGroup.add(post);
  });
  [-0.55, 0.55].forEach((sx) => {
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.12, 12), chromeMat);
    spot.rotation.x = Math.PI / 2;
    spot.position.set(sx, 1.56 + liftY, frontZ + 0.34);
    bullBarGroup.add(spot);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), ledWhiteMat);
    lens.position.set(sx, 1.56 + liftY, frontZ + 0.405);
    bullBarGroup.add(lens);
  });
  bullBarGroup.visible = false;
  root.add(bullBarGroup);

  // 2. Flashing Roof Beacon Bar
  const beaconGroup = new THREE.Group();
  const bbBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.07, 0.24), darkTrimMat);
  bbBase.position.set(0, roofY + 0.28, cabZ + 0.1);
  beaconGroup.add(bbBase);
  const bbLens = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.13, 0.2), beaconLightMat);
  bbLens.position.set(0, roofY + 0.37, cabZ + 0.1);
  beaconGroup.add(bbLens);
  beaconGroup.visible = false;
  root.add(beaconGroup);

  // 3. Chrome Sun Visor with LED Brow Lights
  const sunVisorLedGroup = new THREE.Group();
  const chromeVisor = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.1, 0.12, 0.34), chromeMat);
  chromeVisor.position.set(0, roofY + 0.03, cabZ + cabLen * 0.5 + 0.18);
  chromeVisor.rotation.x = 0.22;
  sunVisorLedGroup.add(chromeVisor);
  [-0.78, -0.26, 0.26, 0.78].forEach((lx) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.06), ledWhiteMat);
    l.position.set(lx, roofY + 0.0, cabZ + cabLen * 0.5 + 0.34);
    sunVisorLedGroup.add(l);
  });
  sunVisorLedGroup.visible = false;
  root.add(sunVisorLedGroup);

  // 4. LED Grille Trim Strip
  const ledGrilleGroup = new THREE.Group();
  const ledLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.24, 0.06), markerAmberMat);
  ledLeft.position.set(-cabW * 0.37, 1.62 + liftY, frontZ + 0.1);
  ledGrilleGroup.add(ledLeft);
  const ledRight = ledLeft.clone();
  ledRight.position.x = cabW * 0.37;
  ledGrilleGroup.add(ledRight);
  const ledBottom = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.76, 0.045, 0.06), markerAmberMat);
  ledBottom.position.set(0, 1.02 + liftY, frontZ + 0.1);
  ledGrilleGroup.add(ledBottom);
  ledGrilleGroup.visible = false;
  root.add(ledGrilleGroup);

  // 5. Side Skirt Amber LEDs
  const sideSkirtLightGroup = new THREE.Group();
  [-1, 1].forEach((side) => {
    [-1.4, -0.45, 0.5, 1.4].forEach((dz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.14), markerAmberMat);
      m.position.set(side * (cabW * 0.5 + 0.05), 0.62 + liftY, dz);
      sideSkirtLightGroup.add(m);
    });
  });
  sideSkirtLightGroup.visible = false;
  root.add(sideSkirtLightGroup);

  // 6. Interior hanging Turkish Pennant Flag (sways during driving!)
  const cabFlagGroup = new THREE.Group();
  const cabFlagPivot = new THREE.Group();
  cabFlagPivot.position.set(0, wsY + wsH * 0.42, wsZ - 0.14);
  const flagCord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 4), darkTrimMat);
  flagCord.position.y = -0.07;
  cabFlagPivot.add(flagCord);
  const flagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xdc2626, side: THREE.DoubleSide })
  );
  flagMesh.position.y = -0.18;
  cabFlagPivot.add(flagMesh);
  const pennantDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.025, 12),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide })
  );
  pennantDot.position.set(0, -0.18, -0.002);
  cabFlagPivot.add(pennantDot);
  cabFlagGroup.add(cabFlagPivot);
  cabFlagGroup.visible = false;
  root.add(cabFlagGroup);

  // 7. Turkish Nazar Boncuğu & Golden Windshield Tassels
  const nazarDecorGroup = new THREE.Group();
  const nazarBlueMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.16, metalness: 0.25 });
  const nazarSkyMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const nazarWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const tasselGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.35 });
  const tasselCount = 13;
  for (let i = 0; i < tasselCount; i++) {
    const u = i / (tasselCount - 1) - 0.5;
    const tx = u * (cabW * 0.78);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 6), tasselGoldMat);
    tassel.rotation.x = Math.PI;
    tassel.position.set(tx, wsY + wsH * 0.44 - Math.abs(u) * 0.04, wsZ - 0.04);
    nazarDecorGroup.add(tassel);
  }
  const nazarCord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), tasselGoldMat);
  nazarCord.position.set(0.18, wsY + wsH * 0.34, wsZ - 0.09);
  nazarDecorGroup.add(nazarCord);
  const eyeOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.022, 16), nazarBlueMat);
  eyeOuter.rotation.x = Math.PI / 2;
  eyeOuter.position.set(0.18, wsY + wsH * 0.21, wsZ - 0.09);
  nazarDecorGroup.add(eyeOuter);
  const eyeWhite = new THREE.Mesh(new THREE.CircleGeometry(0.062, 14), nazarWhiteMat);
  eyeWhite.position.set(0.18, wsY + wsH * 0.21, wsZ - 0.077);
  nazarDecorGroup.add(eyeWhite);
  const eyeWhiteBack = eyeWhite.clone();
  eyeWhiteBack.position.z = wsZ - 0.103;
  eyeWhiteBack.rotation.y = Math.PI;
  nazarDecorGroup.add(eyeWhiteBack);
  const eyeSky = new THREE.Mesh(new THREE.CircleGeometry(0.042, 14), nazarSkyMat);
  eyeSky.position.set(0.18, wsY + wsH * 0.21, wsZ - 0.075);
  nazarDecorGroup.add(eyeSky);
  const eyeSkyBack = eyeSky.clone();
  eyeSkyBack.position.z = wsZ - 0.105;
  eyeSkyBack.rotation.y = Math.PI;
  nazarDecorGroup.add(eyeSkyBack);
  const eyePupil = new THREE.Mesh(new THREE.CircleGeometry(0.021, 10), new THREE.MeshBasicMaterial({ color: 0x090d16 }));
  eyePupil.position.set(0.18, wsY + wsH * 0.21, wsZ - 0.073);
  nazarDecorGroup.add(eyePupil);
  nazarDecorGroup.visible = false;
  root.add(nazarDecorGroup);

  // 8. Illuminated "MAŞALLAH" Cab Brow Plaque
  const masallahBannerGroup = new THREE.Group();
  const masallahFrame = new THREE.Mesh(new RoundedBoxGeometry(1.74, 0.36, 0.14, 2, 0.025), darkTrimMat);
  masallahFrame.position.set(0, roofY + 0.17, cabZ + cabLen * 0.5 + 0.12);
  masallahBannerGroup.add(masallahFrame);
  const masallahTex = createMasallahBannerTexture();
  const masallahFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.66, 0.30),
    new THREE.MeshBasicMaterial({ map: masallahTex })
  );
  masallahFace.position.set(0, roofY + 0.17, cabZ + cabLen * 0.5 + 0.195);
  masallahBannerGroup.add(masallahFace);
  masallahBannerGroup.visible = false;
  root.add(masallahBannerGroup);

  // 9. Chrome Roof Rally Light Bar (4 High-Output Floodlights)
  const roofLightBarGroup = new THREE.Group();
  const barTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, cabW * 0.86, 12), chromeMat);
  barTube.rotation.z = Math.PI / 2;
  barTube.position.set(0, roofY + 0.50, cabZ + cabLen * 0.36);
  roofLightBarGroup.add(barTube);
  [-cabW * 0.38, cabW * 0.38].forEach((sx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 8), chromeMat);
    leg.position.set(sx, roofY + 0.32, cabZ + cabLen * 0.34);
    leg.rotation.x = 0.2;
    roofLightBarGroup.add(leg);
  });
  [-0.72, -0.24, 0.24, 0.72].forEach((lx) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.13, 14), chromeMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(lx, roofY + 0.58, cabZ + cabLen * 0.40);
    roofLightBarGroup.add(pod);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.098, 14), ledWhiteMat);
    lens.position.set(lx, roofY + 0.58, cabZ + cabLen * 0.47);
    roofLightBarGroup.add(lens);
  });
  roofLightBarGroup.visible = false;
  root.add(roofLightBarGroup);

  // 10. Under-Chassis Cyan-Amber Show-Truck LED Strips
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
  [-1, 1].forEach((side) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 3.8), neonStripMat);
    strip.position.set(side * (cabW * 0.46), 0.38 + liftY, -0.35);
    wheelNeonGroup.add(strip);
    const groundGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 4.1), neonGlowMat);
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.set(side * (cabW * 0.48), 0.08, -0.35);
    wheelNeonGroup.add(groundGlow);
  });
  wheelNeonGroup.visible = false;
  root.add(wheelNeonGroup);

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
  };

  let currentLiveryTex: THREE.CanvasTexture | null = null;
  const applyAccessories = (acc: TruckAccessories) => {
    (Object.keys(accessoryGroups) as Array<keyof TruckAccessories>).forEach((k) => {
      accessoryGroups[k].visible = Boolean(acc[k]);
    });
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
    // Keep clean paint satin-gloss (never nuclear mirror 0.12/1.0 that causes blinding glare on real GPUs!)
    paintMaterial.roughness = 0.28 + t * 0.56;
    if (paintMaterial instanceof THREE.MeshPhysicalMaterial) {
      paintMaterial.clearcoat = 0.58 * (1 - t * 0.85);
      paintMaterial.clearcoatRoughness = 0.14 + t * 0.45;
    }
    paintMaterial.metalness = 0.42 * (1 - t * 0.5);
  };

  const dispose = () => {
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
    applyAccessories,
    applyLivery,
    applyDirt,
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

  // Heavy I-beam steel undercarriage deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.24, length), chassisMat);
  deck.position.set(0, 1.18, centerZ);
  deck.castShadow = !lightweight;
  root.add(deck);

  // Side cyclist underrun protection guard rails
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

  // Retracted heavy landing legs
  const legGeo = new THREE.BoxGeometry(0.15, 0.72, 0.15);
  [-0.94, 0.94].forEach((lx) => {
    const leg = new THREE.Mesh(legGeo, darkTrimMat);
    leg.position.set(lx, 0.82, -1.5);
    root.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.28), brushedSteelMat);
    foot.position.set(lx, 0.45, -1.5);
    root.add(foot);
  });

  // Cargo body per trailer archetype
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
      sideMat, // +X
      sideMat, // -X
      plainMat, // +Y roof
      plainMat, // -Y bottom
      plainMat, // +Z front
      rearMat, // -Z rear barn doors!
    ]);
    box.position.set(0, 1.3 + 1.39, centerZ);
    box.castShadow = true;
    root.add(box);

    // Roof aluminum ribs for close chase cam detail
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
    const tankGeo = new THREE.CylinderGeometry(1.18, 1.18, length - 1.4, 26);
    tankGeo.rotateX(Math.PI / 2);
    const tankMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(baseColor),
      roughness: 0.14,
      metalness: 0.9,
      clearcoat: 0.9,
    });
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(0, 2.48, centerZ);
    tank.castShadow = true;
    root.add(tank);

    // Rounded hemispherical chrome end-caps
    const capGeo = new THREE.SphereGeometry(1.18, 20, 14);
    capGeo.scale(1, 1, 0.35);
    const frontCap = new THREE.Mesh(capGeo, tankMat);
    frontCap.position.set(0, 2.48, centerZ + (length - 1.4) * 0.5);
    root.add(frontCap);
    const rearCap = frontCap.clone();
    rearCap.position.z = centerZ - (length - 1.4) * 0.5;
    root.add(rearCap);

    // Top catwalk & 3 filling hatches
    const catwalk = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, length - 2.2), brushedSteelMat);
    catwalk.position.set(0, 3.66, centerZ);
    root.add(catwalk);
    [-3.2, 0, 3.2].forEach((hz) => {
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.2, 12), darkTrimMat);
      hatch.position.set(0, 3.74, centerZ + hz);
      root.add(hatch);
    });

    // Rear chrome ladder
    [-0.18, 0.18].forEach((lx) => {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 6), chromeMat);
      rail.position.set(lx, 2.4, centerZ - (length - 1.4) * 0.5 - 0.32);
      root.add(rail);
    });

    // Hazard placard band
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
      log.castShadow = true;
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
    tracks.castShadow = true;
    root.add(tracks);
    // Steel track roller wheels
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
    cabBase.castShadow = true;
    root.add(cabBase);
    const opCab = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.18, 1.26), glassMat);
    opCab.position.set(-0.42, 3.55, centerZ + 1.0);
    root.add(opCab);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.44, 4.6), yellowMat);
    boom.position.set(0.36, 3.2, centerZ - 1.9);
    boom.rotation.x = 0.3;
    boom.castShadow = true;
    root.add(boom);
    // Chrome hydraulic cylinder piston
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.3, 8), chromeMat);
    piston.position.set(0.36, 2.8, centerZ - 0.8);
    piston.rotation.x = 1.0;
    root.add(piston);
    // Rear oversize load warning flags
    const flagMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
    [-1.25, 1.25].forEach((fx) => {
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.35), flagMat);
      flag.position.set(fx, 1.45, -length + 0.98);
      root.add(flag);
    });
  }

  // Triple rear axle set with chrome lug nuts
  const rearZBase = -length + 2.85;
  [0, 1.28, 2.56].forEach((dz) => {
    [-1.08, 1.08].forEach((sx) => {
      const w = createWheel(spinWheels, lightweight);
      w.position.set(sx, 0.55, rearZBase + dz);
      root.add(w);
    });
  });

  // Rear bumper, license plate, brake lights & signals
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

  return { root, spinWheels, brakeLightMat, leftSignalMat, rightSignalMat, dispose };
}

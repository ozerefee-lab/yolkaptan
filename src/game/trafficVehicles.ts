import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface BuiltTrafficActor {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  paintMat: THREE.MeshStandardMaterial;
  frontBumper: THREE.Mesh;
  rearBumper: THREE.Mesh;
  brakeMat: THREE.MeshStandardMaterial;
  leanGroup?: THREE.Group;
  spinWheels: THREE.Object3D[];
  halfLen: number;
  halfWid: number;
}

export interface TrafficVehicleToolkit {
  buildMotorcycle: (variantIdx: number) => BuiltTrafficActor;
  buildSemiTruck: (variantIdx: number) => BuiltTrafficActor;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function heightFieldToNormal(
  hBuf: Float32Array,
  w: number,
  h: number,
  strength: number,
  maxAniso: number,
  repX = 1,
  repY = 1
): THREE.CanvasTexture {
  const [nCan, nCtx] = makeCanvas(w, h);
  const nImg = nCtx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = hBuf[y * w + ((x - 1 + w) % w)];
      const hR = hBuf[y * w + ((x + 1) % w)];
      const hD = hBuf[((y - 1 + h) % h) * w + x];
      const hU = hBuf[((y + 1) % h) * w + x];
      const nx = (hL - hR) * strength;
      const ny = (hD - hU) * strength;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * w + x) * 4;
      nImg.data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  const tex = new THREE.CanvasTexture(nCan);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = maxAniso;
  return tex;
}

function createCarbonFiberPBR(maxAniso: number) {
  const size = 128;
  const [cCan, cCtx] = makeCanvas(size, size);
  const [rCan, rCtx] = makeCanvas(size, size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const hBuf = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / 8);
      const cy = Math.floor(y / 8);
      const lx = (x % 8) / 8;
      const ly = (y % 8) / 8;
      // 2x2 twill carbon weave
      const warp = ((cx + cy) % 4) < 2;
      const strand = warp ? Math.sin(lx * Math.PI) : Math.sin(ly * Math.PI);
      const sheen = warp ? 0.28 + strand * 0.42 : 0.14 + strand * 0.26;
      hBuf[y * size + x] = sheen;

      const idx = (y * size + x) * 4;
      const base = Math.round(18 + sheen * 44);
      cImg.data[idx] = base;
      cImg.data[idx + 1] = base + 2;
      cImg.data[idx + 2] = base + 5;
      cImg.data[idx + 3] = 255;

      const rv = Math.round((warp ? 0.26 : 0.42) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(cCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightFieldToNormal(hBuf, size, size, 2.2, maxAniso, 3, 3);
  return { map, normalMap, roughnessMap };
}

function createTireTreadPBR(maxAniso: number) {
  const size = 128;
  const [cCan, cCtx] = makeCanvas(size, size);
  const [rCan, rCtx] = makeCanvas(size, size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const hBuf = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const distCenter = Math.abs(u - 0.5) * 2;
      // Sport-touring chevron V-groove sipes + center slick band
      const centerLine = distCenter < 0.06 ? 1 : 0;
      const chevronPhase = ((v * 8 + distCenter * 2.2) % 1 + 1) % 1;
      const sipe = distCenter > 0.12 && distCenter < 0.85 && chevronPhase < 0.18 ? 1 : 0;
      const depth = centerLine || sipe ? 0.15 : 0.88 + Math.sin(x * 1.4 + y * 1.3) * 0.03;
      hBuf[y * size + x] = depth;

      const idx = (y * size + x) * 4;
      const col = Math.round(14 + depth * 18);
      cImg.data[idx] = col;
      cImg.data[idx + 1] = col + 1;
      cImg.data[idx + 2] = col + 3;
      cImg.data[idx + 3] = 255;

      const rv = Math.round((0.94 - (1 - distCenter) * 0.18 - (centerLine || sipe ? -0.06 : 0)) * 255);
      rImg.data[idx] = Math.min(255, rv);
      rImg.data[idx + 1] = Math.min(255, rv);
      rImg.data[idx + 2] = Math.min(255, rv);
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(cCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 5);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 5);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightFieldToNormal(hBuf, size, size, 2.8, maxAniso, 1, 5);
  return { map, normalMap, roughnessMap };
}

function createEngineBlockPBR(maxAniso: number) {
  const size = 128;
  const [cCan, cCtx] = makeCanvas(size, size);
  const [rCan, rCtx] = makeCanvas(size, size);
  const [aCan, aCtx] = makeCanvas(size, size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aImg = aCtx.createImageData(size, size);
  const hBuf = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const fin = Math.sin((y / size) * Math.PI * 22) > 0.15 ? 1 : 0;
    for (let x = 0; x < size; x++) {
      const grain = ((Math.sin(x * 12.9 + y * 78.2) * 43758.54) % 1) * 0.08;
      const inUpper = y < size * 0.58;
      const h = (inUpper ? 0.35 + fin * 0.55 : 0.68) + grain;
      hBuf[y * size + x] = h;

      const idx = (y * size + x) * 4;
      const lum = Math.round(42 + h * 58);
      cImg.data[idx] = lum;
      cImg.data[idx + 1] = lum + 3;
      cImg.data[idx + 2] = lum + 8;
      cImg.data[idx + 3] = 255;

      const rv = Math.round((0.52 - (inUpper ? fin * 0.2 : 0.12)) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      const ao = Math.round((inUpper ? (fin ? 1.0 : 0.48) : 0.85) * 255);
      aImg.data[idx] = ao;
      aImg.data[idx + 1] = ao;
      aImg.data[idx + 2] = ao;
      aImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const map = new THREE.CanvasTexture(cCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  const aoMap = new THREE.CanvasTexture(aCan);
  aoMap.channel = 0;
  aoMap.wrapS = aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.anisotropy = maxAniso;

  const normalMap = heightFieldToNormal(hBuf, size, size, 2.5, maxAniso);
  return { map, normalMap, roughnessMap, aoMap };
}

function createPerforatedLeatherPBR(maxAniso: number) {
  const size = 128;
  const [rCan, rCtx] = makeCanvas(size, size);
  const rImg = rCtx.createImageData(size, size);
  const hBuf = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = (x % 8) - 4;
      const gy = (y % 8) - 4;
      const d = Math.hypot(gx, gy);
      const hole = d < 1.35 ? 0.25 : 0.85;
      const micro = Math.sin(x * 0.8) * Math.cos(y * 0.8) * 0.05;
      hBuf[y * size + x] = hole + micro;

      const idx = (y * size + x) * 4;
      const rv = Math.round((hole < 0.5 ? 0.86 : 0.54) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightFieldToNormal(hBuf, size, size, 1.9, maxAniso, 3, 3);
  return { normalMap, roughnessMap };
}

function createBrushedAlloyPBR(maxAniso: number) {
  const size = 128;
  const [rCan, rCtx] = makeCanvas(size, size);
  const rImg = rCtx.createImageData(size, size);
  const hBuf = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const streak = ((Math.sin(y * 37.3) * 43758.5) % 1) * 0.2;
    for (let x = 0; x < size; x++) {
      const fine = Math.sin(x * 0.2 + y * 2.1) * 0.04;
      hBuf[y * size + x] = 0.5 + streak + fine;
      const idx = (y * size + x) * 4;
      const rv = Math.round((0.18 + Math.abs(streak) * 0.35) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;
  const normalMap = heightFieldToNormal(hBuf, size, size, 1.2, maxAniso);
  return { normalMap, roughnessMap };
}

function createTrailerLiveryTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.055)';
  for (let x = 0; x < 512; x += 24) {
    ctx.fillRect(x, 0, 3, 128);
  }
  ctx.fillStyle = '#0f294a';
  ctx.fillRect(0, 86, 512, 24);
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, 80, 512, 6);

  ctx.fillStyle = '#0f294a';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ANADOLU LOJİSTİK', 256, 56);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('TR · ULUSLARARASI TAŞIMACILIK', 256, 103);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.42)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export function createTrafficVehicleToolkit(isMobile: boolean, maxAniso = 4): TrafficVehicleToolkit {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackT = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  // Procedural PBR Texture Sets
  const carbonPBR = createCarbonFiberPBR(maxAniso);
  const treadPBR = createTireTreadPBR(maxAniso);
  const enginePBR = createEngineBlockPBR(maxAniso);
  const leatherPBR = createPerforatedLeatherPBR(maxAniso);
  const alloyPBR = createBrushedAlloyPBR(maxAniso);
  const shadowTex = trackT(createContactShadowTexture());
  [
    carbonPBR.map,
    carbonPBR.normalMap,
    carbonPBR.roughnessMap,
    treadPBR.map,
    treadPBR.normalMap,
    treadPBR.roughnessMap,
    enginePBR.map,
    enginePBR.normalMap,
    enginePBR.roughnessMap,
    enginePBR.aoMap,
    leatherPBR.normalMap,
    leatherPBR.roughnessMap,
    alloyPBR.normalMap,
    alloyPBR.roughnessMap,
  ].forEach(trackT);

  // Shared High-Craft PBR Materials
  const tireMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x16191f,
      roughness: 0.9,
      metalness: 0.04,
    })
  );
  const motoTirePbrMat = trackM(
    new THREE.MeshStandardMaterial({
      map: treadPBR.map,
      normalMap: treadPBR.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: treadPBR.roughnessMap,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const alloyMat = trackM(
    isMobile
      ? new THREE.MeshStandardMaterial({
          color: 0xd8dfe8,
          roughnessMap: alloyPBR.roughnessMap,
          roughness: 0.24,
          metalness: 0.9,
          envMapIntensity: 1.15,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xd8dfe8,
          normalMap: alloyPBR.normalMap,
          normalScale: new THREE.Vector2(0.35, 0.35),
          roughnessMap: alloyPBR.roughnessMap,
          roughness: 0.22,
          metalness: 0.92,
          anisotropy: 0.72,
          envMapIntensity: 1.25,
        })
  );
  const carbonMat = trackM(
    isMobile
      ? new THREE.MeshStandardMaterial({
          map: carbonPBR.map,
          normalMap: carbonPBR.normalMap,
          roughnessMap: carbonPBR.roughnessMap,
          roughness: 0.32,
          metalness: 0.22,
        })
      : new THREE.MeshPhysicalMaterial({
          map: carbonPBR.map,
          normalMap: carbonPBR.normalMap,
          normalScale: new THREE.Vector2(0.8, 0.8),
          roughnessMap: carbonPBR.roughnessMap,
          roughness: 0.28,
          metalness: 0.25,
          clearcoat: 0.85,
          clearcoatRoughness: 0.14,
        })
  );
  const engineBlockMat = trackM(
    new THREE.MeshStandardMaterial({
      map: enginePBR.map,
      normalMap: enginePBR.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: enginePBR.roughnessMap,
      aoMap: enginePBR.aoMap,
      aoMapIntensity: 0.95,
      roughness: 0.44,
      metalness: 0.78,
    })
  );
  const discMat = trackM(
    new THREE.MeshStandardMaterial({
      normalMap: alloyPBR.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      color: 0xb0bac7,
      roughness: 0.25,
      metalness: 0.94,
    })
  );
  const caliperMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xd9381e, roughness: 0.24, metalness: 0.72 })
  );
  const chassisMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.42, metalness: 0.68 })
  );
  const goldForkMat = trackM(
    new THREE.MeshStandardMaterial({
      normalMap: alloyPBR.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      color: 0xe3ac2b,
      roughness: 0.16,
      metalness: 0.92,
      envMapIntensity: 1.25,
    })
  );
  const chromeMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.11,
      metalness: 0.97,
      envMapIntensity: 1.35,
    })
  );
  const darkTrimMat = trackM(new THREE.MeshStandardMaterial({ color: 0x181c23, roughness: 0.62, metalness: 0.12 }));
  const titaniumExhaustMat = trackM(
    new THREE.MeshStandardMaterial({
      normalMap: alloyPBR.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      color: 0x9b8c7e,
      roughness: 0.26,
      metalness: 0.88,
      envMapIntensity: 1.15,
    })
  );
  const hlMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff8dc,
      emissiveIntensity: 1.75,
      roughness: 0.1,
    })
  );
  const smokedGlassMat = trackM(
    isMobile
      ? new THREE.MeshStandardMaterial({ color: 0x132030, roughness: 0.12, metalness: 0.4, opacity: 0.82, transparent: true })
      : new THREE.MeshPhysicalMaterial({
          color: 0x101c2c,
          roughness: 0.06,
          metalness: 0.12,
          clearcoat: 1.0,
          ior: 1.52,
          opacity: 0.72,
          transparent: true,
        })
  );
  const iridiumVisorMat = trackM(
    isMobile
      ? new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.92 })
      : new THREE.MeshPhysicalMaterial({
          color: 0x102845,
          roughness: 0.04,
          metalness: 0.88,
          clearcoat: 1.0,
          iridescence: 0.88,
          iridescenceIOR: 1.38,
        })
  );
  const motoSeatMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x191c22,
      normalMap: leatherPBR.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: leatherPBR.roughnessMap,
      roughness: 0.76,
      metalness: 0.04,
    })
  );
  const riderPantsMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x1e2530,
      normalMap: leatherPBR.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: leatherPBR.roughnessMap,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const riderBootMat = trackM(new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.36, metalness: 0.22 }));
  const shadowMat = trackM(
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.56, depthWrite: false })
  );
  const trailerTex = trackT(createTrailerLiveryTexture());
  const boxTrailerMat = trackM(new THREE.MeshStandardMaterial({ map: trailerTex, roughness: 0.56, metalness: 0.12 }));
  const trailerTopMat = trackM(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.52, metalness: 0.22 }));

  // =========================================================================
  // BLENDER-GRADE SCULPTED MOTORCYCLE GEOMETRIES (Lathe + Extrude + Tube)
  // =========================================================================

  // 1. Sport-profile Radial Tire via LatheGeometry (axis Y -> rotateZ(PI/2) so axle = X)
  const tirePts: THREE.Vector2[] = [];
  const rimR = 0.21;
  const outerR = 0.31;
  const halfW = 0.088;
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI; // 0 = right bead -> PI/2 = crown -> PI = left bead
    const r = rimR + Math.sin(a) * (outerR - rimR);
    const y = Math.cos(a) * halfW;
    tirePts.push(new THREE.Vector2(r, y));
  }
  const motoTireGeo = trackG(new THREE.LatheGeometry(tirePts, isMobile ? 16 : 24));
  motoTireGeo.rotateZ(Math.PI / 2);
  motoTireGeo.computeVertexNormals();

  // Outer alloy rim lip & 5-spoke CNC star rim (ExtrudeGeometry)
  const rimLipGeo = trackG(new THREE.TorusGeometry(0.205, 0.018, 6, 18));
  rimLipGeo.rotateY(Math.PI / 2);

  const spokeShape = new THREE.Shape();
  spokeShape.absarc(0, 0, 0.048, 0, Math.PI * 2, false);
  const motoHubGeo = trackG(new THREE.CylinderGeometry(0.048, 0.048, 0.11, 10));
  motoHubGeo.rotateZ(Math.PI / 2);
  const spokeArmGeo = trackG(new THREE.BoxGeometry(0.022, 0.17, 0.026));

  // Slotted Brake Rotor & Caliper
  const motoDiscGeo = trackG(new THREE.CylinderGeometry(0.148, 0.148, 0.016, 16));
  motoDiscGeo.rotateZ(Math.PI / 2);
  const motoCaliperGeo = trackG(new THREE.BoxGeometry(0.046, 0.088, 0.068));

  // Rear Drive Sprocket & Chain guard
  const motoSprocketGeo = trackG(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 14));
  motoSprocketGeo.rotateZ(Math.PI / 2);

  // 2. Sculpted Teardrop Knee-Recessed Fuel Tank (LatheGeometry sculpted + scaled organically)
  const tankPts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.3),
    new THREE.Vector2(0.13, -0.26),
    new THREE.Vector2(0.205, -0.1),
    new THREE.Vector2(0.225, 0.06),
    new THREE.Vector2(0.18, 0.22),
    new THREE.Vector2(0.09, 0.31),
    new THREE.Vector2(0.001, 0.33),
  ];
  const motoTankGeo = trackG(new THREE.LatheGeometry(tankPts, 16));
  motoTankGeo.rotateX(Math.PI * 0.5);
  motoTankGeo.scale(0.95, 0.72, 1.0);
  motoTankGeo.computeVertexNormals();

  // CNC Billet Fuel Cap
  const motoFuelCapGeo = trackG(new THREE.CylinderGeometry(0.052, 0.056, 0.022, 12));

  // 3. Sculpted Superbike Nose Cowl + Side Fairing Flank + Belly Pan (Beveled ExtrudeGeometry)
  const superFairingShape = new THREE.Shape();
  superFairingShape.moveTo(-0.22, 0.34);
  superFairingShape.lineTo(0.46, 0.32);
  superFairingShape.quadraticCurveTo(0.94, 0.45, 1.04, 0.74);
  superFairingShape.quadraticCurveTo(1.06, 0.92, 0.72, 1.04);
  superFairingShape.quadraticCurveTo(0.42, 1.06, 0.22, 0.88);
  superFairingShape.lineTo(-0.22, 0.80);
  superFairingShape.closePath();
  const motoFairingGeo = trackG(
    new THREE.ExtrudeGeometry(superFairingShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.045,
      bevelSegments: 2,
      curveSegments: 10,
    })
  );
  motoFairingGeo.translate(0, 0, -0.22);
  motoFairingGeo.rotateY(-Math.PI / 2);
  motoFairingGeo.computeVertexNormals();

  // Aerodynamic side winglet spoilers
  const wingletShape = new THREE.Shape();
  wingletShape.moveTo(0, 0);
  wingletShape.lineTo(0.18, 0.04);
  wingletShape.lineTo(0.14, 0.09);
  wingletShape.lineTo(-0.02, 0.05);
  wingletShape.closePath();
  const motoWingletGeo = trackG(
    new THREE.ExtrudeGeometry(wingletShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008 })
  );
  motoWingletGeo.rotateX(Math.PI / 2);

  // Swept Rear Tail Cowl (Beveled ExtrudeGeometry)
  const tailShape = new THREE.Shape();
  tailShape.moveTo(-0.28, 0.78);
  tailShape.lineTo(-0.88, 1.02);
  tailShape.lineTo(-0.98, 0.94);
  tailShape.lineTo(-0.56, 0.74);
  tailShape.closePath();
  const motoTailGeo = trackG(
    new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.038,
      bevelSize: 0.035,
      bevelSegments: 2,
    })
  );
  motoTailGeo.translate(0, 0, -0.14);
  motoTailGeo.rotateY(-Math.PI / 2);
  motoTailGeo.computeVertexNormals();

  // Carbon Belly Pan
  const bellyShape = new THREE.Shape();
  bellyShape.moveTo(-0.34, 0.24);
  bellyShape.lineTo(0.45, 0.23);
  bellyShape.lineTo(0.62, 0.42);
  bellyShape.lineTo(-0.28, 0.40);
  bellyShape.closePath();
  const motoBellyGeo = trackG(
    new THREE.ExtrudeGeometry(bellyShape, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 })
  );
  motoBellyGeo.translate(0, 0, -0.14);
  motoBellyGeo.rotateY(-Math.PI / 2);

  // Naked Streetfighter Headlamp Mask
  const nakedMaskGeo = trackG(
    isMobile ? new THREE.BoxGeometry(0.32, 0.28, 0.28) : new RoundedBoxGeometry(0.32, 0.28, 0.28, 2, 0.08)
  );

  // Curved Fender Hugger (front & rear mudguards)
  const fenderGeo = trackG(new THREE.CylinderGeometry(0.34, 0.34, 0.17, 14, 1, true, -0.85, 1.7));
  fenderGeo.rotateZ(Math.PI / 2);

  // Curved Smoked Double-Bubble Windscreen
  const screenArcGeo = trackG(
    new THREE.CylinderGeometry(0.24, 0.27, 0.32, 14, 1, true, -0.85, 1.7)
  );

  // 4. Tubular Frame Rails & Curved Exhaust Header + Carbon Akrapovic Muffler (`TubeGeometry`)
  const trellisCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.14, 0.88, 0.48),
    new THREE.Vector3(0.16, 0.78, 0.1),
    new THREE.Vector3(0.14, 0.56, -0.25),
  ]);
  const trellisRailGeo = trackG(new THREE.TubeGeometry(trellisCurve, 12, 0.022, 6, false));

  const exhaustHeaderCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.14, 0.62, 0.28),
    new THREE.Vector3(0.16, 0.28, 0.24),
    new THREE.Vector3(0.17, 0.25, -0.12),
    new THREE.Vector3(0.20, 0.44, -0.45),
  ]);
  const exhaustHeaderGeo = trackG(new THREE.TubeGeometry(exhaustHeaderCurve, 14, 0.024, 7, false));

  // Beveled Hexagonal Carbon Muffler + Titanium Tip
  const hexMufflerShape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rx = Math.cos(a) * 0.056;
    const ry = Math.sin(a) * 0.068;
    if (i === 0) hexMufflerShape.moveTo(rx, ry);
    else hexMufflerShape.lineTo(rx, ry);
  }
  hexMufflerShape.closePath();
  const mufflerGeo = trackG(
    new THREE.ExtrudeGeometry(hexMufflerShape, { depth: 0.46, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012 })
  );
  mufflerGeo.translate(0, 0, -0.46);
  const mufflerTipGeo = trackG(new THREE.CylinderGeometry(0.036, 0.048, 0.08, 10));
  mufflerTipGeo.rotateX(Math.PI / 2);

  // Rear Helical Coil Spring for Monoshock
  const coilPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const ang = u * Math.PI * 2 * 5;
    coilPts.push(new THREE.Vector3(Math.cos(ang) * 0.042, u * 0.22 - 0.11, Math.sin(ang) * 0.042));
  }
  const monoshockSpringGeo = trackG(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 24, 0.01, 5, false));

  // Sculpted Swingarm + Chain + Radiator + Step Seat + Clip-on Bars + Mirrors + Top-Case
  const motoSeatGeo = trackG(
    isMobile ? new THREE.BoxGeometry(0.3, 0.1, 0.52) : new RoundedBoxGeometry(0.3, 0.1, 0.52, 2, 0.04)
  );
  const motoForkUpperGeo = trackG(new THREE.CylinderGeometry(0.032, 0.03, 0.44, 10));
  const motoForkLowerGeo = trackG(new THREE.CylinderGeometry(0.024, 0.022, 0.4, 10));
  const motoEngineGeo = trackG(
    isMobile ? new THREE.BoxGeometry(0.34, 0.36, 0.42) : new RoundedBoxGeometry(0.34, 0.36, 0.42, 2, 0.05)
  );
  const motoRadiatorGeo = trackG(new THREE.BoxGeometry(0.34, 0.24, 0.06));
  const motoSwingGeo = trackG(new THREE.BoxGeometry(0.05, 0.085, 0.56));
  const motoChainGeo = trackG(new THREE.BoxGeometry(0.018, 0.032, 0.54));
  const motoBarGeo = trackG(new THREE.CylinderGeometry(0.016, 0.016, 0.7, 8));
  motoBarGeo.rotateZ(Math.PI / 2);
  const motoGripGeo = trackG(new THREE.CylinderGeometry(0.022, 0.022, 0.13, 8));
  motoGripGeo.rotateZ(Math.PI / 2);
  const motoMirrorArmGeo = trackG(new THREE.BoxGeometry(0.018, 0.12, 0.02));
  const motoMirrorPodGeo = trackG(new THREE.BoxGeometry(0.11, 0.058, 0.032));
  const motoHlEyeGeo = trackG(new THREE.SphereGeometry(0.055, 10, 8));
  const motoDrlStripGeo = trackG(new THREE.BoxGeometry(0.12, 0.018, 0.03));
  const motoTlGeo = trackG(new THREE.BoxGeometry(0.19, 0.062, 0.055));
  const motoPlateGeo = trackG(new THREE.BoxGeometry(0.14, 0.11, 0.015));
  const motoTopCaseGeo = trackG(
    isMobile ? new THREE.BoxGeometry(0.46, 0.3, 0.38) : new RoundedBoxGeometry(0.46, 0.3, 0.38, 2, 0.06)
  );

  // Sculpted Armored Rider Geometries
  const riderTorsoGeo = trackG(
    isMobile ? new THREE.BoxGeometry(0.42, 0.52, 0.26) : new RoundedBoxGeometry(0.42, 0.52, 0.26, 2, 0.06)
  );
  const riderHumpGeo = trackG(
    isMobile ? new THREE.BoxGeometry(0.18, 0.26, 0.13) : new RoundedBoxGeometry(0.18, 0.26, 0.13, 2, 0.05)
  );
  const riderShoulderGeo = trackG(new THREE.SphereGeometry(0.088, 10, 8));
  const riderThighGeo = trackG(new THREE.CylinderGeometry(0.084, 0.068, 0.38, 10));
  const riderShinGeo = trackG(new THREE.CylinderGeometry(0.066, 0.052, 0.36, 10));
  const riderKneeSliderGeo = trackG(new THREE.BoxGeometry(0.04, 0.09, 0.08));
  const riderBootGeo = trackG(
    isMobile ? new THREE.BoxGeometry(0.11, 0.12, 0.24) : new RoundedBoxGeometry(0.11, 0.12, 0.24, 2, 0.03)
  );
  const riderUpperArmGeo = trackG(new THREE.CylinderGeometry(0.062, 0.05, 0.32, 10));
  const riderForearmGeo = trackG(new THREE.CylinderGeometry(0.048, 0.04, 0.28, 10));
  const riderGloveGeo = trackG(
    isMobile ? new THREE.BoxGeometry(0.082, 0.072, 0.11) : new RoundedBoxGeometry(0.082, 0.072, 0.11, 2, 0.025)
  );
  const helmetShellGeo = trackG(new THREE.SphereGeometry(0.168, 16, 14));
  const helmetSpoilerGeo = trackG(new THREE.BoxGeometry(0.15, 0.055, 0.14));
  const helmetChinGeo = trackG(new THREE.BoxGeometry(0.22, 0.11, 0.14));
  const helmetVisorGeo = trackG(new THREE.CylinderGeometry(0.172, 0.172, 0.115, 16, 1, true, -0.98, 1.96));

  // Semi-truck geometries (keep crisp & solid)
  const truckTireGeo = trackG(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14));
  truckTireGeo.rotateZ(Math.PI / 2);
  const truckRimGeo = trackG(new THREE.CylinderGeometry(0.29, 0.29, 0.32, 10));
  truckRimGeo.rotateZ(Math.PI / 2);
  const truckCabGeo = trackG(
    isMobile ? new THREE.BoxGeometry(2.38, 2.55, 2.65) : new RoundedBoxGeometry(2.38, 2.55, 2.65, 3, 0.16)
  );
  const truckAeroRoofGeo = trackG(new THREE.BoxGeometry(2.22, 0.52, 1.65));
  const truckWindshieldGeo = trackG(new THREE.BoxGeometry(2.14, 0.96, 0.12));
  const truckGrilleGeo = trackG(new THREE.BoxGeometry(1.75, 0.85, 0.1));
  const truckBumperGeo = trackG(new THREE.BoxGeometry(2.42, 0.38, 0.22));
  const truckChassisGeo = trackG(new THREE.BoxGeometry(1.65, 0.36, 9.6));
  const truckFuelTankGeo = trackG(new THREE.CylinderGeometry(0.32, 0.32, 1.45, 10));
  truckFuelTankGeo.rotateX(Math.PI / 2);
  const truckStackGeo = trackG(new THREE.CylinderGeometry(0.08, 0.09, 2.65, 8));
  const boxTrailerGeo = trackG(
    isMobile ? new THREE.BoxGeometry(2.46, 2.85, 9.8) : new RoundedBoxGeometry(2.46, 2.85, 9.8, 2, 0.08)
  );
  const tankerBodyGeo = trackG(new THREE.CylinderGeometry(1.16, 1.16, 9.4, 18));
  tankerBodyGeo.rotateX(Math.PI / 2);
  const tankerCapGeo = trackG(new THREE.SphereGeometry(1.16, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5));
  const truckHlGeo = trackG(new THREE.BoxGeometry(0.42, 0.2, 0.08));
  const truckTlGeo = trackG(new THREE.BoxGeometry(0.65, 0.18, 0.08));
  const contactShadowGeo = trackG(new THREE.PlaneGeometry(0.95, 2.25));
  contactShadowGeo.rotateX(-Math.PI / 2);

  const motoPaintColors = [0xdc2626, 0x0284c7, 0x16a34a, 0xf59e0b, 0xf8fafc, 0x6d28d9];
  const jacketColors = [0x18181b, 0x7f1d1d, 0x1e3a8a, 0x27272a];
  const truckCabColors = [0xf8fafc, 0x1d4ed8, 0xb91c1c, 0x0f766e, 0xd97706, 0x334155];

  const makeMotoWheel = (isRear: boolean): THREE.Group => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(motoTireGeo, motoTirePbrMat);
    wg.add(tire);
    wg.add(new THREE.Mesh(rimLipGeo, alloyMat));
    wg.add(new THREE.Mesh(motoHubGeo, alloyMat));
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeArmGeo, alloyMat);
      sp.position.set(0, Math.cos(ang) * 0.115, Math.sin(ang) * 0.115);
      sp.rotation.x = ang;
      wg.add(sp);
    }
    const disc = new THREE.Mesh(motoDiscGeo, discMat);
    disc.position.x = 0.068;
    wg.add(disc);
    if (!isRear) {
      const discL = new THREE.Mesh(motoDiscGeo, discMat);
      discL.position.x = -0.068;
      wg.add(discL);
    } else {
      const sprocket = new THREE.Mesh(motoSprocketGeo, titaniumExhaustMat);
      sprocket.position.x = -0.068;
      wg.add(sprocket);
    }
    return wg;
  };

  const makeTruckWheel = (tireG: THREE.BufferGeometry, rimG: THREE.BufferGeometry): THREE.Group => {
    const wg = new THREE.Group();
    wg.add(new THREE.Mesh(tireG, tireMat));
    wg.add(new THREE.Mesh(rimG, alloyMat));
    return wg;
  };

  const buildMotorcycle = (variantIdx: number): BuiltTrafficActor => {
    const root = new THREE.Group();
    const leanGroup = new THREE.Group();
    root.add(leanGroup);

    // Grounded Contact Shadow right on asphalt
    const shadow = new THREE.Mesh(contactShadowGeo, shadowMat);
    shadow.position.set(0, 0.02, 0);
    root.add(shadow);

    const archetype = variantIdx % 3; // 0 = Superbike, 1 = Naked Streetfighter, 2 = Adventure Touring
    const paintColor = motoPaintColors[variantIdx % motoPaintColors.length];
    const paintMat = trackM(
      isMobile
        ? new THREE.MeshStandardMaterial({ color: paintColor, roughness: 0.2, metalness: 0.72, envMapIntensity: 1.25 })
        : new THREE.MeshPhysicalMaterial({
            color: paintColor,
            roughness: 0.15,
            metalness: 0.78,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
            envMapIntensity: 1.35,
          })
    );

    const jacketMat = trackM(
      new THREE.MeshStandardMaterial({
        color: jacketColors[variantIdx % jacketColors.length],
        normalMap: leatherPBR.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: leatherPBR.roughnessMap,
        roughness: 0.62,
        metalness: 0.08,
      })
    );
    const accentStripeMat = trackM(
      new THREE.MeshStandardMaterial({
        color: paintColor,
        roughness: 0.36,
        metalness: 0.24,
      })
    );
    const brakeMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xff2222,
        emissiveIntensity: 0.55,
        roughness: 0.26,
      })
    );

    // 1. Sculpted Wheels + Brake Calipers + Fenders
    const frontWheel = makeMotoWheel(false);
    frontWheel.position.set(0, 0.31, 0.79);
    leanGroup.add(frontWheel);

    const rearWheel = makeMotoWheel(true);
    rearWheel.position.set(0, 0.31, -0.74);
    leanGroup.add(rearWheel);

    const frontFender = new THREE.Mesh(fenderGeo, archetype === 0 ? carbonMat : paintMat);
    frontFender.position.set(0, 0.34, 0.79);
    frontFender.rotation.x = 0.22;
    leanGroup.add(frontFender);

    const rearHugger = new THREE.Mesh(fenderGeo, carbonMat);
    rearHugger.position.set(0, 0.33, -0.74);
    rearHugger.rotation.x = -0.35;
    leanGroup.add(rearHugger);

    // 2. Engine Block (PBR fins & AO), Radiator, Trellis Frame, Swingarm, Chain & Helical Monoshock
    const engine = new THREE.Mesh(motoEngineGeo, engineBlockMat);
    engine.position.set(0, 0.49, 0.06);
    leanGroup.add(engine);

    const radiator = new THREE.Mesh(motoRadiatorGeo, chassisMat);
    radiator.position.set(0, 0.57, 0.36);
    radiator.rotation.x = 0.28;
    leanGroup.add(radiator);

    [-1, 1].forEach((side) => {
      const rail = new THREE.Mesh(trellisRailGeo, archetype === 1 ? paintMat : chassisMat);
      rail.scale.x = side;
      leanGroup.add(rail);

      const swingArm = new THREE.Mesh(motoSwingGeo, alloyMat);
      swingArm.position.set(side * 0.125, 0.35, -0.45);
      swingArm.rotation.x = 0.12;
      leanGroup.add(swingArm);
    });

    const chain = new THREE.Mesh(motoChainGeo, darkTrimMat);
    chain.position.set(-0.085, 0.34, -0.45);
    chain.rotation.x = 0.12;
    leanGroup.add(chain);

    const monoshock = new THREE.Mesh(monoshockSpringGeo, goldForkMat);
    monoshock.position.set(0, 0.58, -0.31);
    monoshock.rotation.x = 0.52;
    leanGroup.add(monoshock);

    // 3. Sculpted Lathe Teardrop Fuel Tank + Billet Aluminum Fuel Cap + Leather Step Seat
    const tank = new THREE.Mesh(motoTankGeo, paintMat);
    tank.position.set(0, 0.91, 0.14);
    tank.rotation.x = 0.14;
    leanGroup.add(tank);

    const cap = new THREE.Mesh(motoFuelCapGeo, alloyMat);
    cap.position.set(0, 1.07, 0.17);
    cap.rotation.x = 0.12;
    leanGroup.add(cap);

    const seat = new THREE.Mesh(motoSeatGeo, motoSeatMat);
    seat.position.set(0, 0.84, -0.34);
    seat.rotation.x = -0.1;
    leanGroup.add(seat);

    // 4. Layered Blender Bodywork per Archetype (Fairing / Naked Mask / Adventure Beak & Top-Case)
    let bodyMesh: THREE.Mesh;
    if (archetype === 0) {
      // Superbike full aerodynamic fairing + winglets + carbon belly pan
      bodyMesh = new THREE.Mesh(motoFairingGeo, paintMat);
      leanGroup.add(bodyMesh);
      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(motoWingletGeo, carbonMat);
        wing.position.set(side * 0.24, 0.84, 0.72);
        wing.rotation.z = side * -0.18;
        wing.scale.x = side;
        leanGroup.add(wing);
      });
    } else if (archetype === 1) {
      // Naked Streetfighter: muscular sculpted tank is bodyMesh + streetfighter LED cowl
      bodyMesh = tank;
      const mask = new THREE.Mesh(nakedMaskGeo, paintMat);
      mask.position.set(0, 0.92, 0.68);
      mask.rotation.x = 0.22;
      leanGroup.add(mask);
    } else {
      // Adventure / Touring: half fairing + front beak + aluminum top-case
      bodyMesh = new THREE.Mesh(motoFairingGeo, paintMat);
      bodyMesh.scale.set(1.06, 1.02, 0.92);
      leanGroup.add(bodyMesh);

      const beak = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.34), paintMat);
      beak.position.set(0, 0.79, 0.98);
      beak.rotation.x = 0.18;
      leanGroup.add(beak);

      const topCase = new THREE.Mesh(motoTopCaseGeo, alloyMat);
      topCase.position.set(0, 1.12, -0.78);
      leanGroup.add(topCase);
    }

    const belly = new THREE.Mesh(motoBellyGeo, carbonMat);
    leanGroup.add(belly);

    const tail = new THREE.Mesh(motoTailGeo, paintMat);
    leanGroup.add(tail);

    // 5. Curved Tube Exhaust Headers + Hexagonal Carbon Muffler + Titanium Tip
    const header = new THREE.Mesh(exhaustHeaderGeo, titaniumExhaustMat);
    leanGroup.add(header);
    const muffler = new THREE.Mesh(mufflerGeo, carbonMat);
    muffler.position.set(0.22, 0.62, -0.76);
    muffler.rotation.set(-0.34, 0.08, 0);
    leanGroup.add(muffler);
    const mTip = new THREE.Mesh(mufflerTipGeo, titaniumExhaustMat);
    mTip.position.set(0.23, 0.64, -0.8);
    mTip.rotation.set(-0.34, 0.08, 0);
    leanGroup.add(mTip);

    // 6. Inverted Gold USD Forks + Brembo Calipers + Clip-On Bars + Grips + Mirrors + Curved Windscreen
    [-0.105, 0.105].forEach((fx) => {
      const forkUp = new THREE.Mesh(motoForkUpperGeo, goldForkMat);
      forkUp.position.set(fx, 0.85, 0.56);
      forkUp.rotation.x = -0.42;
      leanGroup.add(forkUp);

      const forkLow = new THREE.Mesh(motoForkLowerGeo, chromeMat);
      forkLow.position.set(fx, 0.54, 0.69);
      forkLow.rotation.x = -0.42;
      leanGroup.add(forkLow);

      const cal = new THREE.Mesh(motoCaliperGeo, caliperMat);
      cal.position.set(fx > 0 ? 0.068 : -0.068, 0.4, 0.72);
      leanGroup.add(cal);
    });

    const bar = new THREE.Mesh(motoBarGeo, darkTrimMat);
    bar.position.set(0, 1.03, 0.45);
    leanGroup.add(bar);
    [-0.29, 0.29].forEach((gx) => {
      const grip = new THREE.Mesh(motoGripGeo, motoSeatMat);
      grip.position.set(gx, 1.03, 0.45);
      leanGroup.add(grip);

      const mArm = new THREE.Mesh(motoMirrorArmGeo, darkTrimMat);
      mArm.position.set(gx * 0.96, 1.12, 0.54);
      mArm.rotation.z = gx > 0 ? -0.35 : 0.35;
      leanGroup.add(mArm);

      const mPod = new THREE.Mesh(motoMirrorPodGeo, carbonMat);
      mPod.position.set(gx * 1.12, 1.18, 0.54);
      leanGroup.add(mPod);
    });

    const screen = new THREE.Mesh(screenArcGeo, smokedGlassMat);
    screen.position.set(0, archetype === 2 ? 1.24 : 1.11, 0.64);
    screen.rotation.x = archetype === 2 ? -0.38 : -0.62;
    if (archetype === 2) screen.scale.set(1.1, 1.45, 1.0);
    leanGroup.add(screen);

    // 7. Twin Projector LED Headlights + DRL + Integrated LED Taillight & Plate
    const frontBumper = new THREE.Mesh(motoDrlStripGeo, hlMat);
    frontBumper.position.set(0, 0.95, 0.98);
    leanGroup.add(frontBumper);
    [-0.085, 0.085].forEach((hx) => {
      const eye = new THREE.Mesh(motoHlEyeGeo, hlMat);
      eye.position.set(hx, 0.89, 0.95);
      leanGroup.add(eye);
    });

    const rearBumper = new THREE.Mesh(motoTlGeo, brakeMat);
    rearBumper.position.set(0, 0.95, -0.92);
    leanGroup.add(rearBumper);

    const plate = new THREE.Mesh(motoPlateGeo, chromeMat);
    plate.position.set(0, 0.72, -0.96);
    plate.rotation.x = 0.42;
    leanGroup.add(plate);

    // 8. Articulated PBR Armored Rider with Aero Speed Hump & Iridium Visor Helmet
    const riderGroup = new THREE.Group();
    const leanFwd = archetype === 2 ? 0.24 : 0.48;
    riderGroup.position.set(0, 0.88, -0.22);
    leanGroup.add(riderGroup);

    const torso = new THREE.Mesh(riderTorsoGeo, jacketMat);
    torso.position.set(0, 0.24, 0.12);
    torso.rotation.x = leanFwd;
    riderGroup.add(torso);

    if (archetype === 0) {
      const hump = new THREE.Mesh(riderHumpGeo, accentStripeMat);
      hump.position.set(0, 0.34, -0.02);
      hump.rotation.x = leanFwd;
      riderGroup.add(hump);
    }

    const helmet = new THREE.Mesh(helmetShellGeo, paintMat);
    helmet.position.set(0, 0.56, archetype === 2 ? 0.21 : 0.32);
    riderGroup.add(helmet);

    const hSpoiler = new THREE.Mesh(helmetSpoilerGeo, carbonMat);
    hSpoiler.position.set(0, 0.65, (archetype === 2 ? 0.21 : 0.32) - 0.12);
    hSpoiler.rotation.x = -0.28;
    riderGroup.add(hSpoiler);

    const chin = new THREE.Mesh(helmetChinGeo, darkTrimMat);
    chin.position.set(0, 0.48, (archetype === 2 ? 0.21 : 0.32) + 0.11);
    riderGroup.add(chin);

    const visor = new THREE.Mesh(helmetVisorGeo, iridiumVisorMat);
    visor.position.set(0, 0.55, (archetype === 2 ? 0.21 : 0.32) + 0.01);
    riderGroup.add(visor);

    [-1, 1].forEach((side) => {
      const shPad = new THREE.Mesh(riderShoulderGeo, accentStripeMat);
      shPad.position.set(side * 0.22, 0.42, archetype === 2 ? 0.15 : 0.22);
      riderGroup.add(shPad);

      const thigh = new THREE.Mesh(riderThighGeo, riderPantsMat);
      thigh.position.set(side * 0.19, -0.02, 0.08);
      thigh.rotation.x = 0.96;
      thigh.rotation.z = side * -0.14;
      riderGroup.add(thigh);

      const shin = new THREE.Mesh(riderShinGeo, riderPantsMat);
      shin.position.set(side * 0.21, -0.24, 0.04);
      shin.rotation.x = -0.35;
      riderGroup.add(shin);

      const kSlider = new THREE.Mesh(riderKneeSliderGeo, accentStripeMat);
      kSlider.position.set(side * 0.24, -0.11, 0.21);
      riderGroup.add(kSlider);

      const boot = new THREE.Mesh(riderBootGeo, riderBootMat);
      boot.position.set(side * 0.21, -0.39, 0.04);
      riderGroup.add(boot);

      const uArm = new THREE.Mesh(riderUpperArmGeo, jacketMat);
      uArm.position.set(side * 0.24, 0.31, 0.29);
      uArm.rotation.x = 1.05;
      uArm.rotation.z = side * 0.18;
      riderGroup.add(uArm);

      const fArm = new THREE.Mesh(riderForearmGeo, jacketMat);
      fArm.position.set(side * 0.28, 0.2, 0.51);
      fArm.rotation.x = 1.32;
      riderGroup.add(fArm);

      const glove = new THREE.Mesh(riderGloveGeo, riderBootMat);
      glove.position.set(side * 0.29, 0.14, 0.66);
      riderGroup.add(glove);
    });

    return {
      root,
      bodyMesh,
      paintMat,
      frontBumper,
      rearBumper,
      brakeMat,
      leanGroup,
      spinWheels: [frontWheel, rearWheel],
      halfLen: 1.25,
      halfWid: 0.48,
    };
  };

  const buildSemiTruck = (variantIdx: number): BuiltTrafficActor => {
    const root = new THREE.Group();
    const isTanker = variantIdx % 2 === 1;
    const cabColor = truckCabColors[variantIdx % truckCabColors.length];
    const paintMat = trackM(
      isMobile
        ? new THREE.MeshStandardMaterial({ color: cabColor, roughness: 0.26, metalness: 0.58 })
        : new THREE.MeshPhysicalMaterial({ color: cabColor, roughness: 0.22, metalness: 0.64, clearcoat: 0.92 })
    );
    const brakeMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xff2222,
        emissiveIntensity: 0.45,
        roughness: 0.32,
      })
    );

    const chassis = new THREE.Mesh(truckChassisGeo, chassisMat);
    chassis.position.set(0, 0.88, -0.5);
    root.add(chassis);

    const cabZ = 4.45;
    const bodyMesh = new THREE.Mesh(truckCabGeo, paintMat);
    bodyMesh.position.set(0, 2.02, cabZ);
    root.add(bodyMesh);

    const roof = new THREE.Mesh(truckAeroRoofGeo, paintMat);
    roof.position.set(0, 3.45, cabZ - 0.35);
    roof.rotation.x = 0.18;
    root.add(roof);

    const ws = new THREE.Mesh(truckWindshieldGeo, smokedGlassMat);
    ws.position.set(0, 2.48, cabZ + 1.31);
    root.add(ws);

    const grille = new THREE.Mesh(truckGrilleGeo, darkTrimMat);
    grille.position.set(0, 1.48, cabZ + 1.32);
    root.add(grille);

    const frontBumper = new THREE.Mesh(truckBumperGeo, darkTrimMat);
    frontBumper.position.set(0, 0.72, cabZ + 1.34);
    root.add(frontBumper);

    [-0.86, 0.86].forEach((sx) => {
      const hl = new THREE.Mesh(truckHlGeo, hlMat);
      hl.position.set(sx, 0.88, cabZ + 1.36);
      root.add(hl);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.2), darkTrimMat);
      mirror.position.set(sx * 1.48, 2.45, cabZ + 0.9);
      root.add(mirror);

      const fuel = new THREE.Mesh(truckFuelTankGeo, chromeMat);
      fuel.position.set(sx * 1.12, 0.85, cabZ - 1.55);
      root.add(fuel);
    });
    const stack = new THREE.Mesh(truckStackGeo, chromeMat);
    stack.position.set(-1.12, 2.65, cabZ - 1.45);
    root.add(stack);

    const trZ = -1.75;
    if (isTanker) {
      const tank = new THREE.Mesh(tankerBodyGeo, chromeMat);
      tank.position.set(0, 2.38, trZ);
      root.add(tank);
      const capF = new THREE.Mesh(tankerCapGeo, chromeMat);
      capF.rotation.x = Math.PI * 0.5;
      capF.position.set(0, 2.38, trZ + 4.7);
      root.add(capF);
      const capR = new THREE.Mesh(tankerCapGeo, chromeMat);
      capR.rotation.x = -Math.PI * 0.5;
      capR.position.set(0, 2.38, trZ - 4.7);
      root.add(capR);
    } else {
      const box = new THREE.Mesh(boxTrailerGeo, boxTrailerMat);
      box.position.set(0, 2.58, trZ);
      root.add(box);
      const roofPlate = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.1, 9.7), trailerTopMat);
      roofPlate.position.set(0, 4.02, trZ);
      root.add(roofPlate);
    }

    const rearBumper = new THREE.Mesh(truckBumperGeo, darkTrimMat);
    rearBumper.position.set(0, 0.72, trZ - 4.92);
    root.add(rearBumper);
    [-0.82, 0.82].forEach((tx) => {
      const tl = new THREE.Mesh(truckTlGeo, brakeMat);
      tl.position.set(tx, 0.78, trZ - 5.04);
      root.add(tl);
    });

    const spinWheels: THREE.Object3D[] = [];
    const axleZ = [cabZ + 0.85, cabZ - 1.35, trZ - 2.2, trZ - 3.35, trZ - 4.5];
    for (const az of axleZ) {
      [-1.12, 1.12].forEach((wx) => {
        const w = makeTruckWheel(truckTireGeo, truckRimGeo);
        w.position.set(wx, 0.5, az);
        root.add(w);
        spinWheels.push(w);
      });
    }

    return {
      root,
      bodyMesh,
      paintMat,
      frontBumper,
      rearBumper,
      brakeMat,
      spinWheels,
      halfLen: 6.45,
      halfWid: 1.24,
    };
  };

  const dispose = (): void => {
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  };

  return { buildMotorcycle, buildSemiTruck, dispose };
}

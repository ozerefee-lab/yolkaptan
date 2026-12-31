import * as THREE from 'three';

export type NeighborhoodShopKind = 'kasap' | 'nalbur' | 'firin' | 'berber' | 'manav' | 'eczane';

export interface MosquePlacementInfo {
  cityId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface HouseDoorInfo {
  cityId: string;
  x: number;
  y: number;
  z: number;
}

export interface BazaarRowSpec {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  shopCount: number;
  faceHeading: number;
}

export interface SkinnedCitizenActor {
  root: THREE.Group;
  skinned: THREE.SkinnedMesh;
  bones: {
    hips: THREE.Bone;
    spine: THREE.Bone;
    head: THREE.Bone;
    leftArm: THREE.Bone;
    rightArm: THREE.Bone;
    leftLeg: THREE.Bone;
    rightLeg: THREE.Bone;
  };
  mode: 'shopkeeper' | 'stroller' | 'worshipper';
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  heading: number;
  dirX: number;
  dirZ: number;
  span: number;
  speed: number;
  phase: number;
  mosque?: MosquePlacementInfo;
  mosqueSide?: number;
  homeX?: number;
  homeY?: number;
  homeZ?: number;
  curX?: number;
  curZ?: number;
  approachX?: number;
  approachZ?: number;
  walkSpeedMs?: number;
  staggerSec?: number;
  worshipState?: 'waiting_home' | 'walking_to_mosque' | 'courtyard_enter' | 'inside_mosque';
  courtyardT?: number;
  lastWaveId?: number;
}

export interface NeighborhoodBazaarToolkit {
  buildBazaarRow: (opts: {
    x: number;
    y: number;
    z: number;
    faceHeading: number;
    cityIndex: number;
    minFloorY: number;
  }) => THREE.Group;
  spawnBazaarCitizens: (
    scene: THREE.Scene,
    x: number,
    y: number,
    z: number,
    faceHeading: number,
    cityIndex: number
  ) => void;
  spawnMosqueWorshippers: (
    scene: THREE.Scene,
    mosque: MosquePlacementInfo,
    index: number,
    houseDoors?: HouseDoorInfo[]
  ) => void;
  update: (
    elapsedSec: number,
    dt: number,
    playerX: number,
    playerZ: number,
    prayerActive: boolean,
    gatheringWaveId: number,
    waveElapsedSec: number,
    sampleGroundY?: (x: number, z: number) => number
  ) => void;
  emissiveMaterials: THREE.MeshStandardMaterial[];
  dynamicObjects: Set<THREE.Object3D>;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createTilePBR(
  maxAniso: number,
  baseHex: string,
  groutHex: string,
  cols = 8,
  rows = 8
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCan, cCtx] = makeCanvas(size, size);
  const [nCan, nCtx] = makeCanvas(size, size);
  const [rCan, rCtx] = makeCanvas(size, size);
  const [aCan, aCtx] = makeCanvas(size, size);

  const baseCol = new THREE.Color(baseHex);
  const groutCol = new THREE.Color(groutHex);
  const hBuf = new Float32Array(size * size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aImg = aCtx.createImageData(size, size);

  const cw = size / cols;
  const ch = size / rows;
  for (let y = 0; y < size; y++) {
    const ry = Math.floor(y / ch);
    const ly = y - ry * ch;
    for (let x = 0; x < size; x++) {
      const rx = Math.floor(x / cw);
      const lx = x - rx * cw;
      const edge = Math.min(lx, cw - lx, ly, ch - ly);
      const tileMask = Math.min(1, edge / 2.2);
      const jitter = ((Math.sin(rx * 19.3 + ry * 47.7) * 43758.5453) % 1) * 0.04;
      const h = 0.25 + tileMask * (0.7 + jitter);
      hBuf[y * size + x] = h;

      const col = groutCol.clone().lerp(baseCol, tileMask);
      const micro = (Math.sin(x * 0.35 + y * 0.29) * 0.5 + 0.5) * 0.04;
      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, Math.round((col.r + micro + jitter * 0.4) * 255));
      cImg.data[idx + 1] = Math.min(255, Math.round((col.g + micro + jitter * 0.4) * 255));
      cImg.data[idx + 2] = Math.min(255, Math.round((col.b + micro + jitter * 0.4) * 255));
      cImg.data[idx + 3] = 255;

      const rough = Math.round((0.88 - tileMask * 0.62) * 255);
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;

      const ao = Math.round((0.55 + tileMask * 0.45) * 255);
      aImg.data[idx] = ao;
      aImg.data[idx + 1] = ao;
      aImg.data[idx + 2] = ao;
      aImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const nImg = nCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = hBuf[y * size + ((x - 1 + size) % size)];
      const hR = hBuf[y * size + ((x + 1) % size)];
      const hD = hBuf[((y - 1 + size) % size) * size + x];
      const hU = hBuf[((y + 1) % size) * size + x];
      const nx = (hL - hR) * 2.6;
      const ny = (hD - hU) * 2.6;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(cCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAniso;

  const normalMap = new THREE.CanvasTexture(nCan);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(2, 2);
  normalMap.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAniso;

  const aoMap = new THREE.CanvasTexture(aCan);
  aoMap.channel = 0;
  aoMap.wrapS = aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.repeat.set(2, 2);
  aoMap.anisotropy = maxAniso;

  return { map, normalMap, roughnessMap, aoMap };
}

function createBrickPBR(maxAniso: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCan, cCtx] = makeCanvas(size, size);
  const [nCan, nCtx] = makeCanvas(size, size);
  const [rCan, rCtx] = makeCanvas(size, size);
  const [aCan, aCtx] = makeCanvas(size, size);

  const hBuf = new Float32Array(size * size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aImg = aCtx.createImageData(size, size);
  const rows = 10;
  const cols = 5;
  const rh = size / rows;
  const cw = size / cols;

  for (let y = 0; y < size; y++) {
    const ry = Math.floor(y / rh);
    const ly = y - ry * rh;
    const shift = (ry % 2) * (cw * 0.5);
    for (let x = 0; x < size; x++) {
      const sx = (x + shift) % size;
      const rx = Math.floor(sx / cw);
      const lx = sx - rx * cw;
      const edge = Math.min(lx, cw - lx, ly, rh - ly);
      const brick = Math.min(1, edge / 2.4);
      const hash = Math.abs(Math.sin(ry * 23.1 + rx * 61.7) * 43758.54) % 1;
      const grain = Math.sin(x * 0.7) * Math.cos(y * 0.6) * 0.05;
      hBuf[y * size + x] = 0.28 + brick * (0.64 + grain);

      const idx = (y * size + x) * 4;
      const rCol = 158 + hash * 42 + grain * 24;
      const gCol = 74 + hash * 22 + grain * 14;
      const bCol = 48 + hash * 16;
      cImg.data[idx] = Math.round(192 * (1 - brick) + rCol * brick);
      cImg.data[idx + 1] = Math.round(182 * (1 - brick) + gCol * brick);
      cImg.data[idx + 2] = Math.round(166 * (1 - brick) + bCol * brick);
      cImg.data[idx + 3] = 255;

      const rough = Math.round((0.94 - brick * 0.14) * 255);
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;

      const ao = Math.round((0.52 + brick * 0.48) * 255);
      aImg.data[idx] = ao;
      aImg.data[idx + 1] = ao;
      aImg.data[idx + 2] = ao;
      aImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const nImg = nCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = hBuf[y * size + ((x - 1 + size) % size)];
      const hR = hBuf[y * size + ((x + 1) % size)];
      const hD = hBuf[((y - 1 + size) % size) * size + x];
      const hU = hBuf[((y + 1) % size) * size + x];
      const nx = (hL - hR) * 2.5;
      const ny = (hD - hU) * 2.5;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(cCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAniso;

  const normalMap = new THREE.CanvasTexture(nCan);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(2, 2);
  normalMap.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAniso;

  const aoMap = new THREE.CanvasTexture(aCan);
  aoMap.channel = 0;
  aoMap.wrapS = aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.repeat.set(2, 2);
  aoMap.anisotropy = maxAniso;

  return { map, normalMap, roughnessMap, aoMap };
}

function createAwningStripeTexture(
  colA: string,
  colB: string,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  const stripes = 8;
  const sw = c.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colA : colB;
    ctx.fillRect(i * sw, 0, sw + 1, c.height);
  }
  // Subtle cloth weave shading & scalloped hem border
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, 'rgba(0,0,0,0.2)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBarberPoleTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 256);
  ctx.lineWidth = 22;
  for (let y = -256; y < 512; y += 84) {
    ctx.strokeStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y + 128);
    ctx.stroke();

    ctx.strokeStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(0, y + 42);
    ctx.lineTo(128, y + 170);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createShopSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  textHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, '#0b1220');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 7;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = accentHex;
  ctx.fillRect(14, 14, 14, 100);
  ctx.fillRect(484, 14, 14, 100);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px "Chakra Petch", sans-serif';
  ctx.fillText(title, 256, 48);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(subtitle, 256, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds a true Three.js THREE.SkinnedMesh + THREE.Skeleton articulated citizen actor
 * (bones: 0=hips, 1=spine, 2=head, 3=leftArm, 4=rightArm, 5=leftLeg, 6=rightLeg)
 * so every neighborhood shopkeeper, shopper, and mosque worshipper animates smoothly via GPU skinning.
 */
function buildSkinnedCitizenGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  const appendPart = (
    geo: THREE.BufferGeometry,
    tx: number,
    ty: number,
    tz: number,
    colHex: number,
    boneIdx: number
  ) => {
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const normAttr = geo.attributes.normal as THREE.BufferAttribute;
    const idxAttr = geo.index;
    const baseVertex = positions.length / 3;
    const c = new THREE.Color(colHex);

    for (let i = 0; i < posAttr.count; i++) {
      positions.push(posAttr.getX(i) + tx, posAttr.getY(i) + ty, posAttr.getZ(i) + tz);
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      colors.push(c.r, c.g, c.b);
      skinIndices.push(boneIdx, 0, 0, 0);
      skinWeights.push(1, 0, 0, 0);
    }

    if (idxAttr) {
      for (let i = 0; i < idxAttr.count; i++) {
        indices.push(baseVertex + idxAttr.getX(i));
      }
    }
    geo.dispose();
  };

  // Bone 0 = hips (root pelvic block)
  appendPart(new THREE.CylinderGeometry(0.19, 0.18, 0.18, 8), 0, 0.84, 0, 0x1e293b, 0);
  // Bone 1 = spine (sculpted torso + apron/collar accent)
  appendPart(new THREE.CylinderGeometry(0.22, 0.19, 0.54, 10), 0, 1.18, 0, 0xffffff, 1);
  // Bone 2 = head + hair cap
  appendPart(new THREE.SphereGeometry(0.16, 10, 8), 0, 1.62, 0.01, 0xe0ac84, 2);
  appendPart(new THREE.SphereGeometry(0.168, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, 1.65, 0, 0x26211e, 2);
  // Bone 3 = leftArm, Bone 4 = rightArm
  appendPart(new THREE.CylinderGeometry(0.068, 0.056, 0.54, 8), -0.29, 1.15, 0, 0xffffff, 3);
  appendPart(new THREE.SphereGeometry(0.056, 6, 6), -0.29, 0.86, 0, 0xe0ac84, 3);
  appendPart(new THREE.CylinderGeometry(0.068, 0.056, 0.54, 8), 0.29, 1.15, 0, 0xffffff, 4);
  appendPart(new THREE.SphereGeometry(0.056, 6, 6), 0.29, 0.86, 0, 0xe0ac84, 4);
  // Bone 5 = leftLeg, Bone 6 = rightLeg + shoes
  appendPart(new THREE.CylinderGeometry(0.088, 0.072, 0.72, 8), -0.11, 0.44, 0, 0x334155, 5);
  appendPart(new THREE.BoxGeometry(0.14, 0.1, 0.24), -0.11, 0.05, 0.04, 0x111827, 5);
  appendPart(new THREE.CylinderGeometry(0.088, 0.072, 0.72, 8), 0.11, 0.44, 0, 0x334155, 6);
  appendPart(new THREE.BoxGeometry(0.14, 0.1, 0.24), 0.11, 0.05, 0.04, 0x111827, 6);

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  out.setIndex(indices);
  return out;
}

export function createNeighborhoodBazaarToolkit(
  maxAniso: number,
  isMobile: boolean
): NeighborhoodBazaarToolkit {
  const disposablesTex: THREE.Texture[] = [];
  const disposablesMat: THREE.Material[] = [];
  const disposablesGeo: THREE.BufferGeometry[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];
  const barberPoles: THREE.Mesh[] = [];
  const dynamicObjects = new Set<THREE.Object3D>();
  const citizens: SkinnedCitizenActor[] = [];

  const trackT = <T extends THREE.Texture>(t: T): T => {
    disposablesTex.push(t);
    return t;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposablesMat.push(m);
    return m;
  };
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposablesGeo.push(g);
    return g;
  };

  // Shared PBR material sets
  const cobblePBR = createTilePBR(maxAniso, '#8a857c', '#4b4640', 6, 6);
  const kasapTilePBR = createTilePBR(maxAniso, '#f1f5f9', '#cbd5e1', 8, 8);
  const eczaneTilePBR = createTilePBR(maxAniso, '#ecfdf5', '#a7f3d0', 6, 6);
  const brickPBR = createBrickPBR(maxAniso);
  [cobblePBR, kasapTilePBR, eczaneTilePBR, brickPBR].forEach((p) => {
    trackT(p.map);
    trackT(p.normalMap);
    trackT(p.roughnessMap);
    trackT(p.aoMap);
  });

  const pavementMat = trackM(
    new THREE.MeshStandardMaterial({
      map: cobblePBR.map,
      normalMap: cobblePBR.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: cobblePBR.roughnessMap,
      aoMap: cobblePBR.aoMap,
      aoMapIntensity: 0.9,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  const kasapWallMat = trackM(
    new THREE.MeshStandardMaterial({
      map: kasapTilePBR.map,
      normalMap: kasapTilePBR.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: kasapTilePBR.roughnessMap,
      aoMap: kasapTilePBR.aoMap,
      roughness: 0.45,
      metalness: 0.06,
    })
  );
  const eczaneWallMat = trackM(
    new THREE.MeshStandardMaterial({
      map: eczaneTilePBR.map,
      normalMap: eczaneTilePBR.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: eczaneTilePBR.roughnessMap,
      aoMap: eczaneTilePBR.aoMap,
      roughness: 0.35,
      metalness: 0.08,
    })
  );
  const brickMat = trackM(
    new THREE.MeshStandardMaterial({
      map: brickPBR.map,
      normalMap: brickPBR.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: brickPBR.roughnessMap,
      aoMap: brickPBR.aoMap,
      roughness: 0.9,
      metalness: 0.03,
    })
  );
  const creamPlasterMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xf6eedf, roughness: 0.82, metalness: 0.02 })
  );
  const slateRoofMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.32 })
  );
  const terracottaRoofMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x9b3e26, roughness: 0.82, metalness: 0.04 })
  );
  const woodMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.78, metalness: 0.04 })
  );
  const butcherBlockMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xd7a872, roughness: 0.62, metalness: 0.04 })
  );
  const chromeMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 })
  );
  const darkSteelMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 })
  );
  const brassMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.24, metalness: 0.88 })
  );
  const vitrinGlassMat = trackM(
    isMobile
      ? new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          roughness: 0.08,
          metalness: 0.15,
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xe0f2fe,
          roughness: 0.05,
          metalness: 0.08,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.3,
          depthWrite: false,
        })
  );

  // Emissive storefront accents
  const warmGlowMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    })
  );
  const ovenGlowMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xea580c,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    })
  );
  const pharmacyCrossMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.25,
      roughness: 0.22,
    })
  );
  emissiveMaterials.push(warmGlowMat, ovenGlowMat, pharmacyCrossMat);

  // Awning PBR fabric materials per shop type
  const awningTexMap: Record<NeighborhoodShopKind, THREE.MeshStandardMaterial> = {
    kasap: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createAwningStripeTexture('#b91c1c', '#f8fafc', maxAniso)),
        roughness: 0.85,
      })
    ),
    nalbur: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createAwningStripeTexture('#1d4ed8', '#f59e0b', maxAniso)),
        roughness: 0.85,
      })
    ),
    firin: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createAwningStripeTexture('#92400e', '#fef3c7', maxAniso)),
        roughness: 0.85,
      })
    ),
    berber: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createAwningStripeTexture('#1e3a8a', '#dc2626', maxAniso)),
        roughness: 0.85,
      })
    ),
    manav: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createAwningStripeTexture('#15803d', '#fef9c3', maxAniso)),
        roughness: 0.85,
      })
    ),
    eczane: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createAwningStripeTexture('#059669', '#ffffff', maxAniso)),
        roughness: 0.78,
      })
    ),
  };

  const signMatMap: Record<NeighborhoodShopKind, THREE.MeshStandardMaterial> = {
    kasap: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createShopSignTexture('KASAP', 'TAZE ET · SUCUK · KÖFTE', '#7f1d1d', '#fca5a5', '#ffffff', maxAniso)),
        emissive: 0x3b0d0d,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      })
    ),
    nalbur: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createShopSignTexture('NALBUR', 'HIRDAVAT · BOYA · TESİSAT', '#1e3a8a', '#facc15', '#ffffff', maxAniso)),
        emissive: 0x0f1f4d,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      })
    ),
    firin: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createShopSignTexture('TAŞ FIRIN', 'SICAK EKMEK · SİMİT · PİDE', '#78350f', '#fde68a', '#fffbeb', maxAniso)),
        emissive: 0x422006,
        emissiveIntensity: 0.5,
        roughness: 0.35,
      })
    ),
    berber: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createShopSignTexture('BERBER', 'SAÇ · SAKAL · DAMAT TIRAŞI', '#0f172a', '#38bdf8', '#f8fafc', maxAniso)),
        emissive: 0x0f172a,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      })
    ),
    manav: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createShopSignTexture('MANAV', 'TAZE SEBZE · BAHÇE MEYVESİ', '#14532d', '#fde047', '#ffffff', maxAniso)),
        emissive: 0x0b331b,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      })
    ),
    eczane: trackM(
      new THREE.MeshStandardMaterial({
        map: trackT(createShopSignTexture('ECZANE', 'NÖBETÇİ SAĞLIK & İLAÇ', '#065f46', '#6ee7b7', '#ffffff', maxAniso)),
        emissive: 0x044e3b,
        emissiveIntensity: 0.55,
        roughness: 0.32,
      })
    ),
  };
  Object.values(signMatMap).forEach((m) => emissiveMaterials.push(m));

  const barberPoleMat = trackM(
    new THREE.MeshStandardMaterial({
      map: trackT(createBarberPoleTexture(maxAniso)),
      roughness: 0.22,
      metalness: 0.12,
    })
  );

  // Blender-quality shared sculpted ExtrudeGeometry / LatheGeometry / TorusGeometry props
  const archFrameShape = new THREE.Shape();
  archFrameShape.moveTo(-2.7, 0);
  archFrameShape.lineTo(-2.7, 2.55);
  archFrameShape.lineTo(2.7, 2.55);
  archFrameShape.lineTo(2.7, 0);
  archFrameShape.lineTo(2.25, 0);
  archFrameShape.lineTo(2.25, 2.15);
  archFrameShape.lineTo(-2.25, 2.15);
  archFrameShape.lineTo(-2.25, 0);
  archFrameShape.closePath();
  const storefrontArchGeo = trackG(
    new THREE.ExtrudeGeometry(archFrameShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelSize: 0.06,
      bevelThickness: 0.06,
      bevelSegments: 2,
    })
  );
  storefrontArchGeo.center();

  const ovenDomePoints = [
    new THREE.Vector2(0.02, 1.55),
    new THREE.Vector2(0.45, 1.48),
    new THREE.Vector2(0.95, 1.25),
    new THREE.Vector2(1.22, 0.72),
    new THREE.Vector2(1.25, 0.0),
  ];
  const ovenDomeGeo = trackG(new THREE.LatheGeometry(ovenDomePoints, 14));
  const simitGeo = trackG(new THREE.TorusGeometry(0.11, 0.032, 6, 12));
  const loafGeo = trackG(new THREE.SphereGeometry(0.18, 8, 6));
  const meatCutGeo = trackG(new THREE.CylinderGeometry(0.13, 0.19, 0.56, 8));
  const sucukGeo = trackG(new THREE.TorusGeometry(0.12, 0.038, 6, 10, Math.PI * 1.45));
  const bucketGeo = trackG(new THREE.CylinderGeometry(0.19, 0.16, 0.36, 10));
  const fruitGeo = trackG(new THREE.SphereGeometry(0.1, 8, 6));

  const meatMat = trackM(new THREE.MeshStandardMaterial({ color: 0xa92229, roughness: 0.42, metalness: 0.05 }));
  const sucukMat = trackM(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.38 }));
  const simitMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 }));
  const loafMat = trackM(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 }));
  const bucketColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x10b981, 0xf97316].map((col) =>
    trackM(new THREE.MeshStandardMaterial({ color: col, roughness: 0.34, metalness: 0.25 }))
  );
  const produceColors = [0xdc2626, 0xf97316, 0xfacc15, 0x16a34a].map((col) =>
    trackM(new THREE.MeshStandardMaterial({ color: col, roughness: 0.48 }))
  );

  // Shared SkinnedMesh citizen geometry & material
  const citizenGeo = trackG(buildSkinnedCitizenGeometry());
  const citizenBaseMat = trackM(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const createCitizen = (
    shirtHex: number,
    pantsHex: number,
    opts: {
      mode: 'shopkeeper' | 'stroller' | 'worshipper';
      anchorX: number;
      anchorY: number;
      anchorZ: number;
      heading: number;
      dirX?: number;
      dirZ?: number;
      span?: number;
      speed?: number;
      phase: number;
      mosque?: MosquePlacementInfo;
      mosqueSide?: number;
      homeX?: number;
      homeY?: number;
      homeZ?: number;
      approachX?: number;
      approachZ?: number;
      walkSpeedMs?: number;
      staggerSec?: number;
    }
  ): SkinnedCitizenActor => {
    const root = new THREE.Group();
    root.position.set(opts.anchorX, opts.anchorY, opts.anchorZ);
    root.rotation.y = opts.heading;

    // Clone geometry color attribute cleanly or share material tint
    const geo = citizenGeo.clone();
    disposablesGeo.push(geo);
    const colAttr = geo.attributes.color as THREE.BufferAttribute;
    const skinIdxAttr = geo.attributes.skinIndex as THREE.BufferAttribute;
    const shirtCol = new THREE.Color(shirtHex);
    const pantsCol = new THREE.Color(pantsHex);
    for (let i = 0; i < colAttr.count; i++) {
      const bIdx = skinIdxAttr.getX(i);
      if (bIdx === 1 || bIdx === 3 || bIdx === 4) {
        // Keep hands skin color (y < 0.94 in torso local)
        const py = (geo.attributes.position as THREE.BufferAttribute).getY(i);
        if ((bIdx === 3 || bIdx === 4) && py < 0.94) continue;
        colAttr.setXYZ(i, shirtCol.r, shirtCol.g, shirtCol.b);
      } else if (bIdx === 0 || bIdx === 5 || bIdx === 6) {
        const py = (geo.attributes.position as THREE.BufferAttribute).getY(i);
        if ((bIdx === 5 || bIdx === 6) && py < 0.12) continue;
        colAttr.setXYZ(i, pantsCol.r, pantsCol.g, pantsCol.b);
      }
    }
    colAttr.needsUpdate = true;

    const hips = new THREE.Bone();
    hips.position.set(0, 0.84, 0);
    const spine = new THREE.Bone();
    spine.position.set(0, 0.24, 0);
    const head = new THREE.Bone();
    head.position.set(0, 0.54, 0);
    const leftArm = new THREE.Bone();
    leftArm.position.set(-0.29, 0.34, 0);
    const rightArm = new THREE.Bone();
    rightArm.position.set(0.29, 0.34, 0);
    const leftLeg = new THREE.Bone();
    leftLeg.position.set(-0.11, -0.02, 0);
    const rightLeg = new THREE.Bone();
    rightLeg.position.set(0.11, -0.02, 0);

    hips.add(spine, leftLeg, rightLeg);
    spine.add(head, leftArm, rightArm);

    const boneList = [hips, spine, head, leftArm, rightArm, leftLeg, rightLeg];
    const skeleton = new THREE.Skeleton(boneList);

    const skinned = new THREE.SkinnedMesh(geo, citizenBaseMat);
    skinned.add(hips);
    skinned.bind(skeleton);
    skinned.frustumCulled = false;

    // Grounded contact shadow disc
    const aoDisc = new THREE.Mesh(
      trackG(new THREE.CircleGeometry(0.38, 12)),
      trackM(new THREE.MeshBasicMaterial({ color: 0x05080d, transparent: true, opacity: 0.44, depthWrite: false }))
    );
    aoDisc.rotation.x = -Math.PI / 2;
    aoDisc.position.y = 0.015;
    root.add(aoDisc, skinned);

    const actor: SkinnedCitizenActor = {
      root,
      skinned,
      bones: { hips, spine, head, leftArm, rightArm, leftLeg, rightLeg },
      mode: opts.mode,
      anchorX: opts.anchorX,
      anchorY: opts.anchorY,
      anchorZ: opts.anchorZ,
      heading: opts.heading,
      dirX: opts.dirX ?? 0,
      dirZ: opts.dirZ ?? 1,
      span: opts.span ?? 0,
      speed: opts.speed ?? 0,
      phase: opts.phase,
      mosque: opts.mosque,
      mosqueSide: opts.mosqueSide,
      homeX: opts.homeX,
      homeY: opts.homeY,
      homeZ: opts.homeZ,
      curX: opts.homeX ?? opts.anchorX,
      curZ: opts.homeZ ?? opts.anchorZ,
      approachX: opts.approachX,
      approachZ: opts.approachZ,
      walkSpeedMs: opts.walkSpeedMs,
      staggerSec: opts.staggerSec,
      worshipState: opts.mode === 'worshipper' ? 'waiting_home' : undefined,
      courtyardT: 0,
      lastWaveId: -1,
    };
    citizens.push(actor);
    return actor;
  };

  const SHOP_CYCLE: NeighborhoodShopKind[] = ['kasap', 'nalbur', 'firin', 'berber', 'manav', 'eczane'];

  const buildBazaarRow: NeighborhoodBazaarToolkit['buildBazaarRow'] = ({
    x,
    y,
    z,
    faceHeading,
    cityIndex,
    minFloorY,
  }) => {
    const rowG = new THREE.Group();
    rowG.position.set(x, y, z);
    rowG.rotation.y = faceHeading;

    // Grounded stone cobblestone sidewalk & foundation apron extending below lowest terrain corner
    const skirtDepth = Math.max(2.6, y - minFloorY + 2.4);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(31.5, skirtDepth, 13.8), pavementMat);
    apron.position.set(0, -skirtDepth * 0.5 + 0.16, 1.3);
    apron.receiveShadow = true;
    rowG.add(apron);

    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const kind = SHOP_CYCLE[(cityIndex * 2 + sIdx) % SHOP_CYCLE.length];
      const sx = -10.8 + sIdx * 7.2;
      const bH = kind === 'firin' || kind === 'eczane' ? 5.2 : 4.7;
      const shellMat =
        kind === 'firin'
          ? brickMat
          : kind === 'kasap'
          ? kasapWallMat
          : kind === 'eczane'
          ? eczaneWallMat
          : creamPlasterMat;

      // Hollow 3D shop shell with chamfered Blender-style extruded front portal
      const backW = new THREE.Mesh(new THREE.BoxGeometry(6.8, bH, 0.36), shellMat);
      backW.position.set(sx, bH * 0.5, -4.6);
      rowG.add(backW);

      [-3.22, 3.22].forEach((ox) => {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.36, bH, 6.4), shellMat);
        sw.position.set(sx + ox, bH * 0.5, -1.6);
        rowG.add(sw);
      });

      const upperFascia = new THREE.Mesh(new THREE.BoxGeometry(6.8, bH - 2.65, 0.42), shellMat);
      upperFascia.position.set(sx, 2.65 + (bH - 2.65) * 0.5, 1.54);
      rowG.add(upperFascia);

      const shopFloor = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.24, 6.2), pavementMat);
      shopFloor.position.set(sx, 0.12, -1.55);
      rowG.add(shopFloor);

      // Beveled extruded storefront arch frame
      const frame = new THREE.Mesh(storefrontArchGeo, kind === 'nalbur' ? darkSteelMat : woodMat);
      frame.position.set(sx, 1.48, 1.55);
      rowG.add(frame);

      // Interior warm ceiling lamp
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.22, 10), warmGlowMat);
      bulb.position.set(sx, 3.25, -1.1);
      rowG.add(bulb);

      // Distinct Blender-style 3D props inside & outside each trade shop!
      if (kind === 'kasap') {
        // Refrigerated glass vitrin + hanging meat & sucuk rail + butcher block
        const vitrinBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.92, 1.05), chromeMat);
        vitrinBase.position.set(sx, 0.62, -0.8);
        rowG.add(vitrinBase);
        const vitrinTop = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.58, 0.98), vitrinGlassMat);
        vitrinTop.position.set(sx, 1.38, -0.8);
        rowG.add(vitrinTop);
        const block = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.88, 0.85), butcherBlockMat);
        block.position.set(sx - 1.9, 0.62, -2.9);
        rowG.add(block);
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.4, 8), chromeMat);
        rail.rotation.z = Math.PI / 2;
        rail.position.set(sx, 2.35, -2.4);
        rowG.add(rail);
        for (let h = -1.6; h <= 1.6; h += 0.8) {
          const isSucuk = Math.round(h * 10) % 16 === 0;
          const cut = new THREE.Mesh(isSucuk ? sucukGeo : meatCutGeo, isSucuk ? sucukMat : meatMat);
          cut.position.set(sx + h, 1.96, -2.4);
          rowG.add(cut);
        }
      } else if (kind === 'nalbur') {
        // Stacked colorful paint buckets, pipe bundles, & steel shelving
        const rack = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.2, 0.72), darkSteelMat);
        rack.position.set(sx, 1.25, -3.5);
        rowG.add(rack);
        for (let bi = 0; bi < 5; bi++) {
          const b = new THREE.Mesh(bucketGeo, bucketColors[(bi + cityIndex) % bucketColors.length]);
          b.position.set(sx - 2.0 + (bi % 3) * 0.52, 0.34 + Math.floor(bi / 3) * 0.38, 2.25);
          rowG.add(b);
        }
        // Leaning aluminum ladder outside
        const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.55, 0.14), chromeMat);
        ladder.position.set(sx + 2.25, 1.35, 1.95);
        ladder.rotation.x = -0.18;
        rowG.add(ladder);
      } else if (kind === 'firin') {
        // Sculpted LatheGeometry Brick Dome Oven with glowing hearth + Bread & Simit Display Counter
        const ovenBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 2.5), brickMat);
        ovenBase.position.set(sx - 0.8, 0.72, -2.9);
        rowG.add(ovenBase);
        const ovenDome = new THREE.Mesh(ovenDomeGeo, brickMat);
        ovenDome.position.set(sx - 0.8, 1.28, -2.9);
        rowG.add(ovenDome);
        const hearth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.2), ovenGlowMat);
        hearth.position.set(sx - 0.8, 1.52, -1.72);
        rowG.add(hearth);
        const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.95, 0.88), woodMat);
        counter.position.set(sx, 0.62, -0.5);
        rowG.add(counter);
        for (let li = -1.4; li <= 1.4; li += 0.55) {
          const simit = new THREE.Mesh(simitGeo, simitMat);
          simit.rotation.x = Math.PI / 2;
          simit.position.set(sx + li, 1.16, -0.35);
          rowG.add(simit);
          const loaf = new THREE.Mesh(loafGeo, loafMat);
          loaf.scale.set(1.3, 0.7, 0.85);
          loaf.position.set(sx + li, 1.16, -0.72);
          rowG.add(loaf);
        }
      } else if (kind === 'berber') {
        // Rotating 3D Barber Pole outside + salon mirror + sculpted barber chairs
        const poleCapTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 10), chromeMat);
        poleCapTop.position.set(sx - 2.6, 2.28, 1.95);
        rowG.add(poleCapTop);
        const poleCapBot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 10), chromeMat);
        poleCapBot.position.set(sx - 2.6, 1.32, 1.95);
        rowG.add(poleCapBot);
        const poleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.82, 14), barberPoleMat);
        poleBody.position.set(sx - 2.6, 1.8, 1.95);
        rowG.add(poleBody);
        barberPoles.push(poleBody);
        dynamicObjects.add(poleBody);

        const mirror = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.65, 0.12), chromeMat);
        mirror.position.set(sx, 1.85, -4.35);
        rowG.add(mirror);
        [-1.3, 1.3].forEach((cxOff) => {
          const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.65, 10), darkSteelMat);
          seat.position.set(sx + cxOff, 0.56, -2.5);
          rowG.add(seat);
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.14), darkSteelMat);
          back.position.set(sx + cxOff, 0.96, -2.2);
          rowG.add(back);
        });
      } else if (kind === 'manav') {
        // Slanted outdoor tiered produce crates packed with vibrant PBR fruits & brass scale
        for (let ci = -1; ci <= 1; ci++) {
          const crate = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.52, 1.05), woodMat);
          crate.position.set(sx + ci * 1.68, 0.48, 2.28);
          crate.rotation.x = 0.24;
          rowG.add(crate);
          const fMat = produceColors[(ci + 3 + cityIndex) % produceColors.length];
          for (let fx = -0.45; fx <= 0.45; fx += 0.3) {
            for (let fz = -0.25; fz <= 0.25; fz += 0.25) {
              const fruit = new THREE.Mesh(fruitGeo, fMat);
              fruit.position.set(sx + ci * 1.68 + fx, 0.78 - fz * 0.24, 2.28 + fz);
              rowG.add(fruit);
            }
          }
        }
        const scalePost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.55, 8), brassMat);
        scalePost.position.set(sx, 0.92, -0.8);
        rowG.add(scalePost);
      } else {
        // ECZANE: Glowing 3D emerald pharmacy cross + sterile white display shelves
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.86, 0.16), pharmacyCrossMat);
        crossV.position.set(sx + 2.55, 2.8, 2.02);
        rowG.add(crossV);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.26, 0.16), pharmacyCrossMat);
        crossH.position.set(sx + 2.55, 2.8, 2.02);
        rowG.add(crossH);

        const desk = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.98, 0.78), creamPlasterMat);
        desk.position.set(sx, 0.64, -1.2);
        rowG.add(desk);
        const wallShelf = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.4, 0.45), creamPlasterMat);
        wallShelf.position.set(sx, 1.45, -4.1);
        rowG.add(wallShelf);
      }

      // Clear storefront glass pane, roof overhang, striped fabric awning & illuminated signboard
      const glass = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.15, 0.05), vitrinGlassMat);
      glass.position.set(sx, 1.32, 1.56);
      rowG.add(glass);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.44, 6.95),
        kind === 'firin' || kind === 'manav' ? terracottaRoofMat : slateRoofMat
      );
      roof.position.set(sx, bH + 0.16, -1.6);
      rowG.add(roof);

      const awn = new THREE.Mesh(new THREE.BoxGeometry(6.35, 0.16, 2.15), awningTexMap[kind]);
      awn.position.set(sx, 3.02, 2.52);
      awn.rotation.x = 0.24;
      rowG.add(awn);

      const sign = new THREE.Mesh(new THREE.BoxGeometry(5.9, 1.24, 0.18), signMatMap[kind]);
      sign.position.set(sx, 3.92, 1.78);
      rowG.add(sign);
    }

    return rowG;
  };

  const spawnBazaarCitizens: NeighborhoodBazaarToolkit['spawnBazaarCitizens'] = (
    scene,
    x,
    y,
    z,
    faceHeading,
    cityIndex
  ) => {
    const cosH = Math.cos(faceHeading);
    const sinH = Math.sin(faceHeading);
    const toWorld = (lx: number, lz: number) => ({
      x: x + lx * cosH + lz * sinH,
      z: z - lx * sinH + lz * cosH,
    });

    const shopShirtHex: Record<NeighborhoodShopKind, number> = {
      kasap: 0xf8fafc,
      nalbur: 0x1d4ed8,
      firin: 0xfef3c7,
      berber: 0x0f172a,
      manav: 0x15803d,
      eczane: 0xecfdf5,
    };

    // 2 friendly shopkeepers tending the bazaar sidewalk stalls
    for (let k = 0; k < 2; k++) {
      const sIdx = k === 0 ? 0 : 2;
      const kind = SHOP_CYCLE[(cityIndex * 2 + sIdx) % SHOP_CYCLE.length];
      const lx = -10.8 + sIdx * 7.2 + (k === 0 ? 1.4 : -1.4);
      const wp = toWorld(lx, 2.55);
      const actor = createCitizen(shopShirtHex[kind], 0x1e293b, {
        mode: 'shopkeeper',
        anchorX: wp.x,
        anchorY: y + 0.16,
        anchorZ: wp.z,
        heading: faceHeading,
        phase: cityIndex * 1.7 + k * 2.3,
      });
      scene.add(actor.root);
    }

    // 2 strolling bazaar shoppers walking along the cobblestone promenade
    const strollShirt = [0xef4444, 0x0284c7, 0xd97706, 0x7c3aed];
    for (let w = 0; w < 2; w++) {
      const wp = toWorld(w === 0 ? -4.5 : 4.5, 4.4);
      const actor = createCitizen(
        strollShirt[(cityIndex + w) % strollShirt.length],
        0x334155,
        {
          mode: 'stroller',
          anchorX: wp.x,
          anchorY: y + 0.16,
          anchorZ: wp.z,
          heading: faceHeading + Math.PI * 0.5,
          dirX: cosH,
          dirZ: -sinH,
          span: 7.5,
          speed: 0.38 + w * 0.08,
          phase: cityIndex * 2.1 + w * 3.14,
        }
      );
      scene.add(actor.root);
    }
  };

  const _localVec = new THREE.Vector3();
  const _yAxis = new THREE.Vector3(0, 1, 0);

  const spawnMosqueWorshippers: NeighborhoodBazaarToolkit['spawnMosqueWorshippers'] = (
    scene,
    mosque,
    index,
    houseDoors = []
  ) => {
    const shirtPalette = [0xf1f5f9, 0x334155, 0x1e3a8a, 0x475569, 0x78350f, 0x0f766e, 0xd6d3d1];
    const pantsPalette = [0x1e293b, 0x0f172a, 0x374151];
    const count = isMobile ? 5 : 8;

    // Pick actual residential apartment & house doors in the same city closest to the mosque
    const sortedDoors = houseDoors
      .filter((d) => d.cityId === mosque.cityId)
      .map((d) => ({
        door: d,
        dist: Math.hypot(d.x - mosque.x, d.z - mosque.z),
      }))
      .filter((item) => item.dist >= 22)
      .sort((a, b) => a.dist - b.dist)
      .map((item) => item.door);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const door = sortedDoors.length > 0 ? sortedDoors[i % sortedDoors.length] : null;
      const jitter = Math.floor(i / Math.max(1, sortedDoors.length)) * 0.85;
      const fallbackAng = mosque.rotY + Math.PI * 0.35 + (i - count * 0.5) * 0.42;
      const fallbackDist = 42 + (i % 3) * 14;
      const homeX = door ? door.x + (i % 2 === 0 ? -jitter : jitter) : mosque.x + Math.sin(fallbackAng) * fallbackDist;
      const homeZ = door ? door.z + (i % 3 === 0 ? jitter * 0.6 : -jitter * 0.6) : mosque.z + Math.cos(fallbackAng) * fallbackDist;
      const homeY = door ? door.y : mosque.y;

      // Exact courtyard approach foot of stairs in world space
      _localVec.set(side * 1.7, 0, 24.5).applyAxisAngle(_yAxis, mosque.rotY);
      const approachX = mosque.x + _localVec.x;
      const approachZ = mosque.z + _localVec.z;

      const actor = createCitizen(
        shirtPalette[(index + i) % shirtPalette.length],
        pantsPalette[(index + i) % pantsPalette.length],
        {
          mode: 'worshipper',
          anchorX: homeX,
          anchorY: homeY,
          anchorZ: homeZ,
          heading: Math.atan2(approachX - homeX, approachZ - homeZ),
          speed: 0.14 + (i % 3) * 0.025,
          phase: i / count + index * 0.19,
          mosque,
          mosqueSide: side,
          homeX,
          homeY,
          homeZ,
          approachX,
          approachZ,
          walkSpeedMs: 2.35 + (i % 4) * 0.24,
          staggerSec: 0.5 + i * 1.35 + (i % 2) * 0.4,
        }
      );
      // Stay indoors inside neighborhood houses until real-world Ezan / prayer time arrives
      actor.root.visible = false;
      scene.add(actor.root);
    }
  };

  const update: NeighborhoodBazaarToolkit['update'] = (
    elapsedSec,
    dt,
    playerX,
    playerZ,
    prayerActive,
    gatheringWaveId,
    waveElapsedSec,
    sampleGroundY
  ) => {
    for (let i = 0; i < barberPoles.length; i++) {
      const pole = barberPoles[i];
      if (isMobile && pole.parent && !pole.parent.visible) continue;
      pole.rotation.y = elapsedSec * 2.6;
    }

    const cullDistSq = isMobile ? 135 * 135 : 460 * 460;
    for (let i = 0; i < citizens.length; i++) {
      const c = citizens[i];
      const { hips, spine, head, leftArm, rightArm, leftLeg, rightLeg } = c.bones;

      if (c.mode === 'worshipper' && c.mosque) {
        const m = c.mosque;
        const side = c.mosqueSide ?? 1;

        // When a new real-world Ezan wave triggers, send worshippers cleanly out from their homes
        if (prayerActive && c.lastWaveId !== gatheringWaveId) {
          c.lastWaveId = gatheringWaveId;
          c.worshipState = 'waiting_home';
          c.curX = c.homeX ?? c.anchorX;
          c.curZ = c.homeZ ?? c.anchorZ;
          c.courtyardT = 0;
          c.root.scale.setScalar(1.0);
        }

        if (c.worshipState === 'waiting_home') {
          if (prayerActive && waveElapsedSec >= (c.staggerSec ?? 0)) {
            c.worshipState = 'walking_to_mosque';
            c.curX = c.homeX ?? c.anchorX;
            c.curZ = c.homeZ ?? c.anchorZ;
          } else {
            if (c.root.visible) c.root.visible = false;
            continue;
          }
        }

        if (c.worshipState === 'inside_mosque') {
          if (c.root.visible) c.root.visible = false;
          continue;
        }

        if (c.worshipState === 'walking_to_mosque') {
          const cx = c.curX ?? c.homeX ?? c.anchorX;
          const cz = c.curZ ?? c.homeZ ?? c.anchorZ;
          const tx = c.approachX ?? m.x;
          const tz = c.approachZ ?? m.z;
          const dxTarget = tx - cx;
          const dzTarget = tz - cz;
          const dist = Math.hypot(dxTarget, dzTarget);
          const step = (c.walkSpeedMs ?? 2.6) * dt;

          if (dist <= Math.max(0.85, step)) {
            c.curX = tx;
            c.curZ = tz;
            c.worshipState = 'courtyard_enter';
            c.courtyardT = 0;
          } else {
            const nx = cx + (dxTarget / dist) * step;
            const nz = cz + (dzTarget / dist) * step;
            c.curX = nx;
            c.curZ = nz;

            const pdx = nx - playerX;
            const pdz = nz - playerZ;
            const visible = pdx * pdx + pdz * pdz <= cullDistSq;
            if (c.root.visible !== visible) c.root.visible = visible;
            if (!visible) continue;

            const gy = sampleGroundY ? sampleGroundY(nx, nz) : c.homeY ?? m.y;
            const gait = elapsedSec * 5.8 + c.phase * 11.0;
            const stride = Math.sin(gait) * 0.5;
            c.root.position.set(nx, gy + Math.abs(Math.cos(gait)) * 0.02, nz);
            c.root.rotation.y = Math.atan2(dxTarget, dzTarget);
            c.root.scale.setScalar(1.0);

            hips.position.y = 0.84 + Math.abs(Math.cos(gait)) * 0.018;
            spine.rotation.x = 0.06;
            head.rotation.x = 0.03;
            head.rotation.y = Math.sin(elapsedSec * 0.9 + c.phase * 7) * 0.08;
            leftLeg.rotation.x = stride;
            rightLeg.rotation.x = -stride;
            leftArm.rotation.x = -stride * 0.65;
            rightArm.rotation.x = stride * 0.65;
            rightArm.rotation.z = 0;
            continue;
          }
        }

        if (c.worshipState === 'courtyard_enter') {
          const ct = (c.courtyardT ?? 0) + dt * 0.058;
          c.courtyardT = ct;
          if (ct >= 1.0) {
            c.worshipState = 'inside_mosque';
            c.root.visible = false;
            continue;
          }

          let lx = 0;
          let ly = 0;
          let lz = 24.5;
          let localYaw = Math.PI;
          let walking = true;
          let scaleVis = 1.0;

          if (ct < 0.2) {
            // 1. Climb mosque courtyard approach stairs cleanly
            const u = ct / 0.2;
            lx = side * (1.7 - u * 0.3);
            lz = 24.5 - u * 5.3;
            ly = -0.25 + u * 0.4;
            localYaw = Math.PI;
          } else if (ct < 0.52) {
            // 2. Walk through courtyard gate & curve serenely around octagonal Şadırvan fountain
            const u = (ct - 0.2) / 0.32;
            const curveX = Math.sin(u * Math.PI) * 3.1;
            lx = side * (1.4 + curveX);
            lz = 19.2 - u * 8.0;
            ly = 0.15;
            localYaw = Math.PI - Math.cos(u * Math.PI) * side * 0.35;
          } else if (ct < 0.82) {
            // 3. Enter Son Cemaat Yeri colonnade portico up to Taçkapı main doors
            const u = (ct - 0.52) / 0.3;
            lx = side * 1.4 * (1 - u * 0.65);
            lz = 11.2 - u * 4.75;
            ly = 0.15 + (u > 0.6 ? ((u - 0.6) / 0.4) * 0.25 : 0);
            localYaw = Math.PI + side * 0.12;
          } else {
            // 4. Respectful pause & bow at Taçkapı portal before stepping inside prayer hall
            const u = (ct - 0.82) / 0.18;
            lx = side * 0.48 * (1 - u);
            lz = 6.45 - u * 0.7;
            ly = 0.4;
            walking = false;
            scaleVis = u < 0.55 ? 1.0 : Math.max(0.01, 1.0 - (u - 0.55) / 0.45);
            spine.rotation.x = Math.sin(u * Math.PI) * 0.24;
            head.rotation.x = Math.sin(u * Math.PI) * 0.28;
          }

          _localVec.set(lx, ly, lz).applyAxisAngle(_yAxis, m.rotY);
          const wx = m.x + _localVec.x;
          const wz = m.z + _localVec.z;
          const pdx = wx - playerX;
          const pdz = wz - playerZ;
          const visible = pdx * pdx + pdz * pdz <= cullDistSq;
          if (c.root.visible !== visible) c.root.visible = visible;
          if (!visible) continue;

          c.root.position.set(wx, m.y + _localVec.y, wz);
          c.root.rotation.y = m.rotY + localYaw;
          c.root.scale.setScalar(scaleVis);

          if (walking) {
            const gait = elapsedSec * 5.2 + c.phase * 11.0;
            const stride = Math.sin(gait) * 0.48;
            hips.position.y = 0.84 + Math.abs(Math.cos(gait)) * 0.018;
            spine.rotation.x = 0.06;
            head.rotation.x = 0.04;
            head.rotation.y = Math.sin(elapsedSec * 0.9 + c.phase * 7) * 0.08;
            leftLeg.rotation.x = stride;
            rightLeg.rotation.x = -stride;
            leftArm.rotation.x = -stride * 0.65;
            rightArm.rotation.x = stride * 0.65;
            rightArm.rotation.z = 0;
          } else {
            leftLeg.rotation.x = 0;
            rightLeg.rotation.x = 0;
            leftArm.rotation.x = -0.15;
            rightArm.rotation.x = -0.15;
          }
          continue;
        }
        continue;
      }

      const dx = c.anchorX - playerX;
      const dz = c.anchorZ - playerZ;
      const visible = dx * dx + dz * dz <= cullDistSq;
      if (c.root.visible !== visible) c.root.visible = visible;
      if (!visible) continue;

      if (c.mode === 'shopkeeper') {
        const breath = Math.sin(elapsedSec * 2.2 + c.phase);
        const wave = Math.sin(elapsedSec * 3.1 + c.phase);
        hips.position.y = 0.84 + breath * 0.012;
        spine.rotation.x = 0.04 + breath * 0.03;
        head.rotation.y = Math.sin(elapsedSec * 1.1 + c.phase) * 0.24;
        rightArm.rotation.x = -0.55 + wave * 0.35;
        rightArm.rotation.z = -0.18 - Math.abs(wave) * 0.22;
        leftArm.rotation.x = -0.25 + breath * 0.1;
        leftLeg.rotation.x = 0;
        rightLeg.rotation.x = 0;
      } else if (c.mode === 'stroller') {
        const arg = elapsedSec * c.speed + c.phase;
        const off = Math.sin(arg) * c.span;
        const vel = Math.cos(arg);
        const gait = elapsedSec * 4.4 + c.phase;
        const stride = Math.sin(gait) * 0.52;
        c.root.position.set(
          c.anchorX + c.dirX * off,
          c.anchorY + Math.abs(Math.sin(gait)) * 0.035,
          c.anchorZ + c.dirZ * off
        );
        c.root.rotation.y = Math.atan2(c.dirX * (vel >= 0 ? 1 : -1), c.dirZ * (vel >= 0 ? 1 : -1));
        hips.position.y = 0.84 + Math.abs(Math.cos(gait)) * 0.02;
        spine.rotation.x = 0.05;
        head.rotation.y = Math.sin(elapsedSec * 1.3 + c.phase) * 0.12;
        leftLeg.rotation.x = stride;
        rightLeg.rotation.x = -stride;
        leftArm.rotation.x = -stride * 0.72;
        rightArm.rotation.x = stride * 0.72;
        rightArm.rotation.z = 0;
      }
    }
  };

  const dispose: NeighborhoodBazaarToolkit['dispose'] = () => {
    disposablesTex.forEach((t) => t.dispose());
    disposablesMat.forEach((m) => m.dispose());
    disposablesGeo.forEach((g) => g.dispose());
  };

  return {
    buildBazaarRow,
    spawnBazaarCitizens,
    spawnMosqueWorshippers,
    update,
    emissiveMaterials,
    dynamicObjects,
    dispose,
  };
}

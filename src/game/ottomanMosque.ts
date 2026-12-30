import * as THREE from 'three';

export interface OttomanMosqueToolkit {
  buildMosqueGroup: (opts: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    plinthDepth: number;
  }) => THREE.Group;
  emissiveMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createAshlarLimestoneMaps(maxAniso: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [nCanvas, nCtx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);

  const heightBuf = new Float32Array(w * h);
  const cImg = cCtx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);
  const rows = 8;
  const cols = 4;
  const rowH = h / rows;
  const colW = w / cols;

  for (let py = 0; py < h; py++) {
    const rowIdx = Math.floor(py / rowH);
    const localY = py - rowIdx * rowH;
    const offset = (rowIdx % 2) * (colW * 0.5);
    for (let px = 0; px < w; px++) {
      const shiftedX = (px + offset) % w;
      const colIdx = Math.floor(shiftedX / colW);
      const localX = shiftedX - colIdx * colW;

      const blockHash = Math.sin(rowIdx * 12.9898 + colIdx * 78.233) * 43758.5453;
      const rand = blockHash - Math.floor(blockHash);
      const micro =
        Math.sin(px * 0.42 + py * 0.37) * 0.5 +
        Math.cos(px * 0.91 - py * 0.83) * 0.5;

      const edgeX = Math.min(localX, colW - localX);
      const edgeY = Math.min(localY, rowH - localY);
      const mortar = Math.min(1, Math.min(edgeX, edgeY) / 2.6);

      const hVal = 0.35 + mortar * (0.52 + micro * 0.08 + rand * 0.05);
      heightBuf[py * w + px] = hVal;

      const warmShift = (rand - 0.5) * 14 + micro * 4;
      const mortarDark = 0.72 + mortar * 0.28;
      const idx = (py * w + px) * 4;
      cImg.data[idx] = Math.min(255, Math.max(0, Math.round((234 + warmShift) * mortarDark)));
      cImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round((224 + warmShift * 0.92) * mortarDark)));
      cImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round((204 + warmShift * 0.78) * mortarDark)));
      cImg.data[idx + 3] = 255;

      const roughV = Math.round((0.92 - mortar * 0.16 + micro * 0.04) * 255);
      rImg.data[idx] = roughV;
      rImg.data[idx + 1] = roughV;
      rImg.data[idx + 2] = roughV;
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const nImg = nCtx.createImageData(w, h);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const hL = heightBuf[py * w + ((px - 1 + w) % w)];
      const hR = heightBuf[py * w + ((px + 1) % w)];
      const hD = heightBuf[((py - 1 + h) % h) * w + px];
      const hU = heightBuf[((py + 1) % h) * w + px];
      const nx = (hL - hR) * 2.4;
      const ny = (hD - hU) * 2.4;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (py * w + px) * 4;
      nImg.data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAniso;

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(3, 3);
  normalMap.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = maxAniso;

  return { map, normalMap, roughnessMap };
}

function createRibbedLeadDomeMaps(maxAniso: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [nCanvas, nCtx] = makeCanvas(w, h);

  const ribs = 24;
  const ribW = w / ribs;
  const heightBuf = new Float32Array(w * h);
  const cImg = cCtx.createImageData(w, h);

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const rx = (px % ribW) / ribW;
      // Standing-seam lead ridge every rib + subtle horizontal lead sheet laps
      const seam = Math.exp(-Math.pow((rx - 0.5) * 9.5, 2));
      const lap = (py % 42) < 2 ? -0.15 : 0;
      const patina = Math.sin(px * 0.17 + py * 0.23) * 0.04;
      heightBuf[py * w + px] = 0.45 + seam * 0.45 + lap + patina;

      const shade = 0.88 + seam * 0.18 + lap * 0.35 + patina * 0.45;
      const idx = (py * w + px) * 4;
      cImg.data[idx] = Math.min(255, Math.round(92 * shade));
      cImg.data[idx + 1] = Math.min(255, Math.round(106 * shade));
      cImg.data[idx + 2] = Math.min(255, Math.round(120 * shade));
      cImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);

  const nImg = nCtx.createImageData(w, h);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const hL = heightBuf[py * w + ((px - 1 + w) % w)];
      const hR = heightBuf[py * w + ((px + 1) % w)];
      const hD = heightBuf[((py - 1 + h) % h) * w + px];
      const hU = heightBuf[((py + 1) % h) * w + px];
      const nx = (hL - hR) * 2.8;
      const ny = (hD - hU) * 2.2;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (py * w + px) * 4;
      nImg.data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = maxAniso;

  return { map, normalMap };
}

function createIznikTileTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const [canvas, ctx] = makeCanvas(s, s);
  ctx.fillStyle = '#0f3f6e';
  ctx.fillRect(0, 0, s, s);

  const cell = 64;
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const cx = gx * cell + cell * 0.5;
      const cy = gy * cell + cell * 0.5;

      // Turquoise Ottoman rosette medallion
      ctx.fillStyle = '#14b8a6';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const px = cx + Math.cos(a) * 23;
        const py = cy + Math.sin(a) * 23;
        ctx.arc(px, py, 6, 0, Math.PI * 2);
      }
      ctx.fill();

      // Ivory floral petals
      ctx.fillStyle = '#f8fafc';
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(
          cx + Math.cos(a) * 14,
          cy + Math.sin(a) * 14,
          6.5,
          3.2,
          a,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Coral-crimson tulip heart
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(cx, cy, 6.2, 0, Math.PI * 2);
      ctx.fill();

      // Gold accent center
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, s - 3, s - 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

/** Sculpted LatheGeometry dome with Ottoman ogival shoulder + overhanging molded eave ring */
function createOttomanDomeGeo(radius: number, heightScale: number, radialSegs: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  // Overhanging eave collar
  pts.push(new THREE.Vector2(radius * 1.03, 0));
  pts.push(new THREE.Vector2(radius * 1.03, radius * 0.05));
  pts.push(new THREE.Vector2(radius, radius * 0.07));
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const phi = (i / steps) * (Math.PI * 0.5);
    // Subtle Ottoman pointed-dome profile
    const r = Math.cos(phi) * radius * (1 - 0.06 * Math.pow(phi / (Math.PI * 0.5), 2));
    const y = radius * 0.06 + Math.sin(phi) * radius * heightScale;
    pts.push(new THREE.Vector2(Math.max(0.01, r), y));
  }
  pts.push(new THREE.Vector2(0, radius * 0.06 + radius * heightScale + 0.04));
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted LatheGeometry mukarnas corbel bracket underneath each minaret şerefe balcony */
function createMukarnasCorbelGeo(topR: number, botR: number, height: number, radialSegs: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(botR, 0),
    new THREE.Vector2(botR * 1.12, height * 0.25),
    new THREE.Vector2(botR * 1.24, height * 0.34),
    new THREE.Vector2((botR + topR) * 0.56, height * 0.62),
    new THREE.Vector2(topR * 0.94, height * 0.72),
    new THREE.Vector2(topR, height),
    new THREE.Vector2(topR * 0.86, height),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

/** Tall concave-tapered Ottoman minaret conical lead spire (külah) */
function createMinaretKulahGeo(baseR: number, height: number, radialSegs: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(baseR * 1.08, 0),
    new THREE.Vector2(baseR * 1.08, 0.25),
    new THREE.Vector2(baseR, 0.35),
    new THREE.Vector2(baseR * 0.64, height * 0.35),
    new THREE.Vector2(baseR * 0.34, height * 0.72),
    new THREE.Vector2(baseR * 0.09, height),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

/** Turned brass Ottoman triple-orb spire profile for alem finials */
function createAlemSpireGeo(scale: number): THREE.LatheGeometry {
  const s = scale;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.24 * s, 0),
    new THREE.Vector2(0.14 * s, 0.18 * s),
    new THREE.Vector2(0.32 * s, 0.45 * s),
    new THREE.Vector2(0.12 * s, 0.72 * s),
    new THREE.Vector2(0.24 * s, 1.02 * s),
    new THREE.Vector2(0.09 * s, 1.32 * s),
    new THREE.Vector2(0.16 * s, 1.56 * s),
    new THREE.Vector2(0.05 * s, 1.88 * s),
    new THREE.Vector2(0.03 * s, 2.45 * s),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.computeVertexNormals();
  return geo;
}

/** Beveled ExtrudeGeometry arch pier block with an Ottoman pointed ogee arch opening */
function createPointedArchPierGeo(
  width: number,
  height: number,
  archHalfW: number,
  archHeight: number,
  depth: number
): THREE.ExtrudeGeometry {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-archHalfW, 0);
  shape.lineTo(-archHalfW, archHeight * 0.58);
  shape.quadraticCurveTo(-archHalfW * 0.85, archHeight * 0.92, 0, archHeight);
  shape.quadraticCurveTo(archHalfW * 0.85, archHeight * 0.92, archHalfW, archHeight * 0.58);
  shape.lineTo(archHalfW, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Beveled pointed arch hood molding / frame around stained-glass windows */
function createPointedWindowFrameGeo(w: number, h: number, frameThick: number, depth: number): THREE.ExtrudeGeometry {
  const hw = w * 0.5;
  const outer = new THREE.Shape();
  outer.moveTo(-hw - frameThick, 0);
  outer.lineTo(hw + frameThick, 0);
  outer.lineTo(hw + frameThick, h * 0.62);
  outer.quadraticCurveTo((hw + frameThick) * 0.82, h * 0.94, 0, h + frameThick * 1.15);
  outer.quadraticCurveTo(-(hw + frameThick) * 0.82, h * 0.94, -hw - frameThick, h * 0.62);
  outer.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-hw, frameThick * 0.8);
  hole.lineTo(-hw, h * 0.6);
  hole.quadraticCurveTo(-hw * 0.78, h * 0.9, 0, h);
  hole.quadraticCurveTo(hw * 0.78, h * 0.9, hw, h * 0.6);
  hole.lineTo(hw, frameThick * 0.8);
  hole.closePath();
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 1,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Pointed stained-glass infill matching the beveled window frame */
function createPointedWindowPaneGeo(w: number, h: number, depth: number): THREE.ExtrudeGeometry {
  const hw = w * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0.08);
  shape.lineTo(hw, 0.08);
  shape.lineTo(hw, h * 0.6);
  shape.quadraticCurveTo(hw * 0.78, h * 0.9, 0, h);
  shape.quadraticCurveTo(-hw * 0.78, h * 0.9, -hw, h * 0.6);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function createOttomanMosqueToolkit(maxAniso: number, isMobile: boolean): OttomanMosqueToolkit {
  const stoneMaps = createAshlarLimestoneMaps(maxAniso);
  const leadMaps = createRibbedLeadDomeMaps(maxAniso);
  const iznikTex = createIznikTileTexture(maxAniso);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneMaps.map,
    normalMap: stoneMaps.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: stoneMaps.roughnessMap,
    roughness: 0.86,
    metalness: 0.04,
  });

  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf6f2e8,
    roughness: 0.34,
    metalness: 0.05,
    envMapIntensity: 0.72,
  });

  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd4c8b2,
    normalMap: stoneMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.78,
    metalness: 0.06,
  });

  const leadDomeMat = new THREE.MeshStandardMaterial({
    map: leadMaps.map,
    normalMap: leadMaps.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.40,
    metalness: 0.54,
    envMapIntensity: 0.88,
  });

  const iznikMat = new THREE.MeshStandardMaterial({
    map: iznikTex,
    roughness: 0.16,
    metalness: 0.08,
    envMapIntensity: 0.95,
  });

  const woodDoorMat = new THREE.MeshStandardMaterial({
    color: 0x4b2b18,
    roughness: 0.56,
    metalness: 0.08,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe3b336,
    roughness: 0.22,
    metalness: 0.90,
    envMapIntensity: 1.15,
  });

  const fountainWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0e7490,
    roughness: 0.12,
    metalness: 0.24,
    envMapIntensity: 1.0,
  });

  const stainedGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.42,
    roughness: 0.24,
    metalness: 0.12,
  });

  const serefeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });

  const cypressTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3121, roughness: 0.9 });
  const cypressLeafMat = new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.88 });

  // Shared high-detail sculpted Lathe/Extrude geometries across all mosque instances
  const mainDomeGeo = createOttomanDomeGeo(8.7, 0.96, isMobile ? 20 : 28);
  const halfDomeGeo = createOttomanDomeGeo(4.45, 0.88, isMobile ? 14 : 20);
  const smallDomeGeo = createOttomanDomeGeo(2.15, 0.92, 14);
  const porticoDomeGeo = createOttomanDomeGeo(1.75, 0.88, 14);
  const turretCapGeo = createOttomanDomeGeo(1.25, 1.38, 10);
  const sadirvanCanopyGeo = createOttomanDomeGeo(3.55, 0.62, 8);
  const kulahGeo = createMinaretKulahGeo(0.76, 6.8, 16);
  const corbelBigGeo = createMukarnasCorbelGeo(1.48, 0.78, 1.15, 14);
  const corbelMidGeo = createMukarnasCorbelGeo(1.32, 0.72, 1.05, 14);
  const corbelTopGeo = createMukarnasCorbelGeo(1.16, 0.64, 0.95, 14);

  const alemBigGeo = createAlemSpireGeo(1.35);
  const alemMidGeo = createAlemSpireGeo(0.95);
  const alemSmallGeo = createAlemSpireGeo(0.58);
  const crescentBigGeo = new THREE.TorusGeometry(0.56, 0.085, 8, 16, Math.PI * 1.48);
  const crescentSmallGeo = new THREE.TorusGeometry(0.26, 0.045, 6, 12, Math.PI * 1.48);

  const porticoArchGeo = createPointedArchPierGeo(3.9, 5.4, 1.32, 4.35, 0.65);
  const tackapiArchGeo = createPointedArchPierGeo(5.8, 9.8, 2.05, 7.1, 1.35);
  const upperWinFrameGeo = createPointedWindowFrameGeo(1.9, 3.3, 0.24, 0.26);
  const upperWinPaneGeo = createPointedWindowPaneGeo(1.9, 3.3, 0.16);
  const lowerWinFrameGeo = createPointedWindowFrameGeo(1.6, 2.2, 0.2, 0.24);
  const lowerWinPaneGeo = createPointedWindowPaneGeo(1.6, 2.2, 0.16);
  const clereWinPaneGeo = createPointedWindowPaneGeo(1.15, 1.9, 0.16);

  const cypressFoliagePts: THREE.Vector2[] = [
    new THREE.Vector2(0.02, 0),
    new THREE.Vector2(0.78, 0.8),
    new THREE.Vector2(0.96, 2.6),
    new THREE.Vector2(0.74, 5.2),
    new THREE.Vector2(0.42, 7.6),
    new THREE.Vector2(0.14, 9.2),
    new THREE.Vector2(0.01, 9.8),
  ];
  const cypressGeo = new THREE.LatheGeometry(cypressFoliagePts, 10);
  cypressGeo.computeVertexNormals();

  const addCrescentAlem = (parent: THREE.Group, x: number, y: number, z: number, size: 'big' | 'mid' | 'small'): void => {
    const spireGeo = size === 'big' ? alemBigGeo : size === 'mid' ? alemMidGeo : alemSmallGeo;
    const spire = new THREE.Mesh(spireGeo, goldMat);
    spire.position.set(x, y, z);
    parent.add(spire);

    if (size !== 'mid') {
      const cres = new THREE.Mesh(size === 'big' ? crescentBigGeo : crescentSmallGeo, goldMat);
      cres.position.set(x, y + (size === 'big' ? 3.55 : 1.52), z);
      cres.rotation.z = -Math.PI * 0.24;
      parent.add(cres);
    }
  };

  const buildMosqueGroup = (opts: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    plinthDepth: number;
  }): THREE.Group => {
    const mg = new THREE.Group();
    mg.position.set(opts.x, opts.y, opts.z);
    mg.rotation.y = opts.rotY;

    // 1. Stepped Marble Courtyard Plinth (sunk deeply into sloped ground) + Monumental Front Stairs
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(31.5, opts.plinthDepth, 35.0), trimStoneMat);
    plinth.position.set(0, -opts.plinthDepth * 0.5, 1.0);
    plinth.receiveShadow = true;
    mg.add(plinth);

    const terraceDeck = new THREE.Mesh(new THREE.BoxGeometry(32.2, 0.45, 35.8), marbleMat);
    terraceDeck.position.set(0, -0.1, 1.0);
    terraceDeck.receiveShadow = true;
    mg.add(terraceDeck);

    // 5-tier Grand Marble Staircase facing the city plaza (+Z)
    for (let st = 0; st < 5; st++) {
      const stepW = 10.2 + st * 0.45;
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.36, 0.72), marbleMat);
      stepMesh.position.set(0, -0.12 - st * 0.26, 18.9 + st * 0.65);
      mg.add(stepMesh);
    }
    [-5.6, 5.6].forEach((sx) => {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 3.8), trimStoneMat);
      cheek.position.set(sx, -0.55, 19.9);
      cheek.rotation.x = 0.24;
      mg.add(cheek);
    });

    // Low Carved Perimeter Courtyard Walls (Avlu Duvarları)
    const wallY = 0.85;
    [-15.1, 15.1].forEach((wx) => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.5, 29.0), stoneMat);
      sideWall.position.set(wx, wallY, -1.5);
      mg.add(sideWall);
      const sideCap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 29.2), marbleMat);
      sideCap.position.set(wx, wallY + 0.82, -1.5);
      mg.add(sideCap);
    });
    [-10.4, 10.4].forEach((fx) => {
      const frontWall = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.5, 0.75), stoneMat);
      frontWall.position.set(fx, wallY, 18.1);
      mg.add(frontWall);
      const frontCap = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.26, 0.95), marbleMat);
      frontCap.position.set(fx, wallY + 0.82, 18.1);
      mg.add(frontCap);
    });
    [-5.5, 5.5].forEach((gx) => {
      const gatePier = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.7, 1.35), marbleMat);
      gatePier.position.set(gx, 1.35, 18.1);
      mg.add(gatePier);
      const pierCap = new THREE.Mesh(turretCapGeo, leadDomeMat);
      pierCap.scale.setScalar(0.55);
      pierCap.position.set(gx, 2.68, 18.1);
      mg.add(pierCap);
    });

    // 2. Central Courtyard Avlu Şadırvanı (Octagonal Marble Ablution Fountain + Lead Canopy)
    const sadZ = 12.6;
    const sadStep1 = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 4.05, 0.35, 8), marbleMat);
    sadStep1.position.set(0, 0.18, sadZ);
    mg.add(sadStep1);
    const sadBasin = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.05, 1.05, 8), trimStoneMat);
    sadBasin.position.set(0, 0.82, sadZ);
    mg.add(sadBasin);
    const sadWater = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.15, 8), fountainWaterMat);
    sadWater.position.set(0, 1.32, sadZ);
    mg.add(sadWater);
    const sadPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.65, 8), marbleMat);
    sadPedestal.position.set(0, 1.45, sadZ);
    mg.add(sadPedestal);
    const sadBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.38, 0.42, 10), marbleMat);
    sadBowl.position.set(0, 2.15, sadZ);
    mg.add(sadBowl);
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const cx = Math.cos(ang) * 2.85;
      const cz = sadZ + Math.sin(ang) * 2.85;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 3.3, 8), marbleMat);
      col.position.set(cx, 1.98, cz);
      mg.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.32, 0.52), trimStoneMat);
      cap.position.set(cx, 3.68, cz);
      mg.add(cap);
    }
    const sadCanopyRing = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.42, 8), marbleMat);
    sadCanopyRing.position.set(0, 3.92, sadZ);
    mg.add(sadCanopyRing);
    const sadCanopy = new THREE.Mesh(sadirvanCanopyGeo, leadDomeMat);
    sadCanopy.position.set(0, 4.1, sadZ);
    mg.add(sadCanopy);
    addCrescentAlem(mg, 0, 6.28, sadZ, 'small');

    // 3. Prayer Hall (Harim) with Molded Stone Plinth, Cornice & Corner Weight Turrets
    const harimZ = -4.2;
    const hallBase = new THREE.Mesh(new THREE.BoxGeometry(20.8, 1.4, 20.8), trimStoneMat);
    hallBase.position.set(0, 0.7, harimZ);
    mg.add(hallBase);

    const hall = new THREE.Mesh(new THREE.BoxGeometry(20.0, 11.4, 20.0), stoneMat);
    hall.position.set(0, 6.4, harimZ);
    hall.castShadow = !isMobile;
    hall.receiveShadow = true;
    mg.add(hall);

    const midBand = new THREE.Mesh(new THREE.BoxGeometry(20.45, 0.42, 20.45), marbleMat);
    midBand.position.set(0, 5.1, harimZ);
    mg.add(midBand);

    const hallCornice = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.82, 21.2), marbleMat);
    hallCornice.position.set(0, 12.2, harimZ);
    mg.add(hallCornice);

    // Side structural stone buttress pilasters (payanda)
    [-6.6, 6.6].forEach((bx) => {
      [-9.9, 9.9].forEach((bz) => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(1.45, 12.2, 0.9), trimStoneMat);
        pil.position.set(bx, 6.1, harimZ + bz);
        mg.add(pil);
      });
    });
    [-9.9, 9.9].forEach((bx) => {
      [-6.6, 6.6].forEach((bz) => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 12.2, 1.45), trimStoneMat);
        pil.position.set(bx, 6.1, harimZ + bz);
        mg.add(pil);
      });
    });

    // Sculpted Pointed-Arch Stained-Glass Window Frames & Glowing Panes on 4 facades
    for (let wi = -1; wi <= 1; wi++) {
      for (const sideZ of [-1, 1]) {
        if (sideZ === 1 && wi === 0) continue; // Front center reserved for monumental Taçkapı portal!
        const wx = wi * 5.2;
        const wz = harimZ + sideZ * 10.05;
        const rot = sideZ > 0 ? 0 : Math.PI;

        const upFrame = new THREE.Mesh(upperWinFrameGeo, trimStoneMat);
        upFrame.position.set(wx, 6.2, wz);
        upFrame.rotation.y = rot;
        mg.add(upFrame);
        const upPane = new THREE.Mesh(upperWinPaneGeo, stainedGlassMat);
        upPane.position.set(wx, 6.2, wz);
        upPane.rotation.y = rot;
        mg.add(upPane);

        const loFrame = new THREE.Mesh(lowerWinFrameGeo, trimStoneMat);
        loFrame.position.set(wx, 1.5, wz);
        loFrame.rotation.y = rot;
        mg.add(loFrame);
        const loPane = new THREE.Mesh(lowerWinPaneGeo, stainedGlassMat);
        loPane.position.set(wx, 1.5, wz);
        loPane.rotation.y = rot;
        mg.add(loPane);
      }

      for (const sideX of [-1, 1]) {
        const wx = sideX * 10.05;
        const wz = harimZ + wi * 5.2;
        const rot = sideX > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

        const upFrame = new THREE.Mesh(upperWinFrameGeo, trimStoneMat);
        upFrame.position.set(wx, 6.2, wz);
        upFrame.rotation.y = rot;
        mg.add(upFrame);
        const upPane = new THREE.Mesh(upperWinPaneGeo, stainedGlassMat);
        upPane.position.set(wx, 6.2, wz);
        upPane.rotation.y = rot;
        mg.add(upPane);

        const loFrame = new THREE.Mesh(lowerWinFrameGeo, trimStoneMat);
        loFrame.position.set(wx, 1.5, wz);
        loFrame.rotation.y = rot;
        mg.add(loFrame);
        const loPane = new THREE.Mesh(lowerWinPaneGeo, stainedGlassMat);
        loPane.position.set(wx, 1.5, wz);
        loPane.rotation.y = rot;
        mg.add(loPane);
      }
    }

    // 4. Monumental Sculpted Taçkapı Portal (Beveled Arch + İznik Çini Panel + Carved Kündekari Doors)
    const portalZ = harimZ + 10.55;
    const portalArch = new THREE.Mesh(tackapiArchGeo, trimStoneMat);
    portalArch.position.set(0, 0.1, portalZ);
    mg.add(portalArch);

    const portalCrown = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.72, 1.75), marbleMat);
    portalCrown.position.set(0, 10.1, portalZ);
    mg.add(portalCrown);

    const iznikTymp = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 0.28), iznikMat);
    iznikTymp.position.set(0, 5.45, portalZ - 0.15);
    mg.add(iznikTymp);

    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(3.5, 4.35, 0.34), woodDoorMat);
    doorPanel.position.set(0, 2.2, portalZ - 0.22);
    mg.add(doorPanel);

    const doorBrassTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.1, 0.4), goldMat);
    doorBrassTrim.position.set(0, 2.2, portalZ - 0.22);
    mg.add(doorBrassTrim);

    // 5. Son Cemaat Yeri (Beveled Pointed-Arch Colonnade Portico + 5 Lead Domes)
    const portZ = harimZ + 13.65;
    for (let bi = -2; bi <= 2; bi++) {
      const bx = bi * 3.9;
      const archBay = new THREE.Mesh(porticoArchGeo, marbleMat);
      archBay.position.set(bx, 0.45, portZ);
      mg.add(archBay);

      const pDome = new THREE.Mesh(porticoDomeGeo, leadDomeMat);
      pDome.position.set(bx, 6.0, portZ - 1.5);
      mg.add(pDome);
      addCrescentAlem(mg, bx, 7.62, portZ - 1.5, 'small');
    }
    const porticoSlab = new THREE.Mesh(new THREE.BoxGeometry(19.8, 0.55, 3.8), trimStoneMat);
    porticoSlab.position.set(0, 5.75, portZ - 1.5);
    mg.add(porticoSlab);
    // Slender marble columns between arcade piers
    for (let ci = -2; ci <= 2; ci++) {
      const cx = ci * 3.9 - 1.95;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 5.3, 10), marbleMat);
      col.position.set(cx, 2.7, portZ);
      mg.add(col);
    }
    const endCol = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 5.3, 10), marbleMat);
    endCol.position.set(2 * 3.9 + 1.95, 2.7, portZ);
    mg.add(endCol);

    // 6. 16-Sided Clerestory Drum (Kasnak), 4 Weight Turrets (Ağırlık Kuleleri), Cascading Domes & Main Dome
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(8.85, 9.45, 3.4, 16), marbleMat);
    drum.position.set(0, 14.0, harimZ);
    mg.add(drum);
    const drumCornice = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.0, 0.45, 16), trimStoneMat);
    drumCornice.position.set(0, 15.85, harimZ);
    mg.add(drumCornice);

    // 16 glowing arched clerestory windows wrapping the main dome drum
    for (let cw = 0; cw < 16; cw++) {
      const ang = (cw / 16) * Math.PI * 2;
      const wx = Math.sin(ang) * 9.05;
      const wz = harimZ + Math.cos(ang) * 9.05;
      const cPane = new THREE.Mesh(clereWinPaneGeo, stainedGlassMat);
      cPane.position.set(wx, 13.3, wz);
      cPane.rotation.y = ang;
      mg.add(cPane);
    }

    // Main sculpted Ottoman Dome + Turned Golden Crescent Alem
    const mainDome = new THREE.Mesh(mainDomeGeo, leadDomeMat);
    mainDome.position.set(0, 15.9, harimZ);
    mainDome.castShadow = !isMobile;
    mg.add(mainDome);
    addCrescentAlem(mg, 0, 24.4, harimZ, 'big');

    // 4 Cascading Half-Domes (Yarım Kubbe)
    [
      [0, harimZ + 7.7],
      [0, harimZ - 7.7],
      [7.7, harimZ],
      [-7.7, harimZ],
    ].forEach(([hx, hz]) => {
      const hd = new THREE.Mesh(halfDomeGeo, leadDomeMat);
      hd.position.set(hx, 11.9, hz);
      mg.add(hd);
      addCrescentAlem(mg, hx, 15.9, hz, 'small');
    });

    // 4 Corner Weight Turrets (Ağırlık Kuleleri) + Secondary Corner Domes
    [-7.9, 7.9].forEach((tx) => {
      [-7.9, 7.9].forEach((tz) => {
        const zPos = harimZ + tz;
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 3.6, 8), trimStoneMat);
        turret.position.set(tx, 14.0, zPos);
        mg.add(turret);
        const tCap = new THREE.Mesh(turretCapGeo, leadDomeMat);
        tCap.position.set(tx, 15.75, zPos);
        mg.add(tCap);
        addCrescentAlem(mg, tx, 17.45, zPos, 'small');

        const sDome = new THREE.Mesh(smallDomeGeo, leadDomeMat);
        sDome.position.set(tx * 0.72, 12.4, harimZ + tz * 0.72);
        mg.add(sDome);
      });
    });

    // 7. 4 Fluted Triple-Şerefe Ottoman Minarets with Mukarnas Corbels, Külah Spires & Hilal Finials
    const minaretSpots: Array<[number, number]> = [
      [-12.5, harimZ - 11.5],
      [12.5, harimZ - 11.5],
      [-12.5, harimZ + 11.5],
      [12.5, harimZ + 11.5],
    ];
    minaretSpots.forEach(([ox, oz]) => {
      // Kürsü square base + chamfered stone octagon
      const mBase = new THREE.Mesh(new THREE.BoxGeometry(3.1, 5.4, 3.1), trimStoneMat);
      mBase.position.set(ox, 2.7, oz);
      mg.add(mBase);
      const mMolding = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 3.4), marbleMat);
      mMolding.position.set(ox, 5.45, oz);
      mg.add(mMolding);
      // Pabuç tapered transition collar
      const pabuc = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.65, 2.4, 8), stoneMat);
      pabuc.position.set(ox, 6.8, oz);
      mg.add(pabuc);
      // 16-sided slender fluted minaret shaft
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.96, 30.8, 16), marbleMat);
      shaft.position.set(ox, 22.8, oz);
      shaft.castShadow = !isMobile;
      mg.add(shaft);

      // 3 Sculpted Mukarnas-Corbeled Şerefe Balconies + Warm Evening Light Rings
      const serefes: Array<{ y: number; corbel: THREE.LatheGeometry; railR: number }> = [
        { y: 19.8, corbel: corbelBigGeo, railR: 1.48 },
        { y: 27.6, corbel: corbelMidGeo, railR: 1.32 },
        { y: 34.8, corbel: corbelTopGeo, railR: 1.16 },
      ];
      serefes.forEach((sr) => {
        const corb = new THREE.Mesh(sr.corbel, trimStoneMat);
        corb.position.set(ox, sr.y - 1.0, oz);
        mg.add(corb);
        const rail = new THREE.Mesh(
          new THREE.CylinderGeometry(sr.railR, sr.railR, 0.72, 14, 1, true),
          marbleMat
        );
        rail.position.set(ox, sr.y + 0.36, oz);
        mg.add(rail);
        const capRing = new THREE.Mesh(new THREE.TorusGeometry(sr.railR, 0.06, 6, 14), trimStoneMat);
        capRing.rotation.x = Math.PI / 2;
        capRing.position.set(ox, sr.y + 0.72, oz);
        mg.add(capRing);
        const glowRing = new THREE.Mesh(new THREE.TorusGeometry(sr.railR * 0.88, 0.065, 6, 14), serefeGlowMat);
        glowRing.rotation.x = Math.PI / 2;
        glowRing.position.set(ox, sr.y - 0.12, oz);
        mg.add(glowRing);
      });

      // Concave-tapered lead Külah spire + Turned Brass Crescent Alem
      const kulah = new THREE.Mesh(kulahGeo, leadDomeMat);
      kulah.position.set(ox, 38.0, oz);
      mg.add(kulah);
      addCrescentAlem(mg, ox, 44.7, oz, 'mid');
    });

    // 8. 4 Flanking Sculpted Mediterranean Cypress Trees inside Courtyard Corners
    [
      [-13.4, 16.2],
      [13.4, 16.2],
      [-13.4, -15.2],
      [13.4, -15.2],
    ].forEach(([tx, tz]) => {
      const planter = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.55, 8), trimStoneMat);
      planter.position.set(tx, 0.28, tz);
      mg.add(planter);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.2, 6), cypressTrunkMat);
      trunk.position.set(tx, 1.35, tz);
      mg.add(trunk);
      const crown = new THREE.Mesh(cypressGeo, cypressLeafMat);
      crown.position.set(tx, 1.85, tz);
      mg.add(crown);
    });

    return mg;
  };

  const dispose = (): void => {
    [
      stoneMaps.map,
      stoneMaps.normalMap,
      stoneMaps.roughnessMap,
      leadMaps.map,
      leadMaps.normalMap,
      iznikTex,
    ].forEach((t) => t.dispose());
    [
      stoneMat,
      marbleMat,
      trimStoneMat,
      leadDomeMat,
      iznikMat,
      woodDoorMat,
      goldMat,
      fountainWaterMat,
      stainedGlassMat,
      serefeGlowMat,
      cypressTrunkMat,
      cypressLeafMat,
    ].forEach((m) => m.dispose());
    [
      mainDomeGeo,
      halfDomeGeo,
      smallDomeGeo,
      porticoDomeGeo,
      turretCapGeo,
      sadirvanCanopyGeo,
      kulahGeo,
      corbelBigGeo,
      corbelMidGeo,
      corbelTopGeo,
      alemBigGeo,
      alemMidGeo,
      alemSmallGeo,
      crescentBigGeo,
      crescentSmallGeo,
      porticoArchGeo,
      tackapiArchGeo,
      upperWinFrameGeo,
      upperWinPaneGeo,
      lowerWinFrameGeo,
      lowerWinPaneGeo,
      clereWinPaneGeo,
      cypressGeo,
    ].forEach((g) => g.dispose());
  };

  return {
    buildMosqueGroup,
    emissiveMaterials: [stainedGlassMat, serefeGlowMat],
    dispose,
  };
}

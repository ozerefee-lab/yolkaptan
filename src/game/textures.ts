import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface MaterialTexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createAsphaltTextures(maxAnisotropy: number): MaterialTexturePair {
  const [canvas, ctx] = makeCanvas(1024, 1024);
  const [bCanvas, bCtx] = makeCanvas(512, 512);
  const rand = seededRand(420);

  // Rich weathered highway asphalt base
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 1024, 1024);
  bCtx.fillStyle = '#7c7c7c';
  bCtx.fillRect(0, 0, 512, 512);

  // Fine stone aggregate noise on both albedo & bump
  for (let i = 0; i < 32000; i++) {
    const x = Math.floor(rand() * 1024);
    const y = Math.floor(rand() * 1024);
    const v = 26 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    const sz = rand() > 0.7 ? 3 : 2;
    ctx.fillRect(x, y, sz, sz);

    if (i < 16000) {
      const bv = 80 + Math.floor(rand() * 110);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x >> 1, y >> 1, 2, 2);
    }
  }

  // Subtle paved longitudinal seam variation
  ctx.fillStyle = 'rgba(15,17,21,0.18)';
  ctx.fillRect(262, 0, 240, 1024);

  // Darker realistic tire polish tracks in all 4 wheel paths
  const wheelTracks = [132, 286, 682, 836];
  for (const wx of wheelTracks) {
    const grad = ctx.createLinearGradient(wx - 48, 0, wx + 48, 0);
    grad.addColorStop(0, 'rgba(10,12,15,0)');
    grad.addColorStop(0.5, 'rgba(10,12,15,0.42)');
    grad.addColorStop(1, 'rgba(10,12,15,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(wx - 48, 0, 96, 1024);
  }

  // Gravel/concrete dusty shoulders
  const leftSh = ctx.createLinearGradient(0, 0, 62, 0);
  leftSh.addColorStop(0, '#5a584f');
  leftSh.addColorStop(0.65, '#3b3e42');
  leftSh.addColorStop(1, '#252930');
  ctx.fillStyle = leftSh;
  ctx.fillRect(0, 0, 62, 1024);

  const rightSh = ctx.createLinearGradient(962, 0, 1024, 0);
  rightSh.addColorStop(0, '#252930');
  rightSh.addColorStop(0.35, '#3b3e42');
  rightSh.addColorStop(1, '#5a584f');
  ctx.fillStyle = rightSh;
  ctx.fillRect(962, 0, 62, 1024);

  // Crisp reflective edge lines
  ctx.fillStyle = '#eceff4';
  ctx.fillRect(58, 0, 14, 1024);
  ctx.fillRect(952, 0, 14, 1024);

  // Rumble strip notches along outer edges
  ctx.fillStyle = 'rgba(20, 22, 25, 0.45)';
  for (let y = 0; y < 1024; y += 24) {
    ctx.fillRect(42, y, 12, 10);
    ctx.fillRect(970, y, 12, 10);
  }

  // Double amber center median line with subtle gap
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(492, 0, 13, 1024);
  ctx.fillRect(519, 0, 13, 1024);

  // Raised reflective road studs (cat-eyes) down center
  for (let y = 32; y < 1024; y += 128) {
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(507, y, 10, 14);
  }

  // Crisp dashed white lane dividers
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  for (let y = 0; y < 1024; y += 128) {
    ctx.fillRect(274, y + 18, 11, 68);
    ctx.fillRect(739, y + 18, 11, 68);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createTerrainTextures(maxAnisotropy: number): MaterialTexturePair {
  const [canvas, ctx] = makeCanvas(512, 512);
  const [bCanvas, bCtx] = makeCanvas(256, 256);
  const rand = seededRand(909);

  // Lush Mediterranean/Anatolian olive meadow base
  ctx.fillStyle = '#3a4c2a';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, 256, 256);

  // Layered organic grass/soil blotches (seamless wrap feel)
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 8 + rand() * 28;
    const pick = rand();
    if (pick < 0.35) ctx.fillStyle = 'rgba(84, 88, 46, 0.20)';
    else if (pick < 0.72) ctx.fillStyle = 'rgba(40, 62, 28, 0.24)';
    else ctx.fillStyle = 'rgba(104, 92, 54, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blade texture speckles
  for (let i = 0; i < 8000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(98, 118, 58, 0.25)' : 'rgba(26, 38, 18, 0.28)';
    ctx.fillRect(x, y, 2, 3);
    if (i < 4000) {
      const bv = bright ? 165 : 95;
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x * 0.5, y * 0.5, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(32, 32);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(32, 32);

  return { map, bumpMap };
}

export function createConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const rand = seededRand(77);
  ctx.fillStyle = '#737982';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const shade = 96 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 4})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Expansion joint grid
  ctx.strokeStyle = 'rgba(25, 30, 38, 0.34)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle safety yellow depot edge markings
  ctx.fillStyle = 'rgba(245, 158, 11, 0.65)';
  ctx.fillRect(20, 20, 472, 10);
  ctx.fillRect(20, 482, 472, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWarehouseWallTexture(accentColor: string, maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#dce2ea';
  ctx.fillRect(0, 0, 512, 256);

  // Corrugated steel vertical siding
  for (let x = 0; x < 512; x += 12) {
    ctx.fillStyle = 'rgba(15,23,42,0.06)';
    ctx.fillRect(x, 0, 4, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x + 4, 0, 2, 256);
  }

  // Lower dark concrete plinth
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 204, 512, 52);

  // Brand accent stripe + crisp metallic fascia trim
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 30, 512, 26);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 56, 512, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, 28, 512, 2);

  // Subtle grime gradient along concrete plinth base
  const gGrad = ctx.createLinearGradient(0, 195, 0, 256);
  gGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
  gGrad.addColorStop(1, 'rgba(15, 23, 42, 0.35)');
  ctx.fillStyle = gGrad;
  ctx.fillRect(0, 195, 512, 61);

  // Upper clerestory tinted glass windows with sky reflections
  for (let x = 24; x < 490; x += 64) {
    const wGrad = ctx.createLinearGradient(x, 82, x + 46, 110);
    wGrad.addColorStop(0, '#0f2744');
    wGrad.addColorStop(0.55, '#1e4273');
    wGrad.addColorStop(1, '#3b6ea5');
    ctx.fillStyle = wGrad;
    ctx.fillRect(x, 82, 46, 28);
    ctx.fillStyle = 'rgba(224,242,254,0.34)';
    ctx.fillRect(x + 4, 86, 16, 7);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 82, 46, 28);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 22, 82, 2, 28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createShippingContainerTexture(
  baseHex: string,
  code: string,
  isDoorFace: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(isDoorFace ? 256 : 512, 256);
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Vertical corrugated steel ribs with sunlit highlight & deep groove shadow
  const step = isDoorFace ? 14 : 16;
  for (let x = 14; x < w - 14; x += step) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(x, 12, 5, h - 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(x + 5, 12, 3, h - 24);
  }

  // Heavy welded perimeter steel frame & corner castings
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.fillStyle = 'rgba(20, 24, 30, 0.72)';
  [
    [0, 0],
    [w - 22, 0],
    [0, h - 22],
    [w - 22, h - 22],
  ].forEach(([cx, cy]) => ctx.fillRect(cx, cy, 22, 22));
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  [
    [5, 5],
    [w - 17, 5],
    [5, h - 17],
    [w - 17, h - 17],
  ].forEach(([cx, cy]) => ctx.fillRect(cx, cy, 12, 12));

  // Subtle lower road-grime weathering
  const grime = ctx.createLinearGradient(0, h - 64, 0, h);
  grime.addColorStop(0, 'rgba(0,0,0,0)');
  grime.addColorStop(1, 'rgba(18,14,10,0.42)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, h - 64, w, 64);

  if (isDoorFace) {
    // Center rubber gasket split
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(w / 2 - 4, 12, 8, h - 24);
    // 4 vertical chrome locking bars
    [w * 0.24, w * 0.4, w * 0.6, w * 0.76].forEach((bx) => {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(bx - 3, 14, 6, h - 28);
      ctx.fillStyle = '#475569';
      ctx.fillRect(bx + 1, 14, 2, h - 28);
      // Locking cams & latch handles
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx - 6, 130, 12, 22);
    });
    // Weight & ISO label
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(code, 28, 46);
    ctx.font = '10px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillText('MAX 30.48t', 28, 62);
    ctx.fillText('2.6m HIGH', 152, 62);
  } else {
    // Stenciled logistics branding + ISO code + amber safety markings
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.font = 'bold 34px "Chakra Petch", sans-serif';
    ctx.fillText('YOLKAPTAN', 42, 118);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('LOGISTICS · TÜRKİYE', 44, 140);
    ctx.font = 'bold 14px monospace';
    ctx.fillText(code, 342, 46);
    ctx.font = '11px monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText('45G1 · 30.480 KG', 342, 64);

    // Subtle reflective hazard dots along bottom rail
    for (let x = 28; x < w - 28; x += 68) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x, h - 18, 28, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createShippingContainerBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 256);
  for (let x = 14; x < 498; x += 16) {
    ctx.fillStyle = '#383838';
    ctx.fillRect(x, 12, 5, 232);
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(x + 5, 12, 6, 232);
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 246);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createSkyDomeTexture(timeOfDay: 'morning' | 'sunset' | 'night'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);

  if (timeOfDay === 'sunset') {
    grad.addColorStop(0.0, '#0a3f92');
    grad.addColorStop(0.28, '#1e6cc4');
    grad.addColorStop(0.41, '#4c99de');
    grad.addColorStop(0.465, '#9fc2d8');
    grad.addColorStop(0.505, '#f2c179');
    grad.addColorStop(0.545, '#ffbe63');
    grad.addColorStop(0.62, '#d88e52');
    grad.addColorStop(1.0, '#4f3a2e');
  } else if (timeOfDay === 'morning') {
    grad.addColorStop(0.0, '#0c4396');
    grad.addColorStop(0.24, '#1f6bd1');
    grad.addColorStop(0.39, '#3e8ce0');
    grad.addColorStop(0.465, '#64aceb');
    grad.addColorStop(0.515, '#92c9f2');
    grad.addColorStop(0.57, '#c7e3f7');
    grad.addColorStop(1.0, '#8fb2cc');
  } else {
    grad.addColorStop(0.0, '#050811');
    grad.addColorStop(0.45, '#0b1429');
    grad.addColorStop(0.62, '#162544');
    grad.addColorStop(1.0, '#080c15');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  const rand = seededRand(timeOfDay === 'night' ? 88 : 55);
  if (timeOfDay === 'night') {
    for (let i = 0; i < 420; i++) {
      const sx = rand() * 1024;
      const sy = rand() * 255;
      const sr = rand() > 0.85 ? 1.8 : 1.0;
      const alpha = 0.45 + rand() * 0.55;
      ctx.fillStyle = `rgba(241, 245, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    const mg = ctx.createRadialGradient(740, 128, 6, 740, 128, 48);
    mg.addColorStop(0, 'rgba(248, 250, 255, 0.95)');
    mg.addColorStop(0.3, 'rgba(220, 234, 255, 0.35)');
    mg.addColorStop(1, 'rgba(220, 234, 255, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(740, 128, 48, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Rich warm atmospheric glow around sun position
    const sunX = timeOfDay === 'sunset' ? 680 : 320;
    const sunY = timeOfDay === 'sunset' ? 248 : 178;
    const sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 210);
    sg.addColorStop(0, 'rgba(255, 253, 238, 1.0)');
    sg.addColorStop(0.18, timeOfDay === 'sunset' ? 'rgba(255, 210, 120, 0.88)' : 'rgba(255, 246, 200, 0.58)');
    sg.addColorStop(0.45, timeOfDay === 'sunset' ? 'rgba(255, 162, 74, 0.34)' : 'rgba(200, 228, 255, 0.22)');
    sg.addColorStop(1, 'rgba(255, 160, 80, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 210, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted multi-puff volumetric cumulus clouds in the visible sky & horizon band
    const cloudCount = timeOfDay === 'morning' ? 38 : 65;
    for (let i = 0; i < cloudCount; i++) {
      const cx = rand() * 1024;
      const cy = timeOfDay === 'morning' ? 115 + rand() * 135 : 62 + rand() * 178;
      const baseW = timeOfDay === 'morning' ? 42 + rand() * 88 : 55 + rand() * 165;
      const baseH = timeOfDay === 'morning' ? 14 + rand() * 24 : 11 + rand() * 26;

      if (timeOfDay === 'morning') {
        // Cool soft underside shadow of cumulus cloud
        const under = ctx.createRadialGradient(cx, cy + baseH * 0.25, 2, cx, cy + baseH * 0.22, baseW * 0.58);
        under.addColorStop(0, 'rgba(176, 206, 232, 0.72)');
        under.addColorStop(1, 'rgba(176, 206, 232, 0)');
        ctx.fillStyle = under;
        ctx.beginPath();
        ctx.ellipse(cx, cy + baseH * 0.22, baseW * 0.62, baseH * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cluster of fluffy sunlit white cloud lobes
        const puffs = 4 + Math.floor(rand() * 4);
        for (let p = 0; p < puffs; p++) {
          const px = cx + (p / Math.max(1, puffs - 1) - 0.5) * baseW * 0.85 + (rand() - 0.5) * 14;
          const py = cy - (1 - Math.abs((p / Math.max(1, puffs - 1)) - 0.5) * 1.8) * baseH * 0.42 + (rand() - 0.5) * 6;
          const pr = baseH * (0.62 + rand() * 0.58);
          const puffG = ctx.createRadialGradient(px, py - pr * 0.25, 1, px, py, pr);
          puffG.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
          puffG.addColorStop(0.55, 'rgba(244, 249, 255, 0.82)');
          puffG.addColorStop(1, 'rgba(220, 236, 252, 0)');
          ctx.fillStyle = puffG;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const cGrad = ctx.createRadialGradient(cx, cy - baseH * 0.22, 3, cx, cy, baseW * 0.5);
        cGrad.addColorStop(0, 'rgba(255, 244, 222, 0.82)');
        cGrad.addColorStop(0.52, 'rgba(255, 206, 152, 0.42)');
        cGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, baseW * 0.5, baseH, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSolarFlareTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  const cx = 256;
  const cy = 256;

  // Wide soft golden atmospheric halo
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 240);
  halo.addColorStop(0.0, 'rgba(255, 255, 244, 1.0)');
  halo.addColorStop(0.08, 'rgba(255, 230, 150, 0.92)');
  halo.addColorStop(0.24, 'rgba(255, 180, 72, 0.42)');
  halo.addColorStop(0.52, 'rgba(255, 140, 48, 0.14)');
  halo.addColorStop(1.0, 'rgba(255, 120, 40, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp radiating starburst diffraction spikes (just like golden-hour camera lens!)
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 16; i++) {
    ctx.rotate(Math.PI / 8);
    const len = i % 2 === 0 ? 245 : 155;
    const width = i % 2 === 0 ? 6 : 3;
    const rGrad = ctx.createLinearGradient(0, 0, len, 0);
    rGrad.addColorStop(0, 'rgba(255, 248, 210, 0.72)');
    rGrad.addColorStop(0.45, 'rgba(255, 200, 100, 0.25)');
    rGrad.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.moveTo(0, -width);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, width);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLightboxNameplateTexture(label: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#fff3d6';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 18;
  ctx.font = 'italic bold 66px "Georgia", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTrailerSideTexture(baseColor: string, label: string, accentColor: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 512);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 1024, 512);

  // Realistic vertical aluminum ribbing
  for (let x = 0; x < 1024; x += 28) {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, 0, 4, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 4, 0, 3, 512);
  }

  // Sweeping dynamic corporate graphic
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(0, 340);
  ctx.lineTo(1024, 310);
  ctx.lineTo(1024, 396);
  ctx.lineTo(0, 426);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
  ctx.fillRect(0, 420, 1024, 30);

  // Subtle metallic frame trim
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 1010, 498);

  // ECE-104 reflective rear/side safety conspicuity tape
  for (let x = 28; x < 996; x += 84) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, 466, 36, 12);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(x + 36, 466, 28, 12);
  }

  // Crisp lettering
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 88px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 512, 192);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
  ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('İSTANBUL LOJİSTİK HATTI  •  ISO 9001', 512, 268);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTrailerRearDoorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#d8dfe8';
  ctx.fillRect(0, 0, 512, 512);

  // Center door seam
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(252, 0, 8, 512);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, 496, 496);

  // Dual vertical stainless lock bars per door
  ctx.fillStyle = '#94a3b8';
  [112, 184, 320, 392].forEach((bx) => {
    ctx.fillRect(bx, 18, 12, 476);
    ctx.fillStyle = '#475569';
    ctx.fillRect(bx - 6, 300, 24, 16);
    ctx.fillStyle = '#94a3b8';
  });

  // Reflective yellow/red heavy-vehicle chevron plates
  const plates = [36, 366];
  for (const px of plates) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(px, 412, 110, 44);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 8;
    ctx.strokeRect(px + 4, 416, 102, 36);
  }

  // Speed limit sticker circles (80 / 90)
  [
    { x: 96, txt: '80' },
    { x: 416, txt: '90' },
  ].forEach((st) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(st.x, 128, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 30px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.txt, st.x, 130);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 118);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadSignTexture(cityName: string, accent: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 288);
  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 1024, 288);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, 992, 256);
  ctx.fillStyle = accent;
  ctx.fillRect(24, 24, 30, 240);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 104px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cityName.toLocaleUpperCase('tr-TR'), 536, 118);

  ctx.fillStyle = '#fde68a';
  ctx.font = '600 40px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('LOJİSTİK MERKEZİ  •  SAĞ ŞERİT ÇIKIŞI', 536, 212);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLicensePlateTexture(plate: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 34, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TR', 17, 46);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.fillText(plate, 146, 44);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface DashboardGaugeState {
  speedKmh: number;
  rpm: number;
  gearLabel: string;
  fuelPct: number;
  dirtPct: number;
  damagePct: number;
  signalLeft: boolean;
  signalRight: boolean;
  headlightsOn: boolean;
  beaconsOn: boolean;
  retarderOn: boolean;
  handbrake: boolean;
  blinkOn: boolean;
}

export interface DashboardController {
  texture: THREE.CanvasTexture;
  update: (state: DashboardGaugeState) => void;
  dispose: () => void;
}

export function createDashboardController(): DashboardController {
  const [bgCanvas, bgCtx] = makeCanvas(1024, 288);
  const [canvas, ctx] = makeCanvas(1024, 288);

  // Pre-render static instrument cluster bezel, dial scales & ticks once for ultra-fast redraws
  bgCtx.fillStyle = '#090d13';
  bgCtx.fillRect(0, 0, 1024, 288);

  // Brushed aluminum outer frame
  bgCtx.strokeStyle = '#334155';
  bgCtx.lineWidth = 10;
  bgCtx.strokeRect(7, 7, 1010, 274);
  bgCtx.strokeStyle = '#1e293b';
  bgCtx.lineWidth = 3;
  bgCtx.strokeRect(14, 14, 996, 260);

  const startAng = Math.PI * 0.72;
  const sweepAng = Math.PI * 1.56;

  const drawStaticDial = (
    cx: number,
    cy: number,
    r: number,
    majorTicks: number,
    maxLabelVal: number,
    unitLabel: string,
    isRpm: boolean
  ) => {
    // Dark recessed dial face
    const faceG = bgCtx.createRadialGradient(cx, cy, 8, cx, cy, r + 14);
    faceG.addColorStop(0, '#141c28');
    faceG.addColorStop(0.85, '#0b1017');
    faceG.addColorStop(1, '#1e293b');
    bgCtx.fillStyle = faceG;
    bgCtx.beginPath();
    bgCtx.arc(cx, cy, r + 14, 0, Math.PI * 2);
    bgCtx.fill();

    // Subtle track arc
    bgCtx.strokeStyle = '#253041';
    bgCtx.lineWidth = 12;
    bgCtx.beginPath();
    bgCtx.arc(cx, cy, r - 4, startAng, startAng + sweepAng);
    bgCtx.stroke();

    if (isRpm) {
      // Green eco band (10..17 x100)
      bgCtx.strokeStyle = '#10b981';
      bgCtx.lineWidth = 7;
      bgCtx.beginPath();
      bgCtx.arc(cx, cy, r - 4, startAng + sweepAng * 0.36, startAng + sweepAng * 0.68);
      bgCtx.stroke();
      // Amber warning band (17..21 x100)
      bgCtx.strokeStyle = '#f59e0b';
      bgCtx.beginPath();
      bgCtx.arc(cx, cy, r - 4, startAng + sweepAng * 0.68, startAng + sweepAng * 0.84);
      bgCtx.stroke();
      // Redline band (21..25 x100)
      bgCtx.strokeStyle = '#ef4444';
      bgCtx.beginPath();
      bgCtx.arc(cx, cy, r - 4, startAng + sweepAng * 0.84, startAng + sweepAng);
      bgCtx.stroke();
    } else {
      // Speedometer red overspeed band (90..120 km/h)
      bgCtx.strokeStyle = '#ef4444';
      bgCtx.lineWidth = 7;
      bgCtx.beginPath();
      bgCtx.arc(cx, cy, r - 4, startAng + sweepAng * 0.75, startAng + sweepAng);
      bgCtx.stroke();
    }

    // Minor ticks
    const minorTotal = majorTicks * 4;
    for (let i = 0; i <= minorTotal; i++) {
      const f = i / minorTotal;
      const a = startAng + f * sweepAng;
      const isMajor = i % 4 === 0;
      const rIn = isMajor ? r - 22 : r - 14;
      const rOut = r - 1;
      bgCtx.strokeStyle = f > (isRpm ? 0.84 : 0.75) ? '#ef4444' : isMajor ? '#e2e8f0' : '#64748b';
      bgCtx.lineWidth = isMajor ? 3.5 : 1.8;
      bgCtx.beginPath();
      bgCtx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      bgCtx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      bgCtx.stroke();

      if (isMajor) {
        const val = Math.round(f * maxLabelVal);
        const tx = cx + Math.cos(a) * (r - 38);
        const ty = cy + Math.sin(a) * (r - 38);
        bgCtx.fillStyle = '#cbd5e1';
        bgCtx.font = 'bold 16px "JetBrains Mono", monospace';
        bgCtx.textAlign = 'center';
        bgCtx.textBaseline = 'middle';
        bgCtx.fillText(String(val), tx, ty);
      }
    }

    bgCtx.fillStyle = '#64748b';
    bgCtx.font = 'bold 14px "JetBrains Mono", monospace';
    bgCtx.textAlign = 'center';
    bgCtx.fillText(unitLabel, cx, cy + 56);
  };

  drawStaticDial(186, 148, 102, 5, 25, 'D/D x100', true);
  drawStaticDial(838, 148, 102, 6, 120, 'KM/S', false);

  // Center multifunction LCD frame
  bgCtx.fillStyle = '#0d1420';
  bgCtx.fillRect(344, 34, 336, 220);
  bgCtx.strokeStyle = '#f59e0b';
  bgCtx.lineWidth = 3;
  bgCtx.strokeRect(344, 34, 336, 220);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const drawNeedle = (cx: number, cy: number, r: number, frac: number, color: string) => {
    const clamped = Math.max(0, Math.min(1, frac));
    const a = startAng + clamped * sweepAng;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(a) * 16, cy - Math.sin(a) * 16);
    ctx.lineTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
    ctx.stroke();

    // Inner bright tip highlight
    ctx.strokeStyle = '#fef2f2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28);
    ctx.lineTo(cx + Math.cos(a) * (r - 15), cy + Math.sin(a) * (r - 15));
    ctx.stroke();

    // Center hub cap
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  };

  let lastKey = '';
  const update = (st: DashboardGaugeState) => {
    const spdInt = Math.round(Math.max(0, Math.min(140, st.speedKmh)));
    const rpmRound = Math.round(st.rpm / 20) * 20;
    const fuelInt = Math.round(Math.max(0, Math.min(100, st.fuelPct)));
    const dmgInt = Math.round(Math.max(0, Math.min(100, st.damagePct)));
    const key = `${spdInt}|${rpmRound}|${st.gearLabel}|${fuelInt}|${dmgInt}|${st.signalLeft ? 1 : 0}${st.signalRight ? 1 : 0}${st.headlightsOn ? 1 : 0}${st.beaconsOn ? 1 : 0}${st.retarderOn ? 1 : 0}${st.handbrake ? 1 : 0}${st.blinkOn ? 1 : 0}`;
    if (key === lastKey) return;
    lastKey = key;

    ctx.drawImage(bgCanvas, 0, 0);

    // Live active arc progress glows
    const rpmFrac = Math.max(0, Math.min(1, st.rpm / 2500));
    const spdFrac = Math.max(0, Math.min(1, st.speedKmh / 120));

    ctx.strokeStyle = rpmFrac > 0.84 ? '#ef4444' : rpmFrac > 0.68 ? '#f59e0b' : '#22c55e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(186, 148, 86, startAng, startAng + rpmFrac * sweepAng);
    ctx.stroke();

    ctx.strokeStyle = spdFrac > 0.75 ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(838, 148, 86, startAng, startAng + spdFrac * sweepAng);
    ctx.stroke();

    // Digital readouts inside both dials
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.fillText(String(rpmRound), 186, 186);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 30px "JetBrains Mono", monospace';
    ctx.fillText(String(spdInt), 838, 186);

    // Analog rotating needles drawn over faces
    drawNeedle(186, 148, 102, rpmFrac, '#f59e0b');
    drawNeedle(838, 148, 102, spdFrac, '#ef4444');

    // Center LCD: Blinking green turn signal arrows at top corners
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = st.signalLeft && st.blinkOn ? '#22c55e' : '#1e293b';
    ctx.fillText('◀', 376, 62);
    ctx.fillStyle = st.signalRight && st.blinkOn ? '#22c55e' : '#1e293b';
    ctx.fillText('▶', 648, 62);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 16px "Chakra Petch", sans-serif';
    ctx.fillText('YOLKAPTAN', 512, 62);

    // Big center digital speed + gear badge
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 58px "JetBrains Mono", monospace';
    ctx.fillText(String(spdInt), 478, 118);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.fillText('km/s', 478, 152);

    // Gear badge box
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(558, 86, 94, 62);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.strokeRect(558, 86, 94, 62);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 36px "JetBrains Mono", monospace';
    ctx.fillText(st.gearLabel, 605, 119);

    // Fuel bar
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.fillText(`YAKIT %${fuelInt}`, 366, 178);
    ctx.textAlign = 'right';
    ctx.fillStyle = dmgInt > 20 ? '#ef4444' : '#10b981';
    ctx.fillText(dmgInt > 20 ? `HASAR %${dmgInt}` : 'BASINÇ: OK', 658, 178);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(366, 190, 292, 14);
    ctx.fillStyle = fuelInt < 20 ? '#ef4444' : fuelInt < 40 ? '#f59e0b' : '#22c55e';
    ctx.fillRect(366, 190, Math.round(292 * (fuelInt / 100)), 14);

    // Bottom indicator lamp pills (P / FAR / TEPE / RET)
    const lamps: Array<{ label: string; on: boolean; color: string; x: number }> = [
      { label: 'P', on: st.handbrake, color: '#ef4444', x: 366 },
      { label: 'FAR', on: st.headlightsOn, color: '#38bdf8', x: 438 },
      { label: 'TEPE', on: st.beaconsOn, color: '#f59e0b', x: 512 },
      { label: 'RET', on: st.retarderOn, color: '#a855f7', x: 588 },
    ];
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    for (const lp of lamps) {
      ctx.fillStyle = lp.on ? lp.color : '#17202e';
      ctx.fillRect(lp.x, 214, 66, 26);
      ctx.fillStyle = lp.on ? '#090d13' : '#475569';
      ctx.fillText(lp.label, lp.x + 33, 228);
    }

    texture.needsUpdate = true;
  };

  // Initial resting frame at 0 km/h idle 680 RPM
  update({
    speedKmh: 0,
    rpm: 680,
    gearLabel: 'N',
    fuelPct: 100,
    dirtPct: 0,
    damagePct: 0,
    signalLeft: false,
    signalRight: false,
    headlightsOn: true,
    beaconsOn: false,
    retarderOn: false,
    handbrake: false,
    blinkOn: false,
  });

  return {
    texture,
    update,
    dispose: () => texture.dispose(),
  };
}

export function createDashboardTexture(): THREE.CanvasTexture {
  return createDashboardController().texture;
}

export function createIstanbulBuildingTexture(variant: 'apt' | 'tower' | 'warm'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 1024);
  const rand = seededRand(variant === 'tower' ? 101 : variant === 'warm' ? 202 : 303);

  // Base facade tone with subtle vertical architectural gradient & plaster noise
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  if (variant === 'tower') {
    grad.addColorStop(0, '#2a3e57');
    grad.addColorStop(0.55, '#1e3046');
    grad.addColorStop(1, '#142030');
  } else if (variant === 'warm') {
    grad.addColorStop(0, '#d8c2a6');
    grad.addColorStop(0.75, '#c8ad8d');
    grad.addColorStop(1, '#8c7660');
  } else {
    grad.addColorStop(0, '#e3e8ee');
    grad.addColorStop(0.78, '#cfd6de');
    grad.addColorStop(1, '#98a3b0');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle facade grain / plaster weathering
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.045)';
    ctx.fillRect(rand() * 512, rand() * 1024, 3 + rand() * 16, 4 + rand() * 24);
  }

  if (variant === 'tower') {
    const cols = 8;
    const rows = 22;
    const cw = 512 / cols;
    const ch = 1024 / rows;

    // Reflective glass curtain wall panels with anodized aluminum mullions
    for (let r = 0; r < rows; r++) {
      const isMechFloor = r === 7 || r === 15;
      if (isMechFloor) {
        // Mechanical louver floor
        ctx.fillStyle = '#172334';
        ctx.fillRect(0, r * ch, 512, ch);
        ctx.fillStyle = '#0e1726';
        for (let ly = 4; ly < ch; ly += 6) {
          ctx.fillRect(0, r * ch + ly, 512, 2);
        }
        continue;
      }

      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * ch;
        const n = rand();
        const lit = n > 0.78;
        const glassG = ctx.createLinearGradient(x, y, x + cw, y + ch);
        if (lit) {
          glassG.addColorStop(0, '#fef3c7');
          glassG.addColorStop(0.55, '#e8c47a');
          glassG.addColorStop(1, '#a98548');
        } else if (n > 0.42) {
          glassG.addColorStop(0, '#5a94c8');
          glassG.addColorStop(0.45, '#305a84');
          glassG.addColorStop(1, '#1d3652');
        } else {
          glassG.addColorStop(0, '#44688c');
          glassG.addColorStop(1, '#17283d');
        }
        ctx.fillStyle = glassG;
        ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);

        // Diagonal sky reflection sheen across glass pane
        ctx.fillStyle = 'rgba(220, 240, 255, 0.14)';
        ctx.beginPath();
        ctx.moveTo(x + 4, y + ch - 8);
        ctx.lineTo(x + cw * 0.65, y + 4);
        ctx.lineTo(x + cw * 0.85, y + 4);
        ctx.lineTo(x + cw * 0.2, y + ch - 8);
        ctx.closePath();
        ctx.fill();

        // Aluminum mullions & interior spandrel bar
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
        ctx.fillRect(x + 3, y + ch - 11, cw - 6, 8);
      }
    }
    // Crisp dark vertical structural corner pilasters
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 10, 1024);
    ctx.fillRect(502, 0, 10, 1024);
  } else {
    // Realistic Turkish residential / mixed-use apartment facade
    const cols = 4;
    const rows = 10;
    const cw = 512 / cols;
    const ch = 1024 / rows;

    // Vertical structural plaster pilasters
    ctx.fillStyle = variant === 'warm' ? '#b89a78' : '#b7c1cc';
    for (let c = 0; c <= cols; c++) {
      ctx.fillRect(c * cw - 6, 0, 12, 1024);
    }

    for (let r = 0; r < rows; r++) {
      const y = r * ch;
      const isGround = r === rows - 1;

      // Horizontal floor slab cornice line + soft underside shadow
      ctx.fillStyle = variant === 'warm' ? '#9e8264' : '#9aa5b1';
      ctx.fillRect(0, y, 512, 8);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.fillRect(0, y + 8, 512, 6);

      if (isGround) {
        // Ground-floor Turkish street-level storefront arcade
        ctx.fillStyle = variant === 'warm' ? '#5c4b3c' : '#475569';
        ctx.fillRect(0, y + 6, 512, ch - 6);
        for (let c = 0; c < cols; c++) {
          const sx = c * cw + 12;
          const sy = y + 20;
          const sw = cw - 24;
          const sh = ch - 26;
          // Warm lit shop window
          const shopG = ctx.createLinearGradient(sx, sy, sx, sy + sh);
          shopG.addColorStop(0, '#475569');
          shopG.addColorStop(0.6, '#fef3c7');
          shopG.addColorStop(1, '#d97706');
          ctx.fillStyle = shopG;
          ctx.fillRect(sx, sy, sw, sh);
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 4;
          ctx.strokeRect(sx, sy, sw, sh);
          // Colorful shop awning strip
          const awningColors = ['#0f766e', '#b91c1c', '#1d4ed8', '#b45309'];
          ctx.fillStyle = awningColors[(c + (variant === 'warm' ? 1 : 0)) % awningColors.length];
          ctx.fillRect(sx - 4, sy - 6, sw + 8, 12);
        }
        continue;
      }

      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const hasBalcony = c === 1 || c === 2;
        const lit = rand() > 0.72;
        const winX = x + 22;
        const winY = y + 22;
        const winW = cw - 44;
        const winH = hasBalcony ? ch - 34 : ch - 46;

        // Window surround stone trim
        ctx.fillStyle = variant === 'warm' ? '#efe3d2' : '#f1f5f9';
        ctx.fillRect(winX - 5, winY - 5, winW + 10, winH + 10);

        // Recessed window glass with curtains/interior hint
        const wg = ctx.createLinearGradient(winX, winY, winX, winY + winH);
        if (lit) {
          wg.addColorStop(0, '#fde68a');
          wg.addColorStop(1, '#d99a3c');
        } else {
          wg.addColorStop(0, '#365470');
          wg.addColorStop(0.55, '#1e3044');
          wg.addColorStop(1, '#111c28');
        }
        ctx.fillStyle = wg;
        ctx.fillRect(winX, winY, winW, winH);

        // Soft interior curtain drapes
        if (!lit && rand() > 0.35) {
          ctx.fillStyle = 'rgba(241, 245, 249, 0.34)';
          ctx.fillRect(winX + 2, winY + 2, 12, winH - 4);
          ctx.fillRect(winX + winW - 14, winY + 2, 12, winH - 4);
        }

        // White PVC window frame & center mullion
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.strokeRect(winX, winY, winW, winH);
        ctx.beginPath();
        ctx.moveTo(winX + winW * 0.5, winY);
        ctx.lineTo(winX + winW * 0.5, winY + winH);
        ctx.moveTo(winX, winY + winH * 0.42);
        ctx.lineTo(winX + winW, winY + winH * 0.42);
        ctx.stroke();

        // Balcony railing + concrete slab + occasional flower box / AC unit
        if (hasBalcony) {
          const bY = y + ch - 34;
          // Recessed shadow behind balcony railing
          ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
          ctx.fillRect(x + 12, bY, cw - 24, 28);
          // Glass or dark wrought-iron railing slats
          ctx.strokeStyle = variant === 'warm' ? '#292524' : '#334155';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x + 10, bY + 2, cw - 20, 24);
          for (let rx = x + 18; rx < x + cw - 12; rx += 9) {
            ctx.beginPath();
            ctx.moveTo(rx, bY + 2);
            ctx.lineTo(rx, bY + 26);
            ctx.stroke();
          }
          // Balcony concrete slab lip
          ctx.fillStyle = variant === 'warm' ? '#cfc0ab' : '#b8c3cf';
          ctx.fillRect(x + 8, bY + 24, cw - 16, 8);
          if (rand() > 0.55) {
            // Tiny terrace greenery / flowerbox
            ctx.fillStyle = '#3f7d32';
            ctx.fillRect(x + 20, bY - 4, 26, 7);
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(x + 24, bY - 6, 6, 3);
            ctx.fillRect(x + 36, bY - 6, 6, 3);
          }
        } else {
          // Stone windowsill
          ctx.fillStyle = variant === 'warm' ? '#a68c70' : '#94a3b8';
          ctx.fillRect(winX - 7, winY + winH + 2, winW + 14, 7);
          // Occasional outdoor AC condenser unit
          if (rand() > 0.72) {
            ctx.fillStyle = '#e5e7eb';
            ctx.fillRect(x + cw - 24, winY + winH - 12, 16, 12);
            ctx.fillStyle = '#374151';
            ctx.beginPath();
            ctx.arc(x + cw - 17, winY + winH - 6, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

export function createIstanbulBuildingBumpTexture(variant: 'apt' | 'tower' | 'warm'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 512);

  if (variant === 'tower') {
    const cols = 8;
    const rows = 22;
    const cw = 256 / cols;
    const ch = 512 / rows;
    ctx.strokeStyle = '#d8d8d8';
    ctx.lineWidth = 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = '#484848';
        ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
        ctx.strokeRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
      }
    }
  } else {
    const cols = 4;
    const rows = 10;
    const cw = 256 / cols;
    const ch = 512 / rows;
    for (let r = 0; r < rows; r++) {
      // Raised floor ledges
      ctx.fillStyle = '#ececec';
      ctx.fillRect(0, r * ch, 256, 5);
      for (let c = 0; c < cols; c++) {
        // Recessed windows
        ctx.fillStyle = '#303030';
        ctx.fillRect(c * cw + 11, r * ch + 11, cw - 22, ch - 24);
        // Raised balcony rail & slab
        if (c === 1 || c === 2) {
          ctx.fillStyle = '#f2f2f2';
          ctx.fillRect(c * cw + 4, r * ch + ch - 5, cw - 8, 5);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createStationSignTexture(title: string, subtitle: string, accent: string, bg: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = accent;
  ctx.font = 'bold 62px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 62);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 256, 118);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLiveryTexture(liveryId: string, baseHex: string): THREE.CanvasTexture | null {
  if (liveryId === 'solid') return null;
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  if (liveryId === 'stripes') {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 220, 512, 46);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 276, 512, 22);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 306, 512, 18);
  } else if (liveryId === 'turkish') {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(230, 256, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(256, 256, 74, 0, Math.PI * 2);
    ctx.fill();
    // Stylized star
    ctx.fillStyle = '#f8fafc';
    ctx.save();
    ctx.translate(335, 256);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * 32;
      const y = Math.sin(a) * 32;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 412, 512, 18);
  } else if (liveryId === 'bosphorus') {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1d4ed8');
    grad.addColorStop(1, '#06b6d4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 340);
    ctx.bezierCurveTo(170, 260, 340, 410, 512, 300);
    ctx.stroke();
  } else if (liveryId === 'carbon') {
    ctx.fillStyle = '#181c24';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#262d38';
    for (let y = 0; y < 512; y += 16) {
      for (let x = 0; x < 512; x += 16) {
        if (((x + y) / 16) % 2 === 0) ctx.fillRect(x, y, 8, 8);
        else ctx.fillRect(x + 8, y + 8, 8, 8);
      }
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 240, 512, 14);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTurkishFlagTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 160);
  ctx.fillStyle = '#e30a17';
  ctx.fillRect(0, 0, 256, 160);

  // Outer white circle of crescent
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(92, 80, 42, 0, Math.PI * 2);
  ctx.fill();

  // Inner red cutout to form crescent
  ctx.fillStyle = '#e30a17';
  ctx.beginPath();
  ctx.arc(104, 80, 33.5, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 5-pointed star tilted slightly left toward crescent opening
  ctx.save();
  ctx.translate(152, 80);
  ctx.rotate(-Math.PI / 10);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 19 : 7.4;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStoneWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  const rand = seededRand(131);
  ctx.fillStyle = '#c8beab';
  ctx.fillRect(0, 0, 512, 256);
  // Subtle weathered plaster & stone blocks
  for (let i = 0; i < 4800; i++) {
    const shade = 165 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgba(${shade},${shade - 9},${shade - 22},0.28)`;
    ctx.fillRect(rand() * 512, rand() * 256, 3, 3);
  }
  ctx.strokeStyle = 'rgba(72,62,48,0.22)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const off = (y / 32) % 2 === 0 ? 0 : 28;
    for (let x = off; x < 512; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCobblestoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const rand = seededRand(212);
  ctx.fillStyle = '#5c6066';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    const off = (y / 16) % 2 === 0 ? 0 : 12;
    for (let x = -12; x < 268; x += 24) {
      const sh = 104 + Math.floor(rand() * 38);
      ctx.fillStyle = `rgb(${sh},${sh - 2},${sh - 4})`;
      ctx.fillRect(x + off + 1, y + 1, 21, 13);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createKahvehaneSignTexture(title: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#1d3a2c';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 42px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 66);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TAZE ÇAY · TAVLA · OKEY · MUHABBET', 256, 100);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTavlaBoardTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 160);
  ctx.fillStyle = '#6f401f';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = '#c8a97e';
  ctx.fillRect(10, 10, 112, 140);
  ctx.fillRect(134, 10, 112, 140);
  // Classic backgammon alternating triangles
  for (let side = 0; side < 2; side++) {
    const ox = side === 0 ? 10 : 134;
    for (let i = 0; i < 6; i++) {
      const tx = ox + i * (112 / 6);
      const tw = 112 / 6;
      ctx.fillStyle = i % 2 === 0 ? '#7c2d12' : '#1f2937';
      ctx.beginPath();
      ctx.moveTo(tx, 10);
      ctx.lineTo(tx + tw, 10);
      ctx.lineTo(tx + tw * 0.5, 62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? '#1f2937' : '#7c2d12';
      ctx.beginPath();
      ctx.moveTo(tx, 150);
      ctx.lineTo(tx + tw, 150);
      ctx.lineTo(tx + tw * 0.5, 98);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTunnelSignTexture(name: string, lengthLabel: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#0f3c2e';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, 256, 60);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`UZUNLUK: ${lengthLabel}  ·  FARLARINIZI AÇIN`, 256, 98);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMasallahBannerTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 112);
  ctx.fillStyle = '#0c1018';
  ctx.fillRect(0, 0, 512, 112);

  // Warm illuminated bevel border
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#f59e0b');
  grad.addColorStop(0.5, '#fef08a');
  grad.addColorStop(1, '#f59e0b');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 7;
  ctx.strokeRect(7, 7, 498, 98);

  // Inner pinstripe
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 80);

  // Glowing golden typography
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 54px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★  MAŞALLAH  ★', 256, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createYolpetCanopyTexture(anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 192);
  // Iconic navy-blue & solar-yellow highway station canopy palette
  const bg = ctx.createLinearGradient(0, 0, 0, 192);
  bg.addColorStop(0, '#0b2248');
  bg.addColorStop(0.7, '#0f2d5e');
  bg.addColorStop(1, '#081a38');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);

  // Bold golden-yellow bottom stripe + thin upper highlight
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 152, 1024, 34);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, 144, 1024, 8);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 1024, 10);

  // Stylized glowing flame/droplet emblem on left
  ctx.save();
  ctx.translate(105, 82);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, 6, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f2d5e';
  ctx.beginPath();
  ctx.arc(0, 6, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(22, 6, 16, 20);
  ctx.quadraticCurveTo(0, 32, -16, 20);
  ctx.quadraticCurveTo(-22, 6, 0, -18);
  ctx.fill();
  ctx.restore();

  // Brand title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 78px "Chakra Petch", sans-serif';
  ctx.fillText('YOLPET', 168, 92);

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ULTRAMARKET · EURO DIESEL · [G] YAKIT AL', 172, 128);

  // Right badge: 7/24 AÇIK
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.roundRect(816, 38, 176, 86, 14);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#fef9c3';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.fillText('7/24', 904, 77);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DİNLENME', 904, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createYolpetTotemTexture(anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#0c234b';
  ctx.fillRect(0, 0, 256, 512);

  // Golden side rails
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 12, 512);
  ctx.fillRect(244, 0, 12, 512);

  // Top header logo
  ctx.fillStyle = '#facc15';
  ctx.fillRect(12, 12, 232, 92);
  ctx.fillStyle = '#0f2d5e';
  ctx.font = 'bold 54px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('YOLPET', 128, 72);
  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TÜRKİYE AKARYAKIT', 128, 96);

  // Digital fuel price rows
  const rows: Array<{ label: string; price: string; color: string }> = [
    { label: 'MOTORİN', price: '43.85', color: '#4ade80' },
    { label: 'PRO DİZEL', price: '45.10', color: '#38bdf8' },
    { label: 'BENZİN 95', price: '44.20', color: '#facc15' },
    { label: 'OTOGAZ LPG', price: '26.40', color: '#fb923c' },
  ];

  rows.forEach((row, idx) => {
    const y = 128 + idx * 78;
    ctx.fillStyle = '#061124';
    ctx.beginPath();
    ctx.roundRect(22, y, 212, 66, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.label, 32, y + 40);

    ctx.textAlign = 'right';
    ctx.fillStyle = row.color;
    ctx.font = 'bold 28px "Chakra Petch", sans-serif';
    ctx.fillText(row.price, 224, y + 42);
  });

  // Bottom amenities icons bar
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(12, 444, 232, 56);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('WC · MARKET · KAFE', 128, 479);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createYolpetWashTexture(anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 192);
  const bg = ctx.createLinearGradient(0, 0, 1024, 0);
  bg.addColorStop(0, '#075985');
  bg.addColorStop(0.5, '#0284c7');
  bg.addColorStop(1, '#075985');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);

  // Clean stripes
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 152, 1024, 40);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 144, 1024, 8);

  // Sparkling water droplet icon
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(98, 82, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.moveTo(98, 52);
  ctx.quadraticCurveTo(122, 82, 114, 98);
  ctx.quadraticCurveTo(98, 112, 82, 98);
  ctx.quadraticCurveTo(74, 82, 98, 52);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px "Chakra Petch", sans-serif';
  ctx.fillText('OTOMATİK TIR YIKAMA', 156, 86);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('KÖPÜKLÜ FIRÇA · ALT YIKAMA · CİLA · [Y] TUŞU', 158, 126);

  ctx.fillStyle = '#059669';
  ctx.beginPath();
  ctx.roundRect(852, 42, 140, 82, 12);
  ctx.fill();
  ctx.fillStyle = '#f0fdf4';
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px "Chakra Petch", sans-serif';
  ctx.fillText('AÇIK', 922, 80);
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('GİRİŞ ↓', 922, 109);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createYolpetMarketTexture(anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 112);
  ctx.fillStyle = '#0f2d5e';
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 92, 512, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 38px "Chakra Petch", sans-serif';
  ctx.fillText('ULTRAMARKET & KAFE', 256, 52);
  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SICAK ÇAY · KAHVE · TEMİZ WC · 7/24', 256, 80);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createAtaturkPlaqueTexture(anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#171412');
  grad.addColorStop(0.5, '#29221d');
  grad.addColorStop(1, '#14110f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#e5b95c';
  ctx.lineWidth = 9;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = '#a37b2c';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 212);

  // Subtle crescent & star emblem at top center
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(256, 52, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(252, 52, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(256, 52, 9.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(265, 52, 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 31px "Chakra Petch", sans-serif';
  ctx.fillText('GAZİ M. KEMAL ATATÜRK', 256, 112);

  ctx.fillStyle = '#e5b95c';
  ctx.font = 'bold 23px "Chakra Petch", sans-serif';
  ctx.fillText('1881  -  193∞', 256, 148);

  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('YURTTA SULH, CİHANDA SULH', 256, 184);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NE MUTLU TÜRKÜM DİYENE', 256, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createAtaturkPortraitMedallionTexture(anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Outer gilded ring
  const rimGrad = ctx.createRadialGradient(128, 128, 56, 128, 128, 122);
  rimGrad.addColorStop(0, '#422c14');
  rimGrad.addColorStop(0.76, '#6e4e26');
  rimGrad.addColorStop(0.88, '#e8be62');
  rimGrad.addColorStop(1, '#9c6e21');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  // Inner dark bronze recessed medallion
  const innerGrad = ctx.createRadialGradient(118, 108, 12, 128, 128, 96);
  innerGrad.addColorStop(0, '#3a291a');
  innerGrad.addColorStop(1, '#1e1610');
  ctx.fillStyle = innerGrad;
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.fill();

  // Laurel wreath arcs at bottom left & right
  ctx.strokeStyle = '#d4a64a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 86, Math.PI * 0.62, Math.PI * 0.94);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 128, 86, Math.PI * 0.06, Math.PI * 0.38);
  ctx.stroke();

  // Clean sculpted Kocatepe profile relief silhouette in warm brushed gold
  const silGrad = ctx.createLinearGradient(80, 56, 175, 200);
  silGrad.addColorStop(0, '#fbe094');
  silGrad.addColorStop(0.55, '#d49d3a');
  silGrad.addColorStop(1, '#8c5e18');
  ctx.fillStyle = silGrad;
  ctx.beginPath();
  // Head crown + swept-back hair -> brow -> nose -> mustache/lips -> chin -> neck -> greatcoat lapel & shoulders
  ctx.moveTo(106, 62);
  ctx.bezierCurveTo(132, 50, 158, 60, 160, 84);
  ctx.lineTo(164, 96);
  ctx.lineTo(174, 112); // nose bridge & tip
  ctx.lineTo(164, 118);
  ctx.lineTo(166, 128); // upper lip
  ctx.lineTo(162, 134); // lower lip
  ctx.lineTo(164, 144); // firm chin
  ctx.lineTo(148, 152);
  ctx.lineTo(145, 168);
  ctx.bezierCurveTo(168, 178, 182, 198, 182, 212);
  ctx.arc(128, 128, 92, 0.72, 2.42);
  ctx.bezierCurveTo(78, 198, 88, 176, 106, 166);
  ctx.lineTo(104, 142);
  ctx.bezierCurveTo(88, 124, 86, 84, 106, 62);
  ctx.closePath();
  ctx.fill();

  // Crisp gold border & star crest above silhouette
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(128, 34, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#f5d27a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 97, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createBusDestinationTexture(
  routeTitle: string,
  accentHex = '#fbbf24'
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 96);
  ctx.fillStyle = '#05080f';
  ctx.fillRect(0, 0, 512, 96);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);

  // Simulated amber/cyan LED matrix dot grid backdrop
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let gx = 10; gx < 504; gx += 8) {
    for (let gy = 10; gy < 88; gy += 8) {
      ctx.fillRect(gx, gy, 3, 3);
    }
  }

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(14, 16, 76, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VIP', 52, 49);

  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 10;
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(routeTitle.slice(0, 24), 106, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAtaturkCrestTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, 244, 116);

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(44, 64, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(41, 64, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(45, 64, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(54, 64, 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 28px "Chakra Petch", sans-serif';
  ctx.fillText('K. ATATÜRK', 82, 54);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('1881 - 193∞', 82, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


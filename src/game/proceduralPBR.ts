import * as THREE from 'three';

export interface ProceduralPBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap?: THREE.CanvasTexture;
}

/**
 * Computes a seamless local-cavity Ambient Occlusion texture (linear, channel 0)
 * from a periodic height field so mortar joints, cobble gaps & concrete seams catch
 * physically grounded indirect diffuse & specular occlusion.
 */
function heightFieldToAOTexture(
  height: Float32Array,
  w: number,
  h: number,
  strength: number,
  wrapS: THREE.Wrapping,
  wrapT: THREE.Wrapping,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const r = 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = height[y * w + x];
      let occ = 0;
      let count = 0;
      for (let oy = -r; oy <= r; oy += r) {
        const ny = (y + oy + h) % h;
        for (let ox = -r; ox <= r; ox += r) {
          if (ox === 0 && oy === 0) continue;
          const nx = (x + ox + w) % w;
          const diff = height[ny * w + nx] - c;
          if (diff > 0) occ += diff;
          count++;
        }
      }
      const avgOcc = count > 0 ? occ / count : 0;
      const ao = Math.max(0.28, Math.min(1.0, 1.0 - avgOcc * strength));
      const v = Math.round(ao * 255);
      const idx = (y * w + x) * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = finalizeLinearTexture(canvas, wrapS, wrapT, maxAnisotropy);
  tex.channel = 0;
  return tex;
}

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

// Fast deterministic integer hash returning [0, 1) that tiles seamlessly with period (px, py)
function periodicHash(ix: number, iy: number, px: number, py: number, seed: number): number {
  const x = ((ix % px) + px) % px;
  const y = ((iy % py) + py) % py;
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

// Seamless periodic bilinear value noise on [0, 1) domain
function periodicNoise(u: number, v: number, freqX: number, freqY: number, seed: number): number {
  const fx = u * freqX;
  const fy = v * freqY;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = smoothstep(fx - ix);
  const ty = smoothstep(fy - iy);
  const n00 = periodicHash(ix, iy, freqX, freqY, seed);
  const n10 = periodicHash(ix + 1, iy, freqX, freqY, seed);
  const n01 = periodicHash(ix, iy + 1, freqX, freqY, seed);
  const n11 = periodicHash(ix + 1, iy + 1, freqX, freqY, seed);
  const nx0 = n00 + (n10 - n00) * tx;
  const nx1 = n01 + (n11 - n01) * tx;
  return nx0 + (nx1 - nx0) * ty;
}

// Seamless multi-octave periodic FBM returning [0, 1]
function periodicFBM(u: number, v: number, baseFreqX: number, baseFreqY: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = baseFreqX;
  let fy = baseFreqY;
  for (let o = 0; o < octaves; o++) {
    sum += amp * periodicNoise(u, v, fx, fy, seed + o * 97);
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

// Seamless periodic ridged multifractal noise (sharp geological ridges & cracks)
export function periodicRidgedFBM(
  u: number,
  v: number,
  baseFreqX: number,
  baseFreqY: number,
  octaves: number,
  seed: number
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = baseFreqX;
  let fy = baseFreqY;
  for (let o = 0; o < octaves; o++) {
    const n = periodicNoise(u, v, fx, fy, seed + o * 131);
    const ridge = 1 - Math.abs(n * 2 - 1);
    sum += amp * ridge * ridge;
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

// Seamless periodic Worley / cellular (Voronoi) noise returning [0, 1]
export function periodicWorley(u: number, v: number, cellsX: number, cellsY: number, seed: number): number {
  const gx = u * cellsX;
  const gy = v * cellsY;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  let minDistSq = 4.0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dy;
      const px = cx + periodicHash(cx, cy, cellsX, cellsY, seed);
      const py = cy + periodicHash(cx, cy, cellsX, cellsY, seed + 53);
      const ddx = px - gx;
      const ddy = py - gy;
      const d2 = ddx * ddx + ddy * ddy;
      if (d2 < minDistSq) minDistSq = d2;
    }
  }
  return Math.min(1, Math.sqrt(minDistSq));
}

// Seamless domain-warped FBM for highly organic, non-repeating meadow & weathering patterns
export function domainWarpedFBM(
  u: number,
  v: number,
  baseFreqX: number,
  baseFreqY: number,
  octaves: number,
  seed: number,
  warpStrength = 0.08
): number {
  const wx = (periodicFBM(u, v, baseFreqX, baseFreqY, 2, seed + 19) - 0.5) * warpStrength;
  const wy = (periodicFBM(u + 0.37, v + 0.61, baseFreqX, baseFreqY, 2, seed + 71) - 0.5) * warpStrength;
  return periodicFBM(((u + wx) % 1 + 1) % 1, ((v + wy) % 1 + 1) % 1, baseFreqX, baseFreqY, octaves, seed);
}

// Converts a scalar height buffer [0..1] into a seamless tangent-space normal map DataTexture (linear space)
function heightFieldToNormalTexture(
  height: Float32Array,
  w: number,
  h: number,
  strength: number,
  wrapS: THREE.Wrapping,
  wrapT: THREE.Wrapping,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const repeatX = wrapS === THREE.RepeatWrapping;

  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = repeatX ? (x - 1 + w) % w : Math.max(0, x - 1);
      const xp = repeatX ? (x + 1) % w : Math.min(w - 1, x + 1);

      // Sobel filter for crisp, low-noise tangent normals
      const tl = height[ym * w + xm];
      const tc = height[ym * w + x];
      const tr = height[ym * w + xp];
      const ml = height[y * w + xm];
      const mr = height[y * w + xp];
      const bl = height[yp * w + xm];
      const bc = height[yp * w + x];
      const br = height[yp * w + xp];

      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      data[idx] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function finalizeLinearTexture(
  canvas: HTMLCanvasElement,
  wrapS: THREE.Wrapping,
  wrapT: THREE.Wrapping,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function finalizeSRGBTexture(
  canvas: HTMLCanvasElement,
  wrapS: THREE.Wrapping,
  wrapT: THREE.Wrapping,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Full procedural PBR highway asphalt set:
 * - Seamless FBM aggregate grain, paver lane seams, weathered wheel polish tracks,
 *   rumble strips, reflective cat-eyes, dusty gravel shoulders, crisp road markings.
 * - Paired tangent-space normalMap & linear roughnessMap so tire tracks gleam subtly
 *   while aggregate & shoulders stay authentically matte under sun & GI light.
 */
export function createAsphaltPBR(maxAnisotropy: number, isMobile = false): ProceduralPBRSet {
  const size = isMobile ? 512 : 1024;
  const dataSize = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(dataSize, dataSize);
  const height = new Float32Array(dataSize * dataSize);
  const rImg = rCtx.createImageData(dataSize, dataSize);
  const rData = rImg.data;
  const rand = seededRand(420);

  // Build seamless periodic height + roughness fields
  for (let y = 0; y < dataSize; y++) {
    const v = y / dataSize;
    for (let x = 0; x < dataSize; x++) {
      const u = x / dataSize;
      const coarse = periodicFBM(u, v, 8, 8, 3, 17);
      const fine = periodicHash(x, y, dataSize, dataSize, 91);
      const streak = periodicNoise(u, v, 24, 4, 211);

      let h = coarse * 0.48 + fine * 0.42 + streak * 0.1;
      let rough = 0.78 + coarse * 0.14 + (fine - 0.5) * 0.08;

      // Wheel polish tracks (smooth & slightly depressed)
      const wheelTracksU = [132 / 1024, 286 / 1024, 682 / 1024, 836 / 1024];
      for (const wu of wheelTracksU) {
        const d = Math.abs(u - wu) / 0.052;
        if (d < 1.0) {
          const k = 1 - d * d;
          rough -= k * 0.3;
          h = h * (1 - k * 0.42) + 0.48 * (k * 0.42);
        }
      }

      // Dusty gravel shoulders (rougher, grainier)
      if (u < 62 / 1024 || u > 962 / 1024) {
        const edgeK = u < 62 / 1024 ? 1 - u / (62 / 1024) : (u - 962 / 1024) / (62 / 1024);
        rough = Math.max(rough, 0.88 + edgeK * 0.09);
        h = Math.min(1, h + (fine - 0.35) * 0.3 * edgeK);
      }

      // Rumble strips along outer edges
      const rowMod = (y * 2) % 24;
      if (((u >= 42 / 1024 && u <= 54 / 1024) || (u >= 970 / 1024 && u <= 982 / 1024)) && rowMod < 10) {
        h -= 0.28;
        rough = 0.94;
      }

      // Raised cat-eye studs down center median
      const studMod = (y * 2) % 128;
      if (u >= 507 / 1024 && u <= 517 / 1024 && studMod >= 32 && studMod <= 46) {
        h = 0.98;
        rough = 0.22;
      }

      height[y * dataSize + x] = Math.max(0, Math.min(1, h));
      const rv = Math.max(0, Math.min(255, Math.round(rough * 255)));
      const idx = (y * dataSize + x) * 4;
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  // Scale helper for drawing crisp markings at 512 or 1024
  const sc = size / 1024;
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, size, size);

  // Subtle FBM tonal variation baked underneath aggregate speckles
  const tileImg = ctx.getImageData(0, 0, size, size);
  const tData = tileImg.data;
  for (let y = 0; y < size; y++) {
    const sy = Math.min(dataSize - 1, Math.floor((y * dataSize) / size));
    for (let x = 0; x < size; x++) {
      const sx = Math.min(dataSize - 1, Math.floor((x * dataSize) / size));
      const hVal = height[sy * dataSize + sx];
      const delta = (hVal - 0.5) * 34;
      const idx = (y * size + x) * 4;
      tData[idx] = Math.max(0, Math.min(255, tData[idx] + delta));
      tData[idx + 1] = Math.max(0, Math.min(255, tData[idx + 1] + delta + 1));
      tData[idx + 2] = Math.max(0, Math.min(255, tData[idx + 2] + delta + 2));
    }
  }
  ctx.putImageData(tileImg, 0, 0);

  // Fine mineral aggregate flecks (crushed basalt + quartz glints)
  const fleckCount = isMobile ? 16000 : 32000;
  for (let i = 0; i < fleckCount; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const bright = rand() > 0.92;
    const v = bright ? 66 + Math.floor(rand() * 28) : 24 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    const sz = rand() > 0.72 ? 2.5 * sc : 1.5 * sc;
    ctx.fillRect(x, y, Math.max(1, sz), Math.max(1, sz));
  }

  // Longitudinal paving lane seam
  ctx.fillStyle = 'rgba(15,17,21,0.22)';
  ctx.fillRect(262 * sc, 0, 240 * sc, size);
  ctx.fillStyle = 'rgba(10,12,16,0.45)';
  ctx.fillRect(500 * sc, 0, 3 * sc, size);

  // Subtle hair-thin sealed tar cracks (periodic feel)
  ctx.strokeStyle = 'rgba(12,14,18,0.48)';
  ctx.lineWidth = Math.max(1, 1.8 * sc);
  for (let c = 0; c < 6; c++) {
    let cx = (90 + rand() * 820) * sc;
    let cy = rand() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (rand() - 0.5) * 26 * sc;
      cy += (14 + rand() * 22) * sc;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Dark tire polish tracks in all 4 wheel paths
  const wheelTracks = [132, 286, 682, 836];
  for (const wx of wheelTracks) {
    const gx = wx * sc;
    const gw = 52 * sc;
    const grad = ctx.createLinearGradient(gx - gw, 0, gx + gw, 0);
    grad.addColorStop(0, 'rgba(10,12,15,0)');
    grad.addColorStop(0.5, 'rgba(10,12,15,0.44)');
    grad.addColorStop(1, 'rgba(10,12,15,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - gw, 0, gw * 2, size);
  }

  // Gravel/concrete dusty shoulders
  const leftSh = ctx.createLinearGradient(0, 0, 62 * sc, 0);
  leftSh.addColorStop(0, '#625f53');
  leftSh.addColorStop(0.62, '#3d4045');
  leftSh.addColorStop(1, '#252930');
  ctx.fillStyle = leftSh;
  ctx.fillRect(0, 0, 62 * sc, size);

  const rightSh = ctx.createLinearGradient(962 * sc, 0, size, 0);
  rightSh.addColorStop(0, '#252930');
  rightSh.addColorStop(0.38, '#3d4045');
  rightSh.addColorStop(1, '#625f53');
  ctx.fillStyle = rightSh;
  ctx.fillRect(962 * sc, 0, 62 * sc, size);

  // Crisp thermoplastic edge lines
  ctx.fillStyle = '#eceff4';
  ctx.fillRect(58 * sc, 0, 14 * sc, size);
  ctx.fillRect(952 * sc, 0, 14 * sc, size);

  // Rumble strip notches along outer edges
  ctx.fillStyle = 'rgba(18, 20, 24, 0.5)';
  for (let y = 0; y < 1024; y += 24) {
    ctx.fillRect(42 * sc, y * sc, 12 * sc, 10 * sc);
    ctx.fillRect(970 * sc, y * sc, 12 * sc, 10 * sc);
  }

  // Double amber center median line
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(492 * sc, 0, 13 * sc, size);
  ctx.fillRect(519 * sc, 0, 13 * sc, size);

  // Raised reflective cat-eye road studs
  for (let y = 32; y < 1024; y += 128) {
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(507 * sc, y * sc, 10 * sc, 14 * sc);
  }

  // Crisp dashed white lane dividers
  ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
  for (let y = 0; y < 1024; y += 128) {
    ctx.fillRect(274 * sc, (y + 18) * sc, 11 * sc, 68 * sc);
    ctx.fillRect(739 * sc, (y + 18) * sc, 11 * sc, 68 * sc);
  }

  const map = finalizeSRGBTexture(canvas, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping, maxAnisotropy);
  const normalMap = heightFieldToNormalTexture(
    height,
    dataSize,
    dataSize,
    2.2,
    THREE.ClampToEdgeWrapping,
    THREE.RepeatWrapping,
    maxAnisotropy
  );
  const roughnessMap = finalizeLinearTexture(rCanvas, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping, maxAnisotropy);
  return { map, normalMap, roughnessMap };
}

/**
 * Seamless Anatolian meadow / steppe terrain PBR set with multi-octave FBM,
 * dry grass tufts, soil micro-pockets, tangent-space normalMap & linear roughnessMap.
 */
export function createTerrainPBR(maxAnisotropy: number, isMobile = false): ProceduralPBRSet {
  const size = isMobile ? 256 : 512;
  const dataSize = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(dataSize, dataSize);
  const aImg = ctx.createImageData(size, size);
  const aData = aImg.data;
  const rImg = rCtx.createImageData(dataSize, dataSize);
  const rData = rImg.data;
  const height = new Float32Array(dataSize * dataSize);

  const grassDeep = new THREE.Color('#274719');
  const grassLush = new THREE.Color('#3d6b24');
  const grassBright = new THREE.Color('#588a32');
  const soilLoam = new THREE.Color('#4a3f28');
  const tmpCol = new THREE.Color();

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const macro = periodicFBM(u, v, 4, 4, 4, 303);
      const tuft = periodicFBM(u, v, 18, 18, 3, 507);
      const blade = periodicNoise(u, v, 64, 48, 887);
      const speck = periodicHash(x, y, size, size, 941);

      if (macro < 0.52) {
        tmpCol.copy(grassDeep).lerp(grassLush, macro / 0.52);
      } else {
        tmpCol.copy(grassLush).lerp(grassBright, Math.min(1, (macro - 0.52) / 0.48) * 0.78);
      }
      if (tuft < 0.24) {
        tmpCol.lerp(soilLoam, (0.24 - tuft) * 1.8);
      }

      const bladeShade = 0.76 + tuft * 0.22 + (blade - 0.5) * 0.28 + (speck - 0.5) * 0.14;
      const idx = (y * size + x) * 4;
      aData[idx] = Math.min(255, Math.max(0, Math.round(tmpCol.r * bladeShade * 255)));
      aData[idx + 1] = Math.min(255, Math.max(0, Math.round(tmpCol.g * bladeShade * 255)));
      aData[idx + 2] = Math.min(255, Math.max(0, Math.round(tmpCol.b * bladeShade * 255)));
      aData[idx + 3] = 255;
    }
  }
  ctx.putImageData(aImg, 0, 0);

  // Paint fine seamless directional grass blade strokes for crisp close-up texture
  const bladeRand = seededRand(612);
  const bladeCount = isMobile ? 3500 : 8500;
  for (let i = 0; i < bladeCount; i++) {
    const bx = bladeRand() * size;
    const by = bladeRand() * size;
    const len = (2.8 + bladeRand() * 4.5) * (size / 512);
    const lean = (bladeRand() - 0.5) * 3.0 * (size / 512);
    const bright = bladeRand();
    ctx.strokeStyle =
      bright > 0.68
        ? 'rgba(116, 168, 62, 0.44)'
        : bright > 0.3
          ? 'rgba(58, 108, 34, 0.46)'
          : 'rgba(28, 56, 18, 0.48)';
    ctx.lineWidth = Math.max(1, 1.25 * (size / 512));
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + lean, by - len);
    ctx.stroke();
  }

  for (let y = 0; y < dataSize; y++) {
    const v = y / dataSize;
    for (let x = 0; x < dataSize; x++) {
      const u = x / dataSize;
      const macro = periodicFBM(u, v, 4, 4, 4, 303);
      const detail = periodicFBM(u, v, 18, 18, 3, 709);
      const bladeH = periodicNoise(u, v, 48, 36, 919);

      height[y * dataSize + x] = macro * 0.38 + detail * 0.38 + bladeH * 0.24;
      // Grass blades catch soft waxy PBR sheen (0.58) while soil/roots stay matte (0.94)
      const rough = 0.62 + (1.0 - bladeH) * 0.26 + (1.0 - detail) * 0.10;
      const rv = Math.min(255, Math.max(0, Math.round(rough * 255)));
      const idx = (y * dataSize + x) * 4;
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  const repX = 210;
  const repY = 160;
  const map = finalizeSRGBTexture(canvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  map.repeat.set(repX, repY);
  const normalMap = heightFieldToNormalTexture(
    height,
    dataSize,
    dataSize,
    2.4,
    THREE.RepeatWrapping,
    THREE.RepeatWrapping,
    maxAnisotropy
  );
  normalMap.repeat.set(repX, repY);
  const roughnessMap = finalizeLinearTexture(rCanvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  roughnessMap.repeat.set(repX, repY);
  const aoMap = heightFieldToAOTexture(
    height,
    dataSize,
    dataSize,
    2.8,
    THREE.RepeatWrapping,
    THREE.RepeatWrapping,
    maxAnisotropy
  );
  aoMap.repeat.set(repX, repY);
  return { map, normalMap, roughnessMap, aoMap };
}

/**
 * Seamless concrete depot slab PBR set with beveled expansion joints, oil stains,
 * fine mineral aggregate, hairline cracks & safety yellow markings.
 */
export function createConcretePBR(maxAnisotropy: number, isMobile = false): ProceduralPBRSet {
  const size = isMobile ? 256 : 512;
  const dataSize = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(dataSize, dataSize);
  const height = new Float32Array(dataSize * dataSize);
  const rImg = rCtx.createImageData(dataSize, dataSize);
  const rData = rImg.data;
  const rand = seededRand(77);

  for (let y = 0; y < dataSize; y++) {
    const v = y / dataSize;
    for (let x = 0; x < dataSize; x++) {
      const u = x / dataSize;
      const mottle = periodicFBM(u, v, 6, 6, 3, 141);
      const grain = periodicHash(x, y, dataSize, dataSize, 277);
      let h = 0.62 + mottle * 0.22 + (grain - 0.5) * 0.14;
      let rough = 0.78 + mottle * 0.14 + (grain - 0.5) * 0.08;

      // Beveled expansion joints every quarter-tile
      const gx = x % 64;
      const gy = y % 64;
      const seam = Math.min(gx, 64 - gx, gy, 64 - gy);
      if (seam <= 2) {
        h -= 0.45 * (1 - seam / 3);
        rough = 0.96;
      }

      height[y * dataSize + x] = Math.max(0, Math.min(1, h));
      const rv = Math.max(0, Math.min(255, Math.round(rough * 255)));
      const idx = (y * dataSize + x) * 4;
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  // Subtle glossy oil stain spots on roughness canvas
  for (let i = 0; i < 4; i++) {
    const ox = 28 + rand() * 200;
    const oy = 28 + rand() * 200;
    const rad = 10 + rand() * 18;
    const grad = rCtx.createRadialGradient(ox, oy, 2, ox, oy, rad);
    grad.addColorStop(0, 'rgba(95,95,95,0.65)');
    grad.addColorStop(1, 'rgba(200,200,200,0)');
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(ox, oy, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Albedo base with periodic mottling
  ctx.fillStyle = '#737982';
  ctx.fillRect(0, 0, size, size);
  const sc = size / 512;
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const sy = Math.min(dataSize - 1, Math.floor((y * dataSize) / size));
    for (let x = 0; x < size; x++) {
      const sx = Math.min(dataSize - 1, Math.floor((x * dataSize) / size));
      const delta = (height[sy * dataSize + sx] - 0.65) * 48;
      const idx = (y * size + x) * 4;
      d[idx] = Math.max(0, Math.min(255, d[idx] + delta));
      d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] + delta + 1));
      d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] + delta + 3));
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle dark oil stains matching roughness sheen
  const oilRand = seededRand(77);
  for (let i = 0; i < 4; i++) {
    const ox = (28 + oilRand() * 200) * 2 * sc;
    const oy = (28 + oilRand() * 200) * 2 * sc;
    const rad = (10 + oilRand() * 18) * 2 * sc;
    const grad = ctx.createRadialGradient(ox, oy, 2, ox, oy, rad);
    grad.addColorStop(0, 'rgba(32,36,42,0.34)');
    grad.addColorStop(1, 'rgba(32,36,42,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ox, oy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp expansion joint grid
  ctx.strokeStyle = 'rgba(24, 28, 36, 0.42)';
  ctx.lineWidth = Math.max(1, 3 * sc);
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i * sc, 0);
    ctx.lineTo(i * sc, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * sc);
    ctx.lineTo(size, i * sc);
    ctx.stroke();
  }

  // Subtle safety yellow depot edge markings
  ctx.fillStyle = 'rgba(245, 158, 11, 0.68)';
  ctx.fillRect(20 * sc, 20 * sc, 472 * sc, 10 * sc);
  ctx.fillRect(20 * sc, 482 * sc, 472 * sc, 10 * sc);

  const map = finalizeSRGBTexture(canvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  map.repeat.set(3, 4);
  const normalMap = heightFieldToNormalTexture(
    height,
    dataSize,
    dataSize,
    2.6,
    THREE.RepeatWrapping,
    THREE.RepeatWrapping,
    maxAnisotropy
  );
  normalMap.repeat.set(3, 4);
  const roughnessMap = finalizeLinearTexture(rCanvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  roughnessMap.repeat.set(3, 4);
  const aoMap = heightFieldToAOTexture(
    height,
    dataSize,
    dataSize,
    2.8,
    THREE.RepeatWrapping,
    THREE.RepeatWrapping,
    maxAnisotropy
  );
  aoMap.repeat.set(3, 4);
  return { map, normalMap, roughnessMap, aoMap };
}

/**
 * Seamless dressed Anatolian limestone wall PBR set with beveled mortar joints,
 * chiseled block variation, tangent-space normalMap & linear roughnessMap.
 */
export function createStoneWallPBR(maxAnisotropy: number): ProceduralPBRSet {
  const w = 256;
  const h = 128;
  const [canvas, ctx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);
  const aImg = ctx.createImageData(w, h);
  const aData = aImg.data;
  const rImg = rCtx.createImageData(w, h);
  const rData = rImg.data;
  const height = new Float32Array(w * h);

  const rowH = 16;
  const colW = 32;

  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / rowH);
    const ly = y - row * rowH;
    const xOff = (row % 2) * (colW >> 1);
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const sx = (x + xOff) % w;
      const col = Math.floor(sx / colW);
      const lx = sx - col * colW;

      const blockTint = periodicHash(col, row, 8, 8, 131);
      const chisel = periodicFBM(u, v, 16, 8, 3, 211);
      const grain = periodicHash(x, y, w, h, 419);

      const distEdge = Math.min(lx, colW - lx, ly, rowH - ly);
      const inMortar = distEdge <= 1;
      const bevel = Math.min(1, distEdge / 3.0);

      let elev = inMortar ? 0.14 + grain * 0.08 : 0.45 + bevel * 0.34 + chisel * 0.16 + grain * 0.05;
      let rough = inMortar ? 0.97 : 0.72 + chisel * 0.16 + (grain - 0.5) * 0.08;

      height[y * w + x] = Math.max(0, Math.min(1, elev));
      const rv = Math.max(0, Math.min(255, Math.round(rough * 255)));
      const idx = (y * w + x) * 4;
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;

      if (inMortar) {
        const m = 132 + Math.round(grain * 18);
        aData[idx] = m;
        aData[idx + 1] = m - 6;
        aData[idx + 2] = m - 16;
      } else {
        const base = 178 + Math.round((blockTint - 0.5) * 34 + (chisel - 0.5) * 26 + (grain - 0.5) * 14);
        aData[idx] = Math.min(255, Math.max(0, base));
        aData[idx + 1] = Math.min(255, Math.max(0, base - 10));
        aData[idx + 2] = Math.min(255, Math.max(0, base - 24));
      }
      aData[idx + 3] = 255;
    }
  }
  ctx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeSRGBTexture(canvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy),
    normalMap: heightFieldToNormalTexture(height, w, h, 3.2, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy),
    roughnessMap: finalizeLinearTexture(rCanvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy),
    aoMap: heightFieldToAOTexture(height, w, h, 3.4, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy),
  };
}

/**
 * Seamless rounded basalt cobblestone PBR set with pillowed stone crowns that catch
 * golden sunset & streetlamp GI specular sheen while mortar stays matte.
 */
export function createCobblestonePBR(maxAnisotropy: number): ProceduralPBRSet {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);
  const aImg = ctx.createImageData(size, size);
  const aData = aImg.data;
  const rImg = rCtx.createImageData(size, size);
  const rData = rImg.data;
  const height = new Float32Array(size * size);

  const rowH = 16;
  const colW = 24;

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / rowH);
    const ly = (y - row * rowH) / rowH;
    const xOff = (row % 2) * (colW >> 1);
    for (let x = 0; x < size; x++) {
      const sx = (x + xOff) % size;
      const col = Math.floor(sx / colW);
      const lx = (sx - col * colW) / colW;

      const stoneSeed = periodicHash(col, row, 12, 16, 212);
      const grain = periodicHash(x, y, size, size, 613);

      // Rounded pillowed cobble dome distance
      const dx = Math.abs(lx - 0.5) * 2;
      const dy = Math.abs(ly - 0.5) * 2;
      const edge = Math.pow(dx, 3.2) + Math.pow(dy, 3.2);
      const inGap = edge > 0.86;
      const crown = Math.max(0, 1 - edge / 0.86);

      const elev = inGap ? 0.08 + grain * 0.08 : 0.28 + Math.sqrt(crown) * 0.62 + grain * 0.06;
      const rough = inGap ? 0.97 : 0.54 + (1 - crown) * 0.28 + (grain - 0.5) * 0.08;

      height[y * size + x] = Math.max(0, Math.min(1, elev));
      const rv = Math.max(0, Math.min(255, Math.round(rough * 255)));
      const idx = (y * size + x) * 4;
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;

      if (inGap) {
        const g = 58 + Math.round(grain * 18);
        aData[idx] = g;
        aData[idx + 1] = g;
        aData[idx + 2] = g + 2;
      } else {
        const sh = Math.round((96 + stoneSeed * 46) * (0.76 + crown * 0.28) + (grain - 0.5) * 14);
        aData[idx] = Math.min(255, Math.max(0, sh));
        aData[idx + 1] = Math.min(255, Math.max(0, sh - 2));
        aData[idx + 2] = Math.min(255, Math.max(0, sh - 4 + (stoneSeed > 0.65 ? 5 : 0)));
      }
      aData[idx + 3] = 255;
    }
  }
  ctx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = finalizeSRGBTexture(canvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  map.repeat.set(3, 3);
  const normalMap = heightFieldToNormalTexture(height, size, size, 3.6, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  normalMap.repeat.set(3, 3);
  const roughnessMap = finalizeLinearTexture(rCanvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  roughnessMap.repeat.set(3, 3);
  const aoMap = heightFieldToAOTexture(height, size, size, 3.6, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  aoMap.repeat.set(3, 3);
  return { map, normalMap, roughnessMap, aoMap };
}

/**
 * Lightweight brushed galvanized steel normal & roughness pair for highway guardrails & poles
 * so Global Illumination sun & sky reflections glide realistically along metal beams.
 */
export function createBrushedMetalMaps(maxAnisotropy: number): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 128;
  const [rCanvas, rCtx] = makeCanvas(size, size);
  const rImg = rCtx.createImageData(size, size);
  const rData = rImg.data;
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Horizontal brushed rolling streaks + subtle zinc spangle
      const streak = periodicFBM(u, v, 2, 24, 3, 557);
      const spangle = periodicNoise(u, v, 10, 10, 823);
      height[y * size + x] = streak * 0.68 + spangle * 0.32;
      const rough = 0.28 + streak * 0.24 + (spangle - 0.5) * 0.1;
      const rv = Math.max(0, Math.min(255, Math.round(rough * 255)));
      const idx = (y * size + x) * 4;
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  return {
    normalMap: heightFieldToNormalTexture(height, size, size, 1.4, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy),
    roughnessMap: finalizeLinearTexture(rCanvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy),
  };
}

/**
 * Converts an existing procedural grayscale bump/height CanvasTexture into a crisp
 * linear tangent-space normal map so window frames, ledges & container ribs stay 1:1 aligned.
 */
export function createNormalMapFromTexture(
  sourceTex: THREE.CanvasTexture,
  strength: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const img = sourceTex.image as HTMLCanvasElement;
  const w = Math.min(256, img.width || 256);
  const h = Math.min(256, img.height || 256);
  const [tmpCanvas, tmpCtx] = makeCanvas(w, h);
  tmpCtx.drawImage(img, 0, 0, w, h);
  const px = tmpCtx.getImageData(0, 0, w, h).data;
  const height = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    height[i] = px[i * 4] / 255;
  }
  const nMap = heightFieldToNormalTexture(
    height,
    w,
    h,
    strength,
    sourceTex.wrapS,
    sourceTex.wrapT,
    maxAnisotropy
  );
  nMap.repeat.copy(sourceTex.repeat);
  return nMap;
}

/**
 * Seamless vertical corrugated steel siding normal map for logistic warehouse walls.
 */
export function createCorrugatedSidingNormalMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Sharp trapezoidal vertical steel corrugation ribs + subtle brushed grain
      const rib = Math.sin(u * Math.PI * 2 * 16);
      const shaped = Math.max(-1, Math.min(1, rib * 1.45));
      const micro = periodicHash(x, y, size, size, 317) * 0.08;
      // Subtle horizontal panel overlap seam every quarter tile
      const seam = (y % 32) === 0 ? -0.25 : 0;
      height[y * size + x] = Math.max(0, Math.min(1, 0.5 + shaped * 0.34 + micro + seam + (v - 0.5) * 0));
    }
  }
  const nMap = heightFieldToNormalTexture(height, size, size, 2.4, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  nMap.repeat.set(2, 1);
  return nMap;
}

/**
 * Seamless Mediterranean curved barrel-tile roof normal map for Anatolian kahvehanes & villas.
 */
export function createTerracottaTileNormalMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const height = new Float32Array(size * size);
  const rows = 8;
  const cols = 12;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * rows;
    const ly = v - Math.floor(v);
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cols;
      const lx = u - Math.floor(u);
      // Curved barrel arch across X + stepped overlap lip along Y
      const arch = Math.sin(lx * Math.PI);
      const overlap = 0.25 + ly * 0.75;
      const grit = periodicHash(x, y, size, size, 641) * 0.06;
      height[y * size + x] = Math.max(0, Math.min(1, arch * overlap * 0.85 + grit));
    }
  }
  const nMap = heightFieldToNormalTexture(height, size, size, 2.8, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  nMap.repeat.set(2, 2);
  return nMap;
}

/**
 * Seamless fibrous oak/walnut wood grain normal map for doors, awnings, pallets & benches.
 */
export function createWoodGrainNormalMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp = periodicFBM(u, v, 2, 4, 2, 409) * 0.25;
      const ring = Math.sin((u * 14 + warp * 8) * Math.PI * 2) * 0.5 + 0.5;
      const fiber = periodicFBM(u, v, 16, 4, 2, 733);
      height[y * size + x] = ring * 0.52 + fiber * 0.48;
    }
  }
  return heightFieldToNormalTexture(height, size, size, 1.8, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
}

/**
 * Generates a pixel-aligned sRGB emissiveMap matching the exact window grids in
 * createIstanbulBuildingTexture / createIstanbulBuildingBumpTexture so lit apartments
 * and office floors glow authentically at dusk, rain, fog, and night.
 */
export function createBuildingEmissiveMap(variant: 'apt' | 'tower' | 'warm'): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const [canvas, ctx] = makeCanvas(w, h);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const rand = seededRand(variant === 'tower' ? 811 : variant === 'warm' ? 919 : 727);

  if (variant === 'tower') {
    const cols = 8;
    const rows = 22;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r++) {
      // Offices often light contiguous floor strips
      const floorActive = rand() < 0.62;
      for (let c = 0; c < cols; c++) {
        if (!floorActive && rand() > 0.22) continue;
        if (rand() < 0.22) continue;
        const cool = rand() < 0.42;
        ctx.fillStyle = cool
          ? `rgb(${180 + Math.floor(rand() * 45)}, ${210 + Math.floor(rand() * 40)}, 255)`
          : `rgb(255, ${198 + Math.floor(rand() * 42)}, ${128 + Math.floor(rand() * 42)})`;
        ctx.fillRect(c * cw + 3, r * ch + 3, cw - 6, ch - 6);
      }
    }
  } else {
    const cols = 4;
    const rows = 10;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rand() > 0.56) continue;
        const tone = rand();
        if (tone < 0.72) {
          ctx.fillStyle = `rgb(255, ${192 + Math.floor(rand() * 38)}, ${112 + Math.floor(rand() * 36)})`;
        } else if (tone < 0.9) {
          ctx.fillStyle = '#fff4d4';
        } else {
          ctx.fillStyle = '#9ecbff'; // occasional TV glow
        }
        ctx.fillRect(c * cw + 12, r * ch + 12, cw - 24, ch - 26);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const GLSL_NOISE_LIB = /* glsl */ `
float pnHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float pnNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = pnHash(i);
  float b = pnHash(i + vec2(1.0, 0.0));
  float c = pnHash(i + vec2(0.0, 1.0));
  float d = pnHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float pnFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * pnNoise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}
`;

export interface TerrainShaderHandle {
  fogColor: THREE.IUniform<THREE.Color>;
  fogStrength: THREE.IUniform<number>;
}

/**
 * Extends the PBR terrain material with real-time world-space GLSL procedural noise
 * (domain-warped FBM + elevation-based Anatolian steppe/pine/rock blending),
 * analytical crevice/slope AO, and subtle Aerial Perspective altitude/distance haze.
 */
export function applyTerrainProceduralNoiseShader(
  mat: THREE.MeshStandardMaterial,
  isMobile = false
): TerrainShaderHandle {
  const fogColorUniform: THREE.IUniform<THREE.Color> = { value: new THREE.Color(0x9bc4e8) };
  const fogStrengthUniform: THREE.IUniform<number> = { value: 0.42 };
  mat.customProgramCacheKey = () => `yk-terrain-grass-pbr-grade-${isMobile ? 'mob-v5' : 'v4'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAerialColor = fogColorUniform;
    shader.uniforms.uAerialStrength = fogStrengthUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vNoiseWPos;
varying float vSlopeAo;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vNoiseWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vSlopeAo = clamp(normal.y, 0.0, 1.0);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uAerialColor;
uniform float uAerialStrength;
varying vec3 vNoiseWPos;
varying float vSlopeAo;
${GLSL_NOISE_LIB}`
      )
      .replace(
        '#include <color_fragment>',
        isMobile
          ? `#include <color_fragment>
{
  vec2 wp = vNoiseWPos.xz;
  float macro = pnNoise(wp * 0.0052) * 0.72 + pnNoise(wp * 0.032) * 0.28;
  vec3 emeraldMeadow = vec3(0.46, 0.96, 0.38);
  vec3 warmMeadow = vec3(0.76, 0.94, 0.44);
  vec3 highlandRock = vec3(0.72, 0.75, 0.80);
  vec3 biomeTint = mix(emeraldMeadow, warmMeadow, smoothstep(0.32, 0.78, macro));
  float rockMask = smoothstep(24.0, 84.0, vNoiseWPos.y + (macro - 0.5) * 26.0);
  biomeTint = mix(biomeTint, highlandRock, rockMask * 0.85);
  float valleyAo = mix(0.76, 1.0, smoothstep(-1.0, 20.0, vNoiseWPos.y));
  float slopeAo = mix(0.65, 1.0, smoothstep(0.32, 0.94, vSlopeAo));
  diffuseColor.rgb *= biomeTint * mix(0.86, 1.14, macro) * (valleyAo * slopeAo);
}`
          : `#include <color_fragment>
{
  vec2 wp = vNoiseWPos.xz;
  float warp = pnNoise(wp * 0.0024);
  float macro = pnFbm(wp * 0.0052 + vec2(warp * 1.4, -warp * 0.9));
  float midGrass = pnFbm(wp * 0.065);
  // Crisp close-up world-space grass blade micro-texture so ground never looks blurry up close
  float bladeMicro = pnNoise(wp * 1.65) * 0.62 + pnNoise(wp * 4.8) * 0.38;
  float distCamC = length(vNoiseWPos - cameraPosition);
  float closeBlend = 1.0 - smoothstep(18.0, 110.0, distCamC);

  vec3 emeraldMeadow = vec3(0.46, 0.96, 0.38);
  vec3 warmMeadow = vec3(0.76, 0.94, 0.44);
  vec3 highlandRock = vec3(0.72, 0.75, 0.80);
  vec3 biomeTint = mix(emeraldMeadow, warmMeadow, smoothstep(0.32, 0.78, macro));
  float rockMask = smoothstep(24.0, 84.0, vNoiseWPos.y + (macro - 0.5) * 30.0);
  biomeTint = mix(biomeTint, highlandRock, rockMask * 0.85);

  float microVar = mix(0.84, 1.15, midGrass) * mix(1.0, mix(0.74, 1.24, bladeMicro), closeBlend * 0.85);
  // Analytical grass root & valley Ambient Occlusion
  float valleyAo = mix(0.74, 1.0, smoothstep(-1.0, 20.0, vNoiseWPos.y));
  float creviceAo = mix(0.68, 1.0, smoothstep(0.16, 0.82, macro * 0.55 + midGrass * 0.45));
  float slopeAo = mix(0.62, 1.0, smoothstep(0.32, 0.94, vSlopeAo));
  float ao = valleyAo * creviceAo * slopeAo;
  diffuseColor.rgb *= biomeTint * microVar * ao;
}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        isMobile
          ? `#include <roughnessmap_fragment>
{
  float rockSlope = smoothstep(24.0, 84.0, vNoiseWPos.y);
  roughnessFactor = mix(roughnessFactor * 0.78, 0.94, rockSlope);
}`
          : `#include <roughnessmap_fragment>
{
  // Grass-only PBR micro-roughness: waxy grass tips catch subtle specular highlights while soil roots stay matte
  float bladePbr = pnNoise(vNoiseWPos.xz * 2.1);
  float rockSlope = smoothstep(24.0, 84.0, vNoiseWPos.y);
  float grassRough = mix(0.92, 0.56, smoothstep(0.35, 0.85, bladePbr));
  roughnessFactor = mix(roughnessFactor * grassRough, 0.94, rockSlope);
}`
      )
      .replace(
        '#include <opaque_fragment>',
        isMobile
          ? `#include <opaque_fragment>
{
  float rockMaskG = smoothstep(26.0, 84.0, vNoiseWPos.y);
  float grassOnly = (1.0 - rockMaskG) * smoothstep(0.55, 0.92, vSlopeAo);
  if (grassOnly > 0.02) {
    float gLuma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 grassGrade = mix(vec3(0.78, 1.05, 0.88), vec3(0.96, 1.08, 0.76), smoothstep(0.08, 0.52, gLuma));
    vec3 gradedGrass = mix(vec3(gLuma), gl_FragColor.rgb * grassGrade, 1.24);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, gradedGrass, grassOnly * 0.85);
  }
  float distCam = length(vNoiseWPos - cameraPosition);
  float heightFactor = exp(-max(0.0, vNoiseWPos.y - 4.0) * 0.028);
  float aerialDist = 1.0 - exp(-max(0.0, distCam - 180.0) * 0.00072);
  float ridgeHaze = clamp(aerialDist * mix(0.55, 1.05, heightFactor) * uAerialStrength, 0.0, 0.72);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uAerialColor, ridgeHaze);
}`
          : `#include <opaque_fragment>
{
  // Grass-only Color Grading: deepen emerald shadows, balance golden sunlight highlights & preserve lush foliage saturation
  float rockMaskG = smoothstep(26.0, 84.0, vNoiseWPos.y);
  float grassOnly = (1.0 - rockMaskG) * smoothstep(0.55, 0.92, vSlopeAo);
  if (grassOnly > 0.02) {
    float gLuma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    // Push shadowed grass toward cool deep emerald-teal and sunlit grass toward rich olive-emerald (avoid muddy yellow-orange)
    vec3 coolGrassShadow = vec3(0.76, 1.06, 0.88);
    vec3 sunlitGrassHi = vec3(0.96, 1.08, 0.76);
    vec3 grassGrade = mix(coolGrassShadow, sunlitGrassHi, smoothstep(0.08, 0.52, gLuma));
    vec3 gradedGrass = gl_FragColor.rgb * grassGrade;
    // Chlorophyll vibrance & crisp contrast boost on grass only
    float luma2 = dot(gradedGrass, vec3(0.2126, 0.7152, 0.0722));
    gradedGrass = mix(vec3(luma2), gradedGrass, 1.28);
    gradedGrass = pow(max(gradedGrass, vec3(0.001)), vec3(1.06));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, gradedGrass, grassOnly * 0.88);
  }

  // Aerial Perspective + Exponential Height Fog for crisp layered Anatolian mountain ridges
  float distCam = length(vNoiseWPos - cameraPosition);
  float heightFactor = exp(-max(0.0, vNoiseWPos.y - 4.0) * 0.028);
  float aerialDist = 1.0 - exp(-max(0.0, distCam - 180.0) * 0.00072);
  float ridgeHaze = clamp(aerialDist * mix(0.55, 1.05, heightFactor) * uAerialStrength, 0.0, 0.72);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uAerialColor, ridgeHaze);
}`
      );
  };
  return { fogColor: fogColorUniform, fogStrength: fogStrengthUniform };
}

export interface AsphaltNoiseHandle {
  wetness: THREE.IUniform<number>;
}

/**
 * Extends the PBR highway asphalt material with ultra-subtle world-space macro weathering
 * noise, gutter/tire-rut Ambient Occlusion, and dynamic rain puddle specular reflections.
 */
export function applyAsphaltProceduralNoiseShader(
  mat: THREE.MeshStandardMaterial,
  isMobile = false
): AsphaltNoiseHandle {
  const wetnessUniform: THREE.IUniform<number> = { value: 0.0 };
  mat.customProgramCacheKey = () => `yk-asphalt-proc-noise-puddles-${isMobile ? 'mob-v4' : 'v3'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWetness = wetnessUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vRoadWPos;
varying vec2 vRoadUv;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vRoadWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vRoadUv = uv;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWetness;
varying vec3 vRoadWPos;
varying vec2 vRoadUv;
${GLSL_NOISE_LIB}`
      )
      .replace(
        '#include <color_fragment>',
        isMobile
          ? `#include <color_fragment>
{
  vec2 rp = vRoadWPos.xz;
  float patchN = pnNoise(rp * 0.022);
  float wear = mix(0.82, 1.12, patchN);
  float edgeDist = abs(vRoadUv.x - 0.5) * 2.0;
  float shoulderAo = 1.0 - smoothstep(0.72, 1.0, edgeDist) * 0.34;
  float rutAo = 1.0 - (exp(-pow((edgeDist - 0.42) * 7.5, 2.0)) * 0.16);
  float wetDarken = mix(1.0, 0.62, uWetness * (0.55 + patchN * 0.45));
  diffuseColor.rgb *= wear * shoulderAo * rutAo * wetDarken;
}`
          : `#include <color_fragment>
{
  vec2 rp = vRoadWPos.xz;
  float patchN = pnFbm(rp * 0.018);
  float fineN = pnNoise(rp * 0.11);
  float wear = mix(0.76, 1.14, patchN) * mix(0.90, 1.08, fineN);
  // Unmistakable road-edge gutter & dark worn tire-track Ambient Occlusion
  float edgeDist = abs(vRoadUv.x - 0.5) * 2.0;
  float shoulderAo = 1.0 - smoothstep(0.72, 1.0, edgeDist) * 0.36;
  float rutAo = 1.0 - (exp(-pow((edgeDist - 0.42) * 7.5, 2.0)) * 0.18);
  float wetPuddle = smoothstep(0.42, 0.72, pnFbm(rp * 0.065 + vec2(3.1, 7.4))) * uWetness;
  // Wet asphalt & standing rain puddles darken visibly
  float wetDarken = mix(1.0, 0.58, uWetness * 0.55 + wetPuddle * 0.45);
  diffuseColor.rgb *= wear * shoulderAo * rutAo * wetDarken;
}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        isMobile
          ? `#include <roughnessmap_fragment>
{
  if (uWetness > 0.01) {
    float pMask = smoothstep(0.38, 0.72, pnNoise(vRoadWPos.xz * 0.065 + vec2(3.1, 7.4))) * uWetness;
    roughnessFactor = mix(roughnessFactor, 0.08, pMask * 0.9);
    roughnessFactor = mix(roughnessFactor, 0.28, uWetness * 0.45);
  }
}`
          : `#include <roughnessmap_fragment>
{
  if (uWetness > 0.01) {
    float pMask = smoothstep(0.42, 0.72, pnFbm(vRoadWPos.xz * 0.065 + vec2(3.1, 7.4))) * uWetness;
    roughnessFactor = mix(roughnessFactor, 0.06, pMask * 0.92);
    roughnessFactor = mix(roughnessFactor, 0.28, uWetness * 0.45);
  }
}`
      );
  };
  return { wetness: wetnessUniform };
}

export interface WindSwayHandle {
  time: THREE.IUniform<number>;
  strength: THREE.IUniform<number>;
}

/**
 * Lightweight GPU vertex-displacement wind sway + backlit foliage Subsurface Scattering (SSS)
 * for instanced pine trees, broadleaf canopies, avenue trees, and scrub bushes.
 * Zero CPU matrix uploads per frame.
 */
export function applyWindSwayShader(
  mat: THREE.MeshStandardMaterial,
  sharedTime: THREE.IUniform<number>,
  sharedStrength: THREE.IUniform<number>,
  amplitude = 0.28,
  keySuffix = 'foliage',
  sunDirUniform?: THREE.IUniform<THREE.Vector3>,
  sunColorUniform?: THREE.IUniform<THREE.Color>,
  isMobile = false
): void {
  const hasSss = Boolean(sunDirUniform && sunColorUniform);
  mat.customProgramCacheKey = () => `yk-wind-sway-${keySuffix}-${hasSss ? 'sss-' : ''}${isMobile ? 'm-' : ''}v2`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = sharedTime;
    shader.uniforms.uWindStrength = sharedStrength;
    if (hasSss) {
      shader.uniforms.uSssSunDir = sunDirUniform!;
      shader.uniforms.uSssColor = sunColorUniform!;
    }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uWindStrength;${hasSss ? '\nvarying vec3 vSssWPos;\nvarying float vSssHeight;' : ''}`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  vec4 wRef = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
    wRef = instanceMatrix * wRef;
  #endif
  float heightWeight = clamp((position.y + 0.6) * 0.35, 0.0, 1.0);
  float phase = uWindTime * 1.65 + wRef.x * 0.08 + wRef.z * 0.07;
  float gust = sin(phase) + 0.42 * sin(phase * 2.13 + 1.1);
  transformed.x += gust * ${amplitude.toFixed(3)} * heightWeight * uWindStrength;
  transformed.z += cos(phase * 0.87) * ${(amplitude * 0.55).toFixed(3)} * heightWeight * uWindStrength;${
    hasSss
      ? `\n  vec4 wpSss = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wpSss = instanceMatrix * wpSss;
  #endif
  vSssWPos = (modelMatrix * wpSss).xyz;
  vSssHeight = heightWeight;`
      : ''
  }
}`
      );
    if (hasSss) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform vec3 uSssSunDir;
uniform vec3 uSssColor;
varying vec3 vSssWPos;
varying float vSssHeight;`
        )
        .replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>
{
  vec3 wView = normalize(vSssWPos - cameraPosition);
  float dS = clamp(dot(wView, normalize(uSssSunDir)), 0.0, 1.0);
  float backLit = ${isMobile ? 'dS * dS' : 'dS * dS * dS'};
  float sunUp = smoothstep(-0.05, 0.25, uSssSunDir.y);
  gl_FragColor.rgb += diffuseColor.rgb * uSssColor * backLit * sunUp * (0.28 + 0.72 * vSssHeight) * 0.48;
}`
        );
    }
  };
}

/**
 * Real-time Interior Mapping (3D parallax recessed room illusion) for apartment buildings
 * and office towers. Uses ray-box intersection inside window panes so rooms shift naturally
 * in depth as the truck drives past with zero extra polygons or textures.
 */
export function applyInteriorMappingShader(
  mat: THREE.MeshStandardMaterial,
  variant: 'apt' | 'tower' | 'warm',
  isMobile = false
): void {
  const cols = variant === 'tower' ? 8.0 : 4.0;
  const rows = variant === 'tower' ? 22.0 : 10.0;
  const keySuffix = variant;
  mat.customProgramCacheKey = () => `yk-interior-mapping-${keySuffix}-${isMobile ? 'mob-v2' : 'v1'}`;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vIntUv;
varying vec3 vIntWPos;
varying vec3 vIntWNorm;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vIntUv = uv;
vIntWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vIntWNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vIntUv;
varying vec3 vIntWPos;
varying vec3 vIntWNorm;`
      )
      .replace(
        '#include <opaque_fragment>',
        isMobile
          ? `#include <opaque_fragment>
{
  float verticalWall = 1.0 - smoothstep(0.35, 0.75, abs(vIntWNorm.y));
  if (verticalWall > 0.05) {
    vec2 grid = vec2(${cols.toFixed(1)}, ${rows.toFixed(1)});
    vec2 cellUv = fract(vIntUv * grid);
    float marginX = ${variant === 'tower' ? '0.12' : '0.19'};
    float marginY = ${variant === 'tower' ? '0.14' : '0.21'};
    float inWin = step(marginX, cellUv.x) * step(cellUv.x, 1.0 - marginX) *
                  step(marginY, cellUv.y) * step(cellUv.y, 1.0 - marginY);
    if (inWin > 0.5) {
      vec3 viewDirW = normalize(vIntWPos - cameraPosition);
      float ndv = clamp(abs(dot(viewDirW, vIntWNorm)), 0.0, 1.0);
      float glassFresnel = (1.0 - ndv) * (1.0 - ndv);
      float depthShade = mix(0.76, 1.12, cellUv.y);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * depthShade + vec3(0.08, 0.11, 0.16) * glassFresnel, 0.54 * verticalWall);
    }
  }
}`
          : `#include <opaque_fragment>
{
  // Apply crisp 3D recessed room parallax only on vertical facades
  float verticalWall = 1.0 - smoothstep(0.35, 0.75, abs(vIntWNorm.y));
  if (verticalWall > 0.05) {
    vec2 grid = vec2(${cols.toFixed(1)}, ${rows.toFixed(1)});
    vec2 cellUv = fract(vIntUv * grid);
    vec2 cellId = floor(vIntUv * grid);
    float marginX = ${variant === 'tower' ? '0.12' : '0.19'};
    float marginY = ${variant === 'tower' ? '0.14' : '0.21'};
    float inWin = step(marginX, cellUv.x) * step(cellUv.x, 1.0 - marginX) *
                  step(marginY, cellUv.y) * step(cellUv.y, 1.0 - marginY);
    if (inWin > 0.5) {
      vec3 viewDirW = normalize(vIntWPos - cameraPosition);
      vec3 wallUp = vec3(0.0, 1.0, 0.0);
      vec3 wallRight = normalize(cross(wallUp, vIntWNorm));
      vec3 localV = vec3(dot(viewDirW, wallRight), dot(viewDirW, wallUp), -dot(viewDirW, vIntWNorm));
      // Normalized room coordinates inside window pane [-1, 1]
      vec2 winPos = (cellUv - 0.5) / vec2(0.5 - marginX, 0.5 - marginY);
      vec3 ro = vec3(winPos.x, winPos.y, -1.0);
      vec3 rd = normalize(vec3(localV.x, localV.y, max(0.22, localV.z)));
      vec3 invD = 1.0 / (rd + sign(rd + 0.0001) * 0.0001);
      vec3 tMax = (sign(rd) - ro) * invD;
      float tHit = min(min(tMax.x, tMax.y), tMax.z);
      vec3 hitP = ro + rd * max(0.0, tHit);
      // Shade back wall, glowing ceiling light strip, and darker floor for true 3D box depth
      float roomHash = fract(sin(dot(cellId, vec2(12.9898, 78.233))) * 43758.5453);
      float isCeiling = smoothstep(0.92, 0.99, hitP.y);
      float isFloor = smoothstep(-0.92, -0.99, hitP.y);
      float isBack = smoothstep(0.88, 0.99, hitP.z);
      float depthShade = mix(0.68, 1.18, isCeiling) * mix(1.0, 0.62, isFloor);
      float backGlow = isBack * (0.85 + 0.35 * sin(hitP.x * 3.14 + roomHash * 6.28));
      // Subtle curtain / divider silhouette inside residential apartments
      float curtain = ${variant === 'tower' ? '1.0' : 'mix(0.62, 1.0, smoothstep(0.18, 0.65, abs(hitP.x)))'};
      vec3 intTint = mix(vec3(0.88, 0.94, 1.05), vec3(1.12, 0.98, 0.8), step(0.45, roomHash));
      float glassFresnel = pow(1.0 - clamp(abs(dot(viewDirW, vIntWNorm)), 0.0, 1.0), 3.0);
      float shade = (depthShade * curtain + backGlow * 0.25) * 0.92;
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * intTint * shade + vec3(0.06, 0.09, 0.14) * glassFresnel, 0.58 * verticalWall);
    }
  }
}`
      );
  };
}

/**
 * Seamless heavy-duty truck tire tread normal map with circumferential water channels,
 * chevron tread blocks & rubber micro-grain.
 */
export function createTireTreadNormalMap(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 128;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // 3 deep circumferential water drainage grooves across tread width
      const g1 = Math.abs(u - 0.28) < 0.032;
      const g2 = Math.abs(u - 0.5) < 0.032;
      const g3 = Math.abs(u - 0.72) < 0.032;
      // Diagonal chevron sipes repeating along wheel circumference
      const chevron = ((v * 14 + Math.abs(u - 0.5) * 1.4) % 1 + 1) % 1;
      const sipe = chevron < 0.16;
      const rubberGrain = periodicHash(x, y, size, size, 991) * 0.08;
      let h = 0.85 + rubberGrain;
      if (g1 || g2 || g3) h = 0.12;
      else if (sipe) h = 0.28;
      height[y * size + x] = h;
    }
  }
  const nMap = heightFieldToNormalTexture(height, size, size, 3.0, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  nMap.repeat.set(1, 2);
  return nMap;
}

/**
 * Seamless organic pine/cypress tree bark normal map powered by periodic ridged multifractal noise.
 */
export function createBarkNormalMap(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 128;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const ridge = periodicRidgedFBM(u, v, 10, 3, 3, 521);
      const rough = periodicFBM(u, v, 16, 8, 2, 617) * 0.24;
      height[y * size + x] = Math.min(1, ridge * 0.78 + rough);
    }
  }
  const nMap = heightFieldToNormalTexture(height, size, size, 3.2, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  nMap.repeat.set(1, 2);
  return nMap;
}

/**
 * Seamless fractured Anatolian rock & boulder normal map combining Worley cellular facets
 * and ridged multifractal noise.
 */
export function createRockNormalMap(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 128;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cell = periodicWorley(u, v, 6, 6, 701);
      const ridge = periodicRidgedFBM(u, v, 4, 4, 3, 811);
      height[y * size + x] = Math.min(1, cell * 0.55 + ridge * 0.45);
    }
  }
  return heightFieldToNormalTexture(height, size, size, 3.4, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
}

/**
 * Seamless poured/formwork raw concrete normal map for mountain tunnels, curbs, and city sidewalks.
 */
export function createRawConcreteNormalMap(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 128;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const fbm = domainWarpedFBM(u, v, 6, 6, 3, 383, 0.06);
      const grit = periodicHash(x, y, size, size, 443) * 0.16;
      const gx = x % 64;
      const gy = y % 64;
      const seam = Math.min(gx, 64 - gx, gy, 64 - gy) <= 1 ? -0.35 : 0;
      height[y * size + x] = Math.max(0, Math.min(1, fbm * 0.72 + grit + seam));
    }
  }
  const nMap = heightFieldToNormalTexture(height, size, size, 2.6, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  nMap.repeat.set(3, 3);
  return nMap;
}

export interface SoundSystemPBRPack {
  carbonNormal: THREE.CanvasTexture;
  carbonRoughness: THREE.CanvasTexture;
  grilleNormal: THREE.CanvasTexture;
  grilleAlpha: THREE.CanvasTexture;
  coneNormal: THREE.CanvasTexture;
  coneRoughness: THREE.CanvasTexture;
  brushedAluNormal: THREE.CanvasTexture;
}

let cachedSoundPBR: SoundSystemPBRPack | null = null;

/**
 * Shared Blender-grade procedural PBR texture pack for 3D car/truck audio hardware:
 * 2x2 twill carbon fiber cabinet weave, perforated honeycomb grille, concentric ribbed
 * Kevlar/rubber subwoofer cone, and brushed anodized aluminum amplifier fins.
 */
export function getSoundSystemPBRMaps(maxAnisotropy = 4): SoundSystemPBRPack {
  if (cachedSoundPBR) return cachedSoundPBR;

  const size = 128;

  // 1. 2x2 Twill Carbon Fiber cabinet normal + roughness
  const carbonH = new Float32Array(size * size);
  const [cRoughCanvas, cRoughCtx] = makeCanvas(size, size);
  const cRoughImg = cRoughCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tx = Math.floor(x / 8);
      const ty = Math.floor(y / 8);
      const diag = (tx + ty) % 4;
      const warp = diag < 2;
      const fx = (x % 8) / 8;
      const fy = (y % 8) / 8;
      const ridge = warp
        ? Math.sin(fx * Math.PI) * 0.8 + 0.2
        : Math.sin(fy * Math.PI) * 0.8 + 0.2;
      carbonH[y * size + x] = ridge;
      const rVal = Math.round((warp ? 78 : 118) - ridge * 28);
      const p = (y * size + x) * 4;
      cRoughImg.data[p] = rVal;
      cRoughImg.data[p + 1] = rVal;
      cRoughImg.data[p + 2] = rVal;
      cRoughImg.data[p + 3] = 255;
    }
  }
  cRoughCtx.putImageData(cRoughImg, 0, 0);
  const carbonNormal = heightFieldToNormalTexture(carbonH, size, size, 2.4, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  carbonNormal.repeat.set(4, 4);
  const carbonRoughness = finalizeLinearTexture(cRoughCanvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  carbonRoughness.repeat.set(4, 4);

  // 2. Perforated Honeycomb / Mesh Speaker Grille
  const grilleH = new Float32Array(size * size);
  const [gAlphaCanvas, gAlphaCtx] = makeCanvas(size, size);
  const gAlphaImg = gAlphaCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const row = Math.floor(y / 12);
      const ox = (row % 2) * 6;
      const cx = ((x + ox) % 12) - 6;
      const cy = (y % 12) - 6;
      const dist = Math.sqrt(cx * cx + cy * cy);
      const hole = dist < 4.1;
      grilleH[y * size + x] = hole ? 0.15 : 0.92;
      const aVal = hole ? 80 : 255;
      const p = (y * size + x) * 4;
      gAlphaImg.data[p] = aVal;
      gAlphaImg.data[p + 1] = aVal;
      gAlphaImg.data[p + 2] = aVal;
      gAlphaImg.data[p + 3] = 255;
    }
  }
  gAlphaCtx.putImageData(gAlphaImg, 0, 0);
  const grilleNormal = heightFieldToNormalTexture(grilleH, size, size, 2.8, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  grilleNormal.repeat.set(3, 3);
  const grilleAlpha = finalizeLinearTexture(gAlphaCanvas, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  grilleAlpha.repeat.set(3, 3);

  // 3. Radial Kevlar/Rubber Subwoofer Cone normal + roughness
  const coneH = new Float32Array(size * size);
  const [kRoughCanvas, kRoughCtx] = makeCanvas(size, size);
  const kRoughImg = kRoughCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const dy = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const dx = (x / (size - 1)) * 2 - 1;
      const r = Math.sqrt(dx * dx + dy * dy);
      const ang = Math.atan2(dy, dx);
      // Surround roll at outer rim + concentric stiffener ribs + Kevlar cross-weave
      const roll = r > 0.78 && r < 0.97 ? Math.sin(((r - 0.78) / 0.19) * Math.PI) * 0.9 : 0;
      const ribs = r <= 0.78 ? Math.sin(r * 38) * 0.12 : 0;
      const weave = Math.sin(ang * 24) * 0.05;
      coneH[y * size + x] = Math.max(0, Math.min(1, 0.45 + roll + ribs + weave));
      const rough = r > 0.78 ? 68 : 138; // glossy rubber surround vs satin kevlar cone
      const p = (y * size + x) * 4;
      kRoughImg.data[p] = rough;
      kRoughImg.data[p + 1] = rough;
      kRoughImg.data[p + 2] = rough;
      kRoughImg.data[p + 3] = 255;
    }
  }
  kRoughCtx.putImageData(kRoughImg, 0, 0);
  const coneNormal = heightFieldToNormalTexture(coneH, size, size, 3.1, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping, maxAnisotropy);
  const coneRoughness = finalizeLinearTexture(kRoughCanvas, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping, maxAnisotropy);

  // 4. Brushed Anodized Amplifier Heatsink Aluminum
  const aluH = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const streak = periodicHash(x, Math.floor(y / 2), size, size, 313) * 0.35;
      const fin = Math.sin((x / size) * Math.PI * 16) * 0.35 + 0.5;
      aluH[y * size + x] = Math.min(1, fin * 0.7 + streak);
    }
  }
  const brushedAluNormal = heightFieldToNormalTexture(aluH, size, size, 2.2, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy);
  brushedAluNormal.repeat.set(2, 1);

  cachedSoundPBR = {
    carbonNormal,
    carbonRoughness,
    grilleNormal,
    grilleAlpha,
    coneNormal,
    coneRoughness,
    brushedAluNormal,
  };
  return cachedSoundPBR;
}


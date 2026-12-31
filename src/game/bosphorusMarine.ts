import * as THREE from 'three';

export interface MarineActorConfig {
  originX: number;
  originZ: number;
  waterY: number;
  heading: number;
  jumpDist: number;
  jumpHeight: number;
  jumpDur: number;
  waitDur: number;
  scale: number;
  phaseOffset: number;
}

interface SplashEffect {
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  droplets: THREE.Group;
  age: number;
  duration: number;
  active: boolean;
}

interface SkinnedFishActor {
  root: THREE.Group;
  skinned: THREE.SkinnedMesh;
  bones: THREE.Bone[]; // [head, mid, peduncle, tailFin]
  cfg: MarineActorConfig;
  cycleLen: number;
  wasAirborne: boolean;
  splashExitDone: boolean;
  splashEnterDone: boolean;
}

export interface BosphorusMarineSystem {
  group: THREE.Group;
  update: (dt: number, elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Injects continuous world-space 3D Gerstner-inspired swell displacement, analytical surface
 * wave normals, turquoise crest scattering, and seafoam highlights onto standard/physical water.
 */
export function applyWaterWaveShader(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  sharedTime: THREE.IUniform<number>,
  sunDirUniform?: THREE.IUniform<THREE.Vector3>,
  sunColorUniform?: THREE.IUniform<THREE.Color>
): void {
  const sDir = sunDirUniform ?? { value: new THREE.Vector3(0.76, 0.28, 0.58).normalize() };
  const sCol = sunColorUniform ?? { value: new THREE.Color(0xffe6ba) };
  mat.customProgramCacheKey = () => 'yk-bosphorus-water-waves-sun-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterTime = sharedTime;
    shader.uniforms.uWaterSunDir = sDir;
    shader.uniforms.uWaterSunCol = sCol;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWaterTime;
varying float vWaveCrest;
varying vec2 vWaveWPos;
varying vec3 vWaveWorldPos;
varying vec3 vWaveNorm;

vec3 evalWaveHeightAndSlope(vec2 xz, float t) {
  // 4 overlapping swells at varied frequencies & bearings (returned as vec3(height, dH/dx, dH/dz))
  float k1 = xz.x * 0.145 + xz.y * 0.085 + t * 1.95;
  float k2 = xz.x * -0.105 + xz.y * 0.165 + t * 2.45 + 1.3;
  float k3 = xz.x * 0.28 - xz.y * 0.21 + t * 3.15 + 2.7;
  float k4 = xz.x * -0.44 - xz.y * 0.36 + t * 3.85 + 0.6;

  float a1 = 0.135;
  float a2 = 0.095;
  float a3 = 0.048;
  float a4 = 0.024;

  float h = sin(k1) * a1 + sin(k2) * a2 + sin(k3) * a3 + sin(k4) * a4;
  float dHx =
    cos(k1) * (0.145 * a1) +
    cos(k2) * (-0.105 * a2) +
    cos(k3) * (0.28 * a3) +
    cos(k4) * (-0.44 * a4);
  float dHz =
    cos(k1) * (0.085 * a1) +
    cos(k2) * (0.165 * a2) +
    cos(k3) * (-0.21 * a3) +
    cos(k4) * (-0.36 * a4);
  return vec3(h, dHx, dHz);
}`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
{
  vec3 wP0 = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 wEval = evalWaveHeightAndSlope(wP0.xz, uWaterTime);
  vec3 wNorm = normalize(vec3(-wEval.y * 1.55, 1.0, -wEval.z * 1.55));
  vWaveNorm = wNorm;
  objectNormal = normalize(wNorm * mat3(modelMatrix));
}`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  vec3 wP = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 wEval = evalWaveHeightAndSlope(wP.xz, uWaterTime);
  transformed.y += wEval.x;
  vWaveCrest = clamp((wEval.x + 0.24) / 0.48, 0.0, 1.0);
  vWaveWPos = wP.xz;
  vWaveWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
}`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWaterTime;
uniform vec3 uWaterSunDir;
uniform vec3 uWaterSunCol;
varying float vWaveCrest;
varying vec2 vWaveWPos;
varying vec3 vWaveWorldPos;
varying vec3 vWaveNorm;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  // Trough-to-crest Bosphorus depth tint + subtle animated turquoise subsurface sheen
  vec3 deepTrough = vec3(0.025, 0.145, 0.235);
  vec3 crestTeal  = vec3(0.075, 0.365, 0.465);
  diffuseColor.rgb = mix(deepTrough, crestTeal, smoothstep(0.18, 0.92, vWaveCrest));
}`
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
{
  // Crisp broken seafoam caps along the highest crests & choppy wave facets
  float foamPat =
    sin(vWaveWPos.x * 0.65 + uWaterTime * 2.1) *
    cos(vWaveWPos.y * 0.72 - uWaterTime * 1.7) * 0.5 + 0.5;
  float foamFine =
    sin((vWaveWPos.x + vWaveWPos.y) * 1.45 - uWaterTime * 2.9) * 0.5 + 0.5;
  float whitecap = smoothstep(0.68, 0.98, vWaveCrest * 0.78 + foamPat * 0.26 + foamFine * 0.16);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.86, 0.94, 0.98), whitecap * 0.46);

  // Shimmering sun reflection path & crisp wave-facet sparkles (works across Mobile & Desktop!)
  vec3 Vw = normalize(cameraPosition - vWaveWorldPos);
  vec3 Lw = normalize(uWaterSunDir);
  vec3 Nw = normalize(vWaveNorm + vec3((foamPat - 0.5) * 0.24, 0.0, (foamFine - 0.5) * 0.24));
  vec3 Hw = normalize(Lw + Vw);
  float ndh = max(dot(Nw, Hw), 0.0);
  float fres = pow(1.0 - max(dot(Nw, Vw), 0.0), 4.0);
  float sunGlint = pow(ndh, 190.0) * 2.3 + pow(ndh, 24.0) * 0.34;
  float sparkle = smoothstep(0.74, 0.98, ndh) * (0.45 + 0.55 * foamFine);
  gl_FragColor.rgb += uWaterSunCol * (sunGlint + sparkle * 0.45) * (0.38 + 0.62 * fres);
}`
      );
  };
}

/**
 * Generates a radial grid disc geometry so circular water bays also bend smoothly with 3D vertex waves.
 */
export function createSubdividedDiscGeometry(
  radius: number,
  radialSegments: number,
  thetaSegments: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= radialSegments; r++) {
    const frac = r / radialSegments;
    const rad = frac * radius;
    for (let t = 0; t <= thetaSegments; t++) {
      const ang = (t / thetaSegments) * Math.PI * 2;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      positions.push(x, 0, z);
      normals.push(0, 1, 0);
      uvs.push(0.5 + (x / (radius * 2)), 0.5 + (z / (radius * 2)));
    }
  }

  const stride = thetaSegments + 1;
  for (let r = 0; r < radialSegments; r++) {
    for (let t = 0; t < thetaSegments; t++) {
      const a = r * stride + t;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds a sleek 3D Bosphorus fish geometry (fusiform mackerel/bonito body, dorsal fin,
 * twin pectoral fins & forked crescent caudal fin) with smooth 4-bone skinning attributes.
 */
function buildSkinnedFishGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  // Bone Z positions in local space (nose points +Z, tail points -Z):
  // b0 (head) = +0.42, b1 (mid) = +0.02, b2 (peduncle) = -0.38, b3 (tail fin) = -0.74
  const boneZ = [0.42, 0.02, -0.38, -0.74];

  const computeSkin = (z: number): { idx: [number, number, number, number]; w: [number, number, number, number] } => {
    if (z >= boneZ[0]) return { idx: [0, 1, 0, 0], w: [1, 0, 0, 0] };
    if (z <= boneZ[3]) return { idx: [2, 3, 0, 0], w: [0, 1, 0, 0] };
    for (let b = 0; b < 3; b++) {
      const zA = boneZ[b];
      const zB = boneZ[b + 1];
      if (z <= zA && z >= zB) {
        const t = (zA - z) / (zA - zB);
        const s = t * t * (3 - 2 * t);
        return { idx: [b, b + 1, 0, 0], w: [1 - s, s, 0, 0] };
      }
    }
    return { idx: [1, 2, 0, 0], w: [0.5, 0.5, 0, 0] };
  };

  const pushVertex = (x: number, y: number, z: number, r: number, g: number, b: number): number => {
    const vertIdx = positions.length / 3;
    positions.push(x, y, z);
    colors.push(r, g, b);
    const sk = computeSkin(z);
    skinIndices.push(sk.idx[0], sk.idx[1], sk.idx[2], sk.idx[3]);
    skinWeights.push(sk.w[0], sk.w[1], sk.w[2], sk.w[3]);
    return vertIdx;
  };

  // Fusiform body slices from snout (+0.86) to caudal peduncle (-0.70)
  const slices: Array<{ z: number; rx: number; ry: number }> = [
    { z: 0.86, rx: 0.015, ry: 0.015 },
    { z: 0.74, rx: 0.085, ry: 0.105 },
    { z: 0.56, rx: 0.145, ry: 0.185 },
    { z: 0.34, rx: 0.175, ry: 0.225 },
    { z: 0.10, rx: 0.178, ry: 0.228 },
    { z: -0.14, rx: 0.155, ry: 0.198 },
    { z: -0.36, rx: 0.115, ry: 0.148 },
    { z: -0.54, rx: 0.068, ry: 0.095 },
    { z: -0.70, rx: 0.032, ry: 0.052 },
  ];
  const radialSegs = 12;

  for (let si = 0; si < slices.length; si++) {
    const sl = slices[si];
    for (let ri = 0; ri <= radialSegs; ri++) {
      const ang = (ri / radialSegs) * Math.PI * 2;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);
      const x = sinA * sl.rx;
      const y = cosA * sl.ry;
      // Deep metallic ocean-blue dorsal back -> silver-teal lateral band -> pearlescent belly
      let cr = 0.72;
      let cg = 0.82;
      let cb = 0.90;
      if (cosA > 0.25) {
        const dorsalT = Math.min(1, (cosA - 0.25) / 0.75);
        cr = 0.72 - dorsalT * 0.58;
        cg = 0.82 - dorsalT * 0.44;
        cb = 0.90 - dorsalT * 0.24;
      } else if (cosA < -0.25) {
        cr = 0.91;
        cg = 0.95;
        cb = 0.98;
      }
      pushVertex(x, y, sl.z, cr, cg, cb);
    }
  }

  const ringStride = radialSegs + 1;
  for (let si = 0; si < slices.length - 1; si++) {
    for (let ri = 0; ri < radialSegs; ri++) {
      const a = si * ringStride + ri;
      const b = a + ringStride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Swept Dorsal Fin (double-sided thin fin ridge along top spine)
  const d0 = pushVertex(0, 0.21, 0.24, 0.14, 0.36, 0.58);
  const d1 = pushVertex(0, 0.44, -0.02, 0.12, 0.32, 0.54);
  const d2 = pushVertex(0, 0.29, -0.18, 0.16, 0.42, 0.62);
  const d3 = pushVertex(0, 0.15, -0.22, 0.20, 0.44, 0.64);
  indices.push(d0, d1, d2, d0, d2, d3, d0, d2, d1, d0, d3, d2);

  // Forked Caudal Tail Fin (attached cleanly to peduncle end z = -0.68 -> -1.06)
  const tBaseTop = pushVertex(0, 0.05, -0.66, 0.20, 0.44, 0.64);
  const tBaseMid = pushVertex(0, 0.0, -0.68, 0.24, 0.48, 0.66);
  const tBaseBot = pushVertex(0, -0.05, -0.66, 0.22, 0.46, 0.65);
  const tTopTip = pushVertex(0, 0.32, -1.06, 0.12, 0.30, 0.52);
  const tFork = pushVertex(0, 0.0, -0.88, 0.18, 0.40, 0.60);
  const tBotTip = pushVertex(0, -0.32, -1.06, 0.14, 0.32, 0.54);
  indices.push(
    tBaseTop, tTopTip, tFork,
    tBaseTop, tFork, tBaseMid,
    tBaseMid, tFork, tBaseBot,
    tBaseBot, tFork, tBotTip,
    tBaseTop, tFork, tTopTip,
    tBaseTop, tBaseMid, tFork,
    tBaseMid, tBaseBot, tFork,
    tBaseBot, tBotTip, tFork
  );

  // Twin swept pectoral fins (left & right)
  for (const side of [-1, 1]) {
    const pRoot = pushVertex(side * 0.15, -0.03, 0.28, 0.55, 0.72, 0.84);
    const pBack = pushVertex(side * 0.14, -0.04, 0.06, 0.45, 0.64, 0.78);
    const pTip = pushVertex(side * 0.38, -0.10, -0.04, 0.32, 0.54, 0.72);
    indices.push(pRoot, pTip, pBack, pRoot, pBack, pTip);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates animated leaping Bosphorus & Aegean fish powered by real Three.js Skeletal Animation
 * (4-bone SkinnedMesh spine + tail flexion) with water breach & re-entry splash rings/droplets.
 */
export function createBosphorusMarineSystem(opts: {
  straitCenter: { x: number; z: number; tx: number; tz: number; nx: number; nz: number };
  izmirBayCenter: { x: number; z: number };
  isMobile: boolean;
}): BosphorusMarineSystem {
  const group = new THREE.Group();
  const fishGeo = buildSkinnedFishGeometry();
  const fishMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.62,
    envMapIntensity: 1.0,
  });

  const ringGeo = new THREE.RingGeometry(0.32, 0.68, 20);
  ringGeo.rotateX(-Math.PI / 2);
  const dropGeo = new THREE.SphereGeometry(0.085, 5, 4);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.85,
  });

  const splashes: SplashEffect[] = [];
  const splashPoolSize = opts.isMobile ? 6 : 12;
  for (let i = 0; i < splashPoolSize; i++) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.visible = false;
    group.add(ring);

    const droplets = new THREE.Group();
    droplets.visible = false;
    for (let d = 0; d < 7; d++) {
      const ang = (d / 7) * Math.PI * 2;
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.userData.vx = Math.cos(ang) * (1.2 + (d % 3) * 0.45);
      drop.userData.vy = 2.4 + (d % 2) * 1.1;
      drop.userData.vz = Math.sin(ang) * (1.2 + (d % 3) * 0.45);
      droplets.add(drop);
    }
    group.add(droplets);

    splashes.push({ ring, droplets, age: 0, duration: 0.95, active: false });
  }

  const spawnSplash = (x: number, y: number, z: number): void => {
    const slot = splashes.find((s) => !s.active) ?? splashes[0];
    slot.active = true;
    slot.age = 0;
    slot.ring.visible = true;
    slot.ring.position.set(x, y + 0.08, z);
    slot.ring.scale.setScalar(0.5);
    slot.ring.material.opacity = 0.78;
    slot.droplets.visible = true;
    slot.droplets.position.set(x, y + 0.1, z);
    slot.droplets.children.forEach((c) => c.position.set(0, 0, 0));
  };

  // Place leaping schools clearly visible from the Bosphorus Bridge & shoreline (outside bridge deck/caissons)
  const configs: MarineActorConfig[] = [];
  const straitSpecs: Array<{ along: number; across: number; headingFlip: number; scale: number }> = [
    { along: -12, across: 24, headingFlip: 1, scale: 1.15 },
    { along: 14, across: 36, headingFlip: -1, scale: 1.05 },
    { along: -8, across: -26, headingFlip: 1, scale: 1.2 },
    { along: 16, across: -42, headingFlip: -1, scale: 1.0 },
    { along: 4, across: 68, headingFlip: 1, scale: 1.18 },
    { along: -15, across: -74, headingFlip: -1, scale: 1.08 },
    { along: 10, across: 98, headingFlip: 1, scale: 1.12 },
    { along: -10, across: -105, headingFlip: -1, scale: 1.24 },
  ];

  const { straitCenter, izmirBayCenter, isMobile } = opts;
  const maxStrait = isMobile ? 2 : straitSpecs.length;
  const straitHeading = Math.atan2(straitCenter.nx, straitCenter.nz);

  for (let i = 0; i < maxStrait; i++) {
    const sp = straitSpecs[i];
    const ox = straitCenter.x + straitCenter.tx * sp.along + straitCenter.nx * sp.across;
    const oz = straitCenter.z + straitCenter.tz * sp.along + straitCenter.nz * sp.across;
    configs.push({
      originX: ox,
      originZ: oz,
      waterY: -1.42,
      heading: straitHeading + (sp.headingFlip < 0 ? Math.PI : 0) + ((i % 3) - 1) * 0.35,
      jumpDist: 5.2 + (i % 3) * 1.15,
      jumpHeight: 2.4 + (i % 3) * 0.65,
      jumpDur: 1.35 + (i % 2) * 0.22,
      waitDur: 2.1 + (i * 0.73) % 3.2,
      scale: sp.scale,
      phaseOffset: i * 1.37,
    });
  }

  // Also place 3 leaping fish in İzmir Aegean Bay!
  const baySpecs: Array<{ dx: number; dz: number; heading: number }> = [
    { dx: 65, dz: -35, heading: 0.7 },
    { dx: -40, dz: 55, heading: 2.4 },
    { dx: 20, dz: 78, heading: -1.1 },
  ];
  const maxBay = isMobile ? 1 : baySpecs.length;
  for (let i = 0; i < maxBay; i++) {
    const b = baySpecs[i];
    configs.push({
      originX: izmirBayCenter.x + b.dx,
      originZ: izmirBayCenter.z + b.dz,
      waterY: -0.82,
      heading: b.heading,
      jumpDist: 5.4,
      jumpHeight: 2.6,
      jumpDur: 1.4,
      waitDur: 2.6 + i * 1.1,
      scale: 1.15,
      phaseOffset: (i + 8) * 1.61,
    });
  }

  const actors: SkinnedFishActor[] = configs.map((cfg) => {
    const root = new THREE.Group();
    root.visible = false;

    // 4-bone spine hierarchy matching bind-pose Z offsets in buildSkinnedFishGeometry()
    const headBone = new THREE.Bone();
    headBone.position.set(0, 0, 0.42);
    const midBone = new THREE.Bone();
    midBone.position.set(0, 0, -0.40);
    const peduncleBone = new THREE.Bone();
    peduncleBone.position.set(0, 0, -0.40);
    const tailBone = new THREE.Bone();
    tailBone.position.set(0, 0, -0.36);

    headBone.add(midBone);
    midBone.add(peduncleBone);
    peduncleBone.add(tailBone);

    const bones = [headBone, midBone, peduncleBone, tailBone];
    const skeleton = new THREE.Skeleton(bones);

    const skinned = new THREE.SkinnedMesh(fishGeo, fishMat);
    skinned.add(headBone);
    skinned.bind(skeleton);
    skinned.scale.setScalar(cfg.scale);
    skinned.frustumCulled = false;
    root.add(skinned);
    group.add(root);

    return {
      root,
      skinned,
      bones,
      cfg,
      cycleLen: cfg.waitDur + cfg.jumpDur,
      wasAirborne: false,
      splashExitDone: false,
      splashEnterDone: false,
    };
  });

  const update = (dt: number, elapsedSec: number): void => {
    for (let i = 0; i < actors.length; i++) {
      const act = actors[i];
      const { cfg, bones, root } = act;
      const localT = (elapsedSec + cfg.phaseOffset) % act.cycleLen;
      const airborne = localT >= cfg.waitDur;

      if (!airborne) {
        if (act.wasAirborne) {
          root.visible = false;
          act.wasAirborne = false;
          act.splashExitDone = false;
          act.splashEnterDone = false;
        }
        continue;
      }

      const u = Math.min(1, (localT - cfg.waitDur) / cfg.jumpDur);
      act.wasAirborne = true;
      root.visible = true;

      const sinH = Math.sin(cfg.heading);
      const cosH = Math.cos(cfg.heading);
      const fwd = (u - 0.5) * cfg.jumpDist;
      const px = cfg.originX + sinH * fwd;
      const pz = cfg.originZ + cosH * fwd;
      // Start slightly below water surface (-0.42), rise smoothly +jumpHeight above surface, dive back under
      const py = cfg.waterY - 0.42 + 4 * (cfg.jumpHeight + 0.42) * u * (1 - u);

      root.position.set(px, py, pz);
      const dyDu = 4 * (cfg.jumpHeight + 0.42) * (1 - 2 * u);
      const pitch = Math.atan2(dyDu, cfg.jumpDist);
      root.rotation.order = 'YXZ';
      root.rotation.y = cfg.heading;
      root.rotation.x = -pitch;

      if (!act.splashExitDone && u >= 0.04) {
        act.splashExitDone = true;
        spawnSplash(px, cfg.waterY, pz);
      }
      if (!act.splashEnterDone && u >= 0.92) {
        act.splashEnterDone = true;
        spawnSplash(px, cfg.waterY, pz);
      }

      // Real Skeletal Spine Animation: lateral S-wave tail swim + natural body arch along parabola!
      const swimPhase = elapsedSec * 15.5 + cfg.phaseOffset;
      const archFactor = 1.0 - Math.abs(u - 0.5) * 1.4;
      bones[0].rotation.y = Math.sin(swimPhase) * 0.08;
      bones[1].rotation.y = Math.sin(swimPhase - 0.85) * 0.24;
      bones[2].rotation.y = Math.sin(swimPhase - 1.7) * 0.42;
      bones[3].rotation.y = Math.sin(swimPhase - 2.55) * 0.56;

      bones[1].rotation.x = archFactor * 0.14;
      bones[2].rotation.x = archFactor * 0.18;
      bones[3].rotation.x = archFactor * 0.12;
    }

    // Advance active splash rings & droplet bursts
    for (let i = 0; i < splashes.length; i++) {
      const sp = splashes[i];
      if (!sp.active) continue;
      sp.age += dt;
      const t = sp.age / sp.duration;
      if (t >= 1) {
        sp.active = false;
        sp.ring.visible = false;
        sp.droplets.visible = false;
        continue;
      }
      sp.ring.scale.setScalar(0.6 + t * 3.4);
      sp.ring.material.opacity = (1 - t) * 0.72;

      const children = sp.droplets.children;
      for (let d = 0; d < children.length; d++) {
        const drop = children[d];
        const vx = drop.userData.vx as number;
        const vy = drop.userData.vy as number;
        const vz = drop.userData.vz as number;
        const dy = vy * sp.age - 4.9 * sp.age * sp.age;
        drop.position.set(vx * sp.age, Math.max(-0.2, dy), vz * sp.age);
      }
    }
  };

  const dispose = (): void => {
    fishGeo.dispose();
    fishMat.dispose();
    ringGeo.dispose();
    dropGeo.dispose();
    dropMat.dispose();
    splashes.forEach((s) => s.ring.material.dispose());
    actors.forEach((a) => a.skinned.skeleton.dispose());
  };

  return { group, update, dispose };
}

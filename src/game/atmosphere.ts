import * as THREE from 'three';
import type { TimeOfDay, WeatherType } from './types';

function createSoftPuffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.45, 'rgba(235,242,250,0.52)');
  g.addColorStop(0.8, 'rgba(215,228,242,0.14)');
  g.addColorStop(1, 'rgba(200,215,230,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, 'rgba(255, 248, 224, 0.52)');
  g.addColorStop(0.18, 'rgba(255, 240, 200, 0.28)');
  g.addColorStop(0.62, 'rgba(255, 232, 185, 0.09)');
  g.addColorStop(1.0, 'rgba(255, 225, 165, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface PuffParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  sizeStart: number;
  sizeEnd: number;
  kind: 'smoke' | 'spray' | 'dust' | 'mote' | 'tiresmoke';
}

interface BirdActor {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  altitude: number;
  radius: number;
  speed: number;
  angle: number;
  flapPhase: number;
}

const _dummy = new THREE.Object3D();
const _pColor = new THREE.Color();

export class HighwayAtmosphere {
  public readonly group = new THREE.Group();

  // Rain streaks
  private rainLines: THREE.LineSegments;
  private rainCount = 520;
  private rainOffsets: Float32Array;
  private rainSpeeds: Float32Array;

  // Dynamic particle pool (exhaust smoke, tire spray, off-road dust, ambient motes/mist)
  private puffCount = 140;
  private puffs: PuffParticle[] = [];
  private puffMesh: THREE.InstancedMesh;
  private puffCursor = 0;
  private puffSpawnAccum = 0;
  private spraySpawnAccum = 0;
  private dustSpawnAccum = 0;
  private moteSpawnAccum = 0;
  private tireSmokeAccum = 0;

  // High-altitude drifting 3D cloud deck
  private cloudGroup = new THREE.Group();
  private cloudMats: THREE.MeshStandardMaterial[] = [];
  private clouds: Array<{ mesh: THREE.Group; speed: number; baseX: number }> = [];

  // Flocking birds (seagulls / anatolian birds)
  private birdGroup = new THREE.Group();
  private birds: BirdActor[] = [];

  // Volumetric headlight beams attached dynamically to truck
  public readonly beamGroup = new THREE.Group();
  private beamMat: THREE.MeshBasicMaterial;
  private beamTex: THREE.CanvasTexture;
  private puffTex: THREE.CanvasTexture;

  private thunderTimer = 7;
  private lightningFlash = 0;
  private isMobile = false;
  private colorDirty = false;
  private slotKinds: Array<PuffParticle['kind'] | null> = [];

  constructor(opts?: { mobile?: boolean; lowEnd?: boolean }) {
    this.isMobile = Boolean(opts?.mobile || opts?.lowEnd);
    if (opts?.lowEnd) {
      this.rainCount = 80;
      this.puffCount = 12;
    } else if (opts?.mobile) {
      this.rainCount = 110;
      this.puffCount = 16;
    }
    this.group.name = 'highway-atmosphere';
    this.puffTex = createSoftPuffTexture();
    this.beamTex = createBeamTexture();

    // 1. 3D Slanted Rain Streaks
    const rainPositions = new Float32Array(this.rainCount * 2 * 3);
    this.rainOffsets = new Float32Array(this.rainCount * 3);
    this.rainSpeeds = new Float32Array(this.rainCount);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 90;
      this.rainOffsets[i * 3 + 1] = Math.random() * 34;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 90;
      this.rainSpeeds[i] = 26 + Math.random() * 14;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe4ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.group.add(this.rainLines);

    // 2. Soft Particle Pool (exhaust smoke, wet road spray, shoulder dust)
    const puffGeo = new THREE.PlaneGeometry(1, 1);
    const puffMat = new THREE.MeshBasicMaterial({
      map: this.puffTex,
      transparent: true,
      alphaTest: 0.04,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.puffMesh = new THREE.InstancedMesh(puffGeo, puffMat, this.puffCount);
    this.puffMesh.frustumCulled = false;
    this.puffMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.puffCount; i++) {
      this.slotKinds.push(null);
      this.puffs.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        sizeStart: 0.2,
        sizeEnd: 1.0,
        kind: 'smoke',
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      this.puffMesh.setMatrixAt(i, _dummy.matrix);
      _pColor.setHex(0x8a94a0);
      this.puffMesh.setColorAt(i, _pColor);
    }
    this.puffMesh.instanceMatrix.needsUpdate = true;
    if (this.puffMesh.instanceColor) this.puffMesh.instanceColor.needsUpdate = true;
    this.group.add(this.puffMesh);

    // 3. Drifting 3D Volumetric Cloud Deck (opaque & lighter on phones to eliminate alpha overdraw!)
    const isMob = Boolean(opts?.mobile || opts?.lowEnd);
    const cloudMatMain = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
      transparent: !isMob,
      opacity: isMob ? 1.0 : 0.86,
      fog: true,
    });
    this.cloudMats.push(cloudMatMain);
    const puffSph = new THREE.SphereGeometry(1, isMob ? 6 : 10, isMob ? 4 : 8);
    const cloudClusters = opts?.lowEnd ? 5 : isMob ? 7 : 24;
    for (let i = 0; i < cloudClusters; i++) {
      const cluster = new THREE.Group();
      const lobes = isMob ? 3 : 5 + (i % 3);
      for (let l = 0; l < lobes; l++) {
        const lobe = new THREE.Mesh(puffSph, cloudMatMain);
        const sx = 28 + ((i * 7 + l * 13) % 28);
        const sy = 9 + ((i * 3 + l * 5) % 10);
        const sz = 22 + ((i * 5 + l * 11) % 22);
        lobe.scale.set(sx, sy, sz);
        lobe.position.set(
          (l - (lobes - 1) * 0.5) * 26,
          (l % 2 === 0 ? 1.2 : -0.5) * 5.2,
          ((l * 17) % 16) - 8
        );
        cluster.add(lobe);
      }
      const bx = -1400 + ((i * 233) % 2800);
      const bz = -1050 + ((i * 347) % 2100);
      const by = 195 + (i % 5) * 26;
      cluster.position.set(bx, by, bz);
      this.cloudGroup.add(cluster);
      this.clouds.push({ mesh: cluster, speed: 3.2 + (i % 5) * 1.15, baseX: bx });
    }
    this.group.add(this.cloudGroup);

    // 4. Flocking Birds (V-formation soaring high above the highway)
    const wingGeo = new THREE.BoxGeometry(1.15, 0.08, 0.42);
    const birdBodyGeo = new THREE.BoxGeometry(0.24, 0.16, 0.65);
    const birdMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 });
    const flockCenters = isMob
      ? [{ x: 0, z: -20, alt: 46, r: 95 }]
      : [
          { x: 0, z: -20, alt: 46, r: 95 },
          { x: 240, z: -80, alt: 58, r: 120 },
          { x: -180, z: 60, alt: 52, r: 110 },
        ];
    const birdsPerFlock = isMob ? 4 : 6;
    for (const fc of flockCenters) {
      for (let b = 0; b < birdsPerFlock; b++) {
        const bg = new THREE.Group();
        const body = new THREE.Mesh(birdBodyGeo, birdMat);
        bg.add(body);
        const lw = new THREE.Mesh(wingGeo, birdMat);
        lw.position.set(0.62, 0.04, 0);
        bg.add(lw);
        const rw = new THREE.Mesh(wingGeo, birdMat);
        rw.position.set(-0.62, 0.04, 0);
        bg.add(rw);
        this.birdGroup.add(bg);
        this.birds.push({
          group: bg,
          leftWing: lw,
          rightWing: rw,
          centerX: fc.x + (b - 2.5) * 3.8,
          centerZ: fc.z + Math.abs(b - 2.5) * 3.2,
          altitude: fc.alt + (b % 3) * 3.2,
          radius: fc.r + (b % 2) * 14,
          speed: 0.12 + (b % 3) * 0.015,
          angle: b * 0.18 + fc.x * 0.01,
          flapPhase: b * 0.9,
        });
      }
    }
    this.group.add(this.birdGroup);

    // 5. Volumetric Twin Headlight Cones (attached to player truck rig position each frame)
    this.beamMat = new THREE.MeshBasicMaterial({
      map: this.beamTex,
      color: 0xfff3c8,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const coneGeo = new THREE.ConeGeometry(4.2, 34, 18, 1, true);
    // Point cone tip right at the headlight lens, flare outward forward (+Z)
    coneGeo.translate(0, -17, 0);
    coneGeo.rotateX(-Math.PI / 2);
    [-0.92, 0.92].forEach((ox) => {
      const cone = new THREE.Mesh(coneGeo, this.beamMat);
      cone.position.set(ox, 1.02, 3.25);
      cone.rotation.x = 0.085;
      this.beamGroup.add(cone);
    });
    this.beamGroup.visible = false;
  }

  private spawnPuff(
    kind: PuffParticle['kind'],
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    sizeStart: number,
    sizeEnd: number,
    maxLife: number
  ): void {
    const idx = this.puffCursor;
    const p = this.puffs[idx];
    this.puffCursor = (this.puffCursor + 1) % this.puffCount;
    p.active = true;
    p.life = 0;
    p.maxLife = maxLife;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.sizeStart = sizeStart;
    p.sizeEnd = sizeEnd;
    p.kind = kind;
    if (this.slotKinds[idx] !== kind) {
      this.slotKinds[idx] = kind;
      if (kind === 'smoke') {
        _pColor.setRGB(0.38, 0.4, 0.43);
      } else if (kind === 'spray') {
        _pColor.setRGB(0.76, 0.85, 0.94);
      } else if (kind === 'mote') {
        _pColor.setRGB(0.98, 0.92, 0.78);
      } else if (kind === 'tiresmoke') {
        _pColor.setRGB(0.92, 0.93, 0.95);
      } else {
        _pColor.setRGB(0.72, 0.61, 0.45);
      }
      this.puffMesh.setColorAt(idx, _pColor);
      this.colorDirty = true;
    }
  }

  public getLightningFlash(): number {
    return this.lightningFlash;
  }

  public update(params: {
    dt: number;
    tSec: number;
    camera: THREE.Camera;
    truckX: number;
    truckY?: number;
    truckZ: number;
    truckHeading: number;
    speedMs: number;
    throttle: number;
    offRoad: boolean;
    weather: WeatherType;
    timeOfDay: TimeOfDay;
    headlightsOn: boolean;
    particlesEnabled: boolean;
    volumetricBeams: boolean;
    hardBraking?: boolean;
    onThunder?: () => void;
  }): void {
    const {
      dt,
      tSec,
      camera,
      truckX,
      truckY = 0.08,
      truckZ,
      truckHeading,
      speedMs,
      throttle,
      offRoad,
      weather,
      timeOfDay,
      headlightsOn,
      particlesEnabled,
      volumetricBeams,
      hardBraking = false,
      onThunder,
    } = params;
    const baseY = truckY - 0.08;

    const isRain = weather === 'rain' || weather === 'storm';
    const isStorm = weather === 'storm';

    // Update volumetric cloud tint & slow drift
    this.cloudGroup.visible = true;
    const cloudMat = this.cloudMats[0];
    if (isStorm) {
      cloudMat.color.setHex(0x475569);
      if (!this.isMobile) cloudMat.opacity = 0.94;
    } else if (weather === 'rain' || weather === 'cloudy') {
      cloudMat.color.setHex(timeOfDay === 'night' ? 0x263449 : 0xcbd5e1);
      if (!this.isMobile) cloudMat.opacity = 0.9;
    } else if (timeOfDay === 'sunset') {
      cloudMat.color.setHex(0xffd2a1);
      if (!this.isMobile) cloudMat.opacity = 0.82;
    } else if (timeOfDay === 'night') {
      cloudMat.color.setHex(0x1f2f4d);
      if (!this.isMobile) cloudMat.opacity = 0.55;
    } else {
      cloudMat.color.setHex(0xf8fbff);
      if (!this.isMobile) cloudMat.opacity = 0.84;
    }

    const cloudSpeedMult = isStorm ? 3.0 : isRain ? 1.8 : 1.0;
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * cloudSpeedMult * dt;
      if (c.mesh.position.x > 1650) c.mesh.position.x = -1650;
    }

    // Lightning flash & distant thunder during storm
    if (isStorm) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = 6.5 + Math.random() * 8.5;
        this.lightningFlash = 1.0;
        onThunder?.();
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
      }
    } else {
      this.lightningFlash = 0;
    }

    // Animate 3D soaring birds
    this.birdGroup.visible = timeOfDay !== 'night' && !isStorm;
    if (this.birdGroup.visible) {
      for (const b of this.birds) {
        b.angle += b.speed * dt;
        const bx = b.centerX + Math.cos(b.angle) * b.radius;
        const bz = b.centerZ + Math.sin(b.angle) * b.radius;
        const by = b.altitude + Math.sin(tSec * 0.9 + b.flapPhase) * 1.4;
        b.group.position.set(bx, by, bz);
        b.group.rotation.y = -b.angle;
        const flap = Math.sin(tSec * 7.2 + b.flapPhase) * 0.52;
        b.leftWing.rotation.z = flap;
        b.rightWing.rotation.z = -flap;
      }
    }

    // Update volumetric twin headlight cones
    const showBeams =
      volumetricBeams &&
      headlightsOn &&
      (timeOfDay === 'night' || timeOfDay === 'sunset' || isRain || weather === 'fog');
    this.beamGroup.visible = showBeams;
    if (showBeams) {
      this.beamGroup.position.set(truckX, truckY, truckZ);
      this.beamGroup.rotation.y = truckHeading;
      this.beamMat.opacity =
        timeOfDay === 'night'
          ? isRain || weather === 'fog' ? 0.54 : 0.42
          : weather === 'fog' || isStorm ? 0.34 : 0.2;
    }

    // Update 3D Rain Streaks around truck/camera
    this.rainLines.visible = isRain && particlesEnabled;
    if (this.rainLines.visible) {
      const mat = this.rainLines.material as THREE.LineBasicMaterial;
      mat.opacity = isStorm ? 0.56 : 0.38;
      const attr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const activeCount = isStorm ? this.rainCount : Math.floor(this.rainCount * 0.62);
      const streakLen = isStorm ? 2.1 : 1.35;
      const windX = isStorm ? 3.8 : 1.1;
      for (let i = 0; i < this.rainCount; i++) {
        const idx3 = i * 3;
        if (i >= activeCount) {
          const i6 = i * 6;
          arr[i6 + 1] = -99;
          arr[i6 + 4] = -99;
          continue;
        }
        this.rainOffsets[idx3 + 1] -= this.rainSpeeds[i] * (isStorm ? 1.35 : 1.0) * dt;
        this.rainOffsets[idx3] += windX * dt;
        if (this.rainOffsets[idx3 + 1] < 0) {
          this.rainOffsets[idx3 + 1] = 28 + Math.random() * 8;
          this.rainOffsets[idx3] = (Math.random() - 0.5) * 76;
          this.rainOffsets[idx3 + 2] = (Math.random() - 0.5) * 76;
        }
        const rx = truckX + this.rainOffsets[idx3];
        const ry = baseY + this.rainOffsets[idx3 + 1];
        const rz = truckZ + this.rainOffsets[idx3 + 2];
        const i6 = i * 6;
        arr[i6] = rx;
        arr[i6 + 1] = ry;
        arr[i6 + 2] = rz;
        arr[i6 + 3] = rx - windX * 0.08;
        arr[i6 + 4] = ry - streakLen;
        arr[i6 + 5] = rz;
      }
      attr.needsUpdate = true;
    }

    // Spawn exhaust smoke, tire rain spray & off-road dust particles
    this.puffMesh.visible = particlesEnabled;
    if (!particlesEnabled) return;

    const sinH = Math.sin(truckHeading);
    const cosH = Math.cos(truckHeading);
    const rightX = -cosH;
    const rightZ = sinH;
    const absSpd = Math.abs(speedMs);

    // 1. Warm diesel exhaust smoke behind cab
    const smokeRate = (this.isMobile ? 0.2 : 0.095) / (0.6 + throttle * 1.9);
    this.puffSpawnAccum += dt;
    if (this.puffSpawnAccum >= smokeRate) {
      this.puffSpawnAccum = 0;
      const sx = truckX - sinH * 0.65 + rightX * 1.08;
      const sz = truckZ - cosH * 0.65 + rightZ * 1.08;
      this.spawnPuff(
        'smoke',
        sx,
        baseY + 3.15,
        sz,
        (Math.random() - 0.5) * 0.6 - sinH * absSpd * 0.14,
        1.6 + throttle * 1.8,
        (Math.random() - 0.5) * 0.6 - cosH * absSpd * 0.14,
        0.24,
        1.15 + throttle * 0.55,
        0.95 + Math.random() * 0.45
      );
    }

    // 2. Wet asphalt tire spray mist in rain/storm
    if (isRain && absSpd > 6) {
      this.spraySpawnAccum += dt;
      if (this.spraySpawnAccum >= (isStorm ? 0.032 : 0.052)) {
        this.spraySpawnAccum = 0;
        [-1.08, 1.08].forEach((side) => {
          const wx = truckX - sinH * 2.4 + rightX * side;
          const wz = truckZ - cosH * 2.4 + rightZ * side;
          this.spawnPuff(
            'spray',
            wx + (Math.random() - 0.5) * 0.3,
            baseY + 0.42,
            wz + (Math.random() - 0.5) * 0.3,
            (Math.random() - 0.5) * 1.1 - sinH * absSpd * 0.12,
            0.55 + Math.random() * 0.7,
            (Math.random() - 0.5) * 1.1 - cosH * absSpd * 0.12,
            0.42,
            1.75,
            0.62 + Math.random() * 0.3
          );
        });
      }
    }

    // 3. Anatolian dirt/dust plume when wheels drive off-road
    if (offRoad && absSpd > 3.5) {
      this.dustSpawnAccum += dt;
      if (this.dustSpawnAccum >= 0.055) {
        this.dustSpawnAccum = 0;
        [-1.05, 1.05].forEach((side) => {
          const wx = truckX - sinH * 2.1 + rightX * side;
          const wz = truckZ - cosH * 2.1 + rightZ * side;
          this.spawnPuff(
            'dust',
            wx,
            baseY + 0.35,
            wz,
            (Math.random() - 0.5) * 1.4,
            0.8 + Math.random() * 0.9,
            (Math.random() - 0.5) * 1.4,
            0.45,
            2.15,
            1.0 + Math.random() * 0.45
          );
        });
      }
    }

    // 3b. Hard-brake white rubber tire smoke behind rear duals on dry asphalt
    if (hardBraking && !isRain && !offRoad && absSpd > 7.5) {
      this.tireSmokeAccum += dt;
      if (this.tireSmokeAccum >= (this.isMobile ? 0.08 : 0.042)) {
        this.tireSmokeAccum = 0;
        [-1.04, 1.04].forEach((side) => {
          const wx = truckX - sinH * 2.3 + rightX * side;
          const wz = truckZ - cosH * 2.3 + rightZ * side;
          this.spawnPuff(
            'tiresmoke',
            wx + (Math.random() - 0.5) * 0.28,
            baseY + 0.38,
            wz + (Math.random() - 0.5) * 0.28,
            (Math.random() - 0.5) * 1.15 - sinH * absSpd * 0.08,
            0.85 + Math.random() * 0.75,
            (Math.random() - 0.5) * 1.15 - cosH * absSpd * 0.08,
            0.48,
            2.35,
            0.82 + Math.random() * 0.35
          );
        });
      }
    }

    // 4. Drifting golden atmospheric dust motes / fog wisps around truck (zero-cost on existing InstancedMesh pool)
    if (!this.isMobile && (weather === 'fog' || timeOfDay === 'morning' || timeOfDay === 'sunset')) {
      this.moteSpawnAccum += dt;
      const moteInterval = weather === 'fog' ? 0.14 : 0.24;
      if (this.moteSpawnAccum >= moteInterval) {
        this.moteSpawnAccum = 0;
        const spread = weather === 'fog' ? 28 : 24;
        const mx = truckX + sinH * 14 + (Math.random() - 0.5) * spread;
        const mz = truckZ + cosH * 14 + (Math.random() - 0.5) * spread;
        const my = baseY + (weather === 'fog' ? 1.2 + Math.random() * 4.5 : 1.0 + Math.random() * 6.5);
        this.spawnPuff(
          'mote',
          mx,
          my,
          mz,
          (Math.random() - 0.5) * 0.9,
          0.12 + (Math.random() - 0.5) * 0.22,
          (Math.random() - 0.5) * 0.9,
          weather === 'fog' ? 1.8 : 0.14,
          weather === 'fog' ? 3.8 : 0.34,
          weather === 'fog' ? 2.4 : 2.8
        );
      }
    }

    // Update & billboard all active particles toward camera
    let dirty = false;
    let activeCount = 0;
    for (let i = 0; i < this.puffCount; i++) {
      const p = this.puffs[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.set(0.001, 0.001, 0.001);
        _dummy.updateMatrix();
        this.puffMesh.setMatrixAt(i, _dummy.matrix);
        dirty = true;
        continue;
      }
      activeCount++;
      const frac = p.life / p.maxLife;
      const easeOut = 1 - (1 - frac) * (1 - frac);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fadeEnvelope = p.kind === 'mote' ? Math.sin(frac * Math.PI) : 1 - frac * 0.28;
      const sz = (p.sizeStart + (p.sizeEnd - p.sizeStart) * easeOut) * Math.max(0.05, fadeEnvelope);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.quaternion.copy(camera.quaternion);
      _dummy.scale.set(sz, sz, sz);
      _dummy.updateMatrix();
      this.puffMesh.setMatrixAt(i, _dummy.matrix);
      dirty = true;
    }
    this.puffMesh.visible = activeCount > 0;
    if (dirty) {
      this.puffMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.colorDirty && this.puffMesh.instanceColor) {
      this.puffMesh.instanceColor.needsUpdate = true;
      this.colorDirty = false;
    }
  }

  public dispose(): void {
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.puffMesh.geometry.dispose();
    (this.puffMesh.material as THREE.Material).dispose();
    this.puffTex.dispose();
    this.beamTex.dispose();
    this.beamMat.dispose();
    this.cloudMats.forEach((m) => m.dispose());
  }
}

import * as THREE from 'three';
import { getSoundSystemPBRMaps } from './proceduralPBR';
import type { SoundSystemSettings, SoundSystemSpec } from './types';

export interface SoundSystemMountDims {
  cabW: number;
  floorY: number;
  ceilY: number;
  sleeperFrontZ: number;
  sleeperBackZ: number;
  cabFrontZ: number;
  isBus: boolean;
}

export interface BuiltSoundSystemRig {
  root: THREE.Group;
  updateAudio: (bass01: number, timeSec: number, settings?: SoundSystemSettings) => void;
  dispose: () => void;
}

// Reusable temp color to eliminate per-frame heap allocations on mobile
const _tmpLedColor = new THREE.Color();

export function buildSoundSystemRig(
  spec: SoundSystemSpec,
  dims: SoundSystemMountDims,
  lightweight = false
): BuiltSoundSystemRig {
  const root = new THREE.Group();
  root.name = `SoundSystem_${spec.id}`;
  const pbr = getSoundSystemPBRMaps(lightweight ? 1 : 4);

  const localMats: THREE.Material[] = [];
  const localGeos: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    localGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  // Blender-grade MeshPhysicalMaterial cabinet based on spec finish
  const cabinetMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: spec.cabinetColor,
      normalMap: spec.finish === 'brushed_alu' ? pbr.brushedAluNormal : pbr.carbonNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: pbr.carbonRoughness,
      roughness:
        spec.finish === 'piano_black'
          ? 0.12
          : spec.finish === 'custom_acrylic'
            ? 0.08
            : spec.finish === 'brushed_alu'
              ? 0.28
              : 0.34,
      metalness: spec.finish === 'brushed_alu' ? 0.82 : 0.18,
      clearcoat: spec.finish === 'piano_black' || spec.finish === 'custom_acrylic' ? 0.95 : 0.55,
      clearcoatRoughness: 0.1,
    })
  );

  const ampMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#1e293b',
      normalMap: pbr.brushedAluNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.26,
      metalness: 0.88,
      clearcoat: 0.35,
    })
  );

  const coneMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: spec.coneColor,
      normalMap: pbr.coneNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: pbr.coneRoughness,
      roughness: 0.48,
      metalness: 0.15,
      clearcoat: 0.35,
    })
  );

  const chromeTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4dbe4',
      roughness: 0.16,
      metalness: 0.92,
    })
  );

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.accentHex,
      roughness: 0.3,
      metalness: 0.65,
    })
  );

  const portDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#07090c',
      roughness: 0.85,
      metalness: 0.1,
    })
  );

  const grilleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#11161f',
      normalMap: pbr.grilleNormal,
      roughness: 0.42,
      metalness: 0.72,
    })
  );

  const baseLedColor = new THREE.Color(spec.ledHex);
  const ledRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.ledHex,
      emissive: spec.ledHex,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  const vuBarMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 6; i++) {
    const col = i < 3 ? '#22c55e' : i < 5 ? '#f59e0b' : '#ef4444';
    vuBarMats.push(
      trackMat(
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.25,
          roughness: 0.25,
        })
      )
    );
  }

  const subConeGroups: THREE.Group[] = [];
  const tweeterPods: THREE.Group[] = [];
  const segs = lightweight ? 14 : 22;

  const createWooferUnit = (radius: number): THREE.Group => {
    const unit = new THREE.Group();

    // Outer cast-aluminum basket ring
    const frameGeo = trackGeo(new THREE.TorusGeometry(radius, radius * 0.095, 8, segs));
    const frame = new THREE.Mesh(frameGeo, chromeTrimMat);
    unit.add(frame);

    // RGB LED neon surround ring
    const ledGeo = trackGeo(new THREE.TorusGeometry(radius * 0.94, radius * 0.036, 6, segs));
    const led = new THREE.Mesh(ledGeo, ledRingMat);
    led.position.z = 0.014;
    unit.add(led);

    // Dark recessed gasket behind cone (deepened for inward cone excursion)
    const backPlate = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(radius * 0.91, segs)), portDarkMat);
    backPlate.position.z = -0.036;
    unit.add(backPlate);

    // Moving Cone + Dustcap assembly (translates along +Z on bass pulse!)
    const coneGroup = new THREE.Group();
    const coneGeo = trackGeo(new THREE.CylinderGeometry(radius * 0.28, radius * 0.88, radius * 0.22, segs, 1, true));
    coneGeo.rotateX(Math.PI / 2);
    const coneMesh = new THREE.Mesh(coneGeo, coneMat);
    coneMesh.position.z = -0.005;
    coneGroup.add(coneMesh);

    const dustCapGeo = trackGeo(new THREE.SphereGeometry(radius * 0.30, segs, 10, 0, Math.PI * 2, 0, Math.PI * 0.5));
    dustCapGeo.rotateX(Math.PI / 2);
    const dustCap = new THREE.Mesh(dustCapGeo, accentMat);
    dustCap.position.z = 0.018;
    coneGroup.add(dustCap);

    // Spider rib crossguard / tweeter phase plug highlight
    if (!lightweight) {
      const capRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(radius * 0.30, radius * 0.02, 6, 16)), chromeTrimMat);
      capRing.position.z = 0.026;
      coneGroup.add(capRing);
    }

    unit.add(coneGroup);
    subConeGroups.push(coneGroup);
    return unit;
  };

  const createTweeterUnit = (radius: number): THREE.Group => {
    const tw = new THREE.Group();
    const housing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius, radius * 0.86, 0.036, 14)), chromeTrimMat);
    housing.rotation.x = Math.PI / 2;
    tw.add(housing);
    const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(radius * 0.55, 12, 8)), accentMat);
    dome.position.z = 0.012;
    tw.add(dome);
    tweeterPods.push(tw);
    return tw;
  };

  const createAmpUnit = (w: number, h: number, d: number): THREE.Group => {
    const amp = new THREE.Group();
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), ampMat);
    amp.add(body);
    // Anodized cooling fins
    const finCount = lightweight ? 4 : 7;
    const finGeo = trackGeo(new THREE.BoxGeometry(w * 0.06, h * 0.88, d + 0.012));
    for (let i = 0; i < finCount; i++) {
      const fx = -w * 0.40 + (i / (finCount - 1)) * w * 0.80;
      const fin = new THREE.Mesh(finGeo, accentMat);
      fin.position.set(fx, 0, 0);
      amp.add(fin);
    }
    // Glowing power LED badge
    const badge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.38, h * 0.16, d + 0.018)), ledRingMat);
    amp.add(badge);
    return amp;
  };

  const wallW = Math.min(dims.cabW * 0.88, 2.08);
  const availH = Math.max(0.85, dims.ceilY - dims.floorY);

  if (spec.slot === 'overhead_bar' || spec.chassisStyle === 'overhead_line_array') {
    // Overhead line-array pod mounted high inside cab / bus aisle ceiling
    const barW = Math.min(dims.cabW * 0.86, 1.98);
    const barH = 0.24;
    const barD = 0.32;
    const mountZ = dims.isBus ? dims.cabFrontZ - 1.72 : dims.sleeperFrontZ + 0.22;
    const mountY = dims.ceilY - 0.18;

    const enclosure = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(barW, barH, barD)), cabinetMat);
    enclosure.position.set(0, mountY, mountZ);
    root.add(enclosure);

    const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(barW - 0.06, barH - 0.05, 0.016)), grilleMat);
    grille.position.set(0, mountY, mountZ + barD * 0.5 + 0.005);
    root.add(grille);

    const ledStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(barW - 0.04, 0.022, 0.022)), ledRingMat);
    ledStrip.position.set(0, mountY - barH * 0.5 - 0.008, mountZ + barD * 0.45);
    root.add(ledStrip);

    // 2..4 compact mid-bass drivers + row of horn tweeters facing forward
    const subCnt = Math.min(4, Math.max(2, spec.subCount));
    for (let i = 0; i < subCnt; i++) {
      const sx = -barW * 0.36 + (i / Math.max(1, subCnt - 1)) * barW * 0.72;
      const wUnit = createWooferUnit(0.085);
      wUnit.position.set(sx, mountY, mountZ + barD * 0.5 + 0.014);
      root.add(wUnit);
    }

    const twCnt = Math.min(6, Math.max(2, Math.floor(spec.tweeterCount / 2)));
    for (let i = 0; i < twCnt; i++) {
      const tx = -barW * 0.42 + (i / Math.max(1, twCnt - 1)) * barW * 0.84;
      const tw = createTweeterUnit(0.026);
      tw.position.set(tx, mountY + 0.065, mountZ + barD * 0.5 + 0.014);
      root.add(tw);
    }

    // Center VU meter bar on overhead pod
    for (let i = 0; i < vuBarMats.length; i++) {
      const seg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.025, 0.018)), vuBarMats[i]);
      seg.position.set(-0.11 + i * 0.044, mountY - 0.065, mountZ + barD * 0.5 + 0.016);
      root.add(seg);
    }
  } else {
    // Sleeper Wall / Quad SPL / Octa Concert / Trunk Amp Rack / Bass Cannon inside cabin or rear coach
    const mountZ = dims.sleeperBackZ + 0.30;
    const baseY = dims.isBus ? dims.floorY + 0.25 : dims.floorY + 0.44;
    const boxH =
      spec.chassisStyle === 'octa_concert_wall'
        ? Math.min(availH * 0.78, 1.32)
        : spec.chassisStyle === 'quad_spl_wall'
          ? Math.min(availH * 0.68, 1.12)
          : spec.chassisStyle === 'corner_bass_cannon'
            ? 0.44
            : Math.min(availH * 0.54, 0.88);
    const boxW =
      spec.chassisStyle === 'corner_bass_cannon'
        ? Math.min(wallW * 0.58, 0.96)
        : wallW;
    const boxD = spec.chassisStyle === 'octa_concert_wall' ? 0.42 : 0.34;
    const centerY = baseY + boxH * 0.5;

    if (spec.chassisStyle === 'corner_bass_cannon') {
      // Cylindrical bass cannon tube with dual side flare ports
      const tubeGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.21, boxW, segs));
      tubeGeo.rotateZ(Math.PI / 2);
      const tube = new THREE.Mesh(tubeGeo, cabinetMat);
      tube.position.set(0, centerY, mountZ);
      root.add(tube);

      const frontSub = createWooferUnit(0.18 * (spec.subInch >= 12 ? 1.15 : 0.95));
      frontSub.position.set(0, centerY, mountZ + 0.21);
      root.add(frontSub);

      [-1, 1].forEach((s) => {
        const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.04, segs)), accentMat);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(s * (boxW * 0.5), centerY, mountZ);
        root.add(cap);
      });
    } else {
      // Main Blender-PBR Subwoofer Box Enclosure
      const enclosure = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(boxW, boxH, boxD)), cabinetMat);
      enclosure.position.set(0, centerY, mountZ);
      root.add(enclosure);

      // Front protective baffle frame + accent border
      const trimH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(boxW + 0.02, 0.032, 0.04)), ledRingMat);
      trimH.position.set(0, centerY + boxH * 0.5 - 0.02, mountZ + boxD * 0.5 + 0.005);
      root.add(trimH);
      const trimBot = trimH.clone();
      trimBot.position.y = centerY - boxH * 0.5 + 0.02;
      root.add(trimBot);

      // Bass reflex port tubes
      const portCount = spec.chassisStyle === 'octa_concert_wall' ? 3 : 2;
      for (let p = 0; p < portCount; p++) {
        const px = portCount === 3 ? (p - 1) * (boxW * 0.28) : (p === 0 ? -boxW * 0.22 : boxW * 0.22);
        const port = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 12)), portDarkMat);
        port.rotation.x = Math.PI / 2;
        port.position.set(px, centerY - boxH * 0.37, mountZ + boxD * 0.5 + 0.004);
        root.add(port);
        const portLip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.044, 0.008, 6, 12)), chromeTrimMat);
        portLip.position.set(px, centerY - boxH * 0.37, mountZ + boxD * 0.5 + 0.015);
        root.add(portLip);
      }

      // Woofer array arranged by count (2, 4, or 8!)
      const inchScale = Math.max(0.82, Math.min(1.24, spec.subInch / 12));
      if (spec.chassisStyle === 'octa_concert_wall' || spec.subCount >= 8) {
        const subR = Math.min(boxW / 10.2, boxH / 5.2) * inchScale;
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 4; col++) {
            const sx = -boxW * 0.36 + (col / 3) * boxW * 0.72;
            const sy = centerY + (row === 0 ? boxH * 0.21 : -boxH * 0.14);
            const unit = createWooferUnit(subR);
            unit.position.set(sx, sy, mountZ + boxD * 0.5 + 0.016);
            root.add(unit);
          }
        }
      } else if (spec.chassisStyle === 'quad_spl_wall' || spec.subCount === 4) {
        const subR = Math.min(boxW / 6.2, boxH / 5.0) * inchScale;
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 2; col++) {
            const sx = col === 0 ? -boxW * 0.24 : boxW * 0.24;
            const sy = centerY + (row === 0 ? boxH * 0.22 : -boxH * 0.14);
            const unit = createWooferUnit(subR);
            unit.position.set(sx, sy, mountZ + boxD * 0.5 + 0.016);
            root.add(unit);
          }
        }
      } else {
        // Twin sub box or amp rack
        const subR = Math.min(boxW * 0.16, boxH * 0.32) * inchScale;
        [-1, 1].forEach((side) => {
          const unit = createWooferUnit(subR);
          unit.position.set(side * boxW * 0.28, centerY + 0.04, mountZ + boxD * 0.5 + 0.016);
          root.add(unit);
        });
      }

      // Amplifiers mounted in center or on top shelf
      const ampTotal = Math.min(3, Math.max(1, spec.ampCount));
      for (let a = 0; a < ampTotal; a++) {
        const amp = createAmpUnit(0.28, 0.08, 0.18);
        const ax = ampTotal === 1 ? 0 : -0.32 + (a / (ampTotal - 1)) * 0.64;
        amp.position.set(ax, centerY + boxH * 0.5 + 0.045, mountZ + 0.02);
        root.add(amp);
      }

      // Live RGB VU meter bar mounted centered above ports
      for (let i = 0; i < vuBarMats.length; i++) {
        const seg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.028, 0.02)), vuBarMats[i]);
        seg.position.set(-0.13 + i * 0.052, centerY - boxH * 0.44, mountZ + boxD * 0.5 + 0.018);
        root.add(seg);
      }
    }

    // Add A-pillar / header corner tweeters toward driver & passenger seats!
    const twPairs = Math.min(4, Math.max(1, Math.floor(spec.tweeterCount / 2)));
    for (let i = 0; i < twPairs; i++) {
      [-1, 1].forEach((side) => {
        const tw = createTweeterUnit(0.032);
        tw.position.set(
          side * (boxW * 0.44),
          dims.ceilY - 0.18 - i * 0.09,
          dims.cabFrontZ - 0.24 - i * 0.06
        );
        tw.rotation.y = side * -0.55;
        root.add(tw);
      });
    }
  }

  const updateAudio = (bass01: number, timeSec: number, settings?: SoundSystemSettings) => {
    const enabled = settings ? settings.enabled : true;
    const clampedBass = enabled ? Math.max(0, Math.min(1.35, bass01)) : 0;

    // True bidirectional in-and-out excursion of each subwoofer cone (+Z punch & -Z inward pull)
    const wave = Math.sin(timeSec * 38) * 0.5 + 0.5;
    const punchZ =
      clampedBass > 0.02
        ? (wave * 1.48 - 0.42) * Math.min(1.25, clampedBass) * 0.036
        : 0;
    const scaleXY = 1 + punchZ * 1.35;
    for (let i = 0; i < subConeGroups.length; i++) {
      const cg = subConeGroups[i];
      cg.position.z = punchZ;
      cg.scale.set(scaleXY, scaleXY, 1);
    }

    // Tweeter crisp pulse
    const twScale = 1 + Math.max(0, punchZ) * 0.9;
    for (let i = 0; i < tweeterPods.length; i++) {
      tweeterPods[i].scale.setScalar(twScale);
    }

    // LED mode color & brightness
    const ledMode = settings?.ledMode ?? 'bass_pulse';
    if (!enabled || ledMode === 'off') {
      ledRingMat.emissiveIntensity = 0.05;
      ledRingMat.emissive.setHex(0x111111);
    } else if (ledMode === 'rainbow') {
      const hue = (timeSec * 0.28 + clampedBass * 0.2) % 1;
      _tmpLedColor.setHSL(hue, 0.92, 0.56);
      ledRingMat.color.copy(_tmpLedColor);
      ledRingMat.emissive.copy(_tmpLedColor);
      ledRingMat.emissiveIntensity = 1.2 + clampedBass * 2.4;
    } else if (ledMode === 'solid') {
      ledRingMat.color.copy(baseLedColor);
      ledRingMat.emissive.copy(baseLedColor);
      ledRingMat.emissiveIntensity = 1.45;
    } else {
      ledRingMat.color.copy(baseLedColor);
      ledRingMat.emissive.copy(baseLedColor);
      ledRingMat.emissiveIntensity = 0.55 + clampedBass * 3.1;
    }

    // 6-bar VU spectrum meter
    const activeBars = Math.round(clampedBass * 5.8);
    for (let i = 0; i < vuBarMats.length; i++) {
      vuBarMats[i].emissiveIntensity = enabled && i <= activeBars ? 2.4 : 0.14;
    }
  };

  const dispose = () => {
    for (const g of localGeos) g.dispose();
    for (const m of localMats) m.dispose();
  };

  return { root, updateAudio, dispose };
}

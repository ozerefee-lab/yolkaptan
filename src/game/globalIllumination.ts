import * as THREE from 'three';
import type { TimeOfDay, WeatherType } from './types';

export interface GIAtmosphereParams {
  tod: TimeOfDay;
  weather: WeatherType;
  isMobile: boolean;
  sunDir: THREE.Vector3;
  skyHex: number;
  fogHex: number;
  groundHex: number;
  sunHex: number;
  fillHex: number;
}

export interface GIApplyResult {
  envIntensity: number;
  probeIntensity: number;
}

// Precomputed 48-point Fibonacci sphere directions for fast, artifact-free SH9 GI integration.
const SAMPLE_DIRS: THREE.Vector3[] = (() => {
  const dirs: THREE.Vector3[] = [];
  const count = 48;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    dirs.push(new THREE.Vector3(Math.cos(theta) * radius, y, Math.sin(theta) * radius));
  }
  return dirs;
})();

const INV_SAMPLE_WEIGHT = (4 * Math.PI) / SAMPLE_DIRS.length;

function createGradientSphereTexture(
  zenithHex: number,
  midSkyHex: number,
  horizonHex: number,
  groundHorizonHex: number,
  nadirHex: number,
  sunHex: number,
  sunDir: THREE.Vector3,
  sunGlowStrength: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const zenith = new THREE.Color(zenithHex);
  const midSky = new THREE.Color(midSkyHex);
  const horizon = new THREE.Color(horizonHex);
  const groundHorizon = new THREE.Color(groundHorizonHex);
  const nadir = new THREE.Color(nadirHex);
  const sunColor = new THREE.Color(sunHex);
  const normSun = sunDir.clone().normalize();
  const dir = new THREE.Vector3();
  const col = new THREE.Color();

  const img = ctx.createImageData(w, h);
  const data = img.data;

  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h; // 0 = top zenith, 0.5 = horizon, 1 = bottom nadir
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const theta = u * Math.PI * 2;
      dir.set(-sinPhi * Math.cos(theta), cosPhi, sinPhi * Math.sin(theta));

      if (cosPhi >= 0) {
        const up = Math.pow(cosPhi, 0.7);
        if (up < 0.34) {
          col.copy(horizon).lerp(midSky, up / 0.34);
        } else {
          col.copy(midSky).lerp(zenith, (up - 0.34) / 0.66);
        }
        // Subtle sunlit horizon cloud streaks so curved chrome & clearcoat show crisp flowing reflections
        const cloudBand = Math.exp(-Math.pow((cosPhi - 0.28) / 0.16, 2));
        const wave =
          0.5 +
          0.32 * Math.sin(theta * 5 + cosPhi * 14) +
          0.18 * Math.cos(theta * 11 - cosPhi * 22);
        const streak = cloudBand * Math.max(0, wave - 0.32) * 0.42 * sunGlowStrength;
        col.r += streak * (0.85 + sunColor.r * 0.25);
        col.g += streak * (0.82 + sunColor.g * 0.22);
        col.b += streak * (0.78 + sunColor.b * 0.22);
      } else {
        const down = Math.pow(-cosPhi, 0.62);
        col.copy(groundHorizon).lerp(nadir, down);
        // Subtle bright road horizon band right beneath the equator for automotive chrome reflections
        if (cosPhi > -0.1) {
          const rim = 1 - -cosPhi / 0.1;
          col.lerp(horizon, rim * 0.32);
        }
      }

      // Crisp solar/lunar Mie scattering lobe + sharp reflection core for metallic, clearcoat, chrome & glass highlights
      const sunDot = Math.max(0, dir.dot(normSun));
      if (sunGlowStrength > 0 && sunDot > 0.01) {
        const halo = Math.pow(sunDot, 10) * 0.55 * sunGlowStrength;
        const core = Math.pow(sunDot, 160) * 2.55 * sunGlowStrength;
        col.r += sunColor.r * (halo + core);
        col.g += sunColor.g * (halo + core);
        col.b += sunColor.b * (halo + core);
      }

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, Math.round(col.r * 255)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round(col.g * 255)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round(col.b * 255)));
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Lightweight, cross-platform Global Illumination system combining:
 * 1) Time-of-day atmospheric PMREM sky/sun/ground-bounce environment maps (cached per TOD)
 * 2) Real-time 9-band Spherical Harmonics (THREE.LightProbe) multi-bounce indirect irradiance
 *
 * Works identically across desktop, Android WebView, and iOS (iPhone / iPad Mini 5)
 * with zero extra per-frame render passes.
 */
export class GlobalIlluminationSystem {
  public readonly probe: THREE.LightProbe;
  private readonly envCache = new Map<TimeOfDay, THREE.WebGLRenderTarget>();
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly scene: THREE.Scene;
  private currentEnvTod: TimeOfDay | null = null;
  private baseEnvIntensity = 0.9;
  private baseProbeIntensity = 0.65;

  // Scratch colors to avoid per-update allocations
  private readonly _sky = new THREE.Color();
  private readonly _horizon = new THREE.Color();
  private readonly _ground = new THREE.Color();
  private readonly _sun = new THREE.Color();
  private readonly _fill = new THREE.Color();
  private readonly _sampleCol = new THREE.Color();
  private readonly _sunDir = new THREE.Vector3();
  private readonly _antiSunDir = new THREE.Vector3();
  private readonly _basis: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();
    this.probe = new THREE.LightProbe();
    this.probe.intensity = this.baseProbeIntensity;
    this.scene.add(this.probe);
  }

  private bakeEnvironment(tod: TimeOfDay): THREE.WebGLRenderTarget {
    const cached = this.envCache.get(tod);
    if (cached) return cached;

    const envScene = new THREE.Scene();

    // Outdoor atmospheric sky-dome with sun Mie glow & warm earth/asphalt ground bounce
    let zenithHex = 0x3b86e8;
    let midSkyHex = 0x7cbcf8;
    let horizonHex = 0xdbeeff;
    let groundHorizonHex = 0x7e7665;
    let nadirHex = 0x3b4430;
    let sunHex = 0xfff5dc;
    let sunGlowStrength = 1.0;
    let sunDir = new THREE.Vector3(0.76, 0.28, 0.58).normalize();
    let softPanels: Array<{ pos: [number, number, number]; scale: [number, number, number]; color: number; intensity: number }> = [];

    if (tod === 'sunset') {
      zenithHex = 0x2f4378;
      midSkyHex = 0x9b6e87;
      horizonHex = 0xffa65c;
      groundHorizonHex = 0x6e4a30;
      nadirHex = 0x2c211a;
      sunHex = 0xffc66d;
      sunGlowStrength = 1.48;
      sunDir = new THREE.Vector3(0.84, 0.20, 0.50).normalize();
      softPanels = [
        // Warm horizon softbox bounce on chrome & clearcoat sides
        { pos: [18, 4, 10], scale: [14, 5, 1], color: 0xffb36b, intensity: 1.8 },
        // Cool twilight opposite bounce
        { pos: [-16, 10, -10], scale: [16, 8, 1], color: 0x6d99e0, intensity: 1.05 },
      ];
    } else if (tod === 'night') {
      zenithHex = 0x050b1a;
      midSkyHex = 0x101d38;
      horizonHex = 0x24375c;
      groundHorizonHex = 0x1a1c24;
      nadirHex = 0x0c0f16;
      sunHex = 0x9cb9f0;
      sunGlowStrength = 0.72;
      sunDir = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();
      softPanels = [
        // Subtle sodium streetlamp bounce from road level
        { pos: [12, 2.5, 8], scale: [10, 3, 1], color: 0xffb45a, intensity: 0.9 },
        { pos: [-12, 3, -8], scale: [12, 4, 1], color: 0x5c82c4, intensity: 0.75 },
      ];
    } else {
      // Crisp Anatolian morning daylight
      softPanels = [
        // Overhead soft skylight strip so vehicle paint & chrome stay sharp
        { pos: [0, 20, 0], scale: [18, 18, 1], color: 0xf4f9ff, intensity: 1.25 },
        // Subtle sunlit horizon card
        { pos: [16, 9, 12], scale: [14, 7, 1], color: 0xfff0d4, intensity: 1.35 },
        // Cool sky counter-bounce card
        { pos: [-16, 8, -12], scale: [14, 7, 1], color: 0x8cc2ff, intensity: 1.0 },
      ];
    }

    const skyTex = createGradientSphereTexture(
      zenithHex,
      midSkyHex,
      horizonHex,
      groundHorizonHex,
      nadirHex,
      sunHex,
      sunDir,
      sunGlowStrength
    );
    const sphereGeo = new THREE.SphereGeometry(28, 32, 16);
    const sphereMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(sphereGeo, sphereMat));

    const panelGeo = new THREE.PlaneGeometry(1, 1);
    const panelMats: THREE.MeshBasicMaterial[] = [];
    for (const p of softPanels) {
      const m = new THREE.MeshBasicMaterial({
        color: new THREE.Color(p.color).multiplyScalar(p.intensity),
        side: THREE.DoubleSide,
      });
      panelMats.push(m);
      const mesh = new THREE.Mesh(panelGeo, m);
      mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
      mesh.scale.set(p.scale[0], p.scale[1], p.scale[2]);
      mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
    }

    const rt = this.pmrem.fromScene(envScene, 0.03);
    this.envCache.set(tod, rt);

    // Clean up temporary bake resources immediately
    skyTex.dispose();
    sphereGeo.dispose();
    sphereMat.dispose();
    panelGeo.dispose();
    for (const m of panelMats) m.dispose();

    return rt;
  }

  public applyAtmosphere(params: GIAtmosphereParams): GIApplyResult {
    const { tod, weather, isMobile, sunDir, skyHex, fogHex, groundHex, sunHex, fillHex } = params;

    if (this.currentEnvTod !== tod) {
      const rt = this.bakeEnvironment(tod);
      this.scene.environment = rt.texture;
      this.currentEnvTod = tod;
    }

    const isStorm = weather === 'storm';
    const isRain = weather === 'rain' || isStorm;
    const isFog = weather === 'fog';
    const isCloudy = weather === 'cloudy';

    // Tune IBL reflection intensity & SH9 indirect fill so shadows stay deep & dramatic (not washed flat!)
    let envInt = tod === 'night' ? 0.65 : tod === 'sunset' ? 1.28 : 1.18;
    let probeInt = tod === 'night' ? 0.28 : tod === 'sunset' ? 0.36 : 0.38;
    let sunBounceStrength = tod === 'night' ? 0.1 : tod === 'sunset' ? 0.42 : 0.32;
    let horizonScatterBoost = tod === 'sunset' ? 0.4 : tod === 'night' ? 0.16 : 0.22;
    let groundBounceBoost = tod === 'night' ? 0.16 : tod === 'sunset' ? 0.34 : 0.28;

    if (isStorm) {
      envInt *= 0.62;
      probeInt *= 0.82;
      sunBounceStrength *= 0.15;
      horizonScatterBoost *= 0.8;
    } else if (isRain) {
      envInt *= 0.88;
      probeInt *= 0.85;
      sunBounceStrength *= 0.28;
    } else if (isFog) {
      envInt *= 0.72;
      probeInt *= 1.05;
      sunBounceStrength *= 0.2;
      horizonScatterBoost *= 1.35;
    } else if (isCloudy) {
      envInt *= 0.85;
      probeInt *= 0.9;
      sunBounceStrength *= 0.42;
    }

    // Mobile folds the skipped directional fillLight & bloom sheen cleanly into SH9 probe + vivid env sun reflections
    if (isMobile) {
      probeInt *= 1.12;
      envInt = Math.min(1.42, envInt * 1.12);
    }

    // Project multi-bounce sky + horizon scatter + solar lobe + anti-solar cool fill + earth bounce into SH9
    this._sky.setHex(skyHex);
    this._horizon.setHex(fogHex);
    this._ground.setHex(groundHex);
    this._sun.setHex(sunHex);
    this._fill.setHex(fillHex);
    this._sunDir.copy(sunDir).normalize();
    this._antiSunDir.copy(this._sunDir).negate();

    const coeffs = this.probe.sh.coefficients;
    for (let k = 0; k < 9; k++) {
      coeffs[k].set(0, 0, 0);
    }

    for (let i = 0; i < SAMPLE_DIRS.length; i++) {
      const d = SAMPLE_DIRS[i];
      const y = d.y;

      // Upper sky vs. warm earth/asphalt ground bounce hemisphere
      if (y >= 0) {
        const t = Math.pow(y, 0.7);
        this._sampleCol.copy(this._horizon).lerp(this._sky, t);
      } else {
        const t = Math.pow(-y, 0.65);
        this._sampleCol.copy(this._horizon).lerp(this._ground, t);
        // Amplify warm ground-reflected bounce so truck undersides & overhangs glow subtly
        this._sampleCol.multiplyScalar(0.88 + groundBounceBoost * 0.45);
      }

      // Equatorial horizon atmospheric scatter belt (lifts building walls, barriers & doors naturally)
      const horizonBand = Math.exp(-y * y * 6.5) * horizonScatterBoost;
      this._sampleCol.r += this._horizon.r * horizonBand;
      this._sampleCol.g += this._horizon.g * horizonBand;
      this._sampleCol.b += this._horizon.b * horizonBand;

      // Forward sun indirect bounce wrap
      const sunDot = Math.max(0, d.dot(this._sunDir));
      const sunBounce = sunDot * sunDot * sunBounceStrength;
      this._sampleCol.r += this._sun.r * sunBounce;
      this._sampleCol.g += this._sun.g * sunBounce;
      this._sampleCol.b += this._sun.b * sunBounce;

      // Opposite anti-solar cool sky counter-bounce (prevents crushed shadow sides)
      const fillDot = Math.max(0, d.dot(this._antiSunDir));
      const fillBounce = fillDot * 0.24;
      this._sampleCol.r += this._fill.r * fillBounce;
      this._sampleCol.g += this._fill.g * fillBounce;
      this._sampleCol.b += this._fill.b * fillBounce;

      // Project into Three.js's exact real-space SH9 basis ordering & normalization
      THREE.SphericalHarmonics3.getBasisAt(d, this._basis);
      const sr = this._sampleCol.r * INV_SAMPLE_WEIGHT;
      const sg = this._sampleCol.g * INV_SAMPLE_WEIGHT;
      const sb = this._sampleCol.b * INV_SAMPLE_WEIGHT;
      for (let k = 0; k < 9; k++) {
        const b = this._basis[k];
        coeffs[k].x += sr * b;
        coeffs[k].y += sg * b;
        coeffs[k].z += sb * b;
      }
    }

    this.baseEnvIntensity = envInt;
    this.baseProbeIntensity = probeInt;
    this.scene.environmentIntensity = envInt;
    this.probe.intensity = probeInt;

    return {
      envIntensity: envInt,
      probeIntensity: probeInt,
    };
  }

  /**
   * Modulates indirect GI bounce instantaneously during storm lightning flashes
   * without rebuilding any cubemap or triggering shader recompiles.
   */
  public applyLightningFlash(flash: number): void {
    if (flash > 0.01) {
      this.scene.environmentIntensity = this.baseEnvIntensity + flash * 1.15;
      this.probe.intensity = this.baseProbeIntensity + flash * 1.45;
    } else if (
      Math.abs(this.scene.environmentIntensity - this.baseEnvIntensity) > 0.005 ||
      Math.abs(this.probe.intensity - this.baseProbeIntensity) > 0.005
    ) {
      this.scene.environmentIntensity = this.baseEnvIntensity;
      this.probe.intensity = this.baseProbeIntensity;
    }
  }

  public dispose(): void {
    this.scene.remove(this.probe);
    this.scene.environment = null;
    this.envCache.forEach((rt) => rt.dispose());
    this.envCache.clear();
    this.pmrem.dispose();
  }
}

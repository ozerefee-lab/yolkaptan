import * as THREE from 'three';
import type { TimeOfDay, WeatherType } from './types';

export interface AtmosphericSkyUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uZenithColor: THREE.IUniform<THREE.Color>;
  uHorizonColor: THREE.IUniform<THREE.Color>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uTurbidity: THREE.IUniform<number>;
  uMieIntensity: THREE.IUniform<number>;
  uMieG: THREE.IUniform<number>;
  uNightFactor: THREE.IUniform<number>;
  uOvercast: THREE.IUniform<number>;
  uFlash: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
}

/**
 * High-contrast real-time Rayleigh + Mie atmospheric scattering sky dome shader
 * with layered sunlit volumetric cumulus/cirrus clouds, vivid solar halo & twinkling stars.
 * Zero texture fetches, single draw call, fast across desktop, Android & iOS.
 */
export function createAtmosphericSkyMaterial(opts?: { mobile?: boolean }): THREE.ShaderMaterial {
  const isMob = Boolean(opts?.mobile);
  const fbmOctaves = isMob ? 2 : 4;
  const uniforms: AtmosphericSkyUniforms = {
    uSunDir: { value: new THREE.Vector3(0.76, 0.28, 0.58).normalize() },
    uZenithColor: { value: new THREE.Color(0x0a3b8c) },
    uHorizonColor: { value: new THREE.Color(0xbce2ff) },
    uSunColor: { value: new THREE.Color(0xffe7ad) },
    uTurbidity: { value: 2.8 },
    uMieIntensity: { value: 1.05 },
    uMieG: { value: 0.82 },
    uNightFactor: { value: 0.0 },
    uOvercast: { value: 0.0 },
    uFlash: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform float uTurbidity;
      uniform float uMieIntensity;
      uniform float uMieG;
      uniform float uNightFactor;
      uniform float uOvercast;
      uniform float uFlash;
      uniform float uTime;

      varying vec3 vWorldDir;

      float skyHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float skyNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = skyHash(i);
        float b = skyHash(i + vec2(1.0, 0.0));
        float c = skyHash(i + vec2(0.0, 1.0));
        float d = skyHash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float skyFbm(vec2 p) {
        float v = 0.0;
        float a = ${isMob ? '0.62' : '0.52'};
        for (int i = 0; i < ${fbmOctaves}; i++) {
          v += a * skyNoise(p);
          p *= 2.07;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDir);

        float elev = clamp(dir.y, -0.2, 1.0);
        float hGrad = clamp(max(elev, 0.0), 0.0, 1.0);

        // Deep dramatic Rayleigh optical-depth gradient (cobalt zenith -> luminous horizon)
        float rayleighCurve = pow(1.0 - hGrad, mix(2.4, 4.0, clamp(uTurbidity * 0.18, 0.0, 1.0)));
        vec3 skyCol = mix(uZenithColor, uHorizonColor, rayleighCurve);

        // Rayleigh angular scattering glow toward the solar azimuth
        float cosTheta = max(dot(dir, sunDir), 0.0);
        float sunAzimuthGlow = pow(cosTheta, 3.0) * (1.0 - hGrad * 0.65);
        skyCol = mix(skyCol, mix(uHorizonColor, uSunColor, 0.65), sunAzimuthGlow * 0.58 * (1.0 - uOvercast * 0.72));

        // Atmospheric scattering horizon belt (warm amber-gold near horizon)
        float horizonBand = exp(-abs(dir.y) * mix(10.0, 4.2, clamp(uTurbidity * 0.14, 0.0, 1.0)));
        vec3 scatterHaze = mix(uHorizonColor, uSunColor, clamp(0.18 + 0.68 * pow(cosTheta, 1.8), 0.0, 0.88));
        skyCol = mix(skyCol, scatterHaze, horizonBand * (0.58 + 0.25 * (1.0 - uNightFactor)));

        // Henyey-Greenstein Mie forward-scattering solar aura
        float g = uMieG;
        float g2 = g * g;
        float denom = max(0.04, 1.0 + g2 - 2.0 * g * dot(dir, sunDir));
        float miePhase = (1.0 - g2) / (4.0 * 3.14159265 * pow(denom, 1.5));
        float visibleAbove = smoothstep(-0.05, 0.06, dir.y);
        float mieFade = (1.0 - uOvercast * 0.88) * visibleAbove;
        skyCol += uSunColor * min(miePhase * uMieIntensity * 0.55, 2.2) * mieFade;

        // Crisp radiant sun / moon core disk
        float diskEdge = uNightFactor > 0.5 ? 0.9990 : 0.9980;
        float disk = smoothstep(diskEdge - 0.0018, diskEdge + 0.0006, dot(dir, sunDir));
        skyCol += uSunColor * disk * (uNightFactor > 0.5 ? 1.4 : 3.2) * mieFade;

        // Layered procedural sunlit scattering clouds (bold, readable cumulus & high cirrus)
        if (dir.y > 0.015) {
          vec2 cUv = dir.xz / (dir.y + 0.18) * 0.92 + vec2(uTime * 0.0085, uTime * 0.0032);
          float nBase = skyFbm(cUv);
          float nLight = skyFbm(cUv + sunDir.xz * 0.14);
          float cloudThresh = mix(0.49, 0.22, uOvercast);
          float cDensity = smoothstep(cloudThresh, cloudThresh + 0.28, nBase);
          float horizonFade = smoothstep(0.015, 0.16, dir.y);
          float cloudAlpha = cDensity * horizonFade * mix(0.86, 0.94, uOvercast);

          // Self-shadowing directional lighting inside each cloud puff (sunlit silver/gold edge vs cool shadow base)
          float litEdge = clamp((nBase - nLight) * 3.6 + 0.58 + pow(cosTheta, 3.0) * 0.55, 0.0, 1.0);
          vec3 cloudShadow = mix(uZenithColor * 0.85, vec3(0.28, 0.34, 0.44), 0.55);
          cloudShadow = mix(cloudShadow, vec3(0.14, 0.18, 0.25), uOvercast * 0.72);
          vec3 cloudLit = mix(vec3(1.12, 1.1, 1.08), uSunColor * 1.35, 0.35 + pow(cosTheta, 2.0) * 0.48);
          cloudLit = mix(cloudLit, vec3(0.55, 0.62, 0.7), uOvercast * 0.68);
          if (uNightFactor > 0.5) {
            cloudShadow = vec3(0.04, 0.07, 0.14);
            cloudLit = vec3(0.16, 0.22, 0.35);
          }
          vec3 cCol = mix(cloudShadow, cloudLit, litEdge);
          // Warm silver-lining forward scattering right near the sun
          cCol += uSunColor * pow(cosTheta, 6.0) * (1.0 - cDensity * 0.55) * 0.75 * (1.0 - uOvercast);
          skyCol = mix(skyCol, cCol, cloudAlpha * mix(0.92, 0.65, uNightFactor));
        }

        // Subtle twinkling procedural starfield + diagonal Milky Way galactic band at night
        float starVis = uNightFactor * (1.0 - uOvercast * 0.95) * smoothstep(0.05, 0.32, dir.y);
        if (starVis > 0.01) {
          // Milky Way galactic plane band drifting softly across zenith
          float galCoord = abs(dot(dir, normalize(vec3(0.42, 0.35, -0.84))));
          float galBand = exp(-galCoord * galCoord * 16.0);
          float dustRift = skyFbm(dir.xz / (dir.y + 0.25) * 4.2 + vec2(1.7, 3.1));
          float dustRift2 = skyFbm(dir.xz / (dir.y + 0.25) * 9.5 + vec2(uTime * 0.0008, -2.4));
          vec3 nebula = mix(vec3(0.11, 0.16, 0.32), vec3(0.26, 0.20, 0.38), dustRift2);
          float galDensity = galBand * smoothstep(0.28, 0.84, dustRift) * smoothstep(0.08, 0.42, dir.y);
          skyCol += nebula * galDensity * starVis * 0.95;

          vec2 sUv = dir.xz / (dir.y + 0.14) * 78.0;
          vec2 cell = floor(sUv);
          vec2 frac = fract(sUv) - 0.5;
          float rnd = skyHash(cell);
          if (rnd > 0.956 - galBand * 0.025) {
            float d = length(frac);
            float twinkle = 0.7 + 0.3 * sin(uTime * 2.5 + rnd * 91.0);
            float star = smoothstep(0.18, 0.02, d) * twinkle;
            skyCol += mix(vec3(0.8, 0.9, 1.0), vec3(1.0, 0.9, 0.72), fract(rnd * 17.3)) * star * starVis * 1.15;
          }
        }

        // Ground bounce veil below horizon
        if (dir.y < 0.0) {
          float gMix = smoothstep(0.0, -0.25, dir.y);
          skyCol = mix(skyCol, uHorizonColor * mix(0.42, 0.2, uNightFactor), gMix);
        }

        // Storm lightning flash illumination
        if (uFlash > 0.005) {
          skyCol += vec3(0.75, 0.87, 1.0) * uFlash * (0.6 + 0.4 * hGrad);
        }

        gl_FragColor = vec4(skyCol, 1.0);
      }
    `,
  });
}

export function updateAtmosphericSky(
  mat: THREE.ShaderMaterial,
  params: {
    tod: TimeOfDay;
    weather: WeatherType;
    sunDir: THREE.Vector3;
    flash?: number;
    timeSec?: number;
  }
): void {
  const u = mat.uniforms as AtmosphericSkyUniforms;
  const { tod, weather, sunDir } = params;
  const isStorm = weather === 'storm';
  const isRain = weather === 'rain';
  const isFog = weather === 'fog';
  const isCloudy = weather === 'cloudy';

  u.uSunDir.value.copy(sunDir).normalize();
  if (typeof params.timeSec === 'number') {
    u.uTime.value = params.timeSec;
  }
  if (typeof params.flash === 'number') {
    u.uFlash.value = params.flash;
  }

  let zenith = 0x0a3b8c;
  let horizon = 0xb6e0ff;
  let sunCol = 0xffe49e;
  let turbidity = 2.8;
  let mieInt = 1.05;
  let night = 0.0;
  let overcast = 0.0;

  if (tod === 'sunset') {
    zenith = 0x1a285c;
    horizon = 0xff8542;
    sunCol = 0xffaa47;
    turbidity = 5.4;
    mieInt = 1.55;
  } else if (tod === 'night') {
    zenith = 0x030816;
    horizon = 0x13284a;
    sunCol = 0xb9d4ff;
    turbidity = 1.6;
    mieInt = 0.42;
    night = 1.0;
  }

  if (isStorm) {
    zenith = tod === 'night' ? 0x04070d : 0x1d2738;
    horizon = tod === 'night' ? 0x0d1626 : 0x46586e;
    turbidity = 6.2;
    mieInt *= 0.14;
    overcast = 0.96;
  } else if (isRain) {
    zenith = tod === 'night' ? 0x060b16 : 0x3b4f68;
    horizon = tod === 'night' ? 0x111d30 : 0x748ca3;
    turbidity = 5.2;
    mieInt *= 0.25;
    overcast = 0.82;
  } else if (isFog) {
    zenith = tod === 'night' ? 0x0f192b : tod === 'sunset' ? 0xcab095 : 0xadc3d6;
    horizon = tod === 'night' ? 0x1a263b : tod === 'sunset' ? 0xdfc4a6 : 0xcbdbe8;
    turbidity = 7.0;
    mieInt *= 0.35;
    overcast = 0.9;
  } else if (isCloudy) {
    zenith = tod === 'night' ? 0x071022 : tod === 'sunset' ? 0x384369 : 0x456b99;
    horizon = tod === 'night' ? 0x16243d : tod === 'sunset' ? 0xd99262 : 0xb2c9de;
    turbidity = 4.0;
    mieInt *= 0.55;
    overcast = 0.5;
  }

  u.uZenithColor.value.setHex(zenith);
  u.uHorizonColor.value.setHex(horizon);
  u.uSunColor.value.setHex(sunCol);
  u.uTurbidity.value = turbidity;
  u.uMieIntensity.value = mieInt;
  u.uNightFactor.value = night;
  u.uOvercast.value = overcast;
}

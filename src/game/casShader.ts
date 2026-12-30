import * as THREE from 'three';
import type { GraphicsPreset, ShadowQuality, UpscaleMode, WeatherType } from './types';

export interface UpscalePreset {
  id: UpscaleMode;
  label: string;
  scaleLabel: string;
  renderScale: number;
  defaultSharpness: number;
}

export const UPSCALE_PRESETS: UpscalePreset[] = [
  { id: 'performance', label: 'Performans', scaleLabel: '%80', renderScale: 0.8, defaultSharpness: 0.42 },
  { id: 'balanced', label: 'Dengeli', scaleLabel: '%90', renderScale: 0.9, defaultSharpness: 0.34 },
  { id: 'quality', label: 'Kalite', scaleLabel: '%100', renderScale: 1.0, defaultSharpness: 0.28 },
  { id: 'ultra', label: 'Ultra Keskin', scaleLabel: '%125', renderScale: 1.25, defaultSharpness: 0.24 },
];

export interface GraphicsPresetConfig {
  id: GraphicsPreset;
  label: string;
  desc: string;
  upscaleMode: UpscaleMode;
  casSharpness: number;
  shadowQuality: ShadowQuality;
  cinematicGrade: boolean;
  volumetricBeams: boolean;
  particlesEnabled: boolean;
}

export const GRAPHICS_PRESETS: GraphicsPresetConfig[] = [
  {
    id: 'low',
    label: 'Düşük',
    desc: 'Maksimum akıcılık',
    upscaleMode: 'performance',
    casSharpness: 0.55,
    shadowQuality: 'off',
    cinematicGrade: false,
    volumetricBeams: false,
    particlesEnabled: false,
  },
  {
    id: 'medium',
    label: 'Orta',
    desc: 'Dengeli kalite',
    upscaleMode: 'balanced',
    casSharpness: 0.48,
    shadowQuality: 'medium',
    cinematicGrade: true,
    volumetricBeams: true,
    particlesEnabled: true,
  },
  {
    id: 'high',
    label: 'Yüksek',
    desc: 'Net ve canlı görüntü',
    upscaleMode: 'quality',
    casSharpness: 0.28,
    shadowQuality: 'high',
    cinematicGrade: true,
    volumetricBeams: true,
    particlesEnabled: true,
  },
  {
    id: 'ultra',
    label: 'Ultra',
    desc: 'En iyi grafik & efekt',
    upscaleMode: 'ultra',
    casSharpness: 0.24,
    shadowQuality: 'ultra',
    cinematicGrade: true,
    volumetricBeams: true,
    particlesEnabled: true,
  },
];

export const WEATHER_OPTIONS: Array<{ id: WeatherType; label: string; desc: string }> = [
  { id: 'clear', label: 'Açık', desc: 'Berrak gökyüzü' },
  { id: 'cloudy', label: 'Bulutlu', desc: 'Yumuşak bulutlar' },
  { id: 'rain', label: 'Yağmurlu', desc: 'Islak asfalt & sprey' },
  { id: 'storm', label: 'Fırtına', desc: 'Sağanak & şimşek' },
  { id: 'fog', label: 'Sisli', desc: 'Yoğun Anadolu sisi' },
];

export function getUpscalePreset(mode: UpscaleMode): UpscalePreset {
  return UPSCALE_PRESETS.find((p) => p.id === mode) ?? UPSCALE_PRESETS[2];
}

export function getGraphicsPreset(id: GraphicsPreset): GraphicsPresetConfig {
  return GRAPHICS_PRESETS.find((p) => p.id === id) ?? GRAPHICS_PRESETS[3];
}

/**
 * Single-pass AAA Post-Processing Shader combining:
 * - Contrast-Adaptive Sharpening (CAS)
 * - Radial Speed Motion Blur
 * - Dynamic Impact Chromatic Aberration
 * - Screen-Space Volumetric God Rays (Light Shafts)
 * - 3-Way Filmic Color Grading (exposure, contrast, shadow/highlight split-toning, vibrance)
 * - Subtle Filmic Grain & Optical Vignette
 */
export const CASSharpenShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uSharpness: { value: 0.28 },
    uCinematic: { value: 1.0 },
    uExposure: { value: 1.0 },
    uSaturation: { value: 1.29 },
    uContrast: { value: 1.18 },
    uWarmth: { value: 0.044 },
    uShadowTint: { value: new THREE.Color(0.88, 0.95, 1.1) },
    uHighlightTint: { value: new THREE.Color(1.09, 1.03, 0.91) },
    uVignette: { value: 0.19 },
    uTime: { value: 0.0 },
    uSpeedBlur: { value: 0.0 },
    uChromaAberration: { value: 0.0 },
    uFilmGrain: { value: 0.018 },
    uSunScreenPos: { value: new THREE.Vector2(0.72, 0.72) },
    uSunRayStrength: { value: 0.0 },
    uSunRayColor: { value: new THREE.Color(1.0, 0.86, 0.6) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uSharpness;
    uniform float uCinematic;
    uniform float uExposure;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uWarmth;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uVignette;
    uniform float uTime;
    uniform float uSpeedBlur;
    uniform float uChromaAberration;
    uniform float uFilmGrain;
    uniform vec2 uSunScreenPos;
    uniform float uSunRayStrength;
    uniform vec3 uSunRayColor;
    varying vec2 vUv;

    float aaGrainHash(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    vec3 sampleScene(vec2 uv) {
      vec2 clamped = clamp(uv, 0.001, 0.999);
      return texture2D(tDiffuse, clamped).rgb;
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float edgeDist = length(centered);

      // Base sample with optional impact Chromatic Aberration (RGB edge split)
      vec3 c;
      if (uChromaAberration > 0.0005) {
        vec2 caOffset = centered * uChromaAberration * (0.4 + edgeDist * 1.6);
        c.r = sampleScene(vUv + caOffset).r;
        c.g = sampleScene(vUv).g;
        c.b = sampleScene(vUv - caOffset).b;
      } else {
        c = sampleScene(vUv);
      }

      vec3 outRgb = c;

      // Contrast-Adaptive Sharpening (CAS)
      if (uSharpness > 0.001) {
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));
        vec3 n = sampleScene(vUv + vec2(0.0, texel.y));
        vec3 s = sampleScene(vUv - vec2(0.0, texel.y));
        vec3 e = sampleScene(vUv + vec2(texel.x, 0.0));
        vec3 w = sampleScene(vUv - vec2(texel.x, 0.0));

        vec3 minC = min(min(min(n, s), min(e, w)), c);
        vec3 maxC = max(max(max(n, s), max(e, w)), c);

        vec3 invMax = 1.0 / max(maxC, vec3(0.0001));
        vec3 amp = clamp(min(minC, 1.0 - maxC) * invMax, 0.0, 1.0);
        amp = sqrt(amp);

        float peak = -1.0 / mix(12.0, 6.2, clamp(uSharpness, 0.0, 1.0));
        vec3 weight = amp * peak;

        outRgb = (c + (n + s + e + w) * weight) / (1.0 + 4.0 * weight);
      }

      // Peripheral Radial Speed Motion Blur (kicks in smoothly at highway speeds)
      if (uSpeedBlur > 0.002 && edgeDist > 0.16) {
        float blurMask = smoothstep(0.16, 0.62, edgeDist);
        vec2 dir = centered * uSpeedBlur * blurMask * 0.018;
        vec3 blurAcc = outRgb * 0.4;
        blurAcc += sampleScene(vUv - dir * 1.0) * 0.24;
        blurAcc += sampleScene(vUv - dir * 2.0) * 0.18;
        blurAcc += sampleScene(vUv - dir * 3.0) * 0.12;
        blurAcc += sampleScene(vUv - dir * 4.0) * 0.06;
        outRgb = blurAcc;
      }

      // Screen-Space Volumetric Sun God Rays + Anamorphic Lens Flare & Subtle Lens Dirt
      if (uSunRayStrength > 0.005) {
        vec2 rayDelta = (vUv - uSunScreenPos) * (1.0 / 10.0) * 0.85;
        vec2 rayUv = vUv;
        float illuminationDecay = 1.0;
        float rayAccum = 0.0;
        for (int i = 0; i < 10; i++) {
          rayUv -= rayDelta;
          vec3 samp = sampleScene(rayUv);
          float lumaS = dot(samp, vec3(0.2126, 0.7152, 0.0722));
          float bright = smoothstep(0.72, 1.85, lumaS);
          rayAccum += bright * illuminationDecay * 0.12;
          illuminationDecay *= 0.84;
        }
        vec2 sunVec = vUv - uSunScreenPos;
        float sunDist = length(sunVec);
        float haloFalloff = exp(-sunDist * 2.1);
        // Horizontal cinematic anamorphic streak
        float anamStreak = exp(-abs(sunVec.y) * 58.0) * exp(-abs(sunVec.x) * 3.2);
        // Mirror ghost bokeh along screen axis
        vec2 ghostPos = vec2(1.0) - uSunScreenPos;
        float ghost1 = smoothstep(0.08, 0.015, length(vUv - mix(uSunScreenPos, ghostPos, 0.45)));
        float ghost2 = smoothstep(0.055, 0.01, length(vUv - mix(uSunScreenPos, ghostPos, 0.78)));
        vec3 flareCol = uSunRayColor * (rayAccum * 0.75 + haloFalloff * 0.14);
        flareCol += mix(uSunRayColor, vec3(0.55, 0.78, 1.0), 0.45) * anamStreak * 0.36;
        flareCol += uSunRayColor * (ghost1 * 0.07 + ghost2 * 0.05);
        outRgb += flareCol * uSunRayStrength;
      }

      if (uCinematic > 0.01) {
        vec3 graded = max(outRgb * mix(1.0, uExposure, uCinematic), vec3(0.0));

        // Clean filmic contrast pivot before OutputPass ACES
        vec3 pivot = vec3(0.32);
        graded = pow(max(graded / max(pivot, vec3(0.001)), vec3(0.0)), vec3(mix(1.0, uContrast, uCinematic))) * pivot;
        graded = mix(outRgb, max(graded, vec3(0.0)), uCinematic);

        // 3-way cinematic split-toning
        float luma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
        vec3 warmHighlight = uHighlightTint * vec3(1.0 + uWarmth * 1.4, 1.0 + uWarmth * 0.45, 1.0 - uWarmth * 0.9);
        vec3 coolShadow = uShadowTint * vec3(1.0 - uWarmth * 0.5, 1.0, 1.0 + uWarmth * 0.6);
        vec3 midNeutral = vec3(1.0);
        vec3 gradeTint = luma < 0.36
          ? mix(coolShadow, midNeutral, smoothstep(0.02, 0.36, luma))
          : mix(midNeutral, warmHighlight, smoothstep(0.36, 1.05, luma));
        graded *= mix(vec3(1.0), gradeTint, uCinematic);

        // Rich vibrance/saturation boost preserving natural sky & paint tones
        float gLuma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
        float sat = mix(1.0, uSaturation, uCinematic);
        float maxCh = max(max(graded.r, graded.g), graded.b);
        float minCh = min(min(graded.r, graded.g), graded.b);
        float curSat = maxCh - minCh;
        float vibWeight = mix(sat, 1.0 + (sat - 1.0) * 0.5, smoothstep(0.45, 0.95, curSat));
        graded = mix(vec3(gLuma), graded, vibWeight);

        // Subtle optical lens vignette
        float dist2 = dot(centered, centered);
        float vig = 1.0 - smoothstep(0.22, 0.75, dist2) * uVignette * uCinematic;
        graded *= vig;

        // Subtle organic Film Grain
        float grain = (aaGrainHash(vUv * uResolution + fract(uTime * 13.7)) - 0.5) * uFilmGrain * uCinematic;
        graded += vec3(grain);

        outRgb = graded;
      }

      gl_FragColor = vec4(max(outRgb, vec3(0.0)), 1.0);
    }
  `,
};

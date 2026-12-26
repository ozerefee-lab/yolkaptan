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
 * Single-pass Contrast-Adaptive Sharpening (CAS) + Cinematic Color Grading shader.
 * Delivers razor-sharp edges, rich filmic contrast, subtle optical vignette, and
 * dynamic time-of-day / weather color grading with zero multi-pass blur overhead.
 */
export const CASSharpenShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uSharpness: { value: 0.28 },
    uCinematic: { value: 1.0 },
    uSaturation: { value: 1.2 },
    uContrast: { value: 1.09 },
    uWarmth: { value: 0.03 },
    uVignette: { value: 0.14 },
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
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uWarmth;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 outRgb = base.rgb;

      if (uSharpness > 0.001) {
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));
        vec3 c = base.rgb;
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
        vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;

        vec3 minC = min(min(min(n, s), min(e, w)), c);
        vec3 maxC = max(max(max(n, s), max(e, w)), c);

        // Contrast-adaptive weight prevents oversharpening halos and jagged aliasing
        vec3 invMax = 1.0 / max(maxC, vec3(0.0001));
        vec3 amp = clamp(min(minC, 1.0 - maxC) * invMax, 0.0, 1.0);
        amp = sqrt(amp);

        float peak = -1.0 / mix(12.0, 6.2, clamp(uSharpness, 0.0, 1.0));
        vec3 weight = amp * peak;

        outRgb = (c + (n + s + e + w) * weight) / (1.0 + 4.0 * weight);
      }

      if (uCinematic > 0.01) {
        // Gentle filmic S-curve contrast around mid-grey
        vec3 graded = (outRgb - 0.5) * mix(1.0, uContrast, uCinematic) + 0.5;
        graded = max(graded, vec3(0.0));

        // Subtle warm-highlight / cool-shadow color split
        float luma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
        vec3 warmHighlight = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.35, 1.0 - uWarmth * 0.75);
        vec3 coolShadow = vec3(1.0 - uWarmth * 0.45, 1.0, 1.0 + uWarmth * 0.65);
        graded *= mix(coolShadow, warmHighlight, smoothstep(0.18, 0.82, luma));

        // Clean vibrance/saturation boost
        float gLuma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
        graded = mix(vec3(gLuma), graded, mix(1.0, uSaturation, uCinematic));

        // Subtle optical lens vignette focusing eye on the road ahead
        vec2 centered = vUv - 0.5;
        float dist2 = dot(centered, centered);
        float vig = 1.0 - smoothstep(0.24, 0.78, dist2) * uVignette * uCinematic;
        graded *= vig;

        outRgb = graded;
      }

      gl_FragColor = vec4(clamp(outRgb, 0.0, 1.0), base.a);
    }
  `,
};

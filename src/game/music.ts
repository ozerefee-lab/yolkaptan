import { DEFAULT_SOUND_SYSTEM_SETTINGS } from './soundSystems';
import type { SoundSystemSettings, SoundSystemSpec } from './types';

/**
 * Built-in multi-genre stereo music radio engine + custom MP3/WAV/OGG playlist player.
 * Works 100% offline with zero CORS/stream errors and supports every popular driving genre.
 */

export type MusicGenreId =
  | 'turkish_pop'
  | 'arabesk'
  | 'halk'
  | 'rap'
  | 'phonk'
  | 'rock'
  | 'lofi'
  | 'classical'
  | 'custom';

export interface MusicStation {
  id: Exclude<MusicGenreId, 'custom'>;
  name: string;
  subtitle: string;
  bpm: number;
  accent: string;
}

export interface CustomTrack {
  id: string;
  name: string;
  url: string;
}

export const MUSIC_STATIONS: MusicStation[] = [
  { id: 'turkish_pop', name: 'Türkçe Pop', subtitle: 'Güneşli Yaz · 120 BPM', bpm: 120, accent: '#f59e0b' },
  { id: 'arabesk', name: 'Arabesk / Damar', subtitle: 'Hicaz Gece Yolu · 86 BPM', bpm: 86, accent: '#ef4444' },
  { id: 'halk', name: 'Halk & Bağlama', subtitle: 'Anadolu Türküsü · 108 BPM', bpm: 108, accent: '#10b981' },
  { id: 'rap', name: 'Türkçe Rap', subtitle: 'Sokak 808 · 94 BPM', bpm: 94, accent: '#a855f7' },
  { id: 'phonk', name: 'Phonk / Drift', subtitle: 'Gece Otoyol · 128 BPM', bpm: 128, accent: '#ec4899' },
  { id: 'rock', name: 'Anadolu Rock', subtitle: 'Elektro Gitar · 118 BPM', bpm: 118, accent: '#f97316' },
  { id: 'lofi', name: 'Lo-Fi Chill', subtitle: 'Rahat Sürüş · 78 BPM', bpm: 78, accent: '#06b6d4' },
  { id: 'classical', name: 'Klasik / Piyano', subtitle: 'Sakin Yolculuk · 72 BPM', bpm: 72, accent: '#60a5fa' },
];

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface GenrePattern {
  kick: number[];
  snare: number[];
  hat: number[];
  bass: number[]; // midi notes, 0 = rest
  lead: number[]; // midi notes, 0 = rest
  chords: number[][]; // 4 bars of chord midi notes
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  leadFilterHz: number;
  leadVol: number;
  bassVol: number;
  chordVol: number;
  useCowbell?: boolean;
  pluck?: boolean;
  vibrato?: boolean;
  overdrive?: boolean;
}

const PATTERNS: Record<Exclude<MusicGenreId, 'custom'>, GenrePattern> = {
  turkish_pop: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    bass: [45, 0, 45, 0, 48, 0, 48, 0, 43, 0, 43, 0, 41, 0, 43, 0],
    lead: [69, 0, 72, 74, 76, 0, 74, 72, 71, 0, 72, 71, 69, 0, 67, 69],
    chords: [
      [57, 60, 64],
      [60, 64, 67],
      [55, 59, 62],
      [53, 57, 60],
    ],
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    leadFilterHz: 2400,
    leadVol: 0.085,
    bassVol: 0.14,
    chordVol: 0.04,
    pluck: true,
  },
  arabesk: {
    // Hicaz scale (D - Eb - F# - G - A - Bb - C - D)
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0],
    hat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0],
    bass: [38, 0, 0, 0, 38, 0, 39, 0, 43, 0, 0, 0, 45, 0, 38, 0],
    lead: [62, 0, 63, 66, 67, 0, 66, 63, 66, 0, 63, 62, 60, 0, 62, 0],
    chords: [
      [50, 54, 57],
      [51, 55, 58],
      [55, 58, 62],
      [50, 54, 57],
    ],
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    leadFilterHz: 1550,
    leadVol: 0.095,
    bassVol: 0.16,
    chordVol: 0.055,
    vibrato: true,
  },
  halk: {
    // Hüseyni / Anadolu bağlama feel
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    snare: [0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1],
    hat: [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0],
    bass: [45, 0, 0, 45, 0, 0, 45, 0, 43, 0, 0, 43, 0, 0, 45, 0],
    lead: [69, 71, 72, 74, 72, 71, 69, 0, 67, 69, 71, 69, 67, 64, 69, 0],
    chords: [
      [57, 62, 64],
      [57, 60, 64],
      [55, 59, 62],
      [57, 62, 64],
    ],
    leadWave: 'triangle',
    bassWave: 'triangle',
    leadFilterHz: 2900,
    leadVol: 0.12,
    bassVol: 0.13,
    chordVol: 0.032,
    pluck: true,
  },
  rap: {
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0],
    bass: [36, 0, 0, 36, 0, 0, 39, 0, 34, 0, 0, 34, 0, 0, 31, 0],
    lead: [60, 0, 0, 63, 62, 0, 60, 0, 58, 0, 60, 0, 55, 0, 0, 0],
    chords: [
      [48, 51, 55],
      [51, 55, 58],
      [46, 50, 53],
      [43, 46, 50],
    ],
    leadWave: 'square',
    bassWave: 'sine',
    leadFilterHz: 1100,
    leadVol: 0.055,
    bassVol: 0.24,
    chordVol: 0.03,
    pluck: true,
  },
  phonk: {
    kick: [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    bass: [33, 0, 33, 33, 0, 0, 36, 0, 31, 0, 31, 31, 0, 0, 33, 0],
    lead: [69, 0, 72, 0, 76, 72, 74, 0, 69, 0, 72, 74, 76, 0, 79, 76],
    chords: [
      [45, 52],
      [48, 55],
      [43, 50],
      [45, 52],
    ],
    leadWave: 'square',
    bassWave: 'sawtooth',
    leadFilterHz: 2200,
    leadVol: 0.07,
    bassVol: 0.2,
    chordVol: 0.025,
    useCowbell: true,
    overdrive: true,
  },
  rock: {
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
    bass: [40, 40, 40, 43, 40, 40, 45, 43, 38, 38, 38, 40, 35, 35, 38, 40],
    lead: [64, 0, 67, 69, 0, 71, 69, 67, 64, 0, 62, 64, 67, 0, 64, 0],
    chords: [
      [52, 59, 64],
      [55, 62, 67],
      [50, 57, 62],
      [47, 54, 59],
    ],
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    leadFilterHz: 2600,
    leadVol: 0.085,
    bassVol: 0.14,
    chordVol: 0.05,
    overdrive: true,
  },
  lofi: {
    kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    bass: [41, 0, 0, 0, 0, 0, 41, 0, 43, 0, 0, 0, 40, 0, 0, 0],
    lead: [69, 0, 0, 72, 0, 0, 71, 0, 67, 0, 0, 69, 0, 0, 64, 0],
    chords: [
      [53, 57, 60, 64],
      [55, 59, 62, 65],
      [52, 55, 59, 62],
      [57, 60, 64, 67],
    ],
    leadWave: 'sine',
    bassWave: 'sine',
    leadFilterHz: 950,
    leadVol: 0.08,
    bassVol: 0.15,
    chordVol: 0.055,
    pluck: true,
  },
  classical: {
    kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    hat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [48, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 43, 0, 0, 0],
    lead: [60, 64, 67, 72, 69, 72, 76, 72, 65, 69, 72, 77, 67, 71, 74, 71],
    chords: [
      [48, 55, 60],
      [45, 52, 57],
      [41, 48, 53],
      [43, 50, 55],
    ],
    leadWave: 'triangle',
    bassWave: 'sine',
    leadFilterHz: 2100,
    leadVol: 0.1,
    bassVol: 0.12,
    chordVol: 0.05,
    pluck: true,
  },
};

export class RadioMusicEngine {
  private ctx: AudioContext | null = null;
  private busInput: GainNode | null = null;
  private subFilter: BiquadFilterNode | null = null;
  private midFilter: BiquadFilterNode | null = null;
  private trebleFilter: BiquadFilterNode | null = null;
  private reverbDelay: DelayNode | null = null;
  private reverbSend: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private spatialFilter: BiquadFilterNode | null = null;
  private spatialGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private outGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timer: number | null = null;
  private step = 0;
  private genre: MusicGenreId = 'turkish_pop';
  private playing = false;
  private volume = 0.55;
  private muted = false;
  private dspSettings: SoundSystemSettings = { ...DEFAULT_SOUND_SYSTEM_SETTINGS };
  private activeSystem: SoundSystemSpec | null = null;
  private kickEnv = 0;
  private lastBassUpdateMs = 0;

  // Custom MP3/audio file playback
  private audioEl: HTMLAudioElement | null = null;
  private audioElSource: MediaElementAudioSourceNode | null = null;
  private customTracks: CustomTrack[] = [];
  private customIdx = 0;

  // Spotify Embed bass-sync + optional live tab audio capture analyser
  private spotifyActive = false;
  private spotifyPlaying = false;
  private spotifySyncEnabled = true;
  private spotifyBeatPhase = 0;
  private spotifyCaptureStream: MediaStream | null = null;
  private spotifyCaptureSource: MediaStreamAudioSourceNode | null = null;
  private spotifyAnalyser: AnalyserNode | null = null;
  private spotifyBins: Uint8Array<ArrayBuffer> | null = null;
  private onSpotifyCaptureChange?: (active: boolean) => void;

  private ensureContext(): boolean {
    if (!this.ctx) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();

        this.busInput = this.ctx.createGain();
        this.busInput.gain.value = 1.0;

        this.subFilter = this.ctx.createBiquadFilter();
        this.subFilter.type = 'lowshelf';
        this.subFilter.frequency.value = this.dspSettings.subFreqHz;
        this.subFilter.gain.value = this.dspSettings.bassGainDb;

        this.midFilter = this.ctx.createBiquadFilter();
        this.midFilter.type = 'peaking';
        this.midFilter.frequency.value = 1000;
        this.midFilter.Q.value = 0.9;
        this.midFilter.gain.value = this.dspSettings.midGainDb;

        this.trebleFilter = this.ctx.createBiquadFilter();
        this.trebleFilter.type = 'highshelf';
        this.trebleFilter.frequency.value = 5500;
        this.trebleFilter.gain.value = this.dspSettings.trebleGainDb;

        // Subtle stereo cabin resonance / delay feedback loop
        this.reverbDelay = this.ctx.createDelay(0.2);
        this.reverbDelay.delayTime.value = 0.036;
        const reverbDamp = this.ctx.createBiquadFilter();
        reverbDamp.type = 'lowpass';
        reverbDamp.frequency.value = 2400;
        this.reverbSend = this.ctx.createGain();
        this.reverbSend.gain.value = this.dspSettings.cabReverb * 0.22;

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 14;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;

        this.spatialFilter = this.ctx.createBiquadFilter();
        this.spatialFilter.type = 'lowpass';
        this.spatialFilter.frequency.value = 20000;
        this.spatialFilter.Q.value = 0.7;

        this.spatialGain = this.ctx.createGain();
        this.spatialGain.gain.value = 1.0;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 128;
        this.analyser.smoothingTimeConstant = 0.65;
        this.freqBins = new Uint8Array(this.analyser.frequencyBinCount);

        this.outGain = this.ctx.createGain();
        this.outGain.gain.value = this.muted ? 0 : this.volume;

        // Main DSP chain: busInput -> subFilter -> midFilter -> trebleFilter -> compressor -> spatialFilter -> spatialGain -> analyser -> outGain -> dest
        this.busInput.connect(this.subFilter);
        this.subFilter.connect(this.midFilter);
        this.midFilter.connect(this.trebleFilter);
        this.trebleFilter.connect(this.compressor);

        // Cabin acoustic send
        this.trebleFilter.connect(this.reverbDelay);
        this.reverbDelay.connect(reverbDamp);
        reverbDamp.connect(this.reverbSend);
        this.reverbSend.connect(this.compressor);

        this.compressor.connect(this.spatialFilter);
        this.spatialFilter.connect(this.spatialGain);
        this.spatialGain.connect(this.analyser);
        this.analyser.connect(this.outGain);
        this.outGain.connect(this.ctx.destination);

        this.applyDspParams();

        // Prebuild short noise buffer for snare/hi-hat
        const len = Math.floor(this.ctx.sampleRate * 0.25);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      } catch {
        return false;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return true;
  }

  private get dspTarget(): AudioNode | null {
    return this.busInput ?? this.outGain;
  }

  private applyDspParams(): void {
    if (!this.ctx || !this.subFilter || !this.midFilter || !this.trebleFilter || !this.reverbSend) return;
    const t = this.ctx.currentTime;
    const active = this.dspSettings.enabled;
    const sysBonus = this.activeSystem
      ? Math.min(5, this.activeSystem.rmsWatts / 2200)
      : 0;
    const loudnessBoost = active && this.dspSettings.loudness ? 3.5 : 0;

    this.subFilter.frequency.setTargetAtTime(this.dspSettings.subFreqHz, t, 0.04);
    this.subFilter.gain.setTargetAtTime(
      active ? Math.min(20, this.dspSettings.bassGainDb + loudnessBoost + sysBonus) : 0,
      t,
      0.04
    );
    this.midFilter.gain.setTargetAtTime(active ? this.dspSettings.midGainDb : 0, t, 0.04);
    this.trebleFilter.gain.setTargetAtTime(
      active ? this.dspSettings.trebleGainDb + (this.dspSettings.loudness ? 1.5 : 0) : 0,
      t,
      0.04
    );
    this.reverbSend.gain.setTargetAtTime(active ? this.dspSettings.cabReverb * 0.28 : 0, t, 0.04);
  }

  public applySoundSystemSettings(
    settings: SoundSystemSettings,
    activeSystem?: SoundSystemSpec | null
  ): void {
    this.dspSettings = { ...settings };
    if (activeSystem !== undefined) {
      this.activeSystem = activeSystem;
    }
    this.applyDspParams();
  }

  /**
   * Adjusts perceived audio muffling & attenuation when player steps outside vehicle on foot.
   */
  public setSpatialAcoustic(gain01: number, lowpassHz: number): void {
    if (!this.ctx || !this.spatialGain || !this.spatialFilter) return;
    const t = this.ctx.currentTime;
    this.spatialGain.gain.setTargetAtTime(Math.max(0.03, Math.min(1.15, gain01)), t, 0.08);
    this.spatialFilter.frequency.setTargetAtTime(Math.max(160, Math.min(20000, lowpassHz)), t, 0.08);
  }

  /**
   * Triggers a real booming 808 subwoofer drop & low-end frequency sweep directly through
   * the vehicle's sound system DSP chain so the user immediately hears & feels the speakers.
   */
  public playBassTest(spec?: SoundSystemSpec | null): void {
    if (!this.ensureContext() || !this.ctx || !this.dspTarget) return;
    if (spec !== undefined) {
      this.activeSystem = spec;
      this.applyDspParams();
    }
    const target = this.dspTarget;
    const t = this.ctx.currentTime;
    this.kickEnv = 1.25;

    // 1. Punchy 808 double-kick transient
    [0, 0.34, 0.68].forEach((offset, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, t + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 2 ? 34 : 40, t + offset + 0.24);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(0.55, t + offset + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.38);
      osc.connect(g);
      g.connect(target);
      osc.start(t + offset);
      osc.stop(t + offset + 0.4);
    });

    // 2. Deep sustained sub-bass sweep (88 Hz -> 32 Hz)
    const subOsc = this.ctx.createOscillator();
    const subHarmonic = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(88, t + 0.72);
    subOsc.frequency.exponentialRampToValueAtTime(32, t + 2.1);
    subHarmonic.type = 'triangle';
    subHarmonic.frequency.setValueAtTime(176, t + 0.72);
    subHarmonic.frequency.exponentialRampToValueAtTime(64, t + 2.1);

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.22;

    subGain.gain.setValueAtTime(0.001, t + 0.7);
    subGain.gain.linearRampToValueAtTime(0.48, t + 0.8);
    subGain.gain.setValueAtTime(0.42, t + 1.85);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 2.35);

    subOsc.connect(subGain);
    subHarmonic.connect(harmGain);
    harmGain.connect(subGain);
    subGain.connect(target);
    subOsc.start(t + 0.7);
    subHarmonic.start(t + 0.7);
    subOsc.stop(t + 2.38);
    subHarmonic.stop(t + 2.38);

    // Keep cone excursion envelope elevated during sweep
    window.setTimeout(() => { this.kickEnv = 1.15; }, 340);
    window.setTimeout(() => { this.kickEnv = 1.25; }, 680);
    window.setTimeout(() => { this.kickEnv = 0.95; }, 1150);
    window.setTimeout(() => { this.kickEnv = 0.75; }, 1600);
  }

  public setSpotifyState(active: boolean, playing?: boolean): void {
    this.spotifyActive = active;
    if (playing !== undefined) {
      this.spotifyPlaying = playing;
    } else if (!active) {
      this.spotifyPlaying = false;
    }
    if (!active) {
      this.stopSpotifyAudioCapture();
    }
  }

  public setSpotifySyncEnabled(enabled: boolean): void {
    this.spotifySyncEnabled = enabled;
  }

  public setSpotifyCaptureListener(cb?: (active: boolean) => void): void {
    this.onSpotifyCaptureChange = cb;
  }

  public isLiveAudioCaptureActive(): boolean {
    return Boolean(this.spotifyAnalyser && this.spotifyCaptureStream);
  }

  public async startSpotifyAudioCapture(): Promise<boolean> {
    if (!navigator.mediaDevices?.getDisplayMedia) return false;
    if (!this.ensureContext() || !this.ctx) return false;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        audio: true,
        video: true,
      });
      // Immediately discard video tracks — only audio spectrum is needed
      stream.getVideoTracks().forEach((vt) => vt.stop());
      const audioTracks = stream.getAudioTracks();
      if (!audioTracks.length) {
        stream.getTracks().forEach((tr) => tr.stop());
        return false;
      }
      this.stopSpotifyAudioCapture();
      this.spotifyCaptureStream = stream;
      const src = this.ctx.createMediaStreamSource(stream);
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.58;
      // Connect ONLY to analyser (never destination) so there is zero audio echo
      src.connect(analyser);
      this.spotifyCaptureSource = src;
      this.spotifyAnalyser = analyser;
      this.spotifyBins = new Uint8Array(analyser.frequencyBinCount);
      this.spotifyPlaying = true;
      audioTracks[0].addEventListener('ended', () => {
        this.stopSpotifyAudioCapture();
      });
      this.onSpotifyCaptureChange?.(true);
      return true;
    } catch {
      return false;
    }
  }

  public stopSpotifyAudioCapture(): void {
    if (this.spotifyCaptureSource) {
      try {
        this.spotifyCaptureSource.disconnect();
      } catch {
        // ignore
      }
      this.spotifyCaptureSource = null;
    }
    if (this.spotifyCaptureStream) {
      this.spotifyCaptureStream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      this.spotifyCaptureStream = null;
    }
    this.spotifyAnalyser = null;
    this.spotifyBins = null;
    this.onSpotifyCaptureChange?.(false);
  }

  /**
   * Returns normalized [0..1.35] real-time bass energy for 3D subwoofer cone excursion & LED pulse.
   */
  public getBassEnergy(): number {
    const now = performance.now();
    const dt = this.lastBassUpdateMs > 0 ? Math.min(0.1, (now - this.lastBassUpdateMs) * 0.001) : 0.016;
    this.lastBassUpdateMs = now;
    this.kickEnv = Math.max(0, this.kickEnv - dt * 4.4);

    if (this.muted) {
      return 0;
    }

    const bassScale = Math.max(0.4, 1 + this.dspSettings.bassGainDb / 14);
    const sysBoost = this.activeSystem ? 0.85 + Math.min(0.5, this.activeSystem.rmsWatts / 12000) : 0.9;

    // 1. Live captured Spotify tab audio FFT sub-bass energy (20Hz - 280Hz)
    if (this.spotifyActive && this.spotifyAnalyser && this.spotifyBins) {
      this.spotifyAnalyser.getByteFrequencyData(this.spotifyBins);
      const subSum =
        (this.spotifyBins[0] +
          this.spotifyBins[1] +
          this.spotifyBins[2] +
          this.spotifyBins[3] +
          this.spotifyBins[4]) /
        (5 * 255);
      if (!this.dspSettings.enabled) return subSum * 0.25;
      return Math.min(1.35, Math.max(subSum * 1.55, this.kickEnv) * bassScale * sysBoost);
    }

    // 2. Rhythmic Spotify Beat-Sync whenever Spotify is playing & Beat-Sync is enabled
    if (this.spotifyActive && this.spotifySyncEnabled && this.spotifyPlaying && !this.playing) {
      if (!this.dspSettings.enabled) return 0.12;
      // 114 BPM energetic club/road kick envelope + organic sub sustain
      this.spotifyBeatPhase = (this.spotifyBeatPhase + dt * (114 / 60)) % 4;
      const beatFrac = this.spotifyBeatPhase % 1;
      const kickPunch = Math.exp(-beatFrac * 7.5);
      const subSwell = 0.28 + 0.24 * Math.sin(this.spotifyBeatPhase * Math.PI * 0.5);
      const offBeat = Math.exp(-((this.spotifyBeatPhase + 0.5) % 1) * 11) * 0.35;
      const env = Math.max(this.kickEnv, kickPunch * 0.92 + subSwell + offBeat);
      return Math.min(1.35, env * bassScale * sysBoost);
    }

    if (!this.playing && this.kickEnv <= 0.02) {
      return 0;
    }
    if (!this.dspSettings.enabled) {
      return this.kickEnv * 0.25;
    }

    let fftBass = 0;
    if (this.analyser && this.freqBins) {
      this.analyser.getByteFrequencyData(this.freqBins);
      // Lowest 4 frequency bins (~20Hz - 350Hz)
      const sum = (this.freqBins[0] + this.freqBins[1] + this.freqBins[2] + this.freqBins[3]) / (4 * 255);
      fftBass = sum;
    }

    return Math.min(1.35, Math.max(fftBass * 1.45, this.kickEnv) * bassScale * sysBoost);
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.outGain && this.ctx) {
      this.outGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
    if (this.audioEl && !this.audioElSource) {
      this.audioEl.volume = this.muted ? 0 : this.volume;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.setVolume(this.volume);
  }

  public setCustomTracks(tracks: CustomTrack[]): void {
    this.customTracks = tracks;
    if (this.customIdx >= tracks.length) this.customIdx = 0;
  }

  public playGenre(genre: Exclude<MusicGenreId, 'custom'>): void {
    this.stopAudioEl();
    this.genre = genre;
    this.playing = true;
    this.step = 0;
    this.startLoop();
  }

  public playCustomTrack(index: number): void {
    if (!this.customTracks.length) return;
    this.stopLoop();
    this.ensureContext();
    this.genre = 'custom';
    this.customIdx = ((index % this.customTracks.length) + this.customTracks.length) % this.customTracks.length;
    const track = this.customTracks[this.customIdx];
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.addEventListener('ended', () => {
        if (this.playing && this.genre === 'custom' && this.customTracks.length > 0) {
          this.playCustomTrack(this.customIdx + 1);
        }
      });
      if (this.ctx && this.busInput) {
        try {
          this.audioElSource = this.ctx.createMediaElementSource(this.audioEl);
          this.audioElSource.connect(this.busInput);
          this.audioEl.volume = 1;
        } catch {
          this.audioElSource = null;
        }
      }
    }
    this.audioEl.src = track.url;
    if (!this.audioElSource) {
      this.audioEl.volume = this.muted ? 0 : this.volume;
    }
    this.playing = true;
    void this.audioEl.play().catch(() => {
      // autoplay handled gracefully
    });
  }

  public togglePlay(): boolean {
    if (this.playing) {
      this.pause();
      return false;
    }
    if (this.genre === 'custom' && this.customTracks.length > 0) {
      this.playCustomTrack(this.customIdx);
    } else {
      const g = this.genre === 'custom' ? 'turkish_pop' : this.genre;
      this.playGenre(g);
    }
    return true;
  }

  public pause(): void {
    this.playing = false;
    this.stopLoop();
    if (this.audioEl) {
      this.audioEl.pause();
    }
  }

  private stopAudioEl(): void {
    if (this.audioEl) {
      this.audioEl.pause();
    }
  }

  private stopLoop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private startLoop(): void {
    this.stopLoop();
    if (!this.ensureContext()) return;
    const station =
      MUSIC_STATIONS.find((s) => s.id === this.genre) ?? MUSIC_STATIONS[0];
    const stepMs = (60_000 / station.bpm) / 4;
    this.triggerStep();
    this.timer = window.setInterval(() => {
      if (!this.playing || this.genre === 'custom') return;
      this.triggerStep();
    }, stepMs);
  }

  private triggerStep(): void {
    if (!this.ctx || !this.outGain || this.genre === 'custom') return;
    const pat = PATTERNS[this.genre];
    const now = this.ctx.currentTime;
    const i = this.step % 16;
    const bar = Math.floor(this.step / 16) % pat.chords.length;

    if (pat.kick[i]) this.playKick(now);
    if (pat.snare[i]) this.playSnare(now, this.genre === 'arabesk' || this.genre === 'halk');
    if (pat.hat[i]) this.playHat(now);

    if (i === 0) {
      this.playChordPad(now, pat.chords[bar], pat.chordVol, pat.vibrato);
    }

    const bassNote = pat.bass[i];
    if (bassNote > 0) {
      this.playBass(now, midiToHz(bassNote), pat.bassWave, pat.bassVol, pat.overdrive);
    }

    const leadNote = pat.lead[i];
    if (leadNote > 0) {
      if (pat.useCowbell) {
        this.playCowbell(now, midiToHz(leadNote), pat.leadVol * 1.15);
      } else {
        this.playLead(
          now,
          midiToHz(leadNote),
          pat.leadWave,
          pat.leadFilterHz,
          pat.leadVol,
          pat.pluck,
          pat.vibrato
        );
      }
    }

    this.step++;
  }

  private playKick(t: number): void {
    const target = this.dspTarget;
    if (!this.ctx || !target) return;
    this.kickEnv = 1.0;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(target);
    osc.start(t);
    osc.stop(t + 0.23);
  }

  private playSnare(t: number, isDarbuka = false): void {
    if (!this.ctx || !this.outGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = isDarbuka ? 2400 : 1800;
    filter.Q.value = isDarbuka ? 2.4 : 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isDarbuka ? 0.14 : 0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (isDarbuka ? 0.08 : 0.14));
    src.connect(filter);
    filter.connect(g);
    g.connect(this.dspTarget ?? this.outGain!);
    src.start(t);
    src.stop(t + 0.15);

    if (isDarbuka) {
      const tOsc = this.ctx.createOscillator();
      const tG = this.ctx.createGain();
      tOsc.type = 'triangle';
      tOsc.frequency.setValueAtTime(290, t);
      tOsc.frequency.exponentialRampToValueAtTime(160, t + 0.06);
      tG.gain.setValueAtTime(0.11, t);
      tG.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      tOsc.connect(tG);
      tG.connect(this.outGain);
      tOsc.start(t);
      tOsc.stop(t + 0.08);
    }
  }

  private playHat(t: number): void {
    if (!this.ctx || !this.outGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.04, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.dspTarget ?? this.outGain!);
    src.start(t);
    src.stop(t + 0.05);
  }

  private playBass(
    t: number,
    hz: number,
    wave: OscillatorType,
    vol: number,
    overdrive?: boolean
  ): void {
    if (!this.ctx || !this.outGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, t);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(overdrive ? 480 : 310, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.dspTarget ?? this.outGain!);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  private playLead(
    t: number,
    hz: number,
    wave: OscillatorType,
    filterHz: number,
    vol: number,
    pluck?: boolean,
    vibrato?: boolean
  ): void {
    if (!this.ctx || !this.outGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, t);

    if (vibrato) {
      const lfo = this.ctx.createOscillator();
      const lfoG = this.ctx.createGain();
      lfo.frequency.value = 5.6;
      lfoG.gain.value = 5.5;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + 0.42);
    }

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(filterHz, t);
    if (pluck) {
      lp.frequency.exponentialRampToValueAtTime(Math.max(420, filterHz * 0.4), t + 0.22);
    }

    const g = this.ctx.createGain();
    const dur = pluck ? 0.26 : 0.38;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.dspTarget ?? this.outGain!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private playCowbell(t: number, hz: number, vol: number): void {
    if (!this.ctx || !this.outGain) return;
    [1, 1.49].forEach((mult) => {
      if (!this.ctx || !this.outGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(hz * mult, t);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = hz * 1.4;
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol * 0.6, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.dspTarget ?? this.outGain!);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  private playChordPad(t: number, notes: number[], vol: number, vibrato?: boolean): void {
    if (!this.ctx || !this.outGain) return;
    notes.forEach((n) => {
      if (!this.ctx || !this.outGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = vibrato ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(midiToHz(n), t);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 920;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.dspTarget ?? this.outGain!);
      osc.start(t);
      osc.stop(t + 1.55);
    });
  }

  public dispose(): void {
    this.pause();
    this.stopSpotifyAudioCapture();
    if (this.audioEl) {
      this.audioEl.src = '';
      this.audioEl = null;
    }
    this.audioElSource = null;
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.busInput = null;
    this.subFilter = null;
    this.midFilter = null;
    this.trebleFilter = null;
    this.reverbDelay = null;
    this.reverbSend = null;
    this.compressor = null;
    this.spatialFilter = null;
    this.spatialGain = null;
    this.analyser = null;
    this.freqBins = null;
    this.outGain = null;
  }
}

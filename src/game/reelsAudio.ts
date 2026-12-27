import type { ReelSceneKind } from './reels';

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface ReelAudioPreset {
  bpm: number;
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  bass: number[];
  lead: number[];
  chords: number[][];
  kick: number[];
  snare: number[];
  hat: number[];
  leadFilterHz: number;
  pluck: boolean;
  ambientKind: 'bridge' | 'tunnel' | 'tea' | 'convoy' | 'wind' | 'cab' | 'tavla' | 'birds' | 'pop';
}

const REEL_PRESETS: Record<ReelSceneKind, ReelAudioPreset> = {
  'bosphorus-sunset': {
    bpm: 92,
    bassWave: 'triangle',
    leadWave: 'triangle',
    bass: [45, 0, 0, 45, 43, 0, 0, 43, 41, 0, 0, 41, 40, 0, 43, 0],
    lead: [69, 72, 76, 0, 74, 72, 71, 0, 69, 71, 72, 74, 72, 71, 69, 0],
    chords: [
      [57, 60, 64],
      [55, 59, 62],
      [53, 57, 60],
      [52, 55, 59],
    ],
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    leadFilterHz: 2100,
    pluck: true,
    ambientKind: 'bridge',
  },
  'tunnel-night': {
    bpm: 126,
    bassWave: 'sawtooth',
    leadWave: 'square',
    bass: [33, 33, 0, 33, 36, 0, 33, 0, 31, 31, 0, 31, 33, 0, 36, 0],
    lead: [69, 0, 72, 0, 76, 72, 74, 0, 69, 0, 72, 74, 76, 0, 79, 76],
    chords: [
      [45, 52, 57],
      [48, 55, 60],
      [43, 50, 55],
      [45, 52, 57],
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1],
    leadFilterHz: 1850,
    pluck: true,
    ambientKind: 'tunnel',
  },
  'yolpet-tea': {
    bpm: 98,
    bassWave: 'triangle',
    leadWave: 'triangle',
    bass: [45, 0, 0, 45, 0, 0, 43, 0, 45, 0, 0, 43, 0, 0, 40, 0],
    lead: [69, 71, 72, 74, 72, 71, 69, 0, 67, 69, 71, 69, 67, 64, 69, 0],
    chords: [
      [57, 62, 64],
      [55, 59, 62],
      [57, 60, 64],
      [52, 57, 60],
    ],
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    snare: [0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0],
    hat: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    leadFilterHz: 2700,
    pluck: true,
    ambientKind: 'tea',
  },
  'convoy-lights': {
    bpm: 122,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    bass: [36, 0, 36, 0, 39, 0, 39, 0, 41, 0, 41, 0, 39, 0, 34, 0],
    lead: [60, 0, 63, 65, 67, 0, 65, 63, 65, 0, 67, 70, 67, 0, 63, 0],
    chords: [
      [48, 55, 60],
      [51, 58, 63],
      [53, 60, 65],
      [46, 53, 58],
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1],
    leadFilterHz: 2300,
    pluck: true,
    ambientKind: 'convoy',
  },
  'mountain-curves': {
    bpm: 108,
    bassWave: 'triangle',
    leadWave: 'sine',
    bass: [40, 0, 40, 0, 43, 0, 43, 0, 45, 0, 45, 0, 43, 0, 38, 0],
    lead: [64, 67, 71, 0, 72, 71, 67, 0, 69, 71, 72, 74, 71, 67, 64, 0],
    chords: [
      [52, 59, 64],
      [55, 62, 67],
      [57, 64, 69],
      [50, 57, 62],
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    leadFilterHz: 2000,
    pluck: false,
    ambientKind: 'wind',
  },
  'cockpit-night': {
    bpm: 80,
    bassWave: 'sine',
    leadWave: 'sine',
    bass: [41, 0, 0, 0, 0, 0, 41, 0, 43, 0, 0, 0, 40, 0, 0, 0],
    lead: [69, 0, 0, 72, 0, 0, 71, 0, 67, 0, 0, 69, 0, 0, 64, 0],
    chords: [
      [53, 57, 60, 64],
      [55, 59, 62, 65],
      [52, 55, 59, 62],
      [57, 60, 64, 67],
    ],
    kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    leadFilterHz: 1100,
    pluck: true,
    ambientKind: 'cab',
  },
  'kahvehane-break': {
    bpm: 114,
    bassWave: 'triangle',
    leadWave: 'triangle',
    bass: [38, 0, 38, 0, 43, 0, 43, 0, 45, 0, 43, 0, 38, 0, 38, 0],
    lead: [62, 63, 66, 67, 66, 63, 62, 0, 67, 66, 63, 62, 60, 62, 63, 62],
    chords: [
      [50, 54, 57],
      [55, 58, 62],
      [57, 60, 64],
      [50, 54, 57],
    ],
    kick: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
    hat: [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0],
    leadFilterHz: 2800,
    pluck: true,
    ambientKind: 'tavla',
  },
  'uludag-morning': {
    bpm: 102,
    bassWave: 'sine',
    leadWave: 'triangle',
    bass: [48, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 43, 0, 0, 0],
    lead: [60, 64, 67, 72, 69, 72, 76, 72, 65, 69, 72, 77, 67, 71, 74, 71],
    chords: [
      [48, 55, 60],
      [45, 52, 57],
      [41, 48, 53],
      [43, 50, 55],
    ],
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    leadFilterHz: 2600,
    pluck: true,
    ambientKind: 'birds',
  },
  photo: {
    bpm: 118,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    bass: [45, 0, 45, 0, 48, 0, 48, 0, 43, 0, 43, 0, 41, 0, 43, 0],
    lead: [69, 0, 72, 74, 76, 0, 74, 72, 71, 0, 72, 71, 69, 0, 67, 69],
    chords: [
      [57, 60, 64],
      [60, 64, 67],
      [55, 59, 62],
      [53, 57, 60],
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    leadFilterHz: 2400,
    pluck: true,
    ambientKind: 'pop',
  },
};

export class ReelsAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private timer: number | null = null;
  private step = 0;
  private activeKind: ReelSceneKind = 'bosphorus-sunset';
  private playing = false;
  private muted = false;

  private ensureCtx(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.65;
        this.masterGain.connect(this.ctx.destination);

        const len = Math.floor(this.ctx.sampleRate * 0.25);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = Math.random() * 2 - 1;
        }
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlock(): void {
    const ctx = this.ensureCtx();
    if (ctx && this.playing && this.timer === null) {
      this.startLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    const ctx = this.ensureCtx();
    if (this.masterGain && ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, ctx.currentTime, 0.04);
    }
  }

  public playReel(kind: ReelSceneKind): void {
    const changed = this.activeKind !== kind;
    this.activeKind = kind;
    this.playing = true;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    if (changed) {
      this.step = 0;
      this.stopLoop();
      this.startLoop();
    } else if (this.timer === null) {
      this.startLoop();
    }
  }

  public stop(): void {
    this.playing = false;
    this.stopLoop();
  }

  private stopLoop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private startLoop(): void {
    this.stopLoop();
    if (!this.playing) return;
    const preset = REEL_PRESETS[this.activeKind] ?? REEL_PRESETS.photo;
    const stepMs = (60_000 / preset.bpm) / 4;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), stepMs);
  }

  private tick(): void {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out || !this.playing || this.muted || ctx.state !== 'running') return;

    const preset = REEL_PRESETS[this.activeKind] ?? REEL_PRESETS.photo;
    const s = this.step % 16;
    const bar = Math.floor(this.step / 16) % 4;
    const t = ctx.currentTime + 0.01;
    const stepSec = 60 / preset.bpm / 4;

    if (preset.kick[s]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.18);
    }

    if (preset.snare[s] && this.noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1750;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(t);
      src.stop(t + 0.14);
    }

    if (preset.hat[s] && this.noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(hp);
      hp.connect(g);
      g.connect(out);
      src.start(t);
      src.stop(t + 0.06);
    }

    const bassNote = preset.bass[s];
    if (bassNote > 0) {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = preset.bassWave;
      osc.frequency.value = midiToHz(bassNote);
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 1.4);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + stepSec * 1.45);
    }

    const leadNote = preset.lead[s];
    if (leadNote > 0) {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = preset.leadWave;
      osc.frequency.value = midiToHz(leadNote);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(preset.leadFilterHz, t);
      if (preset.pluck) {
        lp.frequency.exponentialRampToValueAtTime(480, t + stepSec * 1.5);
      }
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 1.7);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + stepSec * 1.75);
    }

    if (s === 0) {
      const chord = preset.chords[bar % preset.chords.length];
      for (const note of chord) {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = midiToHz(note);
        lp.type = 'lowpass';
        lp.frequency.value = 1100;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.036, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 14);
        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + stepSec * 14.5);
      }

      // Scene-specific ambient signature at start of bar
      this.playSceneSignature(preset.ambientKind, bar, t);
    }

    this.step++;
  }

  private playSceneSignature(
    kind: ReelAudioPreset['ambientKind'],
    bar: number,
    t: number
  ): void {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out) return;

    if (kind === 'convoy' && bar % 2 === 0) {
      // Distant dual-tone convoy air horn
      [220, 277].forEach((hz) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = hz;
        lp.type = 'lowpass';
        lp.frequency.value = 780;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.035, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    } else if ((kind === 'tea' || kind === 'tavla') && bar % 2 === 1) {
      // Turkish ince belli tea glass spoon clink ("çıng!")
      [2450, 3680].forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = hz;
        g.gain.setValueAtTime(0.001, t + idx * 0.09);
        g.gain.linearRampToValueAtTime(0.042, t + idx * 0.09 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0005, t + idx * 0.09 + 0.24);
        osc.connect(g);
        g.connect(out);
        osc.start(t + idx * 0.09);
        osc.stop(t + idx * 0.09 + 0.26);
      });
    } else if (kind === 'tunnel' && bar === 2) {
      // Turbo diesel spool whistle in tunnel
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(1180, t + 0.45);
      osc.frequency.exponentialRampToValueAtTime(640, t + 0.9);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.92);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.95);
    } else if (kind === 'bridge' && bar === 0) {
      // Gentle Bosphorus ferry horn in the distance
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 146;
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.04, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.9);
    } else if (kind === 'birds' && bar % 2 === 0) {
      // Crisp Anatolian mountain bird chirp
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200, t);
      osc.frequency.exponentialRampToValueAtTime(3250, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(2500, t + 0.16);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.036, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  }

  public playLikePop(): void {
    const ctx = this.ensureCtx();
    const out = this.masterGain;
    if (!ctx || !out || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.09);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playPhoneTap(): void {
    const ctx = this.ensureCtx();
    const out = this.masterGain;
    if (!ctx || !out || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(580, t + 0.04);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  public playShutterClick(): void {
    const ctx = this.ensureCtx();
    const out = this.masterGain;
    if (!ctx || !out || this.muted || !this.noiseBuf) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    src.connect(hp);
    hp.connect(g);
    g.connect(out);
    src.start(t);
    src.stop(t + 0.08);
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

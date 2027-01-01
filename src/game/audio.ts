import type { EngineSoundProfile } from './types';

export class TruckAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineOscLow: OscillatorNode | null = null;
  private engineOscMid: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private enginePulseLfo: OscillatorNode | null = null;
  private enginePulseDepth: GainNode | null = null;
  private clatterSrc: AudioBufferSourceNode | null = null;
  private clatterGain: GainNode | null = null;
  private tireSrc: AudioBufferSourceNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private retarderOsc: OscillatorNode | null = null;
  private retarderGain: GainNode | null = null;
  private hornGain: GainNode | null = null;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private profile: EngineSoundProfile = 'diesel-euro';
  private engineStage = 0;
  private muted = false;
  private masterVolume = 0.7;
  private engineVolume = 0.75;
  private ambientVolume = 0.75;
  private started = false;
  private lastSignalTickMs = 0;
  private blinkerPhase = false;
  private lastBirdMs = 0;
  private rainSrc: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private windSrc: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private airBrakeBuf: AudioBuffer | null = null;
  private suspensionAirBuf: AudioBuffer | null = null;
  private blowOffBuf: AudioBuffer | null = null;
  private relayBuf: AudioBuffer | null = null;
  private suspended = false;

  private createSaturationCurve(amount = 2.6): Float32Array<ArrayBuffer> {
    const n = 256;
    const buffer = new ArrayBuffer(n * 4);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
    }
    return curve;
  }

  public unlock(): void {
    if (this.started) {
      if (!this.suspended && this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      // Soft waveshaper exhaust warmth & grit
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = this.createSaturationCurve(2.4);
      shaper.oversample = 'none';

      // Primary diesel resonant muffler filter
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 175;
      filter.Q.value = 2.4;
      this.engineFilter = filter;

      // Secondary cabinet warmth roll-off
      const bodyFilter = this.ctx.createBiquadFilter();
      bodyFilter.type = 'lowshelf';
      bodyFilter.frequency.value = 95;
      bodyFilter.gain.value = 6.5;

      // Pulse-modulated master engine gain (gives heavy diesel idle chug)
      const pulseModGain = this.ctx.createGain();
      pulseModGain.gain.value = 0.82;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.08 * this.engineVolume;

      shaper.connect(filter);
      filter.connect(bodyFilter);
      bodyFilter.connect(pulseModGain);
      pulseModGain.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      // Sub-harmonic heavy V8/inline-6 rumble
      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.42;
      this.engineOscSub = this.ctx.createOscillator();
      this.engineOscSub.type = 'triangle';
      this.engineOscSub.frequency.value = 22;
      this.engineOscSub.connect(subGain);
      subGain.connect(shaper);
      this.engineOscSub.start();

      // Primary firing-rate sawtooth
      const lowGain = this.ctx.createGain();
      lowGain.gain.value = 0.56;
      this.engineOscLow = this.ctx.createOscillator();
      this.engineOscLow.type = 'sawtooth';
      this.engineOscLow.frequency.value = 44;
      this.engineOscLow.connect(lowGain);
      lowGain.connect(shaper);
      this.engineOscLow.start();

      // Slightly detuned harmonic muffler body
      const midGain = this.ctx.createGain();
      midGain.gain.value = 0.24;
      this.engineOscMid = this.ctx.createOscillator();
      this.engineOscMid.type = 'sawtooth';
      this.engineOscMid.frequency.value = 66.5;
      this.engineOscMid.connect(midGain);
      midGain.connect(shaper);
      this.engineOscMid.start();

      // Cylinder firing-pulse LFO modulating engine amplitude & injector clatter
      this.enginePulseLfo = this.ctx.createOscillator();
      this.enginePulseLfo.type = 'triangle';
      this.enginePulseLfo.frequency.value = 9.5;
      this.enginePulseDepth = this.ctx.createGain();
      this.enginePulseDepth.gain.value = 0.19;
      this.enginePulseLfo.connect(this.enginePulseDepth);
      this.enginePulseDepth.connect(pulseModGain.gain);
      this.enginePulseLfo.start();

      // Mechanical diesel injector/valve clatter noise loop
      const clatterLen = Math.floor(this.ctx.sampleRate * 1.2);
      const clatterBuf = this.ctx.createBuffer(1, clatterLen, this.ctx.sampleRate);
      const cd = clatterBuf.getChannelData(0);
      for (let i = 0; i < clatterLen; i++) {
        // Sharp sparse micro-impulses smoothed slightly for metallic diesel tick
        const r = Math.random();
        cd[i] = r > 0.92 ? (Math.random() * 2 - 1) * 0.9 : (Math.random() * 2 - 1) * 0.12;
      }
      this.clatterSrc = this.ctx.createBufferSource();
      this.clatterSrc.buffer = clatterBuf;
      this.clatterSrc.loop = true;
      const clatterFilter = this.ctx.createBiquadFilter();
      clatterFilter.type = 'bandpass';
      clatterFilter.frequency.value = 1150;
      clatterFilter.Q.value = 1.9;
      this.clatterGain = this.ctx.createGain();
      this.clatterGain.gain.value = 0.015;
      this.clatterSrc.connect(clatterFilter);
      clatterFilter.connect(this.clatterGain);
      this.clatterGain.connect(pulseModGain);
      this.clatterSrc.start();

      // Continuous tire-on-asphalt rolling noise
      const tireLen = Math.floor(this.ctx.sampleRate * 2);
      const tireBuf = this.ctx.createBuffer(1, tireLen, this.ctx.sampleRate);
      const td = tireBuf.getChannelData(0);
      let tLast = 0;
      for (let i = 0; i < tireLen; i++) {
        const w = Math.random() * 2 - 1;
        tLast = (tLast + 0.09 * w) / 1.09;
        td[i] = tLast * 1.9 + w * 0.05;
      }
      this.tireSrc = this.ctx.createBufferSource();
      this.tireSrc.buffer = tireBuf;
      this.tireSrc.loop = true;
      this.tireFilter = this.ctx.createBiquadFilter();
      this.tireFilter.type = 'bandpass';
      this.tireFilter.frequency.value = 160;
      this.tireFilter.Q.value = 0.9;
      this.tireGain = this.ctx.createGain();
      this.tireGain.gain.value = 0;
      this.tireSrc.connect(this.tireFilter);
      this.tireFilter.connect(this.tireGain);
      this.tireGain.connect(this.masterGain);
      this.tireSrc.start();

      // Subtle turbo spool whine (filtered to sound like real turbine air whistle)
      this.turboGain = this.ctx.createGain();
      this.turboGain.gain.value = 0;
      this.turboOsc = this.ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 680;
      const turboBp = this.ctx.createBiquadFilter();
      turboBp.type = 'highpass';
      turboBp.frequency.value = 500;
      this.turboOsc.connect(turboBp);
      turboBp.connect(this.turboGain);
      this.turboGain.connect(this.masterGain);
      this.turboOsc.start();

      // Hydraulic retarder transmission growl
      this.retarderGain = this.ctx.createGain();
      this.retarderGain.gain.value = 0;
      this.retarderOsc = this.ctx.createOscillator();
      this.retarderOsc.type = 'sawtooth';
      this.retarderOsc.frequency.value = 210;
      const retBp = this.ctx.createBiquadFilter();
      retBp.type = 'bandpass';
      retBp.frequency.value = 260;
      retBp.Q.value = 1.8;
      this.retarderOsc.connect(retBp);
      retBp.connect(this.retarderGain);
      this.retarderGain.connect(this.masterGain);
      this.retarderOsc.start();

      // Dual-tone air horn (rich warm brassy blend)
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      this.hornOscA = this.ctx.createOscillator();
      this.hornOscA.type = 'sawtooth';
      this.hornOscA.frequency.value = 185;
      this.hornOscB = this.ctx.createOscillator();
      this.hornOscB.type = 'sawtooth';
      this.hornOscB.frequency.value = 232;

      const hornFilter = this.ctx.createBiquadFilter();
      hornFilter.type = 'lowpass';
      hornFilter.frequency.value = 920;
      this.hornOscA.connect(hornFilter);
      this.hornOscB.connect(hornFilter);
      hornFilter.connect(this.hornGain);
      this.hornGain.connect(this.masterGain);
      this.hornOscA.start();
      this.hornOscB.start();

      // Pre-allocate short transient SFX buffers once so driving/braking/signaling never allocates buffers
      const abLen = Math.floor(this.ctx.sampleRate * 0.28);
      const abBuf = this.ctx.createBuffer(1, abLen, this.ctx.sampleRate);
      const abData = abBuf.getChannelData(0);
      for (let i = 0; i < abLen; i++) {
        abData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (abLen * 0.35));
      }
      this.airBrakeBuf = abBuf;

      const saLen = Math.floor(this.ctx.sampleRate * 0.42);
      const saBuf = this.ctx.createBuffer(1, saLen, this.ctx.sampleRate);
      const saData = saBuf.getChannelData(0);
      for (let i = 0; i < saLen; i++) {
        const t = i / saLen;
        saData[i] = (Math.random() * 2 - 1) * Math.min(1, t * 14) * Math.exp(-t * 3.8);
      }
      this.suspensionAirBuf = saBuf;

      const boLen = Math.floor(this.ctx.sampleRate * 0.24);
      const boBuf = this.ctx.createBuffer(1, boLen, this.ctx.sampleRate);
      const boData = boBuf.getChannelData(0);
      for (let i = 0; i < boLen; i++) {
        const t = i / boLen;
        const env = Math.sin(Math.min(1, t * 5) * Math.PI * 0.5) * Math.exp(-t * 5.2);
        const flutter = 0.7 + 0.3 * Math.sin(t * Math.PI * 16);
        boData[i] = (Math.random() * 2 - 1) * env * flutter;
      }
      this.blowOffBuf = boBuf;

      const rlLen = Math.floor(this.ctx.sampleRate * 0.026);
      const rlBuf = this.ctx.createBuffer(1, rlLen, this.ctx.sampleRate);
      const rlData = rlBuf.getChannelData(0);
      for (let i = 0; i < rlLen; i++) {
        rlData[i] = (Math.random() * 2 - 1) * Math.exp(-(i / rlLen) * 14);
      }
      this.relayBuf = rlBuf;

      this.started = true;
      if (this.suspended && this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } catch {
      // Ignore autoplay errors gracefully
    }
  }

  public setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    if (!this.started || !this.ctx) return;
    try {
      if (suspended && this.ctx.state === 'running') {
        void this.ctx.suspend();
      } else if (!suspended && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore suspend/resume errors
    }
  }

  public setVolumes(master: number, engine: number, muted: boolean, ambient = this.ambientVolume): void {
    this.masterVolume = master;
    this.engineVolume = engine;
    this.ambientVolume = ambient;
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : master, this.ctx.currentTime, 0.05);
    }
  }

  public setVehicleAudioProfile(
    profile: EngineSoundProfile,
    engineStage: number,
    hornPitchHz: number
  ): void {
    this.profile = profile;
    this.engineStage = Math.max(0, Math.min(6, engineStage));
    this.setHornPitch(hornPitchHz);
  }

  public setHornPitch(baseHz: number): void {
    const hz = Math.max(85, Math.min(320, baseHz));
    const ratio =
      this.profile === 'v8-heavy'
        ? 1.189
        : this.profile === 'coach-bus'
          ? 1.26
          : 1.255;
    if (this.hornOscA && this.hornOscB && this.ctx) {
      this.hornOscA.frequency.setTargetAtTime(hz, this.ctx.currentTime, 0.03);
      this.hornOscB.frequency.setTargetAtTime(hz * ratio, this.ctx.currentTime, 0.03);
    }
  }

  public update(
    rpm: number,
    throttle: number,
    speedKmh: number,
    active: boolean,
    hornOn: boolean,
    blinkerOn: boolean,
    retarderOn = false
  ): void {
    if (!this.started || this.suspended || !this.ctx || !this.engineGain || !this.engineOscLow || !this.engineOscMid) return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.turboGain) this.turboGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.retarderGain) this.retarderGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.hornGain) this.hornGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.tireGain) this.tireGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }

    const normRpm = Math.max(0, Math.min(1, (rpm - 600) / 1800));
    const load = Math.max(0, Math.min(1, throttle));
    const stage01 = this.engineStage / 6;

    let baseFreq = 29 + normRpm * 46;
    let harmonicRatio = 1.505;
    let lfoBase = 8.5;
    let lfoScale = 13.5;
    let pulseDepthBase = 0.24;
    let clatterMult = 1.0;
    let filterBias = 0;

    if (this.profile === 'v8-heavy') {
      baseFreq = 24.5 + normRpm * 43;
      harmonicRatio = 1.49;
      lfoBase = 7.4;
      lfoScale = 14.5;
      pulseDepthBase = 0.28;
      clatterMult = 1.15;
      filterBias = 30;
    } else if (this.profile === 'coach-bus') {
      baseFreq = 32 + normRpm * 47;
      harmonicRatio = 1.498;
      lfoBase = 9.8;
      lfoScale = 14.0;
      pulseDepthBase = 0.17;
      clatterMult = 0.52;
      filterBias = -18;
    } else if (this.profile === 'offroad-heavy') {
      baseFreq = 26.5 + normRpm * 41;
      harmonicRatio = 1.515;
      lfoBase = 7.8;
      lfoScale = 12.2;
      pulseDepthBase = 0.27;
      clatterMult = 1.48;
      filterBias = 16;
    }

    this.engineOscSub?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.06);
    this.engineOscLow.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineOscMid.frequency.setTargetAtTime(baseFreq * harmonicRatio, now, 0.06);

    if (this.enginePulseLfo && this.enginePulseDepth) {
      this.enginePulseLfo.frequency.setTargetAtTime(lfoBase + normRpm * lfoScale, now, 0.08);
      this.enginePulseDepth.gain.setTargetAtTime(
        Math.max(0.06, pulseDepthBase - normRpm * 0.12 + load * 0.04),
        now,
        0.1
      );
    }

    if (this.engineFilter) {
      const targetFilter = Math.max(
        95,
        140 + filterBias + stage01 * 115 + normRpm * 240 + load * 195
      );
      this.engineFilter.frequency.setTargetAtTime(targetFilter, now, 0.07);
      this.engineFilter.Q.setTargetAtTime(2.6 - normRpm * 0.7 + stage01 * 0.35, now, 0.08);
    }

    if (this.clatterGain) {
      const clatterVol = (0.022 + load * 0.018) * clatterMult * (1.0 - normRpm * 0.35);
      this.clatterGain.gain.setTargetAtTime(clatterVol, now, 0.08);
    }

    const vol = (0.09 + load * 0.11 + normRpm * 0.065 + stage01 * 0.02) * this.engineVolume;
    this.engineGain.gain.setTargetAtTime(vol, now, 0.08);

    if (this.tireGain && this.tireFilter) {
      const speed01 = Math.max(0, Math.min(1, speedKmh / 95));
      this.tireFilter.frequency.setTargetAtTime(125 + speed01 * 210, now, 0.15);
      this.tireGain.gain.setTargetAtTime(speed01 * 0.065 * this.ambientVolume, now, 0.15);
    }

    if (this.turboGain && this.turboOsc) {
      this.turboOsc.frequency.setTargetAtTime(
        560 + stage01 * 250 + normRpm * 980 + speedKmh * 3.8,
        now,
        0.08
      );
      this.turboGain.gain.setTargetAtTime(
        load * normRpm * (0.021 + stage01 * 0.017) * this.engineVolume,
        now,
        0.08
      );
    }

    if (this.retarderGain && this.retarderOsc) {
      const retActive = retarderOn && speedKmh > 8;
      this.retarderOsc.frequency.setTargetAtTime(150 + Math.min(1, speedKmh / 100) * 190, now, 0.06);
      this.retarderGain.gain.setTargetAtTime(
        retActive ? 0.048 * this.engineVolume : 0,
        now,
        0.06
      );
    }

    if (this.hornGain) {
      this.hornGain.gain.setTargetAtTime(hornOn ? 0.16 : 0, now, 0.04);
    }

    if (blinkerOn && performance.now() - this.lastSignalTickMs > 410) {
      this.lastSignalTickMs = performance.now();
      this.blinkerPhase = !this.blinkerPhase;
      this.playRelayTick(this.blinkerPhase);
    }
  }

  public playAirBrake(): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted || !this.airBrakeBuf) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.airBrakeBuf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 3200;
    hp.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.value = 0.075 * this.engineVolume;
    noise.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    noise.start();
  }

  public playSuspensionAir(): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted || !this.suspensionAirBuf) return;
    const t0 = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.suspensionAirBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, t0);
    bp.frequency.exponentialRampToValueAtTime(780, t0 + 0.36);
    bp.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.value = 0.095 * this.engineVolume;
    noise.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    noise.start(t0);
    this.playClick(260, 0.05);
  }

  public playWashCycleSound(): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted) return;
    try {
      const dur = 1.9;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      let l0 = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.sin(Math.min(1, t * 4) * Math.PI * 0.5) * Math.sin((1 - t * 0.85) * Math.PI * 0.5);
        const w = Math.random() * 2 - 1;
        l0 = (l0 + 0.14 * w) / 1.14;
        d[i] = (w * 0.45 + l0 * 1.4) * env;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, this.ctx.currentTime);
      bp.frequency.linearRampToValueAtTime(2800, this.ctx.currentTime + 0.9);
      bp.frequency.linearRampToValueAtTime(1200, this.ctx.currentTime + dur);
      bp.Q.value = 0.7;
      const g = this.ctx.createGain();
      g.gain.value = 0.14 * this.ambientVolume;
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start();
    } catch {
      // ignore
    }
  }

  public playFuelPumpChime(): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted) return;
    const t0 = this.ctx.currentTime;
    [587.33, 880].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0 + i * 0.09);
      g.gain.setValueAtTime(0.001, t0 + i * 0.09);
      g.gain.linearRampToValueAtTime(0.09, t0 + i * 0.09 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.09 + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0 + i * 0.09);
      osc.stop(t0 + i * 0.09 + 0.26);
    });
  }

  public playGearShift(): void {
    this.playClick(160, 0.08);
  }

  public playTurboBlowOff(intensity = 0.7): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted || !this.blowOffBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.blowOffBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400 + this.engineStage * 110, this.ctx.currentTime);
    bp.frequency.exponentialRampToValueAtTime(980, this.ctx.currentTime + 0.22);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.value = (0.048 + this.engineStage * 0.004) * Math.max(0.2, Math.min(1, intensity)) * this.engineVolume;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  public playThunder(): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted || this.ambientVolume <= 0.02) return;
    const dur = 2.6 + Math.random() * 1.4;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.min(1, t * 8) * Math.exp(-t * 2.1) * (0.78 + 0.22 * Math.sin(t * 28));
      const w = Math.random() * 2 - 1;
      last = (last + 0.03 * w) / 1.03;
      d[i] = last * 3.8 * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 140;
    const g = this.ctx.createGain();
    g.gain.value = 0.32 * this.ambientVolume;
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  public updateEnvironmentAudio(rainIntensity01: number, speedKmh: number, inCockpit: boolean, active: boolean): void {
    if (!this.started || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted || this.ambientVolume <= 0.01) {
      this.rainGain?.gain.setTargetAtTime(0, now, 0.2);
      this.windGain?.gain.setTargetAtTime(0, now, 0.2);
      return;
    }

    // Lazy-init continuous rain loop
    if (rainIntensity01 > 0.02 && !this.rainSrc) {
      try {
        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.992 * b0 + w * 0.045;
          b1 = 0.955 * b1 + w * 0.085;
          d[i] = (b0 + b1 + w * 0.12) * 1.45;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1900;
        const g = this.ctx.createGain();
        g.gain.value = 0;
        src.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        src.start();
        this.rainSrc = src;
        this.rainFilter = filter;
        this.rainGain = g;
      } catch {
        // ignore audio errors
      }
    }

    if (this.rainGain && this.rainFilter) {
      const muffle = inCockpit ? 0.58 : 1.0;
      this.rainFilter.frequency.setTargetAtTime(inCockpit ? 880 : 2100, now, 0.2);
      this.rainGain.gain.setTargetAtTime(rainIntensity01 * 0.14 * muffle * this.ambientVolume, now, 0.25);
    }

    // Lazy-init highway wind & road rush
    const wind01 = Math.max(0, Math.min(1, (speedKmh - 20) / 100));
    if (wind01 > 0.05 && !this.windSrc) {
      try {
        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          last = (last + 0.05 * w) / 1.05;
          d[i] = last * 2.1;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 320;
        filter.Q.value = 0.6;
        const g = this.ctx.createGain();
        g.gain.value = 0;
        src.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        src.start();
        this.windSrc = src;
        this.windFilter = filter;
        this.windGain = g;
      } catch {
        // ignore audio errors
      }
    }

    if (this.windGain && this.windFilter) {
      const muffle = inCockpit ? 0.45 : 1.0;
      this.windFilter.frequency.setTargetAtTime(220 + wind01 * 520, now, 0.15);
      this.windGain.gain.setTargetAtTime(wind01 * 0.085 * muffle * this.ambientVolume, now, 0.18);
    }

    // Subtle distant birdsong during calm clear weather when cruising slowly or parked
    if (rainIntensity01 < 0.05 && speedKmh < 55 && !inCockpit) {
      const ms = performance.now();
      if (ms - this.lastBirdMs > 4600 + Math.random() * 5200) {
        this.lastBirdMs = ms;
        this.playBirdChirp(0.022 * this.ambientVolume);
      }
    }
  }

  public playDeliveryFanfare(): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = this.ctx.currentTime + i * 0.11;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.46);
    });
  }

  public playImpact(intensity = 0.85): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted) return;
    const scale = Math.max(0.3, Math.min(1.4, intensity));
    const t0 = this.ctx.currentTime;

    // Low-end chassis impact thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(98, t0);
    osc.frequency.exponentialRampToValueAtTime(24, t0 + 0.26);
    g.gain.setValueAtTime(0.18 * scale, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + 0.29);

    // Metallic crunch burst
    if (this.airBrakeBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.airBrakeBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620;
      bp.Q.value = 1.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14 * scale, t0);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(t0);
    }
  }

  private lastTeaClinkMs = 0;
  private lastTavlaSlapMs = 0;
  private cafeMurmurGain: GainNode | null = null;
  private cafeMurmurSrc: AudioBufferSourceNode | null = null;

  public updateKahvehaneAmbience(proximity01: number): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) {
      if (this.cafeMurmurGain && this.ctx) {
        this.cafeMurmurGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      }
      return;
    }
    const p = Math.max(0, Math.min(1, proximity01));
    const now = this.ctx.currentTime;

    // Lazy-init soft warm distant café crowd murmur loop
    if (p > 0.04 && !this.cafeMurmurSrc) {
      try {
        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.04 * white) / 1.04;
          d[i] = lastOut * 2.2;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 620;
        bp.Q.value = 0.7;
        const g = this.ctx.createGain();
        g.gain.value = 0;
        src.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        src.start();
        this.cafeMurmurSrc = src;
        this.cafeMurmurGain = g;
      } catch {
        // ignore audio errors
      }
    }

    if (this.cafeMurmurGain) {
      this.cafeMurmurGain.gain.setTargetAtTime(p * 0.095, now, 0.25);
    }

    if (p <= 0.08) return;
    const ms = performance.now();

    // Subtle glass tea spoon clink ("çın-çın!")
    if (ms - this.lastTeaClinkMs > 1800 + Math.random() * 1900) {
      this.lastTeaClinkMs = ms;
      this.playTeaClink(p * 0.055);
    }

    // Crisp wooden tavla dice & checker slap ("şak-tak!")
    if (ms - this.lastTavlaSlapMs > 1400 + Math.random() * 2100) {
      this.lastTavlaSlapMs = ms;
      this.playTavlaClack(p * 0.085);
    }
  }

  private playTeaClink(vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t0 = this.ctx.currentTime;
    [0, 0.11, 0.22].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(3420 + idx * 140 + (Math.random() - 0.5) * 90, t0 + offset);
      g.gain.setValueAtTime(0.001, t0 + offset);
      g.gain.linearRampToValueAtTime(vol * (1 - idx * 0.22), t0 + offset + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + offset + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + 0.1);
    });
  }

  private playTavlaClack(vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t0 = this.ctx.currentTime;
    [0, 0.08].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const base = idx === 0 ? 780 : 1080;
      osc.frequency.setValueAtTime(base + Math.random() * 160, t0 + offset);
      osc.frequency.exponentialRampToValueAtTime(210, t0 + offset + 0.04);
      g.gain.setValueAtTime(vol, t0 + offset);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + offset + 0.055);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + 0.06);
    });
  }

  private lastSchoolBellMs = 0;
  private lastStudentCallMs = 0;
  private schoolCrowdGain: GainNode | null = null;
  private schoolCrowdSrc: AudioBufferSourceNode | null = null;
  private schoolCrowdFilterA: BiquadFilterNode | null = null;
  private schoolCrowdFilterB: BiquadFilterNode | null = null;

  public updateSchoolAmbience(proximity01: number): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted || this.ambientVolume <= 0.01) {
      if (this.schoolCrowdGain && this.ctx) {
        this.schoolCrowdGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      }
      return;
    }
    const p = Math.max(0, Math.min(1, proximity01));
    const now = this.ctx.currentTime;

    // Lazy-init cheerful schoolyard chatter loop using two vocal-range formant bands
    if (p > 0.04 && !this.schoolCrowdSrc) {
      try {
        const len = this.ctx.sampleRate * 2.5;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let l1 = 0;
        let l2 = 0;
        for (let i = 0; i < len; i++) {
          const t = i / this.ctx.sampleRate;
          const w = Math.random() * 2 - 1;
          l1 = (l1 + 0.08 * w) / 1.08;
          l2 = (l2 + 0.03 * w) / 1.03;
          // Lively layered cadence mimicking kids talking & playing outdoors
          const swell =
            0.55 +
            0.25 * Math.sin(t * 2.0 * Math.PI * 1.6) +
            0.2 * Math.sin(t * 2.0 * Math.PI * 2.8 + 1.1);
          d[i] = (l1 * 1.9 + l2 * 1.2) * swell;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const bpA = this.ctx.createBiquadFilter();
        bpA.type = 'bandpass';
        bpA.frequency.value = 920;
        bpA.Q.value = 1.15;

        const bpB = this.ctx.createBiquadFilter();
        bpB.type = 'bandpass';
        bpB.frequency.value = 1680;
        bpB.Q.value = 1.35;

        const g = this.ctx.createGain();
        g.gain.value = 0;

        src.connect(bpA);
        src.connect(bpB);
        bpA.connect(g);
        bpB.connect(g);
        g.connect(this.masterGain);
        src.start();

        this.schoolCrowdSrc = src;
        this.schoolCrowdFilterA = bpA;
        this.schoolCrowdFilterB = bpB;
        this.schoolCrowdGain = g;
      } catch {
        // ignore audio init errors
      }
    }

    if (this.schoolCrowdGain && this.schoolCrowdFilterA && this.schoolCrowdFilterB) {
      const wobble = Math.sin(now * 2.3) * 140;
      this.schoolCrowdFilterA.frequency.setTargetAtTime(920 + wobble, now, 0.18);
      this.schoolCrowdFilterB.frequency.setTargetAtTime(1680 - wobble * 1.2, now, 0.18);
      this.schoolCrowdGain.gain.setTargetAtTime(p * 0.135 * this.ambientVolume, now, 0.25);
    }

    if (p <= 0.12) return;
    const ms = performance.now();

    // Cheerful distant playground voice/laughter swell
    if (ms - this.lastStudentCallMs > 1650 + Math.random() * 1900) {
      this.lastStudentCallMs = ms;
      this.playStudentCheer(p * 0.055 * this.ambientVolume);
    }

    // Subtle classic Turkish school bell ("teneffüs zili")
    if (p > 0.35 && ms - this.lastSchoolBellMs > 11000 + Math.random() * 6000) {
      this.lastSchoolBellMs = ms;
      this.playSchoolBell(p * 0.045 * this.ambientVolume);
    }
  }

  private playStudentCheer(vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t0 = this.ctx.currentTime;
    const notes = Math.random() > 0.45 ? [580, 740, 660] : [640, 820];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t0 + idx * 0.11;
      const pitch = f + (Math.random() - 0.5) * 90;
      osc.frequency.setValueAtTime(pitch * 0.92, st);
      osc.frequency.exponentialRampToValueAtTime(pitch * 1.08, st + 0.09);
      bp.type = 'bandpass';
      bp.frequency.value = 1350;
      bp.Q.value = 1.6;
      g.gain.setValueAtTime(0.0005, st);
      g.gain.linearRampToValueAtTime(vol, st + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0005, st + 0.18);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.2);
    });
  }

  private playSchoolBell(vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t0 = this.ctx.currentTime;
    [659.25, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const st = t0 + idx * 0.28;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.0005, st);
      g.gain.linearRampToValueAtTime(vol, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0004, st + 0.65);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.68);
    });
  }

  private playRelayTick(isHigh: boolean): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted || !this.relayBuf) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.relayBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isHigh ? 1480 : 1090;
    bp.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.085, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.026);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t0);
  }

  private playBirdChirp(vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t0 = this.ctx.currentTime;
    const chirps = Math.random() > 0.45 ? 2 : 3;
    const base = 2450 + Math.random() * 850;
    for (let i = 0; i < chirps; i++) {
      const offset = i * (0.14 + Math.random() * 0.06);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t0 + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 1.28, t0 + offset + 0.045);
      osc.frequency.exponentialRampToValueAtTime(base * 0.94, t0 + offset + 0.095);
      g.gain.setValueAtTime(0.0005, t0 + offset);
      g.gain.linearRampToValueAtTime(vol, t0 + offset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0004, t0 + offset + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + 0.12);
    }
  }

  public playTollPassBeep(): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted) return;
    const t0 = this.ctx.currentTime;
    [1860, 2480].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const st = t0 + idx * 0.09;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.0005, st);
      g.gain.linearRampToValueAtTime(0.11, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0004, st + 0.08);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.085);
    });
  }

  public playRadarCameraFlash(): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted) return;
    const t0 = this.ctx.currentTime;
    if (this.relayBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.relayBuf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.045);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(t0);
    }
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1480, t0 + 0.03);
    osc.frequency.setValueAtTime(980, t0 + 0.12);
    og.gain.setValueAtTime(0.0005, t0 + 0.03);
    og.gain.linearRampToValueAtTime(0.09, t0 + 0.045);
    og.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.24);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t0 + 0.03);
    osc.stop(t0 + 0.25);
  }

  public playPoliceSirenBurst(): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    bp.type = 'bandpass';
    bp.frequency.value = 1250;
    bp.Q.value = 1.4;
    const notes = [720, 1020, 720, 1020];
    notes.forEach((hz, i) => {
      osc.frequency.setValueAtTime(hz, t0 + i * 0.28);
    });
    g.gain.setValueAtTime(0.0005, t0);
    g.gain.linearRampToValueAtTime(0.11, t0 + 0.05);
    g.gain.setValueAtTime(0.11, t0 + 0.98);
    g.gain.exponentialRampToValueAtTime(0.0005, t0 + 1.18);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + 1.22);
  }

  public playHitchCouple(): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted) return;
    const t0 = this.ctx.currentTime;
    // Heavy metallic fifth-wheel kingpin clunk
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, t0);
    osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.16);
    g.gain.setValueAtTime(0.28, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + 0.24);
    // Air line pressurize hiss right after latching
    if (this.airBrakeBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.airBrakeBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3100;
      bp.Q.value = 0.85;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0005, t0 + 0.14);
      ng.gain.linearRampToValueAtTime(0.14, t0 + 0.18);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.56);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(t0 + 0.14);
    }
  }

  public playDoorPneumatic(opening: boolean): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted) return;
    const t0 = this.ctx.currentTime;
    if (this.airBrakeBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.airBrakeBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = opening ? 2400 : 1850;
      bp.Q.value = 1.1;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0005, t0);
      ng.gain.linearRampToValueAtTime(0.12, t0 + 0.03);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(t0);
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(opening ? 96 : 120, t0 + (opening ? 0.02 : 0.24));
    osc.frequency.exponentialRampToValueAtTime(48, t0 + (opening ? 0.14 : 0.36));
    g.gain.setValueAtTime(0.12, t0 + (opening ? 0.02 : 0.24));
    g.gain.exponentialRampToValueAtTime(0.001, t0 + (opening ? 0.15 : 0.38));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t0 + (opening ? 0.02 : 0.24));
    osc.stop(t0 + (opening ? 0.17 : 0.4));
  }

  public playCbRadioChirp(): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2150, t0);
    osc.frequency.setValueAtTime(1620, t0 + 0.045);
    g.gain.setValueAtTime(0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.095);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + 0.1);
    if (this.relayBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.relayBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.07, t0 + 0.05);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(t0 + 0.05);
    }
  }

  public playRemoteHornGreeting(gain01: number, pitchHz = 210): void {
    if (!this.started || this.suspended || !this.ctx || !this.masterGain || this.muted) return;
    const vol = Math.max(0.02, Math.min(0.24, gain01 * 0.22));
    const t0 = this.ctx.currentTime;
    const bursts = [
      { offset: 0, dur: 0.18 },
      { offset: 0.24, dur: 0.26 },
    ];
    bursts.forEach(({ offset, dur }) => {
      if (!this.ctx || !this.masterGain) return;
      [pitchHz, pitchHz * 1.26].forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t0 + offset);
        lp.type = 'lowpass';
        lp.frequency.value = 950 + gain01 * 700;
        const v = vol * (idx === 0 ? 0.6 : 0.45);
        g.gain.setValueAtTime(0.0005, t0 + offset);
        g.gain.linearRampToValueAtTime(v, t0 + offset + 0.02);
        g.gain.setValueAtTime(v, t0 + offset + dur - 0.04);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + offset + dur);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        osc.start(t0 + offset);
        osc.stop(t0 + offset + dur + 0.02);
      });
    });
  }

  private playClick(freq: number, volume: number): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const t0 = this.ctx.currentTime;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t0 + 0.04);
    g.gain.setValueAtTime(volume, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.045);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + 0.05);
  }

  public dispose(): void {
    const safeStop = (node: OscillatorNode | AudioBufferSourceNode | null) => {
      try {
        node?.stop();
      } catch {
        // ignore
      }
    };
    safeStop(this.engineOscSub);
    safeStop(this.engineOscLow);
    safeStop(this.engineOscMid);
    safeStop(this.enginePulseLfo);
    safeStop(this.clatterSrc);
    safeStop(this.tireSrc);
    safeStop(this.turboOsc);
    safeStop(this.retarderOsc);
    safeStop(this.hornOscA);
    safeStop(this.hornOscB);
    safeStop(this.cafeMurmurSrc);
    safeStop(this.rainSrc);
    safeStop(this.windSrc);
    this.engineOscSub = null;
    this.engineOscLow = null;
    this.engineOscMid = null;
    this.enginePulseLfo = null;
    this.enginePulseDepth = null;
    this.clatterSrc = null;
    this.clatterGain = null;
    this.tireSrc = null;
    this.tireFilter = null;
    this.tireGain = null;
    this.turboOsc = null;
    this.retarderOsc = null;
    this.retarderGain = null;
    this.hornOscA = null;
    this.hornOscB = null;
    this.cafeMurmurSrc = null;
    this.cafeMurmurGain = null;
    this.rainSrc = null;
    this.rainGain = null;
    this.windSrc = null;
    this.windGain = null;
    this.airBrakeBuf = null;
    this.suspensionAirBuf = null;
    this.blowOffBuf = null;
    this.relayBuf = null;
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.started = false;
  }
}

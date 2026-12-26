import type { CallSignalMessage, MultiplayerClient } from './multiplayer';

export type CallPhase = 'idle' | 'calling' | 'ringing' | 'connected';

export interface CallSnapshot {
  phase: CallPhase;
  peerId: string | null;
  peerName: string;
  isVideo: boolean;
  micMuted: boolean;
  camOff: boolean;
  facingMode: 'user' | 'environment';
  durationSec: number;
  error: string | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class WebRTCCallManager {
  private mp: MultiplayerClient;
  private onChange: (snapshot: CallSnapshot) => void;
  private pc: RTCPeerConnection | null = null;
  private pendingOffer: { fromId: string; fromName: string; video: boolean; sdp: RTCSessionDescriptionInit } | null = null;
  private queuedCandidates: RTCIceCandidateInit[] = [];
  private timerId: number | null = null;
  private ringtoneTimerId: number | null = null;
  private ringCtx: AudioContext | null = null;

  private state: CallSnapshot = {
    phase: 'idle',
    peerId: null,
    peerName: '',
    isVideo: true,
    micMuted: false,
    camOff: false,
    facingMode: 'user',
    durationSec: 0,
    error: null,
    localStream: null,
    remoteStream: null,
  };

  constructor(mp: MultiplayerClient, onChange: (snapshot: CallSnapshot) => void) {
    this.mp = mp;
    this.onChange = onChange;
  }

  public getSnapshot(): CallSnapshot {
    return { ...this.state };
  }

  private emit(patch: Partial<CallSnapshot>): void {
    this.state = { ...this.state, ...patch };
    this.onChange(this.getSnapshot());
  }

  private playRingBeep(freq = 440): void {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ringCtx) this.ringCtx = new AudioCtx();
      const ctx = this.ringCtx;
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.58);
    } catch {
      // ignore autoplay block
    }
  }

  private startRingingSound(incoming: boolean): void {
    this.stopRingingSound();
    this.playRingBeep(incoming ? 660 : 425);
    this.ringtoneTimerId = window.setInterval(() => {
      this.playRingBeep(incoming ? 660 : 425);
    }, incoming ? 1600 : 2400);
  }

  private stopRingingSound(): void {
    if (this.ringtoneTimerId !== null) {
      window.clearInterval(this.ringtoneTimerId);
      this.ringtoneTimerId = null;
    }
  }

  private startCallTimer(): void {
    this.stopCallTimer();
    this.emit({ durationSec: 0 });
    this.timerId = window.setInterval(() => {
      this.emit({ durationSec: this.state.durationSec + 1 });
    }, 1000);
  }

  private stopCallTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private async acquireMedia(wantVideo: boolean, facing: 'user' | 'environment'): Promise<{ stream: MediaStream | null; actualVideo: boolean }> {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.emit({ error: 'Bu tarayıcı mikrofon/kamera erişimini desteklemiyor.' });
      return { stream: null, actualVideo: false };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: wantVideo ? { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } } : false,
      });
      return { stream, actualVideo: wantVideo && stream.getVideoTracks().length > 0 };
    } catch {
      if (wantVideo) {
        // Fallback to audio-only smoothly if camera denied or missing
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
            video: false,
          });
          this.emit({ error: 'Kamera açılamadı, sesli arama olarak devam ediliyor.' });
          return { stream: audioOnly, actualVideo: false };
        } catch {
          this.emit({ error: 'Mikrofon/kamera izni reddedildi.' });
          return { stream: null, actualVideo: false };
        }
      }
      this.emit({ error: 'Mikrofon izni reddedildi.' });
      return { stream: null, actualVideo: false };
    }
  }

  private createPeerConnection(peerId: string): RTCPeerConnection {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const remote = new MediaStream();
    this.emit({ remoteStream: remote });

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.mp.sendCallSignal({
          type: 'call:ice',
          toId: peerId,
          candidate: e.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (e) => {
      e.streams[0]?.getTracks().forEach((t) => {
        if (!remote.getTracks().some((x) => x.id === t.id)) {
          remote.addTrack(t);
        }
      });
      if (remote.getTracks().length === 0 && e.track) {
        remote.addTrack(e.track);
      }
      this.emit({ remoteStream: remote });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        this.stopRingingSound();
        if (this.state.phase !== 'connected') {
          this.emit({ phase: 'connected', error: null });
          this.startCallTimer();
        }
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed') {
        if (this.state.phase === 'connected') {
          this.cleanup('Bağlantı sonlandı.');
        }
      }
    };

    this.pc = pc;
    return pc;
  }

  public async startCall(peerId: string, peerName: string, video: boolean): Promise<void> {
    if (this.state.phase !== 'idle') return;
    if (this.mp.getStatus() !== 'connected') {
      this.emit({ error: 'Arama için önce bir Konvoy odasına bağlanın.' });
      return;
    }
    this.emit({ phase: 'calling', peerId, peerName, isVideo: video, error: null, micMuted: false, camOff: false });
    const { stream, actualVideo } = await this.acquireMedia(video, this.state.facingMode);
    if (!stream) {
      this.cleanup();
      return;
    }
    this.emit({ localStream: stream, isVideo: actualVideo });
    const pc = this.createPeerConnection(peerId);
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const ok = this.mp.sendCallSignal({
        type: 'call:offer',
        toId: peerId,
        video: actualVideo,
        sdp: offer,
      });
      if (!ok) {
        this.cleanup('Sunucuya ulaşılamadı.');
        return;
      }
      this.startRingingSound(false);
    } catch {
      this.cleanup('Arama başlatılamadı.');
    }
  }

  public async acceptIncoming(withVideo: boolean): Promise<void> {
    const offer = this.pendingOffer;
    if (!offer || this.state.phase !== 'ringing') return;
    this.stopRingingSound();
    this.emit({ error: null, isVideo: withVideo && offer.video });
    const { stream, actualVideo } = await this.acquireMedia(withVideo && offer.video, this.state.facingMode);
    if (!stream) {
      this.rejectIncoming();
      return;
    }
    this.emit({ localStream: stream, isVideo: actualVideo });
    const pc = this.createPeerConnection(offer.fromId);
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offer.sdp));
      for (const c of this.queuedCandidates) {
        await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => undefined);
      }
      this.queuedCandidates = [];
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.mp.sendCallSignal({
        type: 'call:answer',
        toId: offer.fromId,
        sdp: answer,
      });
      this.pendingOffer = null;
      this.emit({ phase: 'connected' });
      this.startCallTimer();
    } catch {
      this.cleanup('Arama yanıtlanamadı.');
    }
  }

  public rejectIncoming(): void {
    const offer = this.pendingOffer;
    if (offer) {
      this.mp.sendCallSignal({ type: 'call:reject', toId: offer.fromId });
    }
    this.pendingOffer = null;
    this.cleanup();
  }

  public hangUp(): void {
    if (this.state.peerId) {
      this.mp.sendCallSignal({ type: 'call:hangup', toId: this.state.peerId });
    }
    this.cleanup();
  }

  public toggleMute(): void {
    const next = !this.state.micMuted;
    this.state.localStream?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    this.emit({ micMuted: next });
  }

  public toggleCamera(): void {
    const next = !this.state.camOff;
    this.state.localStream?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    this.emit({ camOff: next });
  }

  public async flipCamera(): Promise<void> {
    if (!this.state.isVideo || !this.state.localStream || !this.pc) return;
    const nextFacing = this.state.facingMode === 'user' ? 'environment' : 'user';
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) return;
      const oldTrack = this.state.localStream.getVideoTracks()[0];
      const sender = this.pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) await sender.replaceTrack(newTrack);
      if (oldTrack) {
        this.state.localStream.removeTrack(oldTrack);
        oldTrack.stop();
      }
      this.state.localStream.addTrack(newTrack);
      this.emit({ facingMode: nextFacing, localStream: this.state.localStream, camOff: false });
    } catch {
      this.emit({ error: 'Kamera çevrilemedi.' });
    }
  }

  public handleSignal(sig: CallSignalMessage): void {
    if (sig.type === 'call:offer') {
      if (this.state.phase !== 'idle') {
        this.mp.sendCallSignal({ type: 'call:reject', toId: sig.fromId });
        return;
      }
      this.pendingOffer = { fromId: sig.fromId, fromName: sig.fromName, video: sig.video, sdp: sig.sdp };
      this.queuedCandidates = [];
      this.emit({
        phase: 'ringing',
        peerId: sig.fromId,
        peerName: sig.fromName,
        isVideo: sig.video,
        error: null,
      });
      this.startRingingSound(true);
      return;
    }

    if (sig.type === 'call:answer') {
      if (!this.pc) return;
      this.stopRingingSound();
      void this.pc
        .setRemoteDescription(new RTCSessionDescription(sig.sdp))
        .then(async () => {
          for (const c of this.queuedCandidates) {
            await this.pc?.addIceCandidate(new RTCIceCandidate(c)).catch(() => undefined);
          }
          this.queuedCandidates = [];
          this.emit({ phase: 'connected' });
          this.startCallTimer();
        })
        .catch(() => this.cleanup('Bağlantı kurulamadı.'));
      return;
    }

    if (sig.type === 'call:ice') {
      if (this.pc?.remoteDescription) {
        void this.pc.addIceCandidate(new RTCIceCandidate(sig.candidate)).catch(() => undefined);
      } else {
        this.queuedCandidates.push(sig.candidate);
      }
      return;
    }

    if (sig.type === 'call:reject') {
      this.cleanup('Arama reddedildi.');
      return;
    }

    if (sig.type === 'call:hangup') {
      this.cleanup('Arama sonlandırıldı.');
      return;
    }

    if (sig.type === 'call:unavailable') {
      this.cleanup('Sürücü şu an ulaşılamıyor.');
    }
  }

  public clearError(): void {
    if (this.state.error) this.emit({ error: null });
  }

  private cleanup(errorMsg?: string): void {
    this.stopRingingSound();
    this.stopCallTimer();
    this.pendingOffer = null;
    this.queuedCandidates = [];
    this.state.localStream?.getTracks().forEach((t) => t.stop());
    this.state.remoteStream?.getTracks().forEach((t) => t.stop());
    try {
      this.pc?.close();
    } catch {
      // ignore
    }
    this.pc = null;
    this.emit({
      phase: 'idle',
      peerId: null,
      peerName: '',
      micMuted: false,
      camOff: false,
      durationSec: 0,
      localStream: null,
      remoteStream: null,
      error: errorMsg ?? null,
    });
  }

  public dispose(): void {
    this.cleanup();
    try {
      this.ringCtx?.close();
    } catch {
      // ignore
    }
    this.ringCtx = null;
  }
}

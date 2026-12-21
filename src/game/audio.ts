// Procedural Web Audio API sound designer (zero external audio files)
export class StoneAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainWanted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncRainGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private makeNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public playStoneSlide(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.makeNoiseBuffer(ctx, 0.28);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(160 + (Math.random() - 0.5) * 35, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + 0.26);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  public playGearTurn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.14);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
    this.playStoneSlide();
  }

  public playLeverClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.08);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playWindGust(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.makeNoiseBuffer(ctx, 0.42);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(380, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.4);
    filter.Q.value = 2.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.41);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  public playBellChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [330, 662, 990];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i], now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.15 - i * 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.2);
    }
  }

  public playGargoyleHop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110 + (Math.random() - 0.5) * 18, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playSlabCrack(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.makeNoiseBuffer(ctx, 0.22);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 340;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  public playTrapCatch(stars = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavy iron cage slam
    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.35);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 280;
    const gSub = ctx.createGain();
    gSub.gain.setValueAtTime(0.35, now);
    gSub.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    sub.connect(filter).connect(gSub).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.44);

    // Resonant victory brass-stone chord
    const notes = stars >= 3 ? [261.63, 329.63, 392.0, 523.25] : [220, 277.18, 329.63, 440];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + 0.08 + idx * 0.055);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + 0.08 + idx * 0.055);
      gain.gain.linearRampToValueAtTime(stars >= 3 ? 0.13 : 0.11, now + 0.12 + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (stars >= 3 ? 1.45 : 1.15));
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + 0.08 + idx * 0.055);
      osc.stop(now + (stars >= 3 ? 1.5 : 1.2));
    });

    if (stars >= 3) {
      this.playThreeStarFanfare();
    }
  }

  public playThreeStarFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Sparkling high chime arpeggio for par-or-better mastery
    const sparkle = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    sparkle.forEach((f, idx) => {
      const start = now + 0.18 + idx * 0.085;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(f * 2, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.085, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.05);

      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.001, start);
      overGain.gain.linearRampToValueAtTime(0.028, start + 0.015);
      overGain.gain.exponentialRampToValueAtTime(0.0006, start + 0.45);

      osc.connect(gain).connect(ctx.destination);
      overtone.connect(overGain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.1);
      overtone.start(start);
      overtone.stop(start + 0.5);
    });
  }

  public playDefeat(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [196, 174.61, 146.83];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.13);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.13, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.13 + 0.36);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.38);
    });
  }

  public playWallEject(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavy stone scrape
    this.playStoneSlide();
    // Low tumbling drop thud
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.52);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now + 0.08);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + 0.08);
    osc.stop(now + 0.58);
  }

  public playCrushCatch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavy stone crunch + bass impact
    const noise = ctx.createBufferSource();
    noise.buffer = this.makeNoiseBuffer(ctx, 0.36);
    const nf = ctx.createBiquadFilter();
    nf.type = 'lowpass';
    nf.frequency.setValueAtTime(520, now);
    nf.frequency.exponentialRampToValueAtTime(90, now + 0.34);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    noise.connect(nf).connect(ng).connect(ctx.destination);
    noise.start(now);

    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.38);
    const sf = ctx.createBiquadFilter();
    sf.type = 'lowpass';
    sf.frequency.value = 180;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.38, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    sub.connect(sf).connect(sg).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.42);
  }

  public playDominoTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playTrapDoorSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playSpringLaunch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Coiled iron spring release + upward pitch sweep
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.28);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);

    // Metallic snap
    const snap = ctx.createOscillator();
    snap.type = 'sawtooth';
    snap.frequency.setValueAtTime(240, now);
    snap.frequency.exponentialRampToValueAtTime(75, now + 0.07);
    const sf = ctx.createBiquadFilter();
    sf.type = 'bandpass';
    sf.frequency.value = 540;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.14, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    snap.connect(sf).connect(sg).connect(ctx.destination);
    snap.start(now);
    snap.stop(now + 0.1);
  }

  public playHedgeRustle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.makeNoiseBuffer(ctx, 0.22);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450 + Math.random() * 500, now);
    filter.frequency.exponentialRampToValueAtTime(720, now + 0.2);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.makeNoiseBuffer(ctx, 2.2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(52, now + 2.0);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.15);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  public setRainAmbience(active: boolean): void {
    this.rainWanted = active;
    if (active && !this.muted && this.ctx && this.ctx.state === 'running' && !this.rainSource) {
      this.startRainBed();
    }
    this.syncRainGain();
  }

  private startRainBed(): void {
    if (!this.ctx || this.rainSource) return;
    const ctx = this.ctx;
    const buf = this.makeNoiseBuffer(ctx, 2.5);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.55;

    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    this.rainSource = src;
    this.rainGain = gain;
  }

  private syncRainGain(): void {
    if (!this.ctx) return;
    if (this.rainWanted && !this.muted) {
      if (!this.rainSource && this.ctx.state === 'running') {
        this.startRainBed();
      }
      if (this.rainGain) {
        const now = this.ctx.currentTime;
        this.rainGain.gain.cancelScheduledValues(now);
        this.rainGain.gain.setTargetAtTime(0.036, now, 0.35);
      }
    } else if (this.rainGain) {
      const now = this.ctx.currentTime;
      this.rainGain.gain.cancelScheduledValues(now);
      this.rainGain.gain.setTargetAtTime(0.0, now, 0.25);
    }
  }

  public dispose(): void {
    if (this.rainSource) {
      try {
        this.rainSource.stop();
      } catch {
        // ignore
      }
      this.rainSource = null;
    }
    this.rainGain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

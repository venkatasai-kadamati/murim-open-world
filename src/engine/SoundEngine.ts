import { WeaponId } from '../types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientStarted = false;

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.ambientStarted) {
      this.ambientStarted = true;
      this.startAmbientLoop();
    }
  }

  private startAmbientLoop(): void {
    // Gentle pentatonic Guqin-inspired plucked motifs
    const scale = [220, 246.94, 293.66, 329.63, 392.0, 440.0, 587.33];
    const playPluck = () => {
      if (!this.ctx || !this.master || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const freq = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.35 ? 0.5 : 1);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.994, now + 2.4);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.8);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 2.9);
    };

    setInterval(() => {
      if (Math.random() < 0.65) playPluck();
    }, 2600);
  }

  public playSwing(weapon: WeaponId, heavy: boolean): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const dur = heavy ? 0.28 : 0.16;

    // Filtered noise whoosh
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = weapon === 'staff' ? 280 : weapon === 'fists' ? 420 : 680;
    filter.frequency.setValueAtTime(baseFreq * (heavy ? 0.75 : 1.1), now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 2.1, now + dur);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.45 : 0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(now);
  }

  public playHit(heavy: boolean, weapon: WeaponId): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = weapon === 'staff' || weapon === 'fists' ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 185 : 260, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + (heavy ? 0.24 : 0.14));

    gain.gain.setValueAtTime(heavy ? 0.55 : 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.26 : 0.16));

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playDeflect(): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    for (const freq of [1180, 1790, 2640]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.44);
    }
  }

  public playPerfectDodge(): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.22);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playWeaponSwitch(): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.12);
  }
}

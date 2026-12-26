// Procedural Web Audio API sound effects (zero external assets required)

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  play(name) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (name) {
      case 'horn':
        this.shipHorn(ctx, now);
        break;
      case 'go':
        this.tone(ctx, now, 523.25, 783.99, 0.14, 'triangle', 0.14);
        this.tone(ctx, now + 0.12, 783.99, 1046.5, 0.22, 'triangle', 0.16);
        break;
      case 'jump':
        this.tone(ctx, now, 260, 560, 0.14, 'sine', 0.12);
        break;
      case 'dash':
        this.noiseBurst(ctx, now, 0.16, 1200, 300, 0.14);
        this.tone(ctx, now, 420, 180, 0.13, 'sawtooth', 0.06);
        break;
      case 'bump':
        this.tone(ctx, now, 210, 95, 0.22, 'sine', 0.22);
        this.tone(ctx, now, 420, 180, 0.18, 'triangle', 0.14);
        break;
      case 'hit':
        this.tone(ctx, now, 340, 110, 0.12, 'square', 0.1);
        this.noiseBurst(ctx, now, 0.08, 2000, 500, 0.14);
        break;
      case 'boing':
        this.tone(ctx, now, 220, 480, 0.18, 'sine', 0.12);
        break;
      case 'splash':
        this.noiseBurst(ctx, now, 0.36, 950, 220, 0.22);
        this.tone(ctx, now, 320, 90, 0.26, 'sine', 0.12);
        break;
      case 'coin':
        this.tone(ctx, now, 987.77, 1318.51, 0.09, 'sine', 0.12);
        this.tone(ctx, now + 0.07, 1318.51, 1567.98, 0.16, 'sine', 0.1);
        break;
      case 'crown':
        this.tone(ctx, now, 523.25, 523.25, 0.09, 'triangle', 0.12);
        this.tone(ctx, now + 0.09, 659.25, 659.25, 0.09, 'triangle', 0.12);
        this.tone(ctx, now + 0.18, 783.99, 1046.5, 0.22, 'triangle', 0.14);
        break;
      case 'wave':
        this.noiseBurst(ctx, now, 0.65, 320, 720, 0.14);
        this.tone(ctx, now, 180, 280, 0.45, 'sine', 0.08);
        break;
      case 'victory': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, i) => {
          this.tone(ctx, now + i * 0.1, n, n, 0.22, 'triangle', 0.14);
        });
        break;
      }
      case 'click':
        this.tone(ctx, now, 620, 760, 0.05, 'sine', 0.08);
        break;
    }
  }

  shipHorn(ctx, now) {
    [130.81, 164.81, 196.0].forEach((freq) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.08);
      gain.gain.setValueAtTime(0.08, now + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    });
  }

  tone(ctx, start, f0, f1, dur, type, vol) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, start);
    if (f0 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), start + dur);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  noiseBurst(ctx, start, dur, f0, f1, vol) {
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(f0, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, f1), start + dur);
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(start);
    src.stop(start + dur + 0.02);
  }
}

export const sound = new SoundManager();

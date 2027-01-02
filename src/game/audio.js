// Procedural Web Audio API sound effects & gentle ocean ambience

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.ambientGain = null;
    this.boilerGain = null;
  }

  unlock() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.started = true;
      this._setupAmbience();
    } catch {
      // ignore audio failures on restricted devices
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(m ? 0 : 0.045, this.ctx.currentTime, 0.15);
    }
    if (this.boilerGain && this.ctx && m) {
      this.boilerGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    }
  }

  _setupAmbience() {
    if (!this.ctx) return;
    // Ocean waves pink-ish noise
    const bufSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (last + 0.025 * white) / 1.025;
      last = data[i];
      data[i] *= 2.4;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    // Gentle wave swell LFO
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = this.muted ? 0 : 0.045;

    src.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.ctx.destination);
    src.start();

    // Subtle boiler rumble loop
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 46;
    const bf = this.ctx.createBiquadFilter();
    bf.type = 'lowpass';
    bf.frequency.value = 110;
    this.boilerGain = this.ctx.createGain();
    this.boilerGain.gain.value = 0;
    osc.connect(bf);
    bf.connect(this.boilerGain);
    this.boilerGain.connect(this.ctx.destination);
    osc.start();
  }

  updateBoiler(fuelRatio) {
    if (!this.ctx || !this.boilerGain) return;
    const target = this.muted ? 0 : Math.min(0.032, fuelRatio * 0.032);
    this.boilerGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  _tone(freq, endFreq, dur, type = 'sine', vol = 0.12) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noiseBurst(dur, filterFreq = 800, vol = 0.14) {
    if (!this.ctx || this.muted) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq;
    f.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start();
  }

  playPickup() {
    this._tone(420, 620, 0.09, 'triangle', 0.1);
  }

  playJump() {
    this._tone(180, 320, 0.11, 'sine', 0.08);
  }

  playLand() {
    this._tone(120, 62, 0.09, 'triangle', 0.1);
    this._noiseBurst(0.06, 360, 0.08);
  }

  playThrow() {
    this._tone(260, 120, 0.12, 'sine', 0.09);
  }

  playCoal() {
    this._noiseBurst(0.22, 420, 0.18);
    this._tone(110, 65, 0.25, 'sawtooth', 0.08);
  }

  playRepair() {
    this._tone(220, 140, 0.08, 'square', 0.09);
    setTimeout(() => this._tone(280, 170, 0.08, 'square', 0.09), 90);
    setTimeout(() => this._tone(340, 210, 0.1, 'square', 0.08), 180);
  }

  playBucketClang() {
    this._tone(680, 420, 0.35, 'square', 0.14);
    this._tone(1020, 560, 0.28, 'triangle', 0.11);
    this._noiseBurst(0.18, 1600, 0.14);
  }

  playHatch(locked) {
    this._tone(locked ? 190 : 280, locked ? 95 : 180, 0.14, 'square', 0.1);
  }

  playSwitch(on) {
    this._tone(on ? 540 : 320, on ? 720 : 210, 0.06, 'square', 0.07);
  }

  playSplash() {
    this._noiseBurst(0.45, 580, 0.22);
    this._tone(180, 70, 0.2, 'sine', 0.08);
  }

  playKick() {
    this._tone(160, 55, 0.12, 'sawtooth', 0.16);
    this._noiseBurst(0.1, 900, 0.15);
  }

  playReefHit() {
    this._noiseBurst(0.5, 220, 0.26);
    this._tone(95, 38, 0.42, 'sawtooth', 0.18);
  }

  playMonsterGrowl() {
    this._tone(92, 48, 0.55, 'sawtooth', 0.13);
    this._tone(128, 62, 0.48, 'triangle', 0.09);
  }

  playDayNight(isNight) {
    if (isNight) {
      this._tone(320, 190, 0.65, 'sine', 0.07);
    } else {
      this._tone(392, 523, 0.45, 'triangle', 0.07);
    }
  }

  playHorn(victory = true) {
    const f = victory ? 146 : 98;
    this._tone(f, f * 0.99, 1.1, 'sawtooth', 0.1);
    this._tone(f * 1.5, f * 1.48, 1.1, 'triangle', 0.08);
  }

  playSalvage() {
    this._tone(360, 580, 0.14, 'triangle', 0.1);
    setTimeout(() => this._tone(580, 780, 0.16, 'triangle', 0.09), 90);
  }
}

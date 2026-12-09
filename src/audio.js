class HorrorSoundscape {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterAmbience = null;
    this.ambienceStarted = false;
    this.cricketTimer = null;
    this.owlTimer = null;
  }

  ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.ambienceStarted) {
      this.startRealHorrorAmbience();
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterAmbience && this.ctx) {
      this.masterAmbience.gain.setTargetAtTime(this.muted ? 0.0001 : 0.85, this.ctx.currentTime, 0.12);
    }
    return this.muted;
  }

  startRealHorrorAmbience() {
    if (!this.ctx || this.ambienceStarted) return;
    this.ambienceStarted = true;

    const ctx = this.ctx;
    this.masterAmbience = ctx.createGain();
    this.masterAmbience.gain.value = this.muted ? 0.0001 : 0.85;
    this.masterAmbience.connect(ctx.destination);

    // 1. Eerie Horror Backsound (Minor dissonant low pad + slow breathing LFO)
    const pad1 = ctx.createOscillator();
    const pad2 = ctx.createOscillator();
    const pad3 = ctx.createOscillator();
    pad1.type = 'sawtooth';
    pad1.frequency.value = 55; // A1
    pad2.type = 'triangle';
    pad2.frequency.value = 65.41; // C2
    pad3.type = 'sine';
    pad3.frequency.value = 77.78; // Eb2 (tense minor/tritone feel)

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 180;

    const padGain = ctx.createGain();
    padGain.gain.value = 0.045;

    // LFO modulating filter cutoff for creepy swelling backsound
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 75;
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);

    pad1.connect(padFilter);
    pad2.connect(padFilter);
    pad3.connect(padFilter);
    padFilter.connect(padGain);
    padGain.connect(this.masterAmbience);

    pad1.start();
    pad2.start();
    pad3.start();
    lfo.start();

    // 2. Night Wind & Nature Rustle (Long looping brown/pink noise through slow sweeping bandpass)
    const noiseLen = ctx.sampleRate * 4;
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < noiseLen; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
    }

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.4;

    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.frequency.value = 0.08;
    windLfoGain.gain.value = 190;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.16;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.masterAmbience);
    windSrc.start();
    windLfo.start();

    // 3. Realistic Crickets (Jangkrik Malam) + Occasional Distant Owl
    const scheduleCricket = () => {
      if (this.ctx && !this.muted) {
        this.playCricketChirp();
      }
      this.cricketTimer = setTimeout(scheduleCricket, 1100 + Math.random() * 2200);
    };
    this.cricketTimer = setTimeout(scheduleCricket, 600);

    const scheduleOwl = () => {
      if (this.ctx && !this.muted) {
        this.playDistantOwl();
      }
      this.owlTimer = setTimeout(scheduleOwl, 9000 + Math.random() * 11000);
    };
    this.owlTimer = setTimeout(scheduleOwl, 4500);
  }

  playCricketChirp() {
    const ctx = this.ctx;
    if (!ctx || this.muted || !this.masterAmbience) return;

    const now = ctx.currentTime;
    const baseFreq = 4150 + Math.random() * 450;
    const pulses = 3 + Math.floor(Math.random() * 2);
    const vol = 0.018 + Math.random() * 0.015;

    for (let p = 0; p < pulses; p++) {
      const start = now + p * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, start);
      osc.frequency.linearRampToValueAtTime(baseFreq + 160, start + 0.02);

      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(vol, start + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);

      osc.connect(g);
      g.connect(this.masterAmbience);
      osc.start(start);
      osc.stop(start + 0.05);
    }
  }

  playDistantOwl() {
    const ctx = this.ctx;
    if (!ctx || this.muted || !this.masterAmbience) return;
    const now = ctx.currentTime;

    const hoot = (offset, freq, dur) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + offset + dur);

      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.exponentialRampToValueAtTime(0.032, now + offset + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);

      osc.connect(g);
      g.connect(this.masterAmbience);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    };

    hoot(0, 390, 0.28);
    hoot(0.42, 340, 0.55);
  }

  playTone(freq, duration = 0.2, type = 'sine', vol = 0.12, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx || this.muted) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playFootstep(sprinting = false) {
    const ctx = this.ensureCtx();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.07);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.022));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = sprinting ? 520 : 380;
    const g = ctx.createGain();
    g.gain.value = sprinting ? 0.09 : 0.055;
    src.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  playGhostAppear() {
    this.playTone(130, 0.45, 'sawtooth', 0.11, 0);
    this.playTone(92, 0.55, 'sawtooth', 0.1, 0.1);
    this.playTone(620, 0.25, 'sine', 0.06, 0.05);
  }

  playBanishSuccess() {
    this.playTone(440, 0.15, 'triangle', 0.12, 0);
    this.playTone(554.37, 0.16, 'triangle', 0.13, 0.08);
    this.playTone(659.25, 0.26, 'triangle', 0.14, 0.16);
  }

  playLootItem() {
    this.playTone(587.33, 0.12, 'sine', 0.12, 0);
    this.playTone(880, 0.2, 'triangle', 0.13, 0.08);
  }

  playTimeFreeze() {
    this.playTone(784, 0.14, 'sine', 0.12, 0);
    this.playTone(523.25, 0.28, 'sine', 0.12, 0.08);
  }

  playLanternOut() {
    this.playTone(95, 0.35, 'sawtooth', 0.18, 0);
    this.playTone(60, 0.5, 'sine', 0.2, 0.06);
  }

  playHeartbeat() {
    this.playTone(58, 0.14, 'sine', 0.22, 0);
    this.playTone(50, 0.18, 'sine', 0.17, 0.18);
  }

  playMatchStrike() {
    const ctx = this.ensureCtx();
    if (!ctx || this.muted) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.08));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;

    const gain = ctx.createGain();
    gain.gain.value = 0.24;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.playTone(523.25, 0.2, 'triangle', 0.1, 0.08);
  }

  playLevelUp() {
    this.playTone(392, 0.18, 'triangle', 0.12, 0);
    this.playTone(493.88, 0.18, 'triangle', 0.12, 0.1);
    this.playTone(587.33, 0.3, 'triangle', 0.14, 0.2);
  }

  playGameOver() {
    this.playTone(110, 0.4, 'sawtooth', 0.18, 0);
    this.playTone(82.41, 0.5, 'sawtooth', 0.18, 0.2);
    this.playTone(55, 0.85, 'sawtooth', 0.2, 0.42);
  }

  playJumpscare(ghostType = 'normal') {
    const ctx = this.ensureCtx();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;

    // 1. Sudden bass slam + noise scream burst
    const slam = ctx.createOscillator();
    const slamGain = ctx.createGain();
    slam.type = 'sawtooth';
    slam.frequency.setValueAtTime(ghostType === 'boss' ? 95 : 130, now);
    slam.frequency.exponentialRampToValueAtTime(32, now + 0.55);
    slamGain.gain.setValueAtTime(0.42, now);
    slamGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
    slam.connect(slamGain);
    slamGain.connect(ctx.destination);
    slam.start(now);
    slam.stop(now + 0.72);

    const dur = 0.95;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.45));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(ghostType === 'boss' ? 750 : ghostType === 'abnormal' ? 1200 : 1850, now);
    bp.Q.value = 1.8;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.36, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // 2. Dissonant ghost shriek layers tailored to ghostType
    const freqs =
      ghostType === 'boss'
        ? [155, 220, 466, 622]
        : ghostType === 'abnormal'
          ? [290, 435, 780]
          : [580, 860, 1240];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * (idx === 0 ? 0.65 : 1.32), now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(f * 0.45, now + 0.95);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14 / (idx + 1), now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.96);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.98);
    });
  }
}

export const sfx = new HorrorSoundscape();

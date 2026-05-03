class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.frightenedOsc = null;
    this.frightenedGain = null;
    this.wakaPhase = 0;
    this.wakaInterval = null;
    this._sirenRunning = false;
    this._frightenedRunning = false;
    this._eatenRunning = false;
    this._muted = false;
  }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.4;
    this.masterGain.connect(this.ctx.destination);

    // Approximate the Namco WSG chip timbre: odd harmonics with decreasing
    // amplitude (1, 1/3, 1/5, 1/7…) — sounds between triangle and square,
    // characteristic of the original hardware wavetable synthesis.
    const real = new Float32Array(8);
    const imag = new Float32Array([0, 1.0, 0, 0.28, 0, 0.11, 0, 0.04]);
    this._wsgWave = this.ctx.createPeriodicWave(real, imag);
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  pauseAudio() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  _gain(value, dest) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    g.connect(dest || this.masterGain);
    return g;
  }

  _osc(type, freq, dest) {
    const o = this.ctx.createOscillator();
    if (type && typeof type === 'object') {
      o.setPeriodicWave(type); // PeriodicWave (WSG approximation)
    } else {
      o.type = type;
    }
    o.frequency.value = freq;
    o.connect(dest || this.masterGain);
    return o;
  }

  _beep(freq, duration, type = 'square', vol = 0.3, startOffset = 0) {
    const now = this.ctx.currentTime + startOffset;
    const g = this._gain(0);
    g.connect(this.masterGain);
    const o = this._osc(type, freq, g);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    o.start(now);
    o.stop(now + duration + 0.05);
  }

  playIntro() {
    if (!this.ctx) return;
    // Pac-Man intro jingle — WSG-chip timbre, ~140 BPM
    const e = 0.095; // eighth note
    const q = 0.19;  // quarter note
    const h = 0.38;  // half note
    const wave = this._wsgWave || 'triangle';
    const notes = [
      [494,e],[494,e],[494,e],[392,q],
      [494,e],[494,e],[494,e],[523,q],
      [494,e],[523,e],[494,e],[523,e],
      [587,e],[523,e],[494,e],[523,e],
      [587,e],[659,q],
      [698,e],[659,e],[587,e],
      [523,e],[494,e*2],
      [523,e],[587,e],
      [659,q],
      [698,e],[784,e],[880,h],
    ];
    let t = 0;
    for (const [freq, dur] of notes) {
      this._beep(freq, dur * 0.88, wave, 0.21, t);
      t += dur;
    }
  }

  playWakaTick() {
    if (!this.ctx || this._muted) return;
    const now = this.ctx.currentTime;
    // Original Pac-Man waka: two alternating two-note chords
    //   Phase 0 → D4 (294 Hz) + A4 (440 Hz)  — ascending chord
    //   Phase 1 → C#4 (277 Hz) + G#4 (415 Hz) — descending chord
    const [f1, f2] = this.wakaPhase === 0 ? [294, 440] : [277, 415];
    this.wakaPhase = 1 - this.wakaPhase;
    const dur = 0.082;
    const wave = this._wsgWave || 'square';
    [f1, f2].forEach(freq => {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      g.connect(this.masterGain);
      const o = this.ctx.createOscillator();
      if (wave && typeof wave === 'object') { o.setPeriodicWave(wave); }
      else { o.type = wave; }
      o.frequency.value = freq;
      o.connect(g);
      o.start(now);
      o.stop(now + dur + 0.02);
    });
  }

  stopWaka() {
    this._wakaActive = false;
    if (this.wakaInterval) { clearInterval(this.wakaInterval); this.wakaInterval = null; }
  }

  startSiren(level = 1) {
    if (!this.ctx || this._muted || this._sirenRunning) return;
    this._sirenRunning = true;
    // Sawtooth LFO at ~2.3 Hz sweeping ±45 Hz: stepped ascending ramp
    // matches the original hardware's software-driven pitch envelope
    const baseFreq = 192 + Math.min(level - 1, 5) * 11;
    this.sirenGain = this._gain(0.09);
    this.sirenOsc = this._osc('square', baseFreq, this.sirenGain);
    const lfo = this._osc('sawtooth', 2.3, null);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 45;
    lfo.connect(lfoGain);
    lfoGain.connect(this.sirenOsc.frequency);
    lfo.start();
    this.sirenOsc.start();
    this._sirenLFO = lfo;
  }

  stopSiren() {
    if (!this._sirenRunning) return;
    this._sirenRunning = false;
    try { this.sirenOsc.stop(); this._sirenLFO.stop(); } catch(e) {}
    this.sirenOsc = null;
    this._sirenLFO = null;
  }

  startFrightened() {
    if (!this.ctx || this._muted) return;
    this.stopSiren();
    this.stopFrightened();
    this._frightenedRunning = true;
    this.frightenedGain = this._gain(0.12);
    this.frightenedOsc = this._osc('square', 180, this.frightenedGain);
    // Descending LFO
    const lfo = this._osc('sine', 2.5, null);
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = 30;
    lfo.connect(lfoG);
    lfoG.connect(this.frightenedOsc.frequency);
    lfo.start();
    this.frightenedOsc.start();
    this._frightenedLFO = lfo;
  }

  stopFrightened() {
    if (!this._frightenedRunning) return;
    this._frightenedRunning = false;
    try { this.frightenedOsc.stop(); this._frightenedLFO.stop(); } catch(e) {}
    this.frightenedOsc = null;
    this._frightenedLFO = null;
  }

  startEaten() {
    if (!this.ctx || this._muted || this._eatenRunning) return;
    this._eatenRunning = true;
    // Original: rapid sawtooth sweep at high freq — "wee-wee" portamento effect
    // described in technical docs as a high-pitched ascending portamento loop
    this._eatenGain = this._gain(0.11);
    this._eatenOsc = this._osc('square', 540, this._eatenGain);
    const lfo = this._osc('sawtooth', 11, null);
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = 260;
    lfo.connect(lfoG);
    lfoG.connect(this._eatenOsc.frequency);
    lfo.start();
    this._eatenOsc.start();
    this._eatenLFO = lfo;
  }

  stopEaten() {
    if (!this._eatenRunning) return;
    this._eatenRunning = false;
    try { this._eatenOsc.stop(); this._eatenLFO.stop(); } catch(e) {}
    this._eatenOsc = null;
    this._eatenLFO = null;
  }

  playEatGhost() {
    if (!this.ctx) return;
    // Rising burst
    [700, 900, 1100].forEach((f, i) => this._beep(f, 0.06, 'square', 0.3, i * 0.04));
  }

  playDeath() {
    if (!this.ctx) return;
    this.stopWaka(); this.stopSiren(); this.stopFrightened(); this.stopEaten();
    // Descending chromatic glide
    const notes = [494,466,440,415,392,370,349,330,311,294,277,261];
    notes.forEach((f, i) => this._beep(f, 0.09, 'sawtooth', 0.3, i * 0.09));
  }

  playEatFruit() {
    if (!this.ctx) return;
    [523, 659, 784].forEach((f, i) => this._beep(f, 0.12, 'sine', 0.25, i * 0.07));
  }

  playExtraLife() {
    if (!this.ctx) return;
    [523, 659, 784, 1046].forEach((f, i) => this._beep(f, 0.15, 'square', 0.25, i * 0.1));
  }

  playReady() {
    if (!this.ctx) return;
    // Short "ready" fanfare
    [[494,0.1],[587,0.1],[698,0.1],[784,0.2]].forEach(([f,d], i, a) => {
      const off = a.slice(0,i).reduce((s,[,d])=>s+d,0);
      this._beep(f, d*0.85, 'square', 0.22, off);
    });
  }
}

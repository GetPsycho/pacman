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
    this._muted = false;
  }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.4;
    this.masterGain.connect(this.ctx.destination);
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
    o.type = type;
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
    // Faithful Pac-Man intro jingle (Namco 1980)
    const notes = [
      [494, 0.12], [494, 0.12], [494, 0.12],
      [392, 0.36],
      [494, 0.12], [494, 0.12], [494, 0.12],
      [523, 0.36],
      [494, 0.12], [523, 0.12], [494, 0.12], [523, 0.12],
      [587, 0.12], [523, 0.12], [494, 0.12], [523, 0.12],
      [587, 0.12], [659, 0.36],
      [698, 0.12], [659, 0.12], [587, 0.12],
      [523, 0.12], [494, 0.24],
      [523, 0.12], [587, 0.12],
      [659, 0.36],
      [698, 0.12], [784, 0.12], [880, 0.36],
    ];
    let t = 0;
    for (const [freq, dur] of notes) {
      this._beep(freq, dur * 0.9, 'square', 0.25, t);
      t += dur;
    }
  }

  startWaka() {
    if (!this.ctx || this._muted) return;
    this.stopWaka();
    const play = () => {
      if (!this._wakaActive) return;
      const freq = this.wakaPhase === 0 ? 440 : 349;
      this.wakaPhase = 1 - this.wakaPhase;
      this._beep(freq, 0.07, 'square', 0.2);
    };
    this._wakaActive = true;
    this.wakaInterval = setInterval(play, 100);
  }

  stopWaka() {
    this._wakaActive = false;
    if (this.wakaInterval) { clearInterval(this.wakaInterval); this.wakaInterval = null; }
  }

  startSiren(level = 1) {
    if (!this.ctx || this._muted || this._sirenRunning) return;
    this._sirenRunning = true;
    const baseFreq = 220 + Math.min(level - 1, 5) * 20;
    this.sirenGain = this._gain(0.15);
    this.sirenOsc = this._osc('sawtooth', baseFreq, this.sirenGain);
    // LFO for wobble
    const lfo = this._osc('sine', 4, null);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 15;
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

  playEatGhost() {
    if (!this.ctx) return;
    // Rising burst
    [700, 900, 1100].forEach((f, i) => this._beep(f, 0.06, 'square', 0.3, i * 0.04));
  }

  playDeath() {
    if (!this.ctx) return;
    this.stopWaka(); this.stopSiren(); this.stopFrightened();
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

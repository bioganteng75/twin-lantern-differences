// audio.js — every sound in Twin Lanterns is synthesised with WebAudio:
// no audio files, no network. A soft pentatonic chime rises with the
// player's combo, mistakes buzz low, and finishing a level plays a small
// lantern-festival jingle. The context is created lazily on the first
// user gesture, as browsers require.

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  /** Create/resume the context. Safe to call on every gesture. */
  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  /** One enveloped oscillator note with a gentle harmonic. */
  tone(freq, { type = 'sine', dur = 0.35, gain = 0.22, delay = 0, slide = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);

    const shimmer = this.ctx.createOscillator();
    const shimmerEnv = this.ctx.createGain();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(freq * 2, t0);
    shimmerEnv.gain.setValueAtTime(0, t0);
    shimmerEnv.gain.linearRampToValueAtTime(gain * 0.25, t0 + 0.01);
    shimmerEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.6);
    shimmer.connect(shimmerEnv).connect(this.master);
    shimmer.start(t0);
    shimmer.stop(t0 + dur);
  }

  /** UI tap. */
  click() {
    this.tone(740, { type: 'triangle', dur: 0.09, gain: 0.12 });
  }

  /** A difference found: two notes, climbing the scale with the combo. */
  found(combo = 1) {
    const step = Math.min(combo - 1, PENTATONIC.length - 2);
    this.tone(PENTATONIC[step], { dur: 0.4, gain: 0.24 });
    this.tone(PENTATONIC[step + 1], { dur: 0.5, gain: 0.2, delay: 0.09 });
  }

  /** A wrong click: a soft, low, slightly sour buzz. */
  wrong() {
    this.tone(164.81, { type: 'sawtooth', dur: 0.22, gain: 0.07, slide: 130.81 });
    this.tone(110, { type: 'triangle', dur: 0.25, gain: 0.12 });
  }

  /** Hint used: a questioning little arpeggio. */
  hint() {
    [659.25, 783.99, 987.77].forEach((freq, i) => {
      this.tone(freq, { type: 'triangle', dur: 0.3, gain: 0.14, delay: i * 0.08 });
    });
  }

  /** The last ten seconds: a quiet tick. */
  tick() {
    this.tone(1174.66, { type: 'square', dur: 0.05, gain: 0.045 });
  }

  /** Time ran out. */
  timeUp() {
    [392, 329.63, 261.63].forEach((freq, i) => {
      this.tone(freq, { type: 'triangle', dur: 0.45, gain: 0.18, delay: i * 0.16 });
    });
  }

  /** Level complete jingle. */
  complete() {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((freq, i) => {
      this.tone(freq, { dur: 0.55, gain: 0.2, delay: i * 0.11 });
    });
    this.tone(261.63, { type: 'triangle', dur: 1.1, gain: 0.12, delay: 0.1 });
  }

  /** Whole campaign finished: the jingle, with a coda. */
  campaign() {
    this.complete();
    [1318.51, 1567.98, 2093].forEach((freq, i) => {
      this.tone(freq, { dur: 0.7, gain: 0.16, delay: 0.75 + i * 0.14 });
    });
  }
}

window.TLAudio = { SoundBank };

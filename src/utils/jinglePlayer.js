/**
 * Gentle, low-volume Web Audio "Jingle Bells" music-box player.
 * Attempts autoplay on load and seamlessly unlocks on the first user gesture
 * if the browser suspends AudioContext before interaction.
 */

const NOTE_FREQ = {
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
};

// Classic Jingle Bells chorus: [note, beats] (1 beat ≈ 0.36s, cozy music-box tempo)
const JINGLE_BELLS_MELODY = [
  // Jingle bells, jingle bells, jingle all the way
  ["E5", 1], ["E5", 1], ["E5", 2],
  ["E5", 1], ["E5", 1], ["E5", 2],
  ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
  // Oh what fun it is to ride in a one-horse open sleigh
  ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5],
  ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
  ["E5", 1], ["D5", 1], ["D5", 1], ["E5", 1], ["D5", 2], ["G5", 2],
  // Jingle bells, jingle bells, jingle all the way
  ["E5", 1], ["E5", 1], ["E5", 2],
  ["E5", 1], ["E5", 1], ["E5", 2],
  ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
  // Oh what fun it is to ride in a one-horse open sleigh!
  ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5],
  ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
  ["G5", 1], ["G5", 1], ["F5", 1], ["D5", 1], ["C5", 4],
  // Gentle rest before looping
  [null, 4],
];

const BEAT_SEC = 0.35;
const MASTER_VOLUME = 0.0416; // +30% volume from 0.032 (cozy low background volume)

class JingleMusicPlayer {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.isPlaying = false;
    this.stepIndex = 0;
    this.timer = null;
    this.listeners = new Set();
    this._unlockBound = false;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.listeners.forEach((fn) => fn(this.getState()));
  }

  getState() {
    return {
      isPlaying: this.isPlaying && !this.muted,
      muted: this.muted,
    };
  }

  ensureContext() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : MASTER_VOLUME;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  playNote(freq, durationSec) {
    if (!this.ctx || !this.masterGain || this.muted || !freq) return;
    const now = this.ctx.currentTime;

    // Warm music-box fundamental (sine) + delicate bell shimmer (triangle 2x harmonic)
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const noteGain = this.ctx.createGain();
    const shimmerGain = this.ctx.createGain();

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2, now);

    shimmerGain.gain.setValueAtTime(0.18, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(1.0, now + 0.018);
    noteGain.gain.exponentialRampToValueAtTime(0.001, now + Math.max(durationSec * 1.15, 0.28));

    osc1.connect(noteGain);
    osc2.connect(shimmerGain);
    shimmerGain.connect(noteGain);
    noteGain.connect(this.masterGain);

    const stopAt = now + Math.max(durationSec * 1.2, 0.32);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  scheduleNext() {
    if (!this.isPlaying || this.muted) return;
    if (!this.ctx || this.ctx.state !== "running") return;

    const [noteName, beats] = JINGLE_BELLS_MELODY[this.stepIndex];
    const durationSec = beats * BEAT_SEC;

    if (noteName && NOTE_FREQ[noteName]) {
      this.playNote(NOTE_FREQ[noteName], durationSec);
    }

    this.stepIndex = (this.stepIndex + 1) % JINGLE_BELLS_MELODY.length;
    this.timer = setTimeout(() => this.scheduleNext(), durationSec * 1000);
  }

  async start() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        // Browser requires a user gesture before resuming audio
      }
    }

    if (ctx.state !== "running") {
      this.bindGestureUnlock();
      return;
    }

    if (this.isPlaying) return;
    this.isPlaying = true;
    this.masterGain.gain.setValueAtTime(MASTER_VOLUME, ctx.currentTime);
    this.emit();
    this.scheduleNext();
  }

  pause() {
    clearTimeout(this.timer);
    this.timer = null;
    this.isPlaying = false;
    this.emit();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.pause();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      }
    } else {
      this.start();
    }
    this.emit();
    return this.getState();
  }

  bindGestureUnlock() {
    if (this._unlockBound || typeof window === "undefined") return;
    this._unlockBound = true;
    const unlock = () => {
      this._unlockBound = false;
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
      if (!this.muted) {
        this.start();
      }
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
  }

  initAutoplay() {
    this.bindGestureUnlock();
    this.start();
  }
}

export const jinglePlayer = new JingleMusicPlayer();

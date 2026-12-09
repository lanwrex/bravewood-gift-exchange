/**
 * Gentle, low-volume Web Audio Christmas music-box playlist player.
 * Cycles automatically through:
 *   1. Jingle Bells
 *   2. We Wish You a Merry Christmas
 *   3. Deck the Halls
 *   4. O Christmas Tree (O Tannenbaum)
 *
 * Attempts autoplay on load and seamlessly unlocks on the first user gesture
 * if the browser suspends AudioContext before interaction.
 */

const NOTE_FREQ = {
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
};

export const CHRISTMAS_PLAYLIST = [
  {
    id: "jingle-bells",
    title: "Jingle Bells",
    beatSec: 0.34,
    notes: [
      ["E5", 1], ["E5", 1], ["E5", 2],
      ["E5", 1], ["E5", 1], ["E5", 2],
      ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
      ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5],
      ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
      ["E5", 1], ["D5", 1], ["D5", 1], ["E5", 1], ["D5", 2], ["G5", 2],
      ["E5", 1], ["E5", 1], ["E5", 2],
      ["E5", 1], ["E5", 1], ["E5", 2],
      ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
      ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5],
      ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
      ["G5", 1], ["G5", 1], ["F5", 1], ["D5", 1], ["C5", 4],
      [null, 4],
    ],
  },
  {
    id: "we-wish-you",
    title: "We Wish You a Merry Christmas",
    beatSec: 0.34,
    notes: [
      ["G4", 1],
      ["C5", 1], ["C5", 0.5], ["D5", 0.5], ["C5", 0.5], ["B4", 0.5],
      ["A4", 1], ["A4", 1], ["A4", 1],
      ["D5", 1], ["D5", 0.5], ["E5", 0.5], ["D5", 0.5], ["C5", 0.5],
      ["B4", 1], ["G4", 1], ["G4", 1],
      ["E5", 1], ["E5", 0.5], ["F5", 0.5], ["E5", 0.5], ["D5", 0.5],
      ["C5", 1], ["A4", 1], ["G4", 0.5], ["G4", 0.5],
      ["A4", 1], ["D5", 1], ["B4", 1],
      ["C5", 2], ["G4", 1],
      ["C5", 1], ["C5", 1], ["C5", 1],
      ["B4", 2], ["B4", 1],
      ["C5", 1], ["B4", 1], ["A4", 1],
      ["G4", 2], ["D5", 1],
      ["E5", 1], ["D5", 1], ["C5", 1],
      ["G5", 1], ["G4", 1], ["G4", 0.5], ["G4", 0.5],
      ["A4", 1], ["D5", 1], ["B4", 1],
      ["C5", 3],
      [null, 4],
    ],
  },
  {
    id: "deck-the-halls",
    title: "Deck the Halls",
    beatSec: 0.3,
    notes: [
      ["G5", 1.5], ["F5", 0.5], ["E5", 1], ["D5", 1],
      ["C5", 1], ["D5", 1], ["E5", 1], ["C5", 1],
      ["D5", 0.5], ["E5", 0.5], ["F5", 0.5], ["D5", 0.5], ["E5", 1.5], ["D5", 0.5],
      ["C5", 1], ["B4", 1], ["C5", 2],
      ["G5", 1.5], ["F5", 0.5], ["E5", 1], ["D5", 1],
      ["C5", 1], ["D5", 1], ["E5", 1], ["C5", 1],
      ["D5", 0.5], ["E5", 0.5], ["F5", 0.5], ["D5", 0.5], ["E5", 1.5], ["D5", 0.5],
      ["C5", 1], ["B4", 1], ["C5", 2],
      ["D5", 1.5], ["E5", 0.5], ["F5", 1], ["D5", 1],
      ["E5", 1.5], ["F5", 0.5], ["G5", 1], ["D5", 1],
      ["E5", 0.5], ["F5", 0.5], ["G5", 1], ["A5", 0.5], ["B5", 0.5], ["C6", 1],
      ["B5", 1], ["A5", 1], ["G5", 2],
      ["G5", 1.5], ["F5", 0.5], ["E5", 1], ["D5", 1],
      ["C5", 1], ["D5", 1], ["E5", 1], ["C5", 1],
      ["A5", 0.5], ["A5", 0.5], ["A5", 0.5], ["A5", 0.5], ["G5", 1.5], ["F5", 0.5],
      ["E5", 1], ["D5", 1], ["C5", 2],
      [null, 4],
    ],
  },
  {
    id: "o-christmas-tree",
    title: "O Christmas Tree",
    beatSec: 0.38,
    notes: [
      ["G4", 1],
      ["C5", 0.75], ["C5", 0.25], ["C5", 1], ["D5", 1],
      ["E5", 0.75], ["E5", 0.25], ["E5", 1.5], ["E5", 0.5],
      ["D5", 0.5], ["E5", 0.5], ["F5", 1], ["B4", 1],
      ["D5", 1], ["C5", 1], ["G4", 1],
      ["C5", 0.75], ["C5", 0.25], ["C5", 1], ["D5", 1],
      ["E5", 0.75], ["E5", 0.25], ["E5", 1.5], ["E5", 0.5],
      ["D5", 0.5], ["E5", 0.5], ["F5", 1], ["B4", 1],
      ["D5", 1], ["C5", 2],
      ["G5", 0.5], ["G5", 0.5],
      ["E5", 1], ["A5", 1], ["G5", 0.5], ["G5", 0.5],
      ["F5", 1], ["F5", 1], ["F5", 0.5], ["F5", 0.5],
      ["D5", 1], ["G5", 1], ["F5", 0.5], ["F5", 0.5],
      ["E5", 1], ["E5", 1], ["G4", 1],
      ["C5", 0.75], ["C5", 0.25], ["C5", 1], ["D5", 1],
      ["E5", 0.75], ["E5", 0.25], ["E5", 1.5], ["E5", 0.5],
      ["D5", 0.5], ["E5", 0.5], ["F5", 1], ["B4", 1],
      ["D5", 1], ["C5", 3],
      [null, 4],
    ],
  },
];

const MASTER_VOLUME = 0.0666; // +60% volume from 0.0416
const SONG_DURATION_SEC = 60; // Play each song for 1 minute before advancing
const SONG_TRANSITION_GAP_MS = 1000;

class JingleMusicPlayer {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.isPlaying = false;
    this.songIndex = 0;
    this.stepIndex = 0;
    this.songElapsedSec = 0;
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

  getCurrentSong() {
    return CHRISTMAS_PLAYLIST[this.songIndex] || CHRISTMAS_PLAYLIST[0];
  }

  getState() {
    return {
      isPlaying: this.isPlaying && !this.muted,
      muted: this.muted,
      songTitle: this.getCurrentSong().title,
      songIndex: this.songIndex,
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

    const song = this.getCurrentSong();
    const [noteName, beats] = song.notes[this.stepIndex];
    const durationSec = beats * song.beatSec;

    if (noteName && NOTE_FREQ[noteName]) {
      this.playNote(NOTE_FREQ[noteName], durationSec);
    }

    this.songElapsedSec += durationSec;
    this.stepIndex += 1;

    if (this.songElapsedSec >= SONG_DURATION_SEC) {
      this.songElapsedSec = 0;
      this.stepIndex = 0;
      this.songIndex = (this.songIndex + 1) % CHRISTMAS_PLAYLIST.length;
      this.emit();
      const gapMs = durationSec * 1000 + (noteName ? SONG_TRANSITION_GAP_MS : 0);
      this.timer = setTimeout(() => this.scheduleNext(), gapMs);
      return;
    }

    if (this.stepIndex >= song.notes.length) {
      // Loop current song until its 1-minute duration completes
      this.stepIndex = 0;
    }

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

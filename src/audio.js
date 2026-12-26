(function (SA) {
  'use strict';

  const STORAGE_KEY = 'shadowAttack_muted';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      try {
        this.muted = localStorage.getItem(STORAGE_KEY) === 'true';
      } catch (_) {
        this.muted = false;
      }
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }

    isMuted() {
      return this.muted;
    }

    toggleMute() {
      this.muted = !this.muted;
      try {
        localStorage.setItem(STORAGE_KEY, String(this.muted));
      } catch (_) {
        // Ignore storage errors
      }
      return this.muted;
    }

    _tone(freqStart, freqEnd, duration, type = 'sine', volume = 0.14, delay = 0) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playShadowAttack(nodeCount = 6, isEclipse = false) {
      this.init();
      const pitchBoost = Math.min(180, nodeCount * 8);
      if (isEclipse) {
        this._tone(180, 620, 0.24, 'sawtooth', 0.14);
        this._tone(320, 90, 0.34, 'triangle', 0.18, 0.04);
        this._tone(520, 780, 0.28, 'sine', 0.12, 0.06);
      } else {
        this._tone(240 + pitchBoost, 110, 0.16, 'sawtooth', 0.11);
        this._tone(420 + pitchBoost, 220, 0.12, 'triangle', 0.09, 0.02);
      }
    }

    playDash() {
      this.init();
      this._tone(360, 140, 0.14, 'sine', 0.1);
      this._tone(520, 260, 0.1, 'triangle', 0.07);
    }

    playHit(killed = false) {
      this.init();
      this._tone(killed ? 280 : 210, 85, killed ? 0.16 : 0.09, 'square', killed ? 0.11 : 0.07);
      if (killed) {
        this._tone(480, 720, 0.14, 'sine', 0.09, 0.03);
      }
    }

    playSwitch() {
      this.init();
      this._tone(440, 660, 0.15, 'sine', 0.12);
      this._tone(660, 880, 0.2, 'triangle', 0.11, 0.08);
    }

    playPickup() {
      this.init();
      this._tone(540, 810, 0.12, 'sine', 0.1);
      this._tone(810, 1080, 0.14, 'sine', 0.08, 0.05);
    }

    playPlayerHurt() {
      this.init();
      this._tone(160, 55, 0.25, 'sawtooth', 0.18);
      this._tone(110, 45, 0.28, 'square', 0.12, 0.02);
    }

    playNoShadow() {
      this.init();
      this._tone(150, 110, 0.1, 'triangle', 0.07);
    }

    playEclipseReady() {
      this.init();
      this._tone(587.33, 880, 0.16, 'sine', 0.08);
      this._tone(880, 1174.66, 0.14, 'triangle', 0.05, 0.04);
    }

    playBossPhase() {
      this.init();
      this._tone(140, 420, 0.32, 'sawtooth', 0.14);
      this._tone(280, 110, 0.38, 'triangle', 0.16, 0.08);
    }

    playClick() {
      this.init();
      this._tone(520, 680, 0.045, 'sine', 0.04);
    }

    playCombo(combo = 2) {
      this.init();
      const base = 340 + Math.min(8, combo) * 45;
      this._tone(base, base * 1.18, 0.08, 'sine', 0.06);
    }

    playWin() {
      this.init();
      this._tone(392, 392, 0.14, 'triangle', 0.12, 0);
      this._tone(493.88, 493.88, 0.14, 'triangle', 0.12, 0.11);
      this._tone(587.33, 587.33, 0.16, 'triangle', 0.13, 0.22);
      this._tone(783.99, 783.99, 0.36, 'sine', 0.15, 0.34);
    }

    playGameOver() {
      this.init();
      this._tone(300, 220, 0.22, 'sawtooth', 0.11, 0);
      this._tone(220, 150, 0.24, 'sawtooth', 0.11, 0.18);
      this._tone(150, 75, 0.42, 'triangle', 0.13, 0.36);
    }
  }

  SA.audio = new SoundEngine();
})(window.SA = window.SA || {});

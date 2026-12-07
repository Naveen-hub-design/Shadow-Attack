(function (SA) {
  'use strict';

  class HudManager {
    constructor() {
      this.overlay = document.getElementById('hud-overlay');
      this.healthEl = document.getElementById('hud-health');
      this.scoreEl = document.getElementById('hud-score');
      this.comboEl = document.getElementById('hud-combo');
      this.objectiveEl = document.getElementById('hud-objective');
      this.levelNameEl = document.getElementById('hud-level-name');
      this.timerEl = document.getElementById('hud-timer');
      this.waveEl = document.getElementById('hud-wave');
      this.energyTextEl = document.getElementById('hud-energy-text');
      this.energyFillEl = document.getElementById('hud-energy-fill');
      this.bannerEl = document.getElementById('hud-banner');
      this.bannerBadgeEl = document.getElementById('hud-banner-badge');
      this.bannerTextEl = document.getElementById('hud-banner-text');
      this.bossBarEl = document.getElementById('hud-boss-bar');
      this.bossNameEl = document.getElementById('hud-boss-name');
      this.bossPhaseEl = document.getElementById('hud-boss-phase');
      this.bossFillEl = document.getElementById('hud-boss-fill');
      this.muteBtn = document.getElementById('btn-hud-mute');

      this._cache = {};
    }

    show() {
      this.overlay.classList.remove('hidden');
      this._cache = {};
    }

    hide() {
      this.overlay.classList.add('hidden');
    }

    formatTime(seconds) {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      const tenths = Math.floor((seconds * 10) % 10);
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
    }

    syncMuteIcon(isMuted) {
      this.muteBtn.textContent = isMuted ? '🔇' : '🔊';
    }

    update(state) {
      const { player, shadow, level, score, combo, elapsedTime } = state;

      // Health pips
      const hpKey = `${player.hp}/${player.maxHp}`;
      if (this._cache.hpKey !== hpKey) {
        this._cache.hpKey = hpKey;
        this.healthEl.innerHTML = '';
        for (let i = 0; i < player.maxHp; i++) {
          const pip = document.createElement('span');
          pip.className = 'health-pip' + (i < player.hp ? ' active' : '');
          this.healthEl.appendChild(pip);
        }
      }

      // Score
      if (this._cache.score !== score) {
        this._cache.score = score;
        this.scoreEl.textContent = score.toLocaleString();
      }

      // Combo
      if (this._cache.combo !== combo) {
        const increased = combo > (this._cache.combo || 1);
        this._cache.combo = combo;
        if (combo > 1) {
          this.comboEl.textContent = `x${combo}`;
          this.comboEl.classList.remove('hidden');
          if (increased) {
            this.comboEl.classList.add('pop');
            setTimeout(() => this.comboEl.classList.remove('pop'), 150);
          }
        } else {
          this.comboEl.classList.add('hidden');
        }
      }

      // Objective, Level, Wave
      if (this._cache.obj !== level.objectiveText) {
        this._cache.obj = level.objectiveText;
        this.objectiveEl.textContent = level.objectiveText;
      }

      const lvlTitle = `LEVEL ${level.levelId} • ${level.config.name.toUpperCase()}`;
      if (this._cache.lvlTitle !== lvlTitle) {
        this._cache.lvlTitle = lvlTitle;
        this.levelNameEl.textContent = lvlTitle;
      }

      if (this._cache.wave !== level.waveLabel) {
        this._cache.wave = level.waveLabel;
        this.waveEl.textContent = level.waveLabel;
      }

      // Timer
      const timeStr = this.formatTime(elapsedTime);
      if (this._cache.timeStr !== timeStr) {
        this._cache.timeStr = timeStr;
        this.timerEl.textContent = timeStr;
      }

      // Shadow Resource
      if (!shadow.resourceLimited) {
        if (this._cache.energyMode !== 'inf') {
          this._cache.energyMode = 'inf';
          this.energyTextEl.textContent = '∞ AWAKENED';
          this.energyFillEl.style.width = '100%';
          this.energyFillEl.classList.remove('low');
          this.energyTextEl.classList.remove('txt-danger');
        }
      } else {
        this._cache.energyMode = 'lim';
        const rounded = Math.round(shadow.energy);
        const pct = Math.max(0, Math.min(100, (shadow.energy / shadow.maxEnergy) * 100));
        if (this._cache.energyVal !== rounded) {
          this._cache.energyVal = rounded;
          const isLow = pct <= 25;
          this.energyTextEl.textContent = isLow
            ? `${rounded} / ${shadow.maxEnergy} • LOW`
            : `${rounded} / ${shadow.maxEnergy}`;
          this.energyFillEl.style.width = `${pct.toFixed(1)}%`;
          this.energyFillEl.classList.toggle('low', isLow);
          this.energyTextEl.classList.toggle('txt-danger', isLow);
        }
      }

      // Contextual banner
      if (level.bannerText) {
        this.bannerEl.classList.remove('hidden');
        if (this._cache.banner !== level.bannerText) {
          this._cache.banner = level.bannerText;
          this.bannerBadgeEl.textContent = level.bannerBadge || 'INFO';
          this.bannerTextEl.textContent = level.bannerText;
        }
      } else {
        this.bannerEl.classList.add('hidden');
      }

      // Boss Health Bar (for Shadow Lord & Sentinel bosses)
      const boss = (state.enemies || []).find(
        (e) => e.alive && (e.type === 'shadow_lord' || e.type === 'sentinel')
      );
      if (boss) {
        this.bossBarEl.classList.remove('hidden');
        const bossPct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
        const phaseLabel = boss.type === 'shadow_lord'
          ? `PHASE ${boss.bossPhase === 1 ? 'I' : boss.bossPhase === 2 ? 'II' : 'III'}${boss.invulnerable ? ' • SHIELDED' : ''}`
          : (boss.invulnerable ? 'SHIELDED' : 'EXPOSED');
        const bossKey = `${boss.name}|${Math.round(boss.hp)}|${phaseLabel}`;
        if (this._cache.bossKey !== bossKey) {
          this._cache.bossKey = bossKey;
          this.bossNameEl.textContent = boss.name.toUpperCase();
          this.bossPhaseEl.textContent = phaseLabel;
          this.bossFillEl.style.width = `${bossPct.toFixed(1)}%`;
          this.bossFillEl.classList.toggle('shielded', Boolean(boss.invulnerable));
        }
      } else if (this._cache.bossKey !== null) {
        this._cache.bossKey = null;
        this.bossBarEl.classList.add('hidden');
      }
    }
  }

  SA.HudManager = HudManager;
})(window.SA = window.SA || {});

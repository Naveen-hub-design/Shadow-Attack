(function (SA) {
  'use strict';

  const PROGRESS_KEY = 'shadowAttack_progress_v1';

  class UIManager {
    constructor(game) {
      this.game = game;
      this.returnToPauseFromInstructions = false;

      this.screens = {
        menu: document.getElementById('screen-menu'),
        levels: document.getElementById('screen-levels'),
        instructions: document.getElementById('screen-instructions'),
        pause: document.getElementById('screen-pause'),
        win: document.getElementById('screen-win'),
        gameover: document.getElementById('screen-gameover')
      };

      this.curtain = document.getElementById('transition-curtain');
      this.levelCardsEl = document.getElementById('level-cards');
      this.menuMuteLabel = document.getElementById('menu-mute-label');

      this.progress = this._loadProgress();
      this._bindButtons();
      this.syncMuteUI();
    }

    _loadProgress() {
      const defaults = {
        levels: {
          1: { completed: false, bestScore: 0, bestTime: null },
          2: { completed: false, bestScore: 0, bestTime: null }
        }
      };
      try {
        const raw = localStorage.getItem(PROGRESS_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.levels) {
          return {
            levels: {
              1: { ...defaults.levels[1], ...(parsed.levels[1] || {}) },
              2: { ...defaults.levels[2], ...(parsed.levels[2] || {}) }
            }
          };
        }
      } catch (_) {
        // Ignore storage errors and use defaults
      }
      return defaults;
    }

    _saveProgress() {
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.progress));
      } catch (_) {
        // Ignore storage errors
      }
    }

    recordLevelWin(levelId, score, elapsedTime) {
      const entry = this.progress.levels[levelId] || { completed: false, bestScore: 0, bestTime: null };
      let isNewBest = false;

      if (score > entry.bestScore) {
        entry.bestScore = score;
        isNewBest = true;
      }
      if (entry.bestTime === null || elapsedTime < entry.bestTime) {
        entry.bestTime = elapsedTime;
        isNewBest = true;
      }
      entry.completed = true;
      this.progress.levels[levelId] = entry;
      this._saveProgress();
      return isNewBest;
    }

    resetProgress() {
      this.progress = {
        levels: {
          1: { completed: false, bestScore: 0, bestTime: null },
          2: { completed: false, bestScore: 0, bestTime: null }
        }
      };
      this._saveProgress();
      this.renderLevelCards();
    }

    _bindButtons() {
      // Main Menu
      document.getElementById('btn-play').addEventListener('click', () => {
        SA.audio.init();
        this.transitionTo(() => this.game.startLevel(1));
      });

      document.getElementById('btn-levels').addEventListener('click', () => {
        SA.audio.init();
        this.renderLevelCards();
        this.showScreen('levels');
      });

      document.getElementById('btn-instructions').addEventListener('click', () => {
        SA.audio.init();
        this.returnToPauseFromInstructions = false;
        document.getElementById('btn-instructions-play').textContent = 'START LEVEL 1';
        this.showScreen('instructions');
      });

      document.getElementById('btn-menu-mute').addEventListener('click', () => {
        SA.audio.toggleMute();
        this.syncMuteUI();
      });

      document.getElementById('btn-reset-save').addEventListener('click', () => {
        this.resetProgress();
        const btn = document.getElementById('btn-reset-save');
        btn.textContent = 'Progress Cleared!';
        setTimeout(() => {
          btn.textContent = 'Reset Progress';
        }, 1400);
      });

      // Level Select
      document.getElementById('btn-levels-back').addEventListener('click', () => {
        this.showScreen('menu');
      });

      // Instructions
      document.getElementById('btn-instructions-back').addEventListener('click', () => {
        if (this.returnToPauseFromInstructions) {
          this.showScreen('pause');
        } else {
          this.showScreen('menu');
        }
      });

      document.getElementById('btn-instructions-play').addEventListener('click', () => {
        SA.audio.init();
        if (this.returnToPauseFromInstructions) {
          this.game.resume();
        } else {
          this.transitionTo(() => this.game.startLevel(1));
        }
      });

      // HUD Controls
      document.getElementById('btn-hud-mute').addEventListener('click', () => {
        SA.audio.toggleMute();
        this.syncMuteUI();
      });

      document.getElementById('btn-hud-restart').addEventListener('click', () => {
        this.transitionTo(() => this.game.restartLevel());
      });

      document.getElementById('btn-hud-pause').addEventListener('click', () => {
        this.game.togglePause();
      });

      // Pause Screen
      document.getElementById('btn-resume').addEventListener('click', () => {
        this.game.resume();
      });

      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        this.transitionTo(() => this.game.restartLevel());
      });

      document.getElementById('btn-pause-instructions').addEventListener('click', () => {
        this.returnToPauseFromInstructions = true;
        document.getElementById('btn-instructions-play').textContent = 'RESUME GAME';
        this.showScreen('instructions');
      });

      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        this.transitionTo(() => this.game.returnToMenu());
      });

      // Win Screen
      document.getElementById('btn-win-next').addEventListener('click', () => {
        const nextId = this.game.currentLevelId === 1 ? 2 : 1;
        this.transitionTo(() => this.game.startLevel(nextId));
      });

      document.getElementById('btn-win-replay').addEventListener('click', () => {
        this.transitionTo(() => this.game.restartLevel());
      });

      document.getElementById('btn-win-menu').addEventListener('click', () => {
        this.transitionTo(() => this.game.returnToMenu());
      });

      // Game Over Screen
      document.getElementById('btn-gameover-retry').addEventListener('click', () => {
        this.transitionTo(() => this.game.restartLevel());
      });

      document.getElementById('btn-gameover-levels').addEventListener('click', () => {
        this.game.returnToMenu(false);
        this.renderLevelCards();
        this.showScreen('levels');
      });

      document.getElementById('btn-gameover-menu').addEventListener('click', () => {
        this.transitionTo(() => this.game.returnToMenu());
      });
    }

    syncMuteUI() {
      const muted = SA.audio.isMuted();
      this.menuMuteLabel.textContent = muted ? 'OFF' : 'ON';
      this.game.hud.syncMuteIcon(muted);
    }

    transitionTo(callback) {
      this.curtain.classList.add('active');
      setTimeout(() => {
        callback();
        setTimeout(() => {
          this.curtain.classList.remove('active');
        }, 60);
      }, 210);
    }

    hideAllScreens() {
      for (const key of Object.keys(this.screens)) {
        this.screens[key].classList.add('hidden');
        this.screens[key].classList.remove('active');
      }
    }

    showScreen(name) {
      this.hideAllScreens();
      if (name && this.screens[name]) {
        this.screens[name].classList.remove('hidden');
        this.screens[name].classList.add('active');
      }
    }

    renderLevelCards() {
      this.levelCardsEl.innerHTML = '';
      for (const meta of SA.LEVEL_METADATA) {
        const stats = this.progress.levels[meta.id] || { completed: false, bestScore: 0, bestTime: null };
        const card = document.createElement('div');
        card.className = 'level-card';

        const bestTimeStr = stats.bestTime !== null ? this.game.hud.formatTime(stats.bestTime) : '--:--.-';
        const statusText = stats.completed ? '★ CLEARED' : meta.difficulty.toUpperCase();
        const statusClass = stats.completed ? 'level-status cleared' : 'level-status';

        card.innerHTML = `
          <div>
            <div class="level-card-top">
              <span class="level-num">LEVEL ${meta.id}</span>
              <span class="${statusClass}">${statusText}</span>
            </div>
            <h3>${meta.name}</h3>
            <p>${meta.description}</p>
          </div>
          <div>
            <div class="level-meta">
              <span>BEST: ${stats.bestScore.toLocaleString()}</span>
              <span>TIME: ${bestTimeStr}</span>
            </div>
            <button class="btn btn-primary btn-sm" style="width: 100%; margin-top: 10px;" data-level-id="${meta.id}">
              PLAY LEVEL ${meta.id}
            </button>
          </div>
        `;

        card.querySelector('button').addEventListener('click', () => {
          SA.audio.init();
          this.transitionTo(() => this.game.startLevel(meta.id));
        });

        this.levelCardsEl.appendChild(card);
      }
    }

    showWinScreen({ levelId, score, timeBonus = 0, hpBonus = 0, elapsedTime, maxCombo, eclipseHits, isNewBest }) {
      const meta = SA.LEVEL_METADATA.find((m) => m.id === levelId);
      document.getElementById('win-title').textContent = meta ? meta.name.toUpperCase() : 'VICTORY';
      const baseMsg = levelId === 1
        ? 'You mastered the Shadow Trail.'
        : 'You conquered the Shadow Sentinel!';
      document.getElementById('win-subtitle').textContent =
        `${baseMsg} (Time Bonus +${timeBonus}, Health Bonus +${hpBonus})`;

      document.getElementById('win-score').textContent = score.toLocaleString();
      document.getElementById('win-time').textContent = this.game.hud.formatTime(elapsedTime);
      document.getElementById('win-combo').textContent = `x${maxCombo}`;
      document.getElementById('win-eclipse').textContent = String(eclipseHits);

      const bestBadge = document.getElementById('win-best-badge');
      bestBadge.classList.toggle('hidden', !isNewBest);

      const nextBtn = document.getElementById('btn-win-next');
      if (levelId === 1) {
        nextBtn.textContent = 'NEXT LEVEL: SHADOW CONTROL →';
        nextBtn.classList.remove('hidden');
      } else {
        nextBtn.classList.add('hidden');
      }

      this.showScreen('win');
    }

    showGameOverScreen({ reason, score, elapsedTime }) {
      document.getElementById('gameover-reason').textContent = reason;
      document.getElementById('gameover-score').textContent = score.toLocaleString();
      document.getElementById('gameover-time').textContent = this.game.hud.formatTime(elapsedTime);
      this.showScreen('gameover');
    }
  }

  SA.UIManager = UIManager;
})(window.SA = window.SA || {});

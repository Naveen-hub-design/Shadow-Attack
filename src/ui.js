(function (SA) {
  'use strict';

  const PROGRESS_KEY = 'shadowAttack_progress_v2';
  const LEGACY_PROGRESS_KEY = 'shadowAttack_progress_v1';
  const TOTAL_LEVELS = 5;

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

    _createDefaultProgress() {
      const levels = {};
      for (let id = 1; id <= TOTAL_LEVELS; id++) {
        levels[id] = {
          unlocked: id === 1,
          completed: false,
          bestScore: 0,
          bestTime: null
        };
      }
      return { version: 2, levels };
    }

    _sanitizeProgress(rawLevels) {
      const result = this._createDefaultProgress();
      if (!rawLevels || typeof rawLevels !== 'object') return result;

      for (let id = 1; id <= TOTAL_LEVELS; id++) {
        const src = rawLevels[id] || rawLevels[String(id)];
        if (src && typeof src === 'object') {
          result.levels[id] = {
            unlocked: id === 1 ? true : Boolean(src.unlocked),
            completed: Boolean(src.completed),
            bestScore: typeof src.bestScore === 'number' && src.bestScore > 0 ? src.bestScore : 0,
            bestTime: typeof src.bestTime === 'number' && src.bestTime >= 0 ? src.bestTime : null
          };
        }
      }

      // Enforce sequential unlock invariant: completing Level N ensures Level N+1 is unlocked
      result.levels[1].unlocked = true;
      for (let id = 2; id <= TOTAL_LEVELS; id++) {
        if (result.levels[id - 1].completed) {
          result.levels[id].unlocked = true;
        } else if (!result.levels[id - 1].unlocked) {
          result.levels[id].unlocked = false;
        }
      }
      return result;
    }

    _loadProgress() {
      try {
        const rawV2 = localStorage.getItem(PROGRESS_KEY);
        if (rawV2) {
          const parsedV2 = JSON.parse(rawV2);
          if (parsedV2 && parsedV2.levels) {
            return this._sanitizeProgress(parsedV2.levels);
          }
        }

        // Safely migrate legacy shadowAttack_progress_v1 if present
        const rawV1 = localStorage.getItem(LEGACY_PROGRESS_KEY);
        if (rawV1) {
          const parsedV1 = JSON.parse(rawV1);
          if (parsedV1 && parsedV1.levels) {
            const migrated = this._sanitizeProgress(parsedV1.levels);
            localStorage.setItem(PROGRESS_KEY, JSON.stringify(migrated));
            return migrated;
          }
        }
      } catch (_) {
        // Ignore storage errors and use defaults
      }
      return this._createDefaultProgress();
    }

    _saveProgress() {
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.progress));
      } catch (_) {
        // Ignore storage errors
      }
    }

    isLevelUnlocked(levelId) {
      const entry = this.progress.levels[levelId];
      return Boolean(entry && entry.unlocked);
    }

    isLevelCompleted(levelId) {
      const entry = this.progress.levels[levelId];
      return Boolean(entry && entry.completed);
    }

    getTotalBestScore() {
      let total = 0;
      for (let id = 1; id <= TOTAL_LEVELS; id++) {
        const entry = this.progress.levels[id];
        if (entry && typeof entry.bestScore === 'number') {
          total += entry.bestScore;
        }
      }
      return total;
    }

    recordLevelWin(levelId, score, elapsedTime) {
      const entry = this.progress.levels[levelId] || {
        unlocked: true,
        completed: false,
        bestScore: 0,
        bestTime: null
      };
      let isNewBest = false;

      if (score > entry.bestScore) {
        entry.bestScore = score;
        isNewBest = true;
      }
      if (entry.bestTime === null || elapsedTime < entry.bestTime) {
        entry.bestTime = elapsedTime;
        isNewBest = true;
      }
      entry.unlocked = true;
      entry.completed = true;
      this.progress.levels[levelId] = entry;

      if (levelId < TOTAL_LEVELS && this.progress.levels[levelId + 1]) {
        this.progress.levels[levelId + 1].unlocked = true;
      }

      this._saveProgress();
      return isNewBest;
    }

    resetProgress() {
      this.progress = this._createDefaultProgress();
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
        const nextId = this.game.currentLevelId + 1;
        if (nextId <= TOTAL_LEVELS && this.isLevelUnlocked(nextId)) {
          this.transitionTo(() => this.game.startLevel(nextId));
        } else {
          this.transitionTo(() => this.game.returnToMenu());
        }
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
        const stats = this.progress.levels[meta.id] || {
          unlocked: meta.id === 1,
          completed: false,
          bestScore: 0,
          bestTime: null
        };
        const isUnlocked = Boolean(stats.unlocked);
        const isCompleted = Boolean(stats.completed);

        const card = document.createElement('div');
        card.className = 'level-card' + (isCompleted ? ' cleared' : isUnlocked ? ' unlocked' : ' locked');

        const bestTimeStr = stats.bestTime !== null ? this.game.hud.formatTime(stats.bestTime) : '--:--.-';
        let statusText = '🔒 LOCKED';
        let statusClass = 'level-status locked';
        if (isCompleted) {
          statusText = '★ COMPLETED';
          statusClass = 'level-status cleared';
        } else if (isUnlocked) {
          statusText = 'UNLOCKED';
          statusClass = 'level-status unlocked';
        }

        const btnMarkup = isUnlocked
          ? `<button class="btn btn-primary btn-sm level-play-btn" data-level-id="${meta.id}">${isCompleted ? 'REPLAY' : 'PLAY'} LEVEL ${meta.id}</button>`
          : `<button class="btn btn-locked btn-sm level-play-btn" data-level-id="${meta.id}" disabled aria-disabled="true">🔒 LOCKED</button>`;

        card.innerHTML = `
          <div>
            <div class="level-card-top">
              <span class="level-num">LEVEL ${meta.id}</span>
              <span class="${statusClass}">${statusText}</span>
            </div>
            <h3>${meta.name}</h3>
            <span class="level-difficulty">Difficulty: ${meta.difficulty}</span>
            <p>${meta.description}</p>
          </div>
          <div>
            <div class="level-meta">
              <span>BEST: ${stats.bestScore.toLocaleString()}</span>
              <span>TIME: ${bestTimeStr}</span>
            </div>
            ${btnMarkup}
          </div>
        `;

        if (isUnlocked) {
          card.querySelector('button').addEventListener('click', () => {
            SA.audio.init();
            this.transitionTo(() => this.game.startLevel(meta.id));
          });
        }

        this.levelCardsEl.appendChild(card);
      }
    }

    showWinScreen({ levelId, score, timeBonus = 0, hpBonus = 0, accuracy = 0, elapsedTime, maxCombo, eclipseHits, isNewBest }) {
      const meta = SA.LEVEL_METADATA.find((m) => m.id === levelId);
      const isFinalVictory = levelId === TOTAL_LEVELS;
      document.getElementById('win-eyebrow').textContent = isFinalVictory ? 'CAMPAIGN VICTORY' : 'MISSION COMPLETE';
      document.getElementById('win-title').textContent = isFinalVictory
        ? 'ETERNAL ECLIPSE CONQUERED'
        : (meta ? meta.name.toUpperCase() : 'VICTORY');
      document.getElementById('win-grand-badge').classList.toggle('hidden', !isFinalVictory);
      const baseMsg = isFinalVictory
        ? 'The Shadow Lord is vanquished! You have mastered all 5 trials of Shadow Attack!'
        : `Level ${levelId} cleared!`;
      const accText = accuracy > 0 ? `, Accuracy ${accuracy}%` : '';
      document.getElementById('win-subtitle').textContent =
        `${baseMsg} (Time Bonus +${timeBonus}, Health Bonus +${hpBonus}${accText})`;

      document.getElementById('win-score').textContent = score.toLocaleString();
      document.getElementById('win-time').textContent = this.game.hud.formatTime(elapsedTime);
      document.getElementById('win-combo').textContent = `x${maxCombo}`;
      document.getElementById('win-eclipse').textContent = String(eclipseHits);

      const bestBadge = document.getElementById('win-best-badge');
      bestBadge.classList.toggle('hidden', !isNewBest);

      const nextBtn = document.getElementById('btn-win-next');
      const nextMeta = SA.LEVEL_METADATA.find((m) => m.id === levelId + 1);
      if (nextMeta && this.isLevelUnlocked(nextMeta.id)) {
        nextBtn.textContent = `NEXT LEVEL: ${nextMeta.name.toUpperCase()} →`;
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

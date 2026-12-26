(function (SA) {
  'use strict';

  const C = SA.Collision;

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      const logicalW = (SA.CONFIG && SA.CONFIG.ARENA_WIDTH) || 960;
      const logicalH = (SA.CONFIG && SA.CONFIG.ARENA_HEIGHT) || 600;
      this.dpr = Math.min((SA.CONFIG && SA.CONFIG.MAX_DPR) || 2, Math.max(1, window.devicePixelRatio || 1));
      if (this.dpr > 1 && typeof canvas.getContext === 'function') {
        canvas.width = logicalW * this.dpr;
        canvas.height = logicalH * this.dpr;
      }
      this.arena = {
        width: logicalW,
        height: logicalH,
        margin: (SA.CONFIG && SA.CONFIG.ARENA_MARGIN) || 22
      };

      this.input = new SA.InputManager(canvas);
      this.effects = new SA.EffectsManager();
      this.shadow = new SA.ShadowSystem();
      this.player = new SA.Player(logicalW / 2, logicalH / 2);
      this.level = new SA.LevelController();
      this.hud = new SA.HudManager();
      this.ui = new SA.UIManager(this);

      this.enemies = [];
      this.projectiles = [];

      this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'victory_anim' | 'win' | 'gameover'
      this.currentLevelId = 1;
      this.score = 0;
      this.combo = 1;
      this.maxCombo = 1;
      this.comboTimer = 0;
      this.eclipseHits = 0;
      this.elapsedTime = 0;
      this.totalTime = 0;
      this.victoryTimer = 0;
      this.victoryBurstTick = 0;
      this.lastFrameTime = 0;

      // Ambient menu particles
      this.ambientDust = Array.from({ length: 34 }, () => ({
        x: Math.random() * logicalW,
        y: Math.random() * logicalH,
        r: 1 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 18,
        vy: -8 - Math.random() * 18,
        alpha: 0.15 + Math.random() * 0.45
      }));

      this.backdropLevelId = 1;
      this.backdropCanvas = this._buildBackdropCache(1);
      this._loop = this._loop.bind(this);
      this._handleResize = this._handleResize.bind(this);
      window.addEventListener('resize', this._handleResize);
    }

    _handleResize() {
      const nextDpr = Math.min((SA.CONFIG && SA.CONFIG.MAX_DPR) || 2, Math.max(1, window.devicePixelRatio || 1));
      if (nextDpr === this.dpr) return;
      this.dpr = nextDpr;
      this.canvas.width = this.arena.width * this.dpr;
      this.canvas.height = this.arena.height * this.dpr;
      this.backdropCanvas = this._buildBackdropCache(this.backdropLevelId);
    }

    _getLevelPalette(levelId) {
      if (levelId === 2) {
        return {
          inner: '#0c1f24',
          mid: '#061117',
          outer: '#03060a',
          grid: 'rgba(45, 212, 191, 0.08)',
          border: 'rgba(45, 212, 191, 0.34)'
        };
      }
      if (levelId === 3) {
        return {
          inner: '#15142b',
          mid: '#0b0b1a',
          outer: '#04040a',
          grid: 'rgba(129, 140, 248, 0.09)',
          border: 'rgba(129, 140, 248, 0.36)'
        };
      }
      if (levelId === 4) {
        return {
          inner: '#211026',
          mid: '#100816',
          outer: '#050308',
          grid: 'rgba(244, 63, 94, 0.08)',
          border: 'rgba(232, 121, 249, 0.35)'
        };
      }
      if (levelId === 5) {
        return {
          inner: '#1e0b2b',
          mid: '#0a0514',
          outer: '#020206',
          grid: 'rgba(217, 70, 239, 0.1)',
          border: 'rgba(56, 189, 248, 0.42)'
        };
      }
      return {
        inner: '#0f162e',
        mid: '#080b18',
        outer: '#04050a',
        grid: 'rgba(139, 92, 246, 0.08)',
        border: 'rgba(157, 92, 255, 0.32)'
      };
    }

    _buildBackdropCache(levelId = 1) {
      if (typeof document.createElement !== 'function') return null;
      const off = document.createElement('canvas');
      if (!off || typeof off.getContext !== 'function') return null;
      const w = this.arena.width;
      const h = this.arena.height;
      off.width = w * this.dpr;
      off.height = h * this.dpr;
      const octx = off.getContext('2d');
      if (!octx) return null;

      const pal = this._getLevelPalette(levelId);
      octx.save();
      octx.scale(this.dpr, this.dpr);

      const bgGrad = octx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.72);
      bgGrad.addColorStop(0, pal.inner);
      bgGrad.addColorStop(0.6, pal.mid);
      bgGrad.addColorStop(1, pal.outer);
      octx.fillStyle = bgGrad;
      octx.fillRect(0, 0, w, h);

      this._renderArenaGrid(octx, w, h, pal);
      octx.restore();
      return off;
    }

    start() {
      this.ui.showScreen('menu');
      this.lastFrameTime = performance.now();
      requestAnimationFrame(this._loop);
    }

    startLevel(levelId) {
      if (!this.ui.isLevelUnlocked(levelId)) {
        SA.audio.playNoShadow();
        return false;
      }
      this.currentLevelId = levelId;
      this.score = 0;
      this.combo = 1;
      this.maxCombo = 1;
      this.comboTimer = 0;
      this.eclipseHits = 0;
      this.elapsedTime = 0;
      this.victoryTimer = 0;
      this.victoryBurstTick = 0;
      this.effects.clear();

      this.level.load(levelId, this.player, this.shadow, this.enemies, this.projectiles, this.effects);
      if (this.backdropLevelId !== levelId) {
        this.backdropLevelId = levelId;
        this.backdropCanvas = this._buildBackdropCache(levelId);
      }
      this.input.endFrame();
      this.state = 'playing';
      this.ui.hideAllScreens();
      this.hud.show();
      this.hud.syncMuteIcon(SA.audio.isMuted());
      this.hud.update(this);
      return true;
    }

    restartLevel() {
      this.startLevel(this.currentLevelId);
    }

    returnToMenu(showMenuScreen = true) {
      this.state = 'menu';
      this.hud.hide();
      this.enemies.length = 0;
      this.projectiles.length = 0;
      this.shadow.reset();
      this.effects.clear();
      if (this.backdropLevelId !== 1) {
        this.backdropLevelId = 1;
        this.backdropCanvas = this._buildBackdropCache(1);
      }
      if (showMenuScreen) {
        this.ui.showScreen('menu');
      }
    }

    isPlayableState() {
      return this.state === 'playing' || this.state === 'paused';
    }

    togglePause() {
      if (this.state === 'playing') {
        this.state = 'paused';
        this.ui.showScreen('pause');
      } else if (this.state === 'paused') {
        this.resume();
      }
    }

    resume() {
      if (this.state === 'paused') {
        this.state = 'playing';
        this.ui.hideAllScreens();
        this.lastFrameTime = performance.now();
      }
    }

    _loop(now) {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.totalTime += dt;

      this._handleGlobalKeys();
      this._updateAmbient(dt);

      if (this.state === 'playing') {
        if (this.effects.hitStop > 0) {
          this.effects.hitStop = Math.max(0, this.effects.hitStop - dt);
          this.effects.update(dt * 0.25);
        } else {
          this._updateGameplay(dt);
        }
      } else if (this.state === 'victory_anim') {
        this._updateVictorySequence(dt);
      } else {
        this.effects.update(dt);
      }

      this._render();
      this.input.endFrame();
      requestAnimationFrame(this._loop);
    }

    _handleGlobalKeys() {
      if (this.input.consumeMute()) {
        SA.audio.toggleMute();
        this.ui.syncMuteUI();
      }

      if (this.input.consumePause()) {
        if (this.state === 'playing' || this.state === 'paused') {
          this.togglePause();
        }
      }

      if (this.input.consumeRestart()) {
        if (this.state === 'playing' || this.state === 'paused' || this.state === 'gameover' || this.state === 'win') {
          this.ui.transitionTo(() => this.restartLevel());
        }
      }
    }

    _updateAmbient(dt) {
      for (const d of this.ambientDust) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y < -10) {
          d.y = this.arena.height + 10;
          d.x = Math.random() * this.arena.width;
        }
        if (d.x < -10) d.x = this.arena.width + 10;
        if (d.x > this.arena.width + 10) d.x = -10;
      }
    }

    _updateGameplay(dt) {
      this.elapsedTime += dt;

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.combo = 1;
        }
      }

      // 1. Update player & movement shadow generation
      this.player.update(dt, this.input, this.arena, this.level.barriers, this.effects);
      this.shadow.update(dt, this.player);

      // 2. Evaluate marked enemies & switches in live shadow trail
      const targets = this.level.getAllSwitchesAndObelisks();
      this.shadow.evaluateTargets(this.enemies, targets);

      // 3. Handle Shadow Attack trigger
      if (this.input.consumeAttack()) {
        const result = this.shadow.triggerAttack(
          this.player,
          this.enemies,
          targets,
          this.effects,
          (enemy, dmg, isEclipse, sourcePos) => {
            const dealt = enemy.takeDamage(dmg, isEclipse, sourcePos, this.effects);
            if (dealt > 0) {
              if (isEclipse) this.eclipseHits++;
              if (!enemy.alive) {
                const earned = enemy.scoreValue * this.combo;
                this.score += earned;
                this.combo = Math.min(8, this.combo + 1);
                this.maxCombo = Math.max(this.maxCombo, this.combo);
                this.comboTimer = 3.6;
              } else {
                this.score += 25 * this.combo;
                this.comboTimer = Math.max(this.comboTimer, 2.2);
              }
            }
            return dealt;
          },
          (target) => {
            const triggered = this.level.handleTargetHit(target, this.enemies, this.shadow, this.effects);
            if (triggered) {
              this.score += 100;
            }
          }
        );

        if (result.fired && result.hitCount > 0) {
          this.comboTimer = 3.6;
        }
      }

      // 4. Update enemies & separation
      for (const enemy of this.enemies) {
        if (enemy.alive) {
          enemy.update(dt, this.player, this.arena, this.level.barriers, this.projectiles, this.effects);
        }
      }
      this._separateEnemies();

      // Remove dead enemies after updating
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        if (!this.enemies[i].alive) {
          this.enemies.splice(i, 1);
        }
      }

      // 5. Enemy contact collision with player
      for (const enemy of this.enemies) {
        if (C.circleIntersectsCircle(this.player.x, this.player.y, this.player.radius, enemy.x, enemy.y, enemy.radius)) {
          const damaged = this.player.takeDamage(1, enemy.x, enemy.y, this.effects);
          if (damaged && this.player.hp <= 0) {
            this._triggerGameOver('Your vitality was shattered by shadow foes.');
            return;
          }
        }
      }

      // 6. Update projectiles & collisions
      const maxProj = (SA.CONFIG && SA.CONFIG.MAX_PROJECTILES) || 64;
      if (this.projectiles.length > maxProj) {
        this.projectiles.splice(0, this.projectiles.length - maxProj);
      }
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;

        let remove = p.life <= 0 ||
          p.x < this.arena.margin ||
          p.x > this.arena.width - this.arena.margin ||
          p.y < this.arena.margin ||
          p.y > this.arena.height - this.arena.margin;

        if (!remove) {
          for (const b of this.level.barriers) {
            if (b.active && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
              remove = true;
              this.effects.spawnBurst(p.x, p.y, p.color, 5, 30, 90, 2);
              break;
            }
          }
        }

        if (!remove && C.circleIntersectsCircle(this.player.x, this.player.y, this.player.radius, p.x, p.y, p.radius)) {
          remove = true;
          const damaged = this.player.takeDamage(1, p.x, p.y, this.effects);
          if (damaged && this.player.hp <= 0) {
            this._triggerGameOver('Struck down by void projectiles.');
            return;
          }
        }

        if (remove) this.projectiles.splice(i, 1);
      }

      // 7. Update level objectives, moving blocks, traps & waves
      this.level.update(dt, this.player, this.shadow, this.enemies, this.effects, this.arena);

      // Check active floor trap hazard damage
      if (this.level.traps.length > 0) {
        const hitTrap = this.level.checkTrapHits(this.player, this.enemies, this.effects);
        if (hitTrap) {
          const damaged = this.player.takeDamage(1, hitTrap.x + hitTrap.w / 2, hitTrap.y + hitTrap.h / 2, this.effects);
          if (damaged && this.player.hp <= 0) {
            this._triggerGameOver('Consumed by a dungeon void trap.');
            return;
          }
        }
      }

      this.effects.update(dt);
      this.hud.update(this);

      if (this.level.completed) {
        if (this.currentLevelId === 5) {
          this._startVictorySequence();
        } else {
          this._triggerWin();
        }
      }
    }

    _startVictorySequence() {
      this.state = 'victory_anim';
      this.victoryTimer = 1.15;
      this.victoryBurstTick = 0;
      this.projectiles.length = 0;
      SA.audio.playWin();
      this.effects.spawnRing(480, 300, 260, '#38bdf8', 5, 0.7);
      this.effects.spawnText(480, 250, 'SHADOW LORD VANQUISHED!', '#fbbf24', 1.35);
    }

    _updateVictorySequence(dt) {
      this.victoryTimer -= dt;
      this.victoryBurstTick -= dt;
      if (this.victoryBurstTick <= 0) {
        this.victoryBurstTick = 0.22;
        const bx = 180 + Math.random() * 600;
        const by = 120 + Math.random() * 360;
        const colors = ['#38bdf8', '#d946ef', '#fbbf24', '#a855f7'];
        const c = colors[Math.floor(Math.random() * colors.length)];
        this.effects.spawnBurst(bx, by, c, 20, 70, 240, 4);
        this.effects.spawnRing(bx, by, 75, c, 3, 0.35);
      }
      this.effects.update(dt);
      if (this.victoryTimer <= 0) {
        this._triggerWin();
      }
    }

    _separateEnemies() {
      const n = this.enemies.length;
      for (let i = 0; i < n; i++) {
        const a = this.enemies[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < n; j++) {
          const b = this.enemies[j];
          if (!b.alive) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.radius + b.radius + 2;
          const d2 = dx * dx + dy * dy;
          if (d2 > 0.001 && d2 < minDist * minDist) {
            const d = Math.sqrt(d2);
            const push = (minDist - d) * 0.5;
            const nx = dx / d;
            const ny = dy / d;
            a.x -= nx * push;
            a.y -= ny * push;
            b.x += nx * push;
            b.y += ny * push;
          }
        }
        const pad = this.arena.margin + a.radius;
        a.x = C.clamp(a.x, pad, this.arena.width - pad);
        a.y = C.clamp(a.y, pad, this.arena.height - pad);
      }
    }

    _triggerWin() {
      this.state = 'win';
      SA.audio.playWin();
      const timeBonus = Math.max(0, Math.round(600 - this.elapsedTime * 5));
      const hpBonus = this.player.hp * 120;
      const finalScore = this.score + timeBonus + hpBonus;
      this.score = finalScore;
      this.hud.update(this);

      const isNewBest = this.ui.recordLevelWin(this.currentLevelId, finalScore, this.elapsedTime);
      this.ui.showWinScreen({
        levelId: this.currentLevelId,
        score: finalScore,
        timeBonus,
        hpBonus,
        accuracy: this.shadow.getAccuracyPercent(),
        elapsedTime: this.elapsedTime,
        maxCombo: this.maxCombo,
        eclipseHits: this.eclipseHits,
        isNewBest
      });
    }

    _triggerGameOver(reason) {
      this.state = 'gameover';
      SA.audio.playGameOver();
      this.hud.update(this);
      this.ui.showGameOverScreen({
        reason,
        score: this.score,
        elapsedTime: this.elapsedTime
      });
    }

    _render() {
      const ctx = this.ctx;
      const w = this.arena.width;
      const h = this.arena.height;

      ctx.save();
      if (typeof ctx.setTransform === 'function') {
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      }

      if (this.backdropCanvas) {
        ctx.drawImage(this.backdropCanvas, 0, 0, w, h);
      } else {
        const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.72);
        bgGrad.addColorStop(0, '#0f162e');
        bgGrad.addColorStop(0.6, '#080b18');
        bgGrad.addColorStop(1, '#04050a');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
        this._renderArenaGrid(ctx, w, h);
      }

      // Apply camera shake during gameplay
      if (this.state === 'playing' || this.state === 'victory_anim' || this.state === 'gameover' || this.state === 'win') {
        const shake = this.effects.getShakeOffset();
        ctx.translate(shake.x, shake.y);
      }

      this._renderAmbientDust(ctx);

      if (this.state === 'menu') {
        this._renderMenuAura(ctx, w, h);
      } else {
        // Environmental objects
        this.level.renderEnvironment(ctx, this.totalTime);

        // Shadow trail (rendered beneath player & enemies)
        this.shadow.render(ctx, this.totalTime);

        // Projectiles
        for (const p of this.projectiles) {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.shadowBlur = 12;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Enemies
        for (const enemy of this.enemies) {
          enemy.render(ctx, this.totalTime);
        }

        // Player
        if (this.player.hp > 0) {
          this.player.render(ctx, this.totalTime);
        }

        // Low shadow energy warning ring around player
        if (this.shadow.lowEnergyWarningTimer > 0 && this.shadow.resourceLimited) {
          ctx.save();
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(this.player.x, this.player.y, this.player.radius + 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Visual FX
        this.effects.render(ctx);

        // Screen flash overlay for dramatic impacts
        if (this.effects.flashAlpha > 0.005) {
          ctx.save();
          ctx.globalAlpha = this.effects.flashAlpha;
          ctx.fillStyle = this.effects.flashColor;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
      }

      ctx.restore();
    }

    _renderArenaGrid(ctx, w, h, pal = null) {
      const palette = pal || this._getLevelPalette(this.currentLevelId);
      ctx.save();
      const step = 48;
      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;

      for (let x = this.arena.margin; x <= w - this.arena.margin; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, this.arena.margin);
        ctx.lineTo(x, h - this.arena.margin);
        ctx.stroke();
      }
      for (let y = this.arena.margin; y <= h - this.arena.margin; y += step) {
        ctx.beginPath();
        ctx.moveTo(this.arena.margin, y);
        ctx.lineTo(w - this.arena.margin, y);
        ctx.stroke();
      }

      // Arena border frame
      const m = this.arena.margin;
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(m, m, w - m * 2, h - m * 2);

      // Corner arcane brackets
      const bLen = 18;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2.5;
      const corners = [
        [m, m, 1, 1],
        [w - m, m, -1, 1],
        [m, h - m, 1, -1],
        [w - m, h - m, -1, -1]
      ];
      for (const [cx, cy, sx, sy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * bLen, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + sy * bLen);
        ctx.stroke();
      }

      // Center arcane emblem on floor
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 110, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 62, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    _renderMenuAura(ctx, w, h) {
      ctx.save();
      const cx = w * 0.5;
      const cy = h * 0.5;
      for (let i = 0; i < 2; i++) {
        const phase = this.totalTime * 0.8 + i * Math.PI;
        ctx.strokeStyle = i === 0 ? 'rgba(168, 85, 247, 0.22)' : 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 3;
        ctx.shadowBlur = 16;
        ctx.shadowColor = i === 0 ? '#a855f7' : '#38bdf8';
        ctx.beginPath();
        for (let t = 0; t <= 36; t++) {
          const a = (t / 36) * Math.PI * 2;
          const rx = 255 + Math.sin(a * 3 + phase) * 28;
          const ry = 175 + Math.cos(a * 2 - phase) * 22;
          const px = cx + Math.cos(a) * rx;
          const py = cy + Math.sin(a) * ry;
          if (t === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderAmbientDust(ctx) {
      const dustColors = {
        1: '#a78bfa',
        2: '#2dd4bf',
        3: '#818cf8',
        4: '#fb7185',
        5: '#e879f9'
      };
      ctx.save();
      ctx.fillStyle = this.state === 'menu' ? '#a78bfa' : (dustColors[this.currentLevelId] || '#a78bfa');
      for (const d of this.ambientDust) {
        ctx.globalAlpha = d.alpha;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  SA.Game = Game;
})(window.SA = window.SA || {});

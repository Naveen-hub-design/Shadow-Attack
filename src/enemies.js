(function (SA) {
  'use strict';

  const C = SA.Collision;

  const ENEMY_SPECS = {
    dummy: {
      name: 'Training Shade',
      radius: 17,
      hp: 35,
      speed: 24,
      score: 100,
      color: '#a78bfa'
    },
    stalker: {
      name: 'Shade Stalker',
      radius: 15,
      hp: 55,
      speed: 112,
      score: 150,
      color: '#f43f5e'
    },
    striker: {
      name: 'Void Striker',
      radius: 15,
      hp: 65,
      speed: 88,
      score: 220,
      color: '#fb923c'
    },
    warden: {
      name: 'Aegis Warden',
      radius: 20,
      hp: 115,
      speed: 74,
      score: 320,
      color: '#818cf8'
    },
    sentinel: {
      name: 'Shadow Sentinel',
      radius: 28,
      hp: 250,
      speed: 62,
      score: 800,
      color: '#e11d48'
    },
    shadow_lord: {
      name: 'The Shadow Lord',
      radius: 34,
      hp: 580,
      speed: 68,
      score: 2500,
      color: '#d946ef'
    }
  };

  class Enemy {
    constructor(type, x, y, options = {}) {
      const spec = ENEMY_SPECS[type] || ENEMY_SPECS.stalker;
      this.type = type;
      this.name = spec.name;
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.radius = spec.radius;
      this.maxHp = options.hp || spec.hp;
      this.hp = this.maxHp;
      this.speed = options.speed || spec.speed;
      this.scoreValue = spec.score;
      this.color = spec.color;

      this.alive = true;
      this.marked = false;
      this.eclipsed = false;
      this.hitFlash = 0;
      this.stunTimer = 0;
      this.knockVx = 0;
      this.knockVy = 0;
      this.angle = Math.random() * Math.PI * 2;

      // Archetype states
      this.shielded = type === 'warden';
      this.invulnerable = Boolean(options.invulnerable);

      // Striker dash state
      this.aiTimer = 1.2 + Math.random() * 1.1;
      this.aiState = 'chase'; // 'chase' | 'telegraph' | 'lunge'
      this.lungeDir = { x: 1, y: 0 };

      // Sentinel projectile timer
      this.shootTimer = 2.1;

      // Shadow Lord multi-phase boss state
      this.bossPhase = 1;
      this.pendingPhaseEvent = 0;
      this.spiralOffset = 0;
      this.bossDashTimer = 4.2;
    }

    stun(duration) {
      this.stunTimer = Math.max(this.stunTimer, duration);
      if (this.shielded) {
        this.shielded = false;
      }
    }

    takeDamage(rawAmount, isEclipse, sourcePos, effects) {
      if (!this.alive) return 0;

      if (this.invulnerable) {
        effects.spawnText(this.x, this.y - this.radius - 10, 'SHIELD LOCKED!', '#38bdf8', 0.9);
        effects.spawnRing(this.x, this.y, this.radius + 18, '#38bdf8', 2.5, 0.24);
        SA.audio.playNoShadow();
        return 0;
      }

      let dmg = rawAmount;
      if (this.shielded) {
        if (isEclipse) {
          this.shielded = false;
          effects.spawnText(this.x, this.y - this.radius - 26, 'SHIELD BROKEN!', '#38bdf8', 1.0);
        } else {
          dmg = Math.max(8, Math.round(rawAmount * 0.38));
        }
      }

      this.hp = Math.max(0, this.hp - dmg);
      this.hitFlash = 0.16;

      if (sourcePos) {
        const pushAngle = Math.atan2(this.y - sourcePos.y, this.x - sourcePos.x);
        const force = this.type === 'shadow_lord' ? 75 : (this.type === 'sentinel' ? 110 : 220);
        this.knockVx = Math.cos(pushAngle) * force;
        this.knockVy = Math.sin(pushAngle) * force;
      }

      if (this.type === 'shadow_lord' && this.hp > 0) {
        const ratio = this.hp / this.maxHp;
        if (this.bossPhase === 1 && ratio <= 0.66) {
          this.bossPhase = 2;
          this.pendingPhaseEvent = 2;
          this.invulnerable = true;
          this.aiState = 'chase';
        } else if (this.bossPhase <= 2 && ratio <= 0.33) {
          this.bossPhase = 3;
          this.pendingPhaseEvent = 3;
          this.invulnerable = false;
          this.shielded = false;
          this.speed = 92;
          this.aiState = 'chase';
        }
      }

      effects.spawnBurst(this.x, this.y, isEclipse ? '#38bdf8' : this.color, 10, 60, 200, 3);
      effects.spawnText(
        this.x,
        this.y - this.radius - 10,
        `-${dmg}${this.shielded ? ' (ARMOR)' : ''}`,
        isEclipse ? '#38bdf8' : '#f8fafc',
        isEclipse ? 1.15 : 0.95
      );

      if (this.hp <= 0) {
        this.alive = false;
        SA.audio.playHit(true);
        effects.spawnBurst(this.x, this.y, this.color, 22, 80, 290, 4);
        effects.spawnRing(this.x, this.y, this.radius + 36, '#c084fc', 3.5, 0.3);
      } else {
        SA.audio.playHit(false);
      }
      return dmg;
    }

    update(dt, player, arena, barriers, projectiles, effects) {
      if (!this.alive) return;

      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this.stunTimer > 0) {
        this.stunTimer = Math.max(0, this.stunTimer - dt);
      }

      // Decay knockback
      this.knockVx *= Math.pow(0.03, dt);
      this.knockVy *= Math.pow(0.03, dt);

      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;

      if (this.stunTimer > 0) {
        this.vx = this.knockVx;
        this.vy = this.knockVy;
      } else if (this.type === 'dummy') {
        this.angle += dt * 0.9;
        this.vx = Math.cos(this.angle) * this.speed + this.knockVx;
        this.vy = Math.sin(this.angle) * this.speed + this.knockVy;
      } else if (this.type === 'striker') {
        this._updateStriker(dt, dirX, dirY);
      } else if (this.type === 'sentinel') {
        this._updateSentinel(dt, dirX, dirY, projectiles, effects);
      } else if (this.type === 'shadow_lord') {
        this._updateShadowLord(dt, dirX, dirY, projectiles, effects);
      } else {
        const targetAngle = Math.atan2(dirY, dirX);
        this.angle = C.angleLerp ? C.angleLerp(this.angle, targetAngle, Math.min(1, dt * 10)) : targetAngle;
        this.vx = dirX * this.speed + this.knockVx;
        this.vy = dirY * this.speed + this.knockVy;
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Keep inside arena
      const pad = arena.margin + this.radius;
      this.x = C.clamp(this.x, pad, arena.width - pad);
      this.y = C.clamp(this.y, pad, arena.height - pad);

      for (const barrier of barriers) {
        if (barrier.active) {
          C.resolveCircleRect(this, barrier);
        }
      }
    }

    _updateStriker(dt, dirX, dirY) {
      this.aiTimer -= dt;
      if (this.aiState === 'chase') {
        this.angle = Math.atan2(dirY, dirX);
        this.vx = dirX * this.speed + this.knockVx;
        this.vy = dirY * this.speed + this.knockVy;
        if (this.aiTimer <= 0) {
          this.aiState = 'telegraph';
          this.aiTimer = 0.72;
          this.lungeDir = { x: dirX, y: dirY };
          this.angle = Math.atan2(dirY, dirX);
        }
      } else if (this.aiState === 'telegraph') {
        this.vx = this.knockVx * 0.5;
        this.vy = this.knockVy * 0.5;
        if (this.aiTimer <= 0) {
          this.aiState = 'lunge';
          this.aiTimer = 0.34;
        }
      } else if (this.aiState === 'lunge') {
        this.vx = this.lungeDir.x * 410 + this.knockVx;
        this.vy = this.lungeDir.y * 410 + this.knockVy;
        if (this.aiTimer <= 0) {
          this.aiState = 'chase';
          this.aiTimer = 1.6 + Math.random() * 0.8;
        }
      }
    }

    _updateSentinel(dt, dirX, dirY, projectiles, effects) {
      this.angle += dt * 1.4;
      const moveScale = this.invulnerable ? 0.5 : 1;
      this.vx = dirX * this.speed * moveScale + this.knockVx;
      this.vy = dirY * this.speed * moveScale + this.knockVy;

      this.shootTimer -= dt;
      if (this.shootTimer <= 0) {
        this.shootTimer = this.invulnerable ? 2.4 : 1.7;
        const count = this.invulnerable ? 6 : 8;
        const baseAngle = Math.atan2(dirY, dirX);
        for (let i = 0; i < count; i++) {
          const a = baseAngle + (i / count) * Math.PI * 2;
          projectiles.push({
            x: this.x + Math.cos(a) * (this.radius + 6),
            y: this.y + Math.sin(a) * (this.radius + 6),
            vx: Math.cos(a) * 185,
            vy: Math.sin(a) * 185,
            radius: 6,
            life: 4.0,
            color: this.invulnerable ? '#c084fc' : '#f43f5e'
          });
        }
        effects.spawnRing(this.x, this.y, 48, '#f43f5e', 2, 0.25);
      }
    }

    _updateShadowLord(dt, dirX, dirY, projectiles, effects) {
      this.angle += dt * (this.bossPhase === 3 ? 2.4 : 1.5);
      this.bossDashTimer -= dt;

      if (this.aiState === 'telegraph') {
        this.aiTimer -= dt;
        this.vx = this.knockVx * 0.3;
        this.vy = this.knockVy * 0.3;
        if (this.aiTimer <= 0) {
          this.aiState = 'lunge';
          this.aiTimer = 0.38;
        }
      } else if (this.aiState === 'lunge') {
        this.aiTimer -= dt;
        this.vx = this.lungeDir.x * 365 + this.knockVx;
        this.vy = this.lungeDir.y * 365 + this.knockVy;
        if (this.aiTimer <= 0) {
          this.aiState = 'chase';
          this.bossDashTimer = this.bossPhase === 3 ? 3.2 : 4.6;
        }
      } else {
        const moveScale = this.invulnerable ? 0.55 : 1;
        this.vx = dirX * this.speed * moveScale + this.knockVx;
        this.vy = dirY * this.speed * moveScale + this.knockVy;

        if (!this.invulnerable && this.bossDashTimer <= 0) {
          this.aiState = 'telegraph';
          this.aiTimer = 0.68;
          this.lungeDir = { x: dirX, y: dirY };
        }
      }

      this.shootTimer -= dt;
      if (this.shootTimer <= 0) {
        const baseAngle = Math.atan2(dirY, dirX);
        if (this.bossPhase === 1) {
          this.shootTimer = 1.9;
          for (let i = -2; i <= 2; i++) {
            const a = baseAngle + i * 0.22;
            projectiles.push({
              x: this.x + Math.cos(a) * (this.radius + 6),
              y: this.y + Math.sin(a) * (this.radius + 6),
              vx: Math.cos(a) * 195,
              vy: Math.sin(a) * 195,
              radius: 6,
              life: 4.0,
              color: '#e879f9'
            });
          }
        } else if (this.bossPhase === 2) {
          this.shootTimer = 1.65;
          this.spiralOffset += 0.42;
          for (let i = 0; i < 6; i++) {
            const a = this.spiralOffset + (i / 6) * Math.PI * 2;
            projectiles.push({
              x: this.x + Math.cos(a) * (this.radius + 6),
              y: this.y + Math.sin(a) * (this.radius + 6),
              vx: Math.cos(a) * 175,
              vy: Math.sin(a) * 175,
              radius: 6.5,
              life: 4.2,
              color: this.invulnerable ? '#38bdf8' : '#c084fc'
            });
          }
        } else {
          this.shootTimer = 1.35;
          this.spiralOffset += 0.35;
          for (let i = 0; i < 10; i++) {
            const a = this.spiralOffset + (i / 10) * Math.PI * 2;
            projectiles.push({
              x: this.x + Math.cos(a) * (this.radius + 6),
              y: this.y + Math.sin(a) * (this.radius + 6),
              vx: Math.cos(a) * 190,
              vy: Math.sin(a) * 190,
              radius: 6.5,
              life: 4.2,
              color: '#f43f5e'
            });
          }
        }
        effects.spawnRing(this.x, this.y, 58, '#d946ef', 2.5, 0.28);
      }
    }

    render(ctx, time) {
      if (!this.alive) return;
      ctx.save();
      ctx.translate(this.x, this.y);
      if (this.hitFlash > 0) {
        const s = 1 + (this.hitFlash / 0.16) * 0.14;
        ctx.scale(s, s);
      }

      // Striker / Shadow Lord telegraph line & aim reticle
      if ((this.type === 'striker' || this.type === 'shadow_lord') && this.aiState === 'telegraph') {
        ctx.save();
        const reach = this.type === 'shadow_lord' ? 210 : 165;
        const tx = this.lungeDir.x * reach;
        const ty = this.lungeDir.y * reach;
        const pulse = 0.55 + Math.sin(time * 24) * 0.25;
        ctx.strokeStyle = this.type === 'shadow_lord'
          ? `rgba(217, 70, 239, ${pulse})`
          : `rgba(251, 146, 60, ${pulse})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(tx, ty, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Target reticle when marked by player's shadow
      if (this.marked) {
        const ringColor = this.eclipsed ? '#38bdf8' : '#c084fc';
        ctx.save();
        ctx.rotate(time * (this.eclipsed ? 4.5 : 2.5));
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = this.eclipsed ? 3 : 2;
        ctx.shadowBlur = 14;
        ctx.shadowColor = ringColor;
        const r = this.radius + 9;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 0.65);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r, Math.PI, Math.PI * 1.65);
        ctx.stroke();
        ctx.restore();
      }

      // Invulnerable or Armored shield aura
      if (this.invulnerable || this.shielded) {
        ctx.save();
        ctx.rotate(-time * 2);
        ctx.strokeStyle = this.invulnerable ? '#38bdf8' : '#818cf8';
        ctx.lineWidth = this.invulnerable ? 3 : 2.5;
        ctx.setLineDash(this.invulnerable ? [10, 6] : [14, 5]);
        ctx.shadowBlur = 12;
        ctx.shadowColor = this.invulnerable ? '#38bdf8' : '#818cf8';
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        if (this.shielded) {
          ctx.fillStyle = '#c7d2fe';
          for (let i = 0; i < 3; i++) {
            const ra = (i / 3) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(ra) * (this.radius + 6), Math.sin(ra) * (this.radius + 6), 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (this.invulnerable) {
          ctx.rotate(time * 3.4);
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 10]);
          ctx.beginPath();
          ctx.arc(0, 0, this.radius + 13, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        if (this.shielded && this.stunTimer <= 0) {
          ctx.save();
          ctx.fillStyle = '#a5b4fc';
          ctx.font = '700 9px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('ARMOR', 0, -this.radius - 13);
          ctx.restore();
        }
      }

      // Main body silhouette
      const bodyColor = this.hitFlash > 0 ? '#ffffff' : this.color;
      ctx.shadowBlur = 14;
      ctx.shadowColor = this.color;
      ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : '#130b20';
      ctx.strokeStyle = bodyColor;
      ctx.lineWidth = 2.5;

      if (this.type === 'dummy') {
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fillStyle = bodyColor;
        ctx.fill();
      } else if (this.type === 'striker') {
        ctx.rotate(this.angle);
        ctx.beginPath();
        ctx.moveTo(this.radius + 4, 0);
        ctx.lineTo(-this.radius * 0.7, -this.radius * 0.85);
        ctx.lineTo(-this.radius * 0.35, 0);
        ctx.lineTo(-this.radius * 0.7, this.radius * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (this.type === 'warden' || this.type === 'sentinel') {
        const sides = this.type === 'sentinel' ? 8 : 6;
        ctx.rotate(this.angle * 0.5);
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
          const a = (i / sides) * Math.PI * 2;
          const px = Math.cos(a) * this.radius;
          const py = Math.sin(a) * this.radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner core eye
        ctx.fillStyle = this.invulnerable ? '#38bdf8' : bodyColor;
        ctx.beginPath();
        ctx.arc(0, 0, this.type === 'sentinel' ? 9 : 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.type === 'shadow_lord') {
        const auraColor = this.bossPhase === 3
          ? 'rgba(244, 63, 94, 0.28)'
          : this.bossPhase === 2
            ? 'rgba(56, 189, 248, 0.24)'
            : 'rgba(217, 70, 239, 0.22)';
        const lordAura = ctx.createRadialGradient(0, 0, 8, 0, 0, this.radius + 24);
        lordAura.addColorStop(0, auraColor);
        lordAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = lordAura;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 24, 0, Math.PI * 2);
        ctx.fill();

        // Multi-layered Shadow Lord eclipse crown
        ctx.save();
        ctx.rotate(this.angle * 0.65);
        ctx.beginPath();
        const pts = 10;
        for (let i = 0; i < pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const r = i % 2 === 0 ? this.radius + 3 : this.radius * 0.68;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#090314';
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = this.bossPhase === 3 ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = this.invulnerable ? '#38bdf8' : (this.bossPhase === 3 ? '#f43f5e' : '#fbbf24');
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Shade Stalker jagged diamond
        ctx.rotate(this.angle);
        ctx.beginPath();
        ctx.moveTo(this.radius + 2, 0);
        ctx.lineTo(0, -this.radius * 0.88);
        ctx.lineTo(-this.radius, 0);
        ctx.lineTo(0, this.radius * 0.88);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(4, -3, 2, 0, Math.PI * 2);
        ctx.arc(4, 3, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stun stars indicator
      if (this.stunTimer > 0) {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('STUNNED', 0, -this.radius - 16);
      }

      // Health bar (shown when damaged or boss)
      if (this.hp < this.maxHp || this.type === 'sentinel' || this.type === 'shadow_lord') {
        const barW = (this.type === 'sentinel' || this.type === 'shadow_lord') ? 62 : 32;
        const barH = 4;
        const bx = -barW / 2;
        const by = this.radius + 10;
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(bx, by, barW, barH);
        ctx.fillStyle = this.invulnerable ? '#38bdf8' : '#f43f5e';
        ctx.fillRect(bx, by, barW * Math.max(0, this.hp / this.maxHp), barH);
      }

      ctx.restore();
    }
  }

  Enemy.create = function (type, x, y, options = {}) {
    return new Enemy(type, x, y, options);
  };

  SA.Enemy = Enemy;
  SA.ENEMY_SPECS = ENEMY_SPECS;
})(window.SA = window.SA || {});

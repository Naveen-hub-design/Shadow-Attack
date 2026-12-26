(function (SA) {
  'use strict';

  const C = SA.Collision;

  class Player {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.radius = 15;
      this.speed = 265;
      this.dashSpeed = 620;
      this.facing = 0;

      this.maxHp = 5;
      this.hp = 5;
      this.invulnTimer = 0;

      this.isDashing = false;
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.dashDir = { x: 1, y: 0 };

      this.distanceMoved = 0;
      this.dashCount = 0;
      this.dashGhosts = [];
      this.ghostTimer = 0;
      this.dashBufferTimer = 0;
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.hp = this.maxHp;
      this.invulnTimer = 0.6;
      this.isDashing = false;
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.distanceMoved = 0;
      this.dashCount = 0;
      this.dashGhosts.length = 0;
      this.ghostTimer = 0;
    }

    update(dt, input, arena, barriers, effects) {
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);

      for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
        this.dashGhosts[i].life -= dt;
        if (this.dashGhosts[i].life <= 0) this.dashGhosts.splice(i, 1);
      }

      const move = input.getMoveVector();
      const wantsDash = input.consumeDash();
      if (wantsDash) {
        this.dashBufferTimer = 0.12;
      } else if (this.dashBufferTimer > 0) {
        this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);
      }

      if (this.dashBufferTimer > 0 && !this.isDashing && this.dashCooldown <= 0) {
        this.dashBufferTimer = 0;
        const dirX = move.x !== 0 || move.y !== 0 ? move.x : Math.cos(this.facing);
        const dirY = move.x !== 0 || move.y !== 0 ? move.y : Math.sin(this.facing);
        const mag = Math.hypot(dirX, dirY) || 1;
        this.dashDir = { x: dirX / mag, y: dirY / mag };
        this.isDashing = true;
        this.dashTimer = 0.17;
        this.dashCooldown = 0.72;
        this.invulnTimer = Math.max(this.invulnTimer, 0.19);
        this.dashCount++;
        SA.audio.playDash();
        effects.spawnBurst(this.x, this.y, '#38bdf8', 10, 50, 170, 3);
      }

      if (this.isDashing) {
        this.dashTimer -= dt;
        this.ghostTimer -= dt;
        if (this.ghostTimer <= 0) {
          this.ghostTimer = 0.032;
          this.dashGhosts.push({
            x: this.x,
            y: this.y,
            facing: this.facing,
            life: 0.22,
            maxLife: 0.22
          });
        }
        this.vx = this.dashDir.x * this.dashSpeed;
        this.vy = this.dashDir.y * this.dashSpeed;
        if (this.dashTimer <= 0) {
          this.isDashing = false;
        }
      } else {
        const targetVx = move.x * this.speed;
        const targetVy = move.y * this.speed;
        const accel = Math.min(1, dt * 16);
        this.vx += (targetVx - this.vx) * accel;
        this.vy += (targetVy - this.vy) * accel;
      }

      if (Math.hypot(this.vx, this.vy) > 18) {
        const targetAngle = Math.atan2(this.vy, this.vx);
        this.facing = C.angleLerp ? C.angleLerp(this.facing, targetAngle, Math.min(1, dt * 18)) : targetAngle;
      }

      const prevX = this.x;
      const prevY = this.y;

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Arena bounds
      const pad = arena.margin + this.radius;
      this.x = C.clamp(this.x, pad, arena.width - pad);
      this.y = C.clamp(this.y, pad, arena.height - pad);

      // Active barriers
      for (const barrier of barriers) {
        if (barrier.active) {
          C.resolveCircleRect(this, barrier);
        }
      }

      this.distanceMoved += C.dist(prevX, prevY, this.x, this.y);

      if (!this.isDashing && Math.hypot(this.vx, this.vy) > 120 && Math.random() < dt * 8) {
        effects.spawnBurst(this.x, this.y, 'rgba(192, 132, 252, 0.55)', 1, 10, 35, 1.8);
      }
    }

    takeDamage(amount, fromX, fromY, effects) {
      if (this.invulnTimer > 0) return false;
      this.hp = Math.max(0, this.hp - amount);
      this.invulnTimer = 1.05;

      const angle = Math.atan2(this.y - fromY, this.x - fromX);
      this.vx = Math.cos(angle) * 280;
      this.vy = Math.sin(angle) * 280;

      SA.audio.playPlayerHurt();
      effects.addShake(10, 0.25);
      if (typeof effects.addFlash === 'function') {
        effects.addFlash('#f43f5e', 0.22);
      }
      effects.spawnBurst(this.x, this.y, '#f43f5e', 18, 80, 260, 4);
      effects.spawnText(this.x, this.y - 26, `-${amount} HP`, '#f43f5e', 1.1);
      return true;
    }

    render(ctx, time) {
      // Dash ghost afterimages
      for (const g of this.dashGhosts) {
        const alpha = Math.max(0, g.life / g.maxLife) * 0.45;
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.facing);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(-10, -12);
        ctx.lineTo(-10, 12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(this.x, this.y);

      const flicker = this.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0;
      if (flicker && !this.isDashing) {
        ctx.globalAlpha = 0.45;
      }

      // Outer shadow aura
      const auraPulse = 22 + Math.sin(time * 5) * 2.5;
      const auraGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, auraPulse);
      auraGrad.addColorStop(0, this.isDashing ? 'rgba(56, 189, 248, 0.55)' : 'rgba(168, 85, 247, 0.42)');
      auraGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, auraPulse, 0, Math.PI * 2);
      ctx.fill();

      // Dash cooldown ring indicator around player feet
      if (this.dashCooldown > 0) {
        const readyRatio = 1 - this.dashCooldown / 0.72;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 6, -Math.PI / 2, -Math.PI / 2 + readyRatio * Math.PI * 2);
        ctx.stroke();
      }

      ctx.rotate(this.facing);

      // Dynamic trailing shadow scarf
      const speedRatio = Math.min(1, Math.hypot(this.vx, this.vy) / this.speed);
      const sway = Math.sin(time * 12) * (2 + speedRatio * 4.5);
      ctx.strokeStyle = this.isDashing ? 'rgba(56, 189, 248, 0.85)' : 'rgba(168, 85, 247, 0.78)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.quadraticCurveTo(-17, sway * 0.6, -24 - speedRatio * 6, sway);
      ctx.stroke();

      // Cloak / silhouette body
      ctx.shadowBlur = 14;
      ctx.shadowColor = this.isDashing ? '#38bdf8' : '#a855f7';
      ctx.fillStyle = '#120d26';
      ctx.strokeStyle = this.isDashing ? '#38bdf8' : '#c084fc';
      ctx.lineWidth = 2.4;

      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -13);
      ctx.quadraticCurveTo(-15, 0, -10, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner hood & glowing eyes/visor
      ctx.fillStyle = '#070512';
      ctx.beginPath();
      ctx.arc(1, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(4.5, -2.5, 2, 0, Math.PI * 2);
      ctx.arc(4.5, 2.5, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  SA.Player = Player;
})(window.SA = window.SA || {});

(function (SA) {
  'use strict';

  class EffectsManager {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.slashes = [];
      this.texts = [];
      this.shakeTime = 0;
      this.shakeMagnitude = 0;
      this.hitStop = 0;
      this.flashAlpha = 0;
      this.flashColor = '#ffffff';
    }

    clear() {
      this.particles.length = 0;
      this.rings.length = 0;
      this.slashes.length = 0;
      this.texts.length = 0;
      this.shakeTime = 0;
      this.shakeMagnitude = 0;
      this.hitStop = 0;
      this.flashAlpha = 0;
    }

    addFlash(color = '#ffffff', alpha = 0.22) {
      this.flashColor = color;
      this.flashAlpha = Math.max(this.flashAlpha, alpha);
    }

    addShake(magnitude, duration = 0.18) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    addHitStop(seconds) {
      this.hitStop = Math.max(this.hitStop, seconds);
    }

    spawnBurst(x, y, color = '#c084fc', count = 14, speedMin = 60, speedMax = 240, size = 3.5) {
      const maxParticles = (SA.CONFIG && SA.CONFIG.MAX_PARTICLES) || 220;
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= maxParticles) {
          this.particles.shift();
        }
        const angle = Math.random() * Math.PI * 2;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.28 + Math.random() * 0.28,
          maxLife: 0.56,
          size: size * (0.65 + Math.random() * 0.7),
          color
        });
      }
    }

    spawnRing(x, y, maxRadius = 64, color = '#a855f7', lineWidth = 4, duration = 0.32) {
      this.rings.push({
        x,
        y,
        radius: 6,
        maxRadius,
        color,
        lineWidth,
        life: duration,
        maxLife: duration
      });
    }

    spawnSlash(x, y, angle, length = 54, color = '#38bdf8') {
      this.slashes.push({
        x,
        y,
        angle,
        length,
        color,
        life: 0.22,
        maxLife: 0.22
      });
    }

    spawnText(x, y, text, color = '#e2e8f0', scale = 1) {
      this.texts.push({
        x,
        y,
        vy: -42,
        text,
        color,
        scale,
        life: 0.85,
        maxLife: 0.85
      });
    }

    update(dt) {
      if (this.flashAlpha > 0) {
        this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.15);
      }
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeMagnitude = 0;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        const t = 1 - Math.max(0, r.life) / r.maxLife;
        r.radius = 6 + (r.maxRadius - 6) * (1 - Math.pow(1 - t, 3));
        if (r.life <= 0) this.rings.splice(i, 1);
      }

      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const s = this.slashes[i];
        s.life -= dt;
        if (s.life <= 0) this.slashes.splice(i, 1);
      }

      for (let i = this.texts.length - 1; i >= 0; i--) {
        const txt = this.texts[i];
        txt.y += txt.vy * dt;
        txt.vy *= 0.94;
        txt.life -= dt;
        if (txt.life <= 0) this.texts.splice(i, 1);
      }
    }

    getShakeOffset() {
      if (this.shakeTime <= 0 || this.shakeMagnitude <= 0) {
        return { x: 0, y: 0 };
      }
      return {
        x: (Math.random() - 0.5) * 2 * this.shakeMagnitude,
        y: (Math.random() - 0.5) * 2 * this.shakeMagnitude
      };
    }

    render(ctx) {
      ctx.save();

      // Shockwave rings
      for (const r of this.rings) {
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(1, r.lineWidth * alpha);
        ctx.shadowBlur = 14;
        ctx.shadowColor = r.color;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Shadow slash arcs
      for (const s of this.slashes) {
        const alpha = Math.max(0, s.life / s.maxLife);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 4 * alpha + 1;
        ctx.shadowBlur = 16;
        ctx.shadowColor = s.color;
        ctx.beginPath();
        ctx.moveTo(-s.length * 0.5, 0);
        ctx.quadraticCurveTo(0, -14 * alpha, s.length * 0.5, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Particles with bright inner core
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        const radius = p.size * alpha + 0.5;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();

        if (radius > 1.5) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = alpha * 0.7;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Floating text
      ctx.shadowBlur = 8;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const txt of this.texts) {
        const alpha = Math.min(1, (txt.life / txt.maxLife) * 1.4);
        ctx.globalAlpha = alpha;
        ctx.font = `800 ${Math.round(14 * txt.scale)}px "Segoe UI", sans-serif`;
        ctx.fillStyle = '#05060b';
        ctx.fillText(txt.text, txt.x + 1.5, txt.y + 1.5);
        ctx.fillStyle = txt.color;
        ctx.shadowColor = txt.color;
        ctx.fillText(txt.text, txt.x, txt.y);
      }

      ctx.restore();
    }
  }

  SA.EffectsManager = EffectsManager;
})(window.SA = window.SA || {});

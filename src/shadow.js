(function (SA) {
  'use strict';

  const C = SA.Collision;

  class ShadowSystem {
    constructor() {
      this.nodes = [];
      this.afterimages = [];
      this.nodeSpacing = 15;
      this.maxNodes = 44;
      this.nodeLifetime = 3.2;
      this.hitRadius = 34;
      this.baseDamage = 35;

      this.eclipseLoop = null;
      this._wasEclipseActive = false;
      this.targetLinks = [];
      this.cooldown = 0;
      this.lastAnchor = null;

      // Resource properties (configured per level)
      this.resourceLimited = false;
      this.maxEnergy = 100;
      this.energy = 100;
      this.costPerNode = 2.5;
      this.regenPerSec = 4.5;
      this.lowEnergyWarningTimer = 0;
      this.attacksFired = 0;
      this.attacksLanded = 0;
    }

    configure(levelConfig) {
      this.reset();
      this.resourceLimited = Boolean(levelConfig.resourceLimited);
      this.maxEnergy = levelConfig.maxEnergy || 100;
      this.energy = this.maxEnergy;
      this.costPerNode = levelConfig.costPerNode ?? 2.4;
      this.regenPerSec = levelConfig.regenPerSec ?? 4.5;
    }

    reset() {
      this.nodes.length = 0;
      this.afterimages.length = 0;
      this.eclipseLoop = null;
      this._wasEclipseActive = false;
      this.targetLinks = [];
      this.cooldown = 0;
      this.lastAnchor = null;
      this.energy = this.maxEnergy;
      this.lowEnergyWarningTimer = 0;
      this.attacksFired = 0;
      this.attacksLanded = 0;
    }

    hasReadyTrail() {
      return this.nodes.length >= 2 && this.cooldown <= 0;
    }

    getAccuracyPercent() {
      if (this.attacksFired <= 0) return 0;
      return Math.round((this.attacksLanded / this.attacksFired) * 100);
    }

    isLowEnergy() {
      return this.resourceLimited && this.energy / this.maxEnergy <= 0.25;
    }

    addEnergy(amount) {
      if (!this.resourceLimited) return;
      this.energy = C.clamp(this.energy + amount, 0, this.maxEnergy);
    }

    update(dt, player) {
      if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
      if (this.lowEnergyWarningTimer > 0) {
        this.lowEnergyWarningTimer = Math.max(0, this.lowEnergyWarningTimer - dt);
      }

      if (this.resourceLimited) {
        const regenScale = this.isLowEnergy() ? 1.35 : 1.0;
        this.energy = Math.min(this.maxEnergy, this.energy + this.regenPerSec * regenScale * dt);
      }

      // Age existing nodes
      for (let i = this.nodes.length - 1; i >= 0; i--) {
        this.nodes[i].life -= dt;
        if (this.nodes[i].life <= 0) {
          this.nodes.splice(i, 1);
        }
      }

      // Fade detonation afterimages
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= dt;
        if (this.afterimages[i].life <= 0) {
          this.afterimages.splice(i, 1);
        }
      }

      // Spawn new shadow nodes based on player movement
      if (!this.lastAnchor) {
        this.lastAnchor = { x: player.x, y: player.y };
      }

      const distMoved = C.dist(this.lastAnchor.x, this.lastAnchor.y, player.x, player.y);
      if (distMoved >= this.nodeSpacing) {
        const steps = Math.min(4, Math.floor(distMoved / this.nodeSpacing));
        const dx = (player.x - this.lastAnchor.x) / distMoved;
        const dy = (player.y - this.lastAnchor.y) / distMoved;

        for (let s = 1; s <= steps; s++) {
          const nx = this.lastAnchor.x + dx * this.nodeSpacing * s;
          const ny = this.lastAnchor.y + dy * this.nodeSpacing * s;

          if (this.resourceLimited) {
            const cost = player.isDashing ? this.costPerNode * 0.65 : this.costPerNode;
            if (this.energy < cost) {
              this.lowEnergyWarningTimer = 0.45;
              break;
            }
            this.energy -= cost;
          }

          this.nodes.push({
            x: nx,
            y: ny,
            life: this.nodeLifetime,
            maxLife: this.nodeLifetime,
            boosted: player.isDashing
          });
          if (this.nodes.length > this.maxNodes) {
            this.nodes.shift();
          }
          this.lastAnchor.x = nx;
          this.lastAnchor.y = ny;
        }
      }

      this._detectEclipseLoop();
      const isEclipseNow = Boolean(this.eclipseLoop);
      if (isEclipseNow && !this._wasEclipseActive) {
        SA.audio.playEclipseReady();
      }
      this._wasEclipseActive = isEclipseNow;
    }

    _detectEclipseLoop() {
      this.eclipseLoop = null;
      const n = this.nodes.length;
      if (n < 7) return;

      // 1. Check self-intersection between newest segment and older segments
      const latestA = this.nodes[n - 2];
      const latestB = this.nodes[n - 1];
      for (let i = n - 6; i >= 1; i--) {
        const a = this.nodes[i - 1];
        const b = this.nodes[i];
        if (C.segmentsIntersect(a, b, latestA, latestB)) {
          this.eclipseLoop = this.nodes.slice(i, n).map((pt) => ({ x: pt.x, y: pt.y }));
          return;
        }
      }

      // 2. Also detect near-closed loops (head comes within 26px of an earlier node)
      for (let i = n - 7; i >= 0; i--) {
        if (C.distSq(latestB.x, latestB.y, this.nodes[i].x, this.nodes[i].y) <= 26 * 26) {
          this.eclipseLoop = this.nodes.slice(i, n).map((pt) => ({ x: pt.x, y: pt.y }));
          return;
        }
      }
    }

    evaluateTargets(enemies, switches) {
      const markedEnemies = new Set();
      const eclipsedEnemies = new Set();
      const markedSwitches = new Set();
      this.targetLinks.length = 0;

      for (const enemy of enemies) {
        enemy.marked = false;
        enemy.eclipsed = false;
        enemy.markSource = null;
      }
      for (const sw of switches) {
        sw.targeted = false;
      }

      if (this.nodes.length < 2) {
        return { markedEnemies, eclipsedEnemies, markedSwitches };
      }

      for (const enemy of enemies) {
        if (!enemy.alive) continue;

        if (this.eclipseLoop && C.pointInPolygon(enemy.x, enemy.y, this.eclipseLoop)) {
          const center = C.polygonAreaCentroid(this.eclipseLoop);
          enemy.marked = true;
          enemy.eclipsed = true;
          enemy.markSource = center;
          markedEnemies.add(enemy);
          eclipsedEnemies.add(enemy);
          this.targetLinks.push({ x1: center.x, y1: center.y, x2: enemy.x, y2: enemy.y, eclipse: true });
          continue;
        }

        const reach = this.hitRadius + enemy.radius;
        const reachSq = reach * reach;
        let best = null;
        for (let i = 1; i < this.nodes.length; i++) {
          const a = this.nodes[i - 1];
          const b = this.nodes[i];
          const cp = C.closestPointOnSegment(enemy.x, enemy.y, a.x, a.y, b.x, b.y);
          if (cp.distSq <= reachSq && (!best || cp.distSq < best.distSq)) {
            best = cp;
          }
        }
        if (best) {
          enemy.marked = true;
          enemy.markSource = { x: best.x, y: best.y };
          markedEnemies.add(enemy);
          this.targetLinks.push({ x1: best.x, y1: best.y, x2: enemy.x, y2: enemy.y, eclipse: false });
        }
      }

      for (const sw of switches) {
        if (this.eclipseLoop && C.pointInPolygon(sw.x, sw.y, this.eclipseLoop)) {
          sw.targeted = true;
          markedSwitches.add(sw);
          continue;
        }
        const reach = this.hitRadius + sw.radius;
        const reachSq = reach * reach;
        let best = null;
        for (let i = 1; i < this.nodes.length; i++) {
          const a = this.nodes[i - 1];
          const b = this.nodes[i];
          const cp = C.closestPointOnSegment(sw.x, sw.y, a.x, a.y, b.x, b.y);
          if (cp.distSq <= reachSq && (!best || cp.distSq < best.distSq)) {
            best = cp;
          }
        }
        if (best) {
          sw.targeted = true;
          markedSwitches.add(sw);
          this.targetLinks.push({ x1: best.x, y1: best.y, x2: sw.x, y2: sw.y, eclipse: false });
        }
      }

      return { markedEnemies, eclipsedEnemies, markedSwitches };
    }

    triggerAttack(player, enemies, switches, effects, onEnemyHit, onSwitchHit) {
      if (this.cooldown > 0) return { fired: false, reason: 'cooldown' };

      if (this.nodes.length < 2) {
        SA.audio.playNoShadow();
        effects.spawnText(player.x, player.y - 28, 'Move to weave shadow!', '#94a3b8', 0.9);
        return { fired: false, reason: 'no_trail' };
      }

      this.cooldown = 0.18;
      this.attacksFired++;
      const { markedEnemies, eclipsedEnemies, markedSwitches } = this.evaluateTargets(enemies, switches);
      const isEclipse = Boolean(this.eclipseLoop && eclipsedEnemies.size > 0);
      const nodeCount = this.nodes.length;

      // Save visual afterimage of the attacking shadow ribbon
      this.afterimages.push({
        points: this.nodes.map((p) => ({ x: p.x, y: p.y })),
        eclipseLoop: this.eclipseLoop ? this.eclipseLoop.map((p) => ({ x: p.x, y: p.y })) : null,
        life: 0.28,
        maxLife: 0.28,
        isEclipse
      });

      // Spawn shadow spike slashes & particles along the trail
      for (let i = 1; i < this.nodes.length; i += 2) {
        const prev = this.nodes[i - 1];
        const curr = this.nodes[i];
        const angle = Math.atan2(curr.y - prev.y, curr.x - prev.x);
        effects.spawnSlash(curr.x, curr.y, angle + (i % 4 === 1 ? 0.6 : -0.6), isEclipse ? 58 : 42, isEclipse ? '#38bdf8' : '#c084fc');
        effects.spawnBurst(curr.x, curr.y, isEclipse ? '#38bdf8' : '#a855f7', 3, 40, 140, 2.5);
      }

      if (this.eclipseLoop) {
        const center = C.polygonAreaCentroid(this.eclipseLoop);
        effects.spawnRing(center.x, center.y, 110, '#38bdf8', 5, 0.36);
        if (eclipsedEnemies.size > 0) {
          effects.spawnText(center.x, center.y - 24, 'ECLIPSE STRIKE!', '#38bdf8', 1.2);
        }
      }

      SA.audio.playShadowAttack(nodeCount, isEclipse);
      effects.addShake(isEclipse ? 9 : 4.5, isEclipse ? 0.22 : 0.12);
      if (isEclipse && typeof effects.addFlash === 'function') {
        effects.addFlash('#38bdf8', 0.14);
      }

      // Apply damage to marked enemies
      let hitCount = 0;
      let eclipseHits = 0;
      const trailBonus = Math.min(18, Math.floor(nodeCount * 0.45));

      for (const enemy of markedEnemies) {
        const eclipsed = eclipsedEnemies.has(enemy);
        const rawDmg = (this.baseDamage + trailBonus) * (eclipsed ? 2 : 1);
        const src = enemy.markSource || this.nodes[this.nodes.length - 1];
        const slashAngle = Math.atan2(enemy.y - src.y, enemy.x - src.x);
        effects.spawnSlash(enemy.x, enemy.y, slashAngle + 0.45, eclipsed ? 62 : 46, eclipsed ? '#38bdf8' : '#e879f9');
        const dealt = onEnemyHit(enemy, rawDmg, eclipsed, src);
        if (dealt > 0) hitCount++;
        if (eclipsed) eclipseHits++;
      }

      // Activate marked switches
      for (const sw of markedSwitches) {
        onSwitchHit(sw);
      }

      // Precision hit energy refund in resource-limited levels
      if (this.resourceLimited && hitCount > 0) {
        const refund = Math.min(35, hitCount * 10 + eclipseHits * 8);
        this.addEnergy(refund);
        effects.spawnText(player.x, player.y - 34, `+${refund} ENERGY`, '#38bdf8', 0.95);
      }

      if (hitCount > 0 || markedSwitches.size > 0) {
        this.attacksLanded++;
        effects.addHitStop(isEclipse ? 0.045 : 0.024);
      }

      // Consume the trail on strike
      this.nodes.length = 0;
      this.eclipseLoop = null;
      this.targetLinks.length = 0;
      this.lastAnchor = { x: player.x, y: player.y };

      return {
        fired: true,
        hitCount,
        eclipseHits,
        switchCount: markedSwitches.size
      };
    }

    _traceSmoothPath(ctx, pts) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      if (pts.length === 2) {
        ctx.lineTo(pts[1].x, pts[1].y);
        return;
      }
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) * 0.5;
        const my = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
    }

    render(ctx, time) {
      ctx.save();

      // Render attacking afterimages
      for (const img of this.afterimages) {
        const alpha = Math.max(0, img.life / img.maxLife);
        if (img.eclipseLoop && img.eclipseLoop.length >= 3) {
          ctx.fillStyle = `rgba(56, 189, 248, ${0.26 * alpha})`;
          ctx.beginPath();
          ctx.moveTo(img.eclipseLoop[0].x, img.eclipseLoop[0].y);
          for (let i = 1; i < img.eclipseLoop.length; i++) {
            ctx.lineTo(img.eclipseLoop[i].x, img.eclipseLoop[i].y);
          }
          ctx.closePath();
          ctx.fill();
        }

        if (img.points.length >= 2) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = img.isEclipse
            ? `rgba(56, 189, 248, ${alpha})`
            : `rgba(216, 180, 254, ${alpha})`;
          ctx.lineWidth = 14 * alpha + 2;
          ctx.shadowBlur = 22;
          ctx.shadowColor = img.isEclipse ? '#38bdf8' : '#a855f7';
          this._traceSmoothPath(ctx, img.points);
          ctx.stroke();
        }
      }

      // Render live Eclipse Loop zone
      if (this.eclipseLoop && this.eclipseLoop.length >= 3) {
        const pulse = 0.14 + Math.sin(time * 8) * 0.04;
        ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.eclipseLoop[0].x, this.eclipseLoop[0].y);
        for (let i = 1; i < this.eclipseLoop.length; i++) {
          ctx.lineTo(this.eclipseLoop[i].x, this.eclipseLoop[i].y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const center = C.polygonAreaCentroid(this.eclipseLoop);
        ctx.beginPath();
        ctx.arc(center.x, center.y, 10 + Math.sin(time * 10) * 3, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Render active movement shadow trail
      if (this.nodes.length >= 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Outer shadow aura
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.42)';
        ctx.lineWidth = 22;
        ctx.shadowBlur = 18;
        ctx.shadowColor = '#8b5cf6';
        this._traceSmoothPath(ctx, this.nodes);
        ctx.stroke();

        // Inner dark core ribbon
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#140c29';
        ctx.lineWidth = 10;
        ctx.stroke();

        // Glowing core filament
        ctx.strokeStyle = this.eclipseLoop ? '#38bdf8' : '#c084fc';
        ctx.lineWidth = 3;
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.eclipseLoop ? '#38bdf8' : '#c084fc';
        ctx.stroke();

        // Node rune beads tapered by age and trail index
        const count = this.nodes.length;
        for (let i = 0; i < count; i += 2) {
          const n = this.nodes[i];
          const ageRatio = Math.max(0.2, n.life / n.maxLife);
          const posRatio = 0.45 + 0.55 * (i / Math.max(1, count - 1));
          ctx.fillStyle = n.boosted ? '#38bdf8' : '#e9d5ff';
          ctx.globalAlpha = ageRatio * 0.85;
          ctx.beginPath();
          ctx.arc(n.x, n.y, (n.boosted ? 3.4 : 2.3) * posRatio, 0, Math.PI * 2);
          ctx.fill();
          if (n.boosted) {
            ctx.globalAlpha = ageRatio * 0.32;
            ctx.beginPath();
            ctx.arc(n.x, n.y, 7 * posRatio, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Target tether preview lines from shadow trail to marked enemies/switches
        for (const link of this.targetLinks) {
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = link.eclipse ? '#38bdf8' : '#c084fc';
          ctx.lineWidth = link.eclipse ? 2 : 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(link.x1, link.y1);
          ctx.lineTo(link.x2, link.y2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      ctx.restore();
    }
  }

  SA.ShadowSystem = ShadowSystem;
})(window.SA = window.SA || {});

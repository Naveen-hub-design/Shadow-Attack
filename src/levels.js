(function (SA) {
  'use strict';

  const C = SA.Collision;

  const LEVEL_METADATA = [
    {
      id: 1,
      name: 'Shadow Awakening',
      subtitle: 'Guided Tutorial • Unlimited Shadow',
      description: 'Learn to weave your shadow trail through movement, slice foes with Shadow Attacks, and master Eclipse encirclement.',
      difficulty: 'Normal'
    },
    {
      id: 2,
      name: 'Shadow Control',
      subtitle: 'Switches • Energy Limit • Shielded Foes',
      description: 'Manage finite Shadow Energy, strike Arcane Switches to drop barriers & shatter shields, and defeat the Shadow Sentinel.',
      difficulty: 'Challenging'
    }
  ];

  class LevelController {
    constructor() {
      this.levelId = 1;
      this.config = null;
      this.phase = 0;
      this.objectiveText = '';
      this.bannerBadge = '';
      this.bannerText = '';
      this.waveLabel = '';

      this.switches = [];
      this.barriers = [];
      this.obelisks = [];
      this.pickups = [];

      this.totalWaveEnemies = 0;
      this.completed = false;
      this.tutorialDashNotified = false;
    }

    load(levelId, player, shadow, enemies, projectiles, effects) {
      this.levelId = levelId;
      this.phase = 0;
      this.completed = false;
      this.tutorialDashNotified = false;
      enemies.length = 0;
      projectiles.length = 0;
      this.switches.length = 0;
      this.barriers.length = 0;
      this.obelisks.length = 0;
      this.pickups.length = 0;

      if (levelId === 1) {
        this._setupLevel1(player, shadow, enemies, effects);
      } else {
        this._setupLevel2(player, shadow, enemies, effects);
      }
    }

    _setupLevel1(player, shadow, enemies, effects) {
      this.config = {
        id: 1,
        name: 'Shadow Awakening',
        resourceLimited: false,
        maxEnergy: 100,
        costPerNode: 0,
        regenPerSec: 0
      };
      shadow.configure(this.config);
      player.reset(480, 340);

      this.waveLabel = 'TRAINING 1 / 3';
      this.bannerBadge = 'STEP 1 • MOVEMENT';
      this.bannerText = 'Move with WASD or Arrow Keys to weave a glowing Shadow Trail behind you.';
      this.objectiveText = 'Move around to create your Shadow Trail';
      effects.spawnRing(player.x, player.y, 70, '#c084fc', 3, 0.45);
    }

    _setupLevel2(player, shadow, enemies, effects) {
      this.config = {
        id: 2,
        name: 'Shadow Control',
        resourceLimited: true,
        maxEnergy: 100,
        costPerNode: 2.15,
        regenPerSec: 3.8
      };
      shadow.configure(this.config);
      player.reset(480, 480);

      // Void barriers dividing mid-arena lanes
      this.barriers.push(
        { id: 'b_west', x: 240, y: 205, w: 22, h: 175, active: true, color: '#6366f1' },
        { id: 'b_east', x: 698, y: 205, w: 22, h: 175, active: true, color: '#6366f1' }
      );

      // Environmental switches linked to barriers (and Sentinel locks in Wave 3)
      this.switches.push(
        {
          id: 'sw_west',
          label: 'WEST CONDUIT',
          x: 145,
          y: 292,
          radius: 20,
          active: false,
          targeted: false,
          targetBarrierId: 'b_west',
          mode: 'barrier',
          cooldown: 0
        },
        {
          id: 'sw_east',
          label: 'EAST CONDUIT',
          x: 815,
          y: 292,
          radius: 20,
          active: false,
          targeted: false,
          targetBarrierId: 'b_east',
          mode: 'barrier',
          cooldown: 0
        }
      );

      // Interactive Resonance Obelisk (shockwave stun + armor strip)
      this.obelisks.push({
        id: 'obelisk_center',
        label: 'PULSE OBELISK',
        x: 480,
        y: 300,
        radius: 22,
        pulseRadius: 235,
        cooldown: 0,
        maxCooldown: 5.5,
        targeted: false
      });

      // Shadow Energy Crystals
      const pickupSpots = [
        { x: 145, y: 125 },
        { x: 815, y: 125 },
        { x: 145, y: 490 },
        { x: 815, y: 490 }
      ];
      for (const spot of pickupSpots) {
        this.pickups.push({
          x: spot.x,
          y: spot.y,
          radius: 13,
          amount: 34,
          active: true,
          respawnTimer: 0,
          respawnDuration: 9.5
        });
      }

      // Spawn Wave 1 of Level 2
      this._spawnLevel2Wave1(enemies);
      effects.spawnRing(player.x, player.y, 70, '#38bdf8', 3, 0.45);
    }

    _spawnLevel2Wave1(enemies) {
      this.phase = 0;
      enemies.push(
        new SA.Enemy('stalker', 170, 140),
        new SA.Enemy('stalker', 790, 140),
        new SA.Enemy('stalker', 480, 115),
        new SA.Enemy('warden', 480, 185)
      );
      this.totalWaveEnemies = enemies.length;
      this.waveLabel = 'WAVE 1 / 3';
      this.bannerBadge = 'SHADOW CONTROL';
      this.bannerText = 'Weaving drains Shadow Energy! Strike the central Pulse Obelisk to stun & strip Warden armor.';
      this.objectiveText = 'Defeat Wave 1 foes (4 remaining)';
    }

    _spawnLevel2Wave2(enemies, effects) {
      this.phase = 1;
      // Re-arm barriers so switches remain meaningful if already opened
      for (const b of this.barriers) b.active = true;
      for (const sw of this.switches) {
        sw.active = false;
        sw.mode = 'barrier';
        sw.label = sw.id === 'sw_west' ? 'WEST CONDUIT' : 'EAST CONDUIT';
      }

      enemies.push(
        new SA.Enemy('striker', 120, 120),
        new SA.Enemy('striker', 840, 120),
        new SA.Enemy('striker', 480, 110),
        new SA.Enemy('warden', 325, 220),
        new SA.Enemy('warden', 635, 220)
      );
      this.totalWaveEnemies = enemies.length;
      this.waveLabel = 'WAVE 2 / 3';
      this.bannerBadge = 'WAVE 2 • BARRIERS ARMED';
      this.bannerText = 'Hit Conduit Switches with your Shadow Attack to drop barriers & collect Shadow Crystals!';
      this.objectiveText = `Defeat Wave 2 foes (${enemies.length} remaining)`;
      effects.spawnRing(480, 300, 180, '#a855f7', 3, 0.45);
    }

    _spawnLevel2Wave3(enemies, effects) {
      this.phase = 2;
      // Open barriers for boss fight mobility and convert switches into Sanctum Locks
      for (const b of this.barriers) b.active = false;
      for (const sw of this.switches) {
        sw.active = false;
        sw.mode = 'sentinel_lock';
        sw.label = 'SANCTUM LOCK';
      }

      const boss = new SA.Enemy('sentinel', 480, 150, { invulnerable: true });
      enemies.push(
        boss,
        new SA.Enemy('stalker', 150, 130),
        new SA.Enemy('stalker', 810, 130)
      );
      this.totalWaveEnemies = enemies.length;
      this.waveLabel = 'FINAL BOSS';
      this.bannerBadge = 'SANCTUM SHIELDED';
      this.bannerText = 'Shadow Sentinel is INVULNERABLE! Strike BOTH Sanctum Locks with your shadow to break its shield!';
      this.objectiveText = 'Activate Sanctum Locks (0/2) & defeat Sentinel';
      effects.spawnRing(boss.x, boss.y, 130, '#f43f5e', 4, 0.5);
      effects.addShake(7, 0.25);
    }

    getAllSwitchesAndObelisks() {
      // Both switches and ready obelisks can be struck by Shadow Attacks
      const targets = [...this.switches];
      for (const ob of this.obelisks) {
        if (ob.cooldown <= 0) targets.push(ob);
      }
      return targets;
    }

    handleTargetHit(target, enemies, shadow, effects) {
      if (target.id === 'obelisk_center') {
        if (target.cooldown > 0) return false;
        target.cooldown = target.maxCooldown;
        SA.audio.playSwitch();
        effects.spawnRing(target.x, target.y, target.pulseRadius, '#38bdf8', 6, 0.45);
        effects.spawnBurst(target.x, target.y, '#38bdf8', 24, 90, 290, 4);
        effects.spawnText(target.x, target.y - 34, 'OBELISK PULSE!', '#38bdf8', 1.2);
        effects.addShake(8, 0.22);

        for (const e of enemies) {
          if (!e.alive) continue;
          if (C.dist(target.x, target.y, e.x, e.y) <= target.pulseRadius + e.radius) {
            e.stun(2.0);
            e.takeDamage(38, true, target, effects);
          }
        }
        return true;
      }

      // Environmental Switch
      if (target.active) return false;
      target.active = true;
      SA.audio.playSwitch();
      effects.spawnRing(target.x, target.y, 72, '#38bdf8', 4, 0.35);
      effects.spawnBurst(target.x, target.y, '#38bdf8', 18, 70, 220, 3.5);

      if (target.mode === 'barrier') {
        const barrier = this.barriers.find((b) => b.id === target.targetBarrierId);
        if (barrier && barrier.active) {
          barrier.active = false;
          effects.spawnBurst(barrier.x + barrier.w / 2, barrier.y + barrier.h / 2, '#6366f1', 20, 60, 220, 4);
        }
        shadow.addEnergy(18);
        effects.spawnText(target.x, target.y - 26, 'BARRIER LOWERED! +18 ENERGY', '#38bdf8', 1.0);
      } else if (target.mode === 'sentinel_lock') {
        const activeCount = this.switches.filter((s) => s.active).length;
        effects.spawnText(target.x, target.y - 26, `LOCK ${activeCount}/2 UNLOCKED`, '#fbbf24', 1.05);
        if (activeCount >= this.switches.length) {
          const boss = enemies.find((e) => e.alive && e.type === 'sentinel');
          if (boss) {
            boss.invulnerable = false;
            boss.stun(1.4);
            effects.spawnRing(boss.x, boss.y, 120, '#fbbf24', 5, 0.45);
            effects.spawnText(boss.x, boss.y - 44, 'SHIELD SHATTERED!', '#fbbf24', 1.25);
          }
          this.bannerBadge = 'SHIELD BROKEN';
          this.bannerText = 'The Shadow Sentinel is exposed! Encircle and finish it!';
        }
      }
      return true;
    }

    update(dt, player, shadow, enemies, effects) {
      if (this.completed) return;

      // Update obelisk cooldowns
      for (const ob of this.obelisks) {
        if (ob.cooldown > 0) ob.cooldown = Math.max(0, ob.cooldown - dt);
      }

      // Update pickups & player collection
      for (const pk of this.pickups) {
        if (!pk.active) {
          pk.respawnTimer -= dt;
          if (pk.respawnTimer <= 0) {
            pk.active = true;
            effects.spawnRing(pk.x, pk.y, 30, '#c084fc', 2, 0.25);
          }
          continue;
        }
        if (C.circleIntersectsCircle(player.x, player.y, player.radius + 4, pk.x, pk.y, pk.radius)) {
          pk.active = false;
          pk.respawnTimer = pk.respawnDuration;
          shadow.addEnergy(pk.amount);
          SA.audio.playPickup();
          effects.spawnBurst(pk.x, pk.y, '#c084fc', 12, 50, 170, 3);
          effects.spawnText(pk.x, pk.y - 16, `+${pk.amount} SHADOW`, '#c084fc', 0.95);
        }
      }

      const aliveCount = enemies.filter((e) => e.alive).length;

      if (this.levelId === 1) {
        this._updateLevel1(player, shadow, enemies, aliveCount, effects);
      } else {
        this._updateLevel2(enemies, aliveCount, effects);
      }
    }

    _pickSafeSpawn(x, y, player) {
      if (C.dist(x, y, player.x, player.y) >= 165) {
        return { x, y };
      }
      const candidates = [
        { x: 140, y: 130 },
        { x: 820, y: 130 },
        { x: 140, y: 490 },
        { x: 820, y: 490 }
      ];
      let best = candidates[0];
      let bestDist = -1;
      for (const pt of candidates) {
        const d = C.dist(pt.x, pt.y, player.x, player.y);
        if (d > bestDist) {
          bestDist = d;
          best = pt;
        }
      }
      return best;
    }

    _updateLevel1(player, shadow, enemies, aliveCount, effects) {
      if (this.phase === 0) {
        const progress = Math.min(100, Math.round((player.distanceMoved / 160) * 100));
        this.objectiveText = `Move to weave shadow (${progress}%)`;
        if (player.distanceMoved >= 160 && shadow.nodes.length >= 5) {
          this.phase = 1;
          enemies.push(new SA.Enemy('dummy', 640, 260));
          this.waveLabel = 'TRAINING 2 / 3';
          this.bannerBadge = 'STEP 2 • SHADOW ATTACK';
          this.bannerText = 'Move past the Training Shade to MARK it purple, then press SPACE or CLICK to strike!';
          this.objectiveText = 'Defeat the Training Shade with a Shadow Attack';
          effects.spawnRing(640, 260, 56, '#a78bfa', 3, 0.4);
        }
      } else if (this.phase === 1) {
        if (aliveCount === 0) {
          this.phase = 2;
          enemies.push(
            new SA.Enemy('dummy', 320, 220),
            new SA.Enemy('dummy', 640, 220)
          );
          this.waveLabel = 'TRAINING 3 / 3';
          this.bannerBadge = 'STEP 3 • DASH & ECLIPSE';
          this.bannerText = 'Press SHIFT while moving to Shadow Dash! Loop your trail around foes for 2× ECLIPSE damage!';
          this.objectiveText = 'Defeat both Training Shades (2 remaining)';
          effects.spawnRing(320, 220, 48, '#38bdf8', 3, 0.35);
          effects.spawnRing(640, 220, 48, '#38bdf8', 3, 0.35);
        }
      } else if (this.phase === 2) {
        if (player.dashCount > 0 && !this.tutorialDashNotified) {
          this.tutorialDashNotified = true;
          effects.spawnText(player.x, player.y - 32, 'SHADOW DASH!', '#38bdf8', 1.05);
          effects.spawnRing(player.x, player.y, 48, '#38bdf8', 2.5, 0.3);
        }
        this.objectiveText = `Defeat Training Shades (${aliveCount} remaining)`;
        if (aliveCount === 0) {
          this.phase = 3;
          const wave2Spots = [
            [140, 140], [820, 140], [140, 490], [820, 490]
          ];
          for (const [sx, sy] of wave2Spots) {
            const safe = this._pickSafeSpawn(sx, sy, player);
            const foe = new SA.Enemy('stalker', safe.x, safe.y);
            foe.stunTimer = 0.35;
            enemies.push(foe);
          }
          this.waveLabel = 'WAVE 2 / 3';
          this.bannerBadge = 'AWAKENING WAVE';
          this.bannerText = 'Shade Stalkers incoming! Keep moving to carve shadow trails and cut them down.';
          this.objectiveText = 'Defeat Shade Stalkers (4 remaining)';
          effects.spawnRing(480, 300, 150, '#a855f7', 3, 0.4);
        }
      } else if (this.phase === 3) {
        this.objectiveText = `Defeat Shade Stalkers (${aliveCount} remaining)`;
        if (aliveCount === 0) {
          this.phase = 4;
          const wave3Specs = [
            ['stalker', 160, 130],
            ['stalker', 800, 130],
            ['stalker', 480, 110],
            ['striker', 160, 470],
            ['striker', 800, 470]
          ];
          for (const [type, sx, sy] of wave3Specs) {
            const safe = this._pickSafeSpawn(sx, sy, player);
            const foe = new SA.Enemy(type, safe.x, safe.y);
            foe.stunTimer = 0.45;
            enemies.push(foe);
          }
          this.waveLabel = 'FINAL WAVE';
          this.bannerBadge = 'FINAL AWAKENING';
          this.bannerText = 'Watch out for orange Void Strikers—dodge their dash lines and trap them in your shadow!';
          this.objectiveText = 'Clear Final Wave (5 remaining)';
          effects.spawnRing(480, 300, 180, '#f43f5e', 3, 0.45);
        }
      } else if (this.phase === 4) {
        this.objectiveText = `Clear Final Wave (${aliveCount} remaining)`;
        if (aliveCount === 0) {
          this.completed = true;
        }
      }
    }

    _updateLevel2(enemies, aliveCount, effects) {
      if (this.phase === 0) {
        this.objectiveText = `Defeat Wave 1 foes (${aliveCount} remaining)`;
        if (aliveCount === 0) {
          this._spawnLevel2Wave2(enemies, effects);
        }
      } else if (this.phase === 1) {
        this.objectiveText = `Defeat Wave 2 foes (${aliveCount} remaining)`;
        if (aliveCount === 0) {
          this._spawnLevel2Wave3(enemies, effects);
        }
      } else if (this.phase === 2) {
        const activeLocks = this.switches.filter((s) => s.active).length;
        const boss = enemies.find((e) => e.alive && e.type === 'sentinel');
        if (boss && boss.invulnerable) {
          this.objectiveText = `Strike Sanctum Locks (${activeLocks}/2)`;
        } else {
          this.objectiveText = `Eliminate Shadow Sentinel & guards (${aliveCount} left)`;
        }
        if (aliveCount === 0) {
          this.completed = true;
        }
      }
    }

    renderEnvironment(ctx, time) {
      ctx.save();

      // Level 1 Tutorial arena waypoint ring during Phase 0
      if (this.levelId === 1 && this.phase === 0) {
        const pulseR = 46 + Math.sin(time * 4) * 6;
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(480, 340, pulseR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(192, 132, 252, 0.75)';
        ctx.font = '700 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MOVE WITH WASD / ARROWS', 480, 275);
        ctx.restore();
      }

      // Floor conduit lines from switches to barriers / sentinel zone
      for (const sw of this.switches) {
        let tx = 480;
        let ty = 150;
        if (sw.mode === 'barrier') {
          const b = this.barriers.find((item) => item.id === sw.targetBarrierId);
          if (b) {
            tx = b.x + b.w / 2;
            ty = b.y + b.h / 2;
          }
        }
        ctx.save();
        ctx.strokeStyle = sw.active ? 'rgba(56, 189, 248, 0.48)' : 'rgba(168, 85, 247, 0.3)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -time * 28;
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        // Traveling energy orb along conduit
        const flowT = (time * 0.75) % 1;
        const ox = sw.x + (tx - sw.x) * flowT;
        const oy = sw.y + (ty - sw.y) * flowT;
        ctx.setLineDash([]);
        ctx.fillStyle = sw.active ? '#38bdf8' : (sw.mode === 'sentinel_lock' ? '#fbbf24' : '#c084fc');
        ctx.beginPath();
        ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Obelisk pulse aura ring preview
      for (const ob of this.obelisks) {
        ctx.save();
        ctx.translate(ob.x, ob.y);
        ctx.strokeStyle = ob.cooldown <= 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(148, 163, 184, 0.12)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, ob.pulseRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (ob.targeted && ob.cooldown <= 0) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.shadowBlur = 16;
          ctx.shadowColor = '#38bdf8';
          ctx.beginPath();
          ctx.arc(0, 0, ob.radius + 9, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Obelisk crystal base
        ctx.fillStyle = ob.cooldown <= 0 ? '#0c1d38' : '#111626';
        ctx.strokeStyle = ob.cooldown <= 0 ? '#38bdf8' : '#475569';
        ctx.lineWidth = 2.5;
        ctx.shadowBlur = ob.cooldown <= 0 ? 18 : 0;
        ctx.shadowColor = '#38bdf8';
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + time * 0.6;
          const r = ob.radius;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cooldown arc
        if (ob.cooldown > 0) {
          const ratio = 1 - ob.cooldown / ob.maxCooldown;
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, ob.radius + 6, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = ob.cooldown <= 0 ? '#bae6fd' : '#64748b';
        ctx.font = '700 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ob.cooldown <= 0 ? 'PULSE READY' : 'RECHARGING', 0, ob.radius + 17);
        ctx.restore();
      }

      // Environmental Switches
      for (const sw of this.switches) {
        ctx.save();
        ctx.translate(sw.x, sw.y);

        if (sw.targeted && !sw.active) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.shadowBlur = 14;
          ctx.shadowColor = '#38bdf8';
          ctx.beginPath();
          ctx.arc(0, 0, sw.radius + 8, 0, Math.PI * 2);
          ctx.stroke();
        }

        const swColor = sw.active
          ? '#38bdf8'
          : sw.mode === 'sentinel_lock'
            ? '#fbbf24'
            : '#c084fc';

        ctx.fillStyle = sw.active ? 'rgba(56, 189, 248, 0.25)' : 'rgba(168, 85, 247, 0.16)';
        ctx.strokeStyle = swColor;
        ctx.lineWidth = 2.5;
        ctx.shadowBlur = 14;
        ctx.shadowColor = swColor;
        ctx.beginPath();
        ctx.arc(0, 0, sw.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = swColor;
        ctx.beginPath();
        ctx.arc(0, 0, sw.active ? 8 : 5 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = swColor;
        ctx.font = '700 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sw.active ? 'ACTIVE' : sw.label, 0, sw.radius + 15);
        if (!sw.active && sw.mode === 'sentinel_lock') {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
          ctx.font = '700 9px "Segoe UI", sans-serif';
          ctx.fillText('SHADOW STRIKE', 0, -sw.radius - 11);
        }
        ctx.restore();
      }

      // Void Barriers (and floor socket outline when lowered)
      for (const b of this.barriers) {
        if (!b.active) {
          ctx.save();
          ctx.strokeStyle = 'rgba(99, 102, 241, 0.18)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 6]);
          ctx.strokeRect(b.x, b.y, b.w, b.h);
          ctx.restore();
          continue;
        }
        ctx.save();
        ctx.fillStyle = 'rgba(99, 102, 241, 0.24)';
        ctx.strokeStyle = '#818cf8';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#6366f1';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeRect(b.x, b.y, b.w, b.h);

        // Energy scanlines inside barrier
        ctx.strokeStyle = 'rgba(199, 210, 254, 0.5)';
        ctx.lineWidth = 1.5;
        const offset = (time * 40) % 20;
        for (let y = b.y + offset; y < b.y + b.h; y += 20) {
          ctx.beginPath();
          ctx.moveTo(b.x + 3, y);
          ctx.lineTo(b.x + b.w - 3, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Shadow Energy Crystals (with respawn socket timer)
      for (const pk of this.pickups) {
        if (!pk.active) {
          const progress = 1 - Math.max(0, pk.respawnTimer) / pk.respawnDuration;
          ctx.save();
          ctx.translate(pk.x, pk.y);
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.2)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, pk.radius + 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
          ctx.beginPath();
          ctx.arc(0, 0, pk.radius + 2, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          continue;
        }
        ctx.save();
        const bob = Math.sin(time * 4 + pk.x) * 3;
        ctx.translate(pk.x, pk.y + bob);
        ctx.rotate(time * 1.8);
        ctx.fillStyle = '#c084fc';
        ctx.strokeStyle = '#e9d5ff';
        ctx.lineWidth = 1.8;
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#a855f7';
        ctx.beginPath();
        ctx.moveTo(0, -pk.radius);
        ctx.lineTo(pk.radius * 0.72, 0);
        ctx.lineTo(0, pk.radius);
        ctx.lineTo(-pk.radius * 0.72, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  SA.LevelController = LevelController;
  SA.LEVEL_METADATA = LEVEL_METADATA;
})(window.SA = window.SA || {});

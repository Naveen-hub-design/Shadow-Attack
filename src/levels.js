(function (SA) {
  'use strict';

  const C = SA.Collision;

  const LEVEL_METADATA = [
    {
      id: 1,
      name: 'Shadow Awakening',
      subtitle: 'Guided Tutorial • Unlimited Shadow',
      description: 'Learn to weave your shadow trail through movement, slice foes with Shadow Attacks, and master Eclipse encirclement.',
      difficulty: 'Beginner'
    },
    {
      id: 2,
      name: 'The Forgotten Forest',
      subtitle: 'Switches • Energy Limit • Shielded Foes',
      description: 'Manage finite Shadow Energy, strike Arcane Switches to drop barriers & shatter shields, and defeat the Shadow Sentinel.',
      difficulty: 'Easy–Medium'
    },
    {
      id: 3,
      name: 'The Shadow Dungeon',
      subtitle: 'Moving Blocks • Traps • Timed Switches',
      description: 'Navigate shifting dungeon blocks, evade telegraphed traps, and clear timed rune trials under energy limits.',
      difficulty: 'Medium'
    },
    {
      id: 4,
      name: 'Eclipse Fortress',
      subtitle: 'Multi-Wave • Fortress Gates • Dual Obelisks',
      description: 'Breach fortress defenses through waves of Strikers and Wardens using multiple linked environmental switches.',
      difficulty: 'Hard'
    },
    {
      id: 5,
      name: 'The Eternal Eclipse',
      subtitle: 'Final Boss • Shadow Lord • 3 Phases',
      description: 'Confront the Shadow Lord in a multi-phase final boss battle amid eclipse hazards to claim ultimate victory.',
      difficulty: 'Very Hard'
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
      this.traps = [];

      this.totalWaveEnemies = 0;
      this.completed = false;
      this.tutorialDashNotified = false;
      this.levelTime = 0;
      this.crystalsCollected = 0;
    }

    load(levelId, player, shadow, enemies, projectiles, effects) {
      this.levelId = levelId;
      this.phase = 0;
      this.completed = false;
      this.tutorialDashNotified = false;
      this.levelTime = 0;
      this.crystalsCollected = 0;
      enemies.length = 0;
      projectiles.length = 0;
      this.switches.length = 0;
      this.barriers.length = 0;
      this.obelisks.length = 0;
      this.pickups.length = 0;
      this.traps.length = 0;

      if (levelId === 1) {
        this._setupLevel1(player, shadow, enemies, effects);
      } else if (levelId === 2) {
        this._setupLevel2(player, shadow, enemies, effects);
      } else if (levelId === 3) {
        this._setupLevel3(player, shadow, enemies, effects);
      } else if (levelId === 4) {
        this._setupLevel4(player, shadow, enemies, effects);
      } else {
        this._setupLevel5(player, shadow, enemies, effects);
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
        name: 'The Forgotten Forest',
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
        isObelisk: true,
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
      this.bannerBadge = 'THE FORGOTTEN FOREST';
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
      effects.spawnText(480, 220, 'WAVE 2 INCOMING', '#c084fc', 1.25);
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

    /* ==================== LEVEL 3: THE SHADOW DUNGEON ==================== */
    _setupLevel3(player, shadow, enemies, effects) {
      this.config = {
        id: 3,
        name: 'The Shadow Dungeon',
        resourceLimited: true,
        maxEnergy: 100,
        costPerNode: 2.25,
        regenPerSec: 3.6
      };
      shadow.configure(this.config);
      player.reset(480, 505);

      // Moving dungeon stone platforms/blocks
      this.barriers.push(
        {
          id: 'mb_west',
          kind: 'moving_block',
          x: 230,
          y: 230,
          baseX: 230,
          baseY: 230,
          w: 72,
          h: 24,
          axis: 'y',
          range: 90,
          speed: 1.5,
          phaseOffset: 0,
          active: true
        },
        {
          id: 'mb_east',
          kind: 'moving_block',
          x: 658,
          y: 230,
          baseX: 658,
          baseY: 230,
          w: 72,
          h: 24,
          axis: 'y',
          range: 90,
          speed: 1.5,
          phaseOffset: Math.PI,
          active: true
        },
        {
          id: 'b_vault',
          x: 425,
          y: 280,
          w: 110,
          h: 22,
          active: false,
          color: '#818cf8'
        }
      );

      // Telegraphed floor void traps
      this.traps.push(
        { id: 'trap_1', x: 345, y: 155, w: 68, h: 68, cycle: 4.4, warnDuration: 0.95, activeDuration: 1.05, timer: 0.4, state: 'idle' },
        { id: 'trap_2', x: 547, y: 375, w: 68, h: 68, cycle: 4.4, warnDuration: 0.95, activeDuration: 1.05, timer: 2.6, state: 'idle' }
      );

      // Chrono Runes (activated in Wave 2 timed challenge)
      this.switches.push(
        {
          id: 'sw_chrono_a',
          label: 'CHRONO RUNE A',
          x: 145,
          y: 300,
          radius: 20,
          active: false,
          targeted: false,
          mode: 'chrono',
          timedDuration: 9.0,
          timer: 0,
          disabled: true
        },
        {
          id: 'sw_chrono_b',
          label: 'CHRONO RUNE B',
          x: 815,
          y: 300,
          radius: 20,
          active: false,
          targeted: false,
          mode: 'chrono',
          timedDuration: 9.0,
          timer: 0,
          disabled: true
        }
      );

      // Shadow Crystals
      for (const spot of [
        { x: 140, y: 125, amount: 34 },
        { x: 820, y: 125, amount: 34 },
        { x: 140, y: 495, amount: 34 },
        { x: 820, y: 495, amount: 34 }
      ]) {
        this.pickups.push({
          x: spot.x,
          y: spot.y,
          radius: 13,
          amount: spot.amount,
          active: true,
          respawnTimer: 0,
          respawnDuration: 9.0
        });
      }

      // Wave 1: Dungeon Patrol
      this.phase = 0;
      enemies.push(
        new SA.Enemy('stalker', 175, 130),
        new SA.Enemy('stalker', 785, 130),
        new SA.Enemy('striker', 320, 120),
        new SA.Enemy('striker', 640, 120)
      );
      this.waveLabel = 'WAVE 1 / 3';
      this.bannerBadge = 'THE SHADOW DUNGEON';
      this.bannerText = 'Watch out for shifting dungeon blocks and glowing amber Floor Traps!';
      this.objectiveText = 'Clear Dungeon Patrol (4 remaining)';
      effects.spawnRing(player.x, player.y, 70, '#818cf8', 3, 0.45);
    }

    _spawnLevel3Wave2(enemies, effects) {
      this.phase = 1;
      const vault = this.barriers.find((b) => b.id === 'b_vault');
      if (vault) vault.active = true;
      for (const sw of this.switches) {
        sw.disabled = false;
        sw.active = false;
        sw.timer = 0;
      }

      enemies.push(
        new SA.Enemy('warden', 350, 180),
        new SA.Enemy('warden', 610, 180),
        new SA.Enemy('striker', 160, 135),
        new SA.Enemy('striker', 800, 135)
      );
      this.waveLabel = 'WAVE 2 / 3';
      this.bannerBadge = 'TIMED RUNE TRIAL';
      this.bannerText = 'Strike BOTH Chrono Runes within 9s to shatter the Vault Barrier and stun Wardens!';
      this.objectiveText = 'Light both Chrono Runes (0/2) & defeat Wave 2';
      effects.spawnRing(480, 290, 150, '#818cf8', 3, 0.45);
      effects.spawnText(480, 220, 'TIMED RUNE TRIAL', '#818cf8', 1.25);
    }

    _spawnLevel3Wave3(enemies, effects) {
      this.phase = 2;
      const vault = this.barriers.find((b) => b.id === 'b_vault');
      if (vault) vault.active = false;

      const keeper = new SA.Enemy('sentinel', 480, 145, { hp: 240, invulnerable: false });
      keeper.name = 'Dungeon Sentinel';
      enemies.push(
        keeper,
        new SA.Enemy('stalker', 165, 135),
        new SA.Enemy('stalker', 795, 135)
      );
      this.waveLabel = 'DUNGEON GUARDIAN';
      this.bannerBadge = 'DUNGEON KEEPER';
      this.bannerText = 'The Dungeon Sentinel awakens! Use moving blocks for cover and Eclipse it down!';
      this.objectiveText = 'Defeat Dungeon Sentinel & guards (3 left)';
      effects.spawnRing(keeper.x, keeper.y, 120, '#818cf8', 4, 0.45);
      effects.addShake(6, 0.22);
    }

    /* ==================== LEVEL 4: ECLIPSE FORTRESS ==================== */
    _setupLevel4(player, shadow, enemies, effects) {
      this.config = {
        id: 4,
        name: 'Eclipse Fortress',
        resourceLimited: true,
        maxEnergy: 110,
        costPerNode: 2.3,
        regenPerSec: 3.6
      };
      shadow.configure(this.config);
      player.reset(480, 515);

      // Fortress bastion walls + removable gates + moving crusher
      this.barriers.push(
        { id: 'b_bastion_nw', x: 265, y: 155, w: 74, h: 24, active: true, color: '#a855f7' },
        { id: 'b_bastion_ne', x: 621, y: 155, w: 74, h: 24, active: true, color: '#a855f7' },
        { id: 'b_gate_w', x: 185, y: 270, w: 22, h: 130, active: true, color: '#f43f5e' },
        { id: 'b_gate_c', x: 425, y: 245, w: 110, h: 22, active: true, color: '#f43f5e' },
        { id: 'b_gate_e', x: 753, y: 270, w: 22, h: 130, active: true, color: '#f43f5e' },
        {
          id: 'mb_fort_crusher',
          kind: 'moving_block',
          x: 445,
          y: 365,
          baseX: 445,
          baseY: 365,
          w: 70,
          h: 22,
          axis: 'x',
          range: 135,
          speed: 1.75,
          phaseOffset: 0,
          active: true
        }
      );

      // Fortress floor traps
      this.traps.push(
        { id: 'f_trap_1', x: 105, y: 190, w: 62, h: 62, cycle: 4.0, warnDuration: 0.85, activeDuration: 1.0, timer: 0.3, state: 'idle' },
        { id: 'f_trap_2', x: 793, y: 190, w: 62, h: 62, cycle: 4.0, warnDuration: 0.85, activeDuration: 1.0, timer: 2.3, state: 'idle' },
        { id: 'f_trap_3', x: 449, y: 440, w: 62, h: 62, cycle: 4.5, warnDuration: 0.9, activeDuration: 1.0, timer: 1.2, state: 'idle' }
      );

      // 3 Fortress Switches
      this.switches.push(
        { id: 'sw_f_west', label: 'WEST GATE', x: 115, y: 335, radius: 19, active: false, targeted: false, targetBarrierId: 'b_gate_w', mode: 'barrier' },
        { id: 'sw_f_center', label: 'INNER GATE', x: 480, y: 315, radius: 19, active: false, targeted: false, targetBarrierId: 'b_gate_c', mode: 'barrier' },
        { id: 'sw_f_east', label: 'EAST GATE', x: 845, y: 335, radius: 19, active: false, targeted: false, targetBarrierId: 'b_gate_e', mode: 'barrier' }
      );

      // Dual Fortress Obelisks
      this.obelisks.push(
        { id: 'obelisk_left', isObelisk: true, label: 'WEST OBELISK', x: 302, y: 300, radius: 20, pulseRadius: 215, cooldown: 0, maxCooldown: 5.5, targeted: false },
        { id: 'obelisk_right', isObelisk: true, label: 'EAST OBELISK', x: 658, y: 300, radius: 20, pulseRadius: 215, cooldown: 0, maxCooldown: 5.5, targeted: false }
      );

      // Shadow Crystals
      for (const spot of [
        { x: 115, y: 115, amount: 36 },
        { x: 845, y: 115, amount: 36 },
        { x: 115, y: 500, amount: 36 },
        { x: 845, y: 500, amount: 36 }
      ]) {
        this.pickups.push({
          x: spot.x,
          y: spot.y,
          radius: 13,
          amount: spot.amount,
          active: true,
          respawnTimer: 0,
          respawnDuration: 8.5
        });
      }

      this.phase = 0;
      enemies.push(
        new SA.Enemy('stalker', 140, 120),
        new SA.Enemy('stalker', 820, 120),
        new SA.Enemy('stalker', 480, 105),
        new SA.Enemy('striker', 310, 105),
        new SA.Enemy('striker', 650, 105),
        new SA.Enemy('warden', 480, 185)
      );
      this.waveLabel = 'WAVE 1 / 3';
      this.bannerBadge = 'ECLIPSE FORTRESS';
      this.bannerText = 'Breach the Fortress! Drop Gates via Switches and chain Dual Obelisks to shatter armor.';
      this.objectiveText = 'Clear Fortress Vanguard (6 remaining)';
      effects.spawnRing(player.x, player.y, 70, '#e879f9', 3, 0.45);
    }

    _spawnLevel4Wave2(enemies, effects) {
      this.phase = 1;
      for (const sw of this.switches) {
        sw.active = false;
        sw.mode = 'barrier';
        const b = this.barriers.find((item) => item.id === sw.targetBarrierId);
        if (b) b.active = true;
      }

      enemies.push(
        new SA.Enemy('warden', 220, 145),
        new SA.Enemy('warden', 480, 120),
        new SA.Enemy('warden', 740, 145),
        new SA.Enemy('striker', 130, 215),
        new SA.Enemy('striker', 830, 215),
        new SA.Enemy('striker', 480, 200)
      );
      this.waveLabel = 'WAVE 2 / 3';
      this.bannerBadge = 'IRON PHALANX';
      this.bannerText = 'Three Aegis Wardens & Void Strikers! Use Obelisks and Eclipse Loops to break their formation.';
      this.objectiveText = 'Defeat Fortress Phalanx (6 remaining)';
      effects.spawnRing(480, 280, 170, '#f43f5e', 3, 0.45);
      effects.spawnText(480, 220, 'IRON PHALANX', '#f43f5e', 1.25);
    }

    _spawnLevel4Wave3(enemies, effects) {
      this.phase = 2;
      for (const sw of this.switches) {
        sw.active = false;
        sw.mode = 'sentinel_lock';
        sw.label = 'FORTRESS LOCK';
        const b = this.barriers.find((item) => item.id === sw.targetBarrierId);
        if (b) b.active = false;
      }

      const boss = new SA.Enemy('sentinel', 480, 130, { hp: 310, invulnerable: true });
      boss.name = 'Fortress Sentinel';
      enemies.push(
        boss,
        new SA.Enemy('warden', 320, 175),
        new SA.Enemy('striker', 145, 135),
        new SA.Enemy('striker', 815, 135)
      );
      this.waveLabel = 'FORTRESS FINALE';
      this.bannerBadge = 'TRIPLE SEAL LOCKED';
      this.bannerText = 'Strike ALL THREE Fortress Locks with your shadow to expose the Fortress Sentinel!';
      this.objectiveText = 'Activate Fortress Locks (0/3) & clear finale';
      effects.spawnRing(boss.x, boss.y, 140, '#f43f5e', 4, 0.5);
      effects.addShake(8, 0.26);
    }

    /* ==================== LEVEL 5: THE ETERNAL ECLIPSE ==================== */
    _setupLevel5(player, shadow, enemies, effects) {
      this.config = {
        id: 5,
        name: 'The Eternal Eclipse',
        resourceLimited: true,
        maxEnergy: 120,
        costPerNode: 2.1,
        regenPerSec: 4.5
      };
      shadow.configure(this.config);
      player.reset(480, 505);

      // Eclipse Void Traps in 4 quadrants
      this.traps.push(
        { id: 'e_trap_1', x: 220, y: 170, w: 66, h: 66, cycle: 4.6, warnDuration: 0.95, activeDuration: 1.0, timer: 0.2, state: 'idle' },
        { id: 'e_trap_2', x: 674, y: 170, w: 66, h: 66, cycle: 4.6, warnDuration: 0.95, activeDuration: 1.0, timer: 1.4, state: 'idle' },
        { id: 'e_trap_3', x: 220, y: 390, w: 66, h: 66, cycle: 4.6, warnDuration: 0.95, activeDuration: 1.0, timer: 2.6, state: 'idle' },
        { id: 'e_trap_4', x: 674, y: 390, w: 66, h: 66, cycle: 4.6, warnDuration: 0.95, activeDuration: 1.0, timer: 3.8, state: 'idle' }
      );

      // Eclipse Pylons (dormant until Shadow Lord Phase 2)
      this.switches.push(
        { id: 'sw_eclipse_1', label: 'WEST ECLIPSE PYLON', x: 145, y: 300, radius: 22, active: false, targeted: false, mode: 'lord_shield', disabled: true },
        { id: 'sw_eclipse_2', label: 'EAST ECLIPSE PYLON', x: 815, y: 300, radius: 22, active: false, targeted: false, mode: 'lord_shield', disabled: true }
      );

      // Central Eclipse Obelisk
      this.obelisks.push({
        id: 'obelisk_eclipse',
        isObelisk: true,
        label: 'ECLIPSE OBELISK',
        x: 480,
        y: 315,
        radius: 22,
        pulseRadius: 240,
        cooldown: 0,
        maxCooldown: 6.0,
        targeted: false
      });

      // Fast-respawning Shadow Crystals
      for (const spot of [
        { x: 130, y: 120, amount: 38 },
        { x: 830, y: 120, amount: 38 },
        { x: 130, y: 495, amount: 38 },
        { x: 830, y: 495, amount: 38 }
      ]) {
        this.pickups.push({
          x: spot.x,
          y: spot.y,
          radius: 13,
          amount: spot.amount,
          active: true,
          respawnTimer: 0,
          respawnDuration: 7.5
        });
      }

      const lord = new SA.Enemy('shadow_lord', 480, 145);
      enemies.push(
        lord,
        new SA.Enemy('stalker', 180, 150),
        new SA.Enemy('stalker', 780, 150)
      );
      this.phase = 0;
      this.waveLabel = 'FINAL BOSS • PHASE I';
      this.bannerBadge = 'THE SHADOW LORD';
      this.bannerText = 'The Eternal Eclipse begins! Weave Eclipse Loops around the Shadow Lord and dodge his volleys!';
      this.objectiveText = 'Defeat The Shadow Lord';

      SA.audio.playBossPhase();
      effects.spawnRing(lord.x, lord.y, 160, '#d946ef', 5, 0.55);
      effects.spawnText(lord.x, lord.y - 52, 'THE SHADOW LORD AWAKENS!', '#f5d0fe', 1.25);
      effects.addShake(9, 0.3);
    }

    getAllSwitchesAndObelisks() {
      // Both enabled switches and ready obelisks can be struck by Shadow Attacks
      const targets = this.switches.filter((sw) => !sw.disabled);
      for (const ob of this.obelisks) {
        if (ob.cooldown <= 0) targets.push(ob);
      }
      return targets;
    }

    handleTargetHit(target, enemies, shadow, effects) {
      if (target.isObelisk) {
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
            e.stun(e.type === 'shadow_lord' ? 1.2 : 2.0);
            e.takeDamage(38, true, target, effects);
          }
        }
        return true;
      }

      // Environmental Switch
      if (target.active || target.disabled) return false;
      target.active = true;
      target.activatedAt = this.levelTime;
      SA.audio.playSwitch();
      effects.spawnRing(target.x, target.y, 72, '#38bdf8', 4, 0.35);
      effects.spawnRing(target.x, target.y, 44, '#e0f2fe', 2.5, 0.22);
      effects.spawnBurst(target.x, target.y, '#38bdf8', 18, 70, 220, 3.5);

      if (target.mode === 'barrier') {
        const barrier = this.barriers.find((b) => b.id === target.targetBarrierId);
        if (barrier && barrier.active) {
          barrier.active = false;
          effects.spawnBurst(barrier.x + barrier.w / 2, barrier.y + barrier.h / 2, '#6366f1', 20, 60, 220, 4);
        }
        shadow.addEnergy(18);
        effects.spawnText(target.x, target.y - 26, 'BARRIER LOWERED! +18 ENERGY', '#38bdf8', 1.0);
      } else if (target.mode === 'chrono') {
        target.timer = target.timedDuration || 9.0;
        const activeCount = this.switches.filter((s) => !s.disabled && s.active).length;
        const total = this.switches.filter((s) => !s.disabled).length;
        effects.spawnText(target.x, target.y - 26, `CHRONO ${activeCount}/${total}`, '#818cf8', 1.05);
        if (activeCount >= total) {
          const vault = this.barriers.find((b) => b.id === 'b_vault');
          if (vault && vault.active) {
            vault.active = false;
            effects.spawnBurst(vault.x + vault.w / 2, vault.y + vault.h / 2, '#38bdf8', 24, 70, 240, 4);
          }
          for (const sw of this.switches) sw.disabled = true;
          for (const e of enemies) {
            if (e.alive) {
              e.stun(2.0);
              e.takeDamage(32, true, target, effects);
            }
          }
          shadow.addEnergy(28);
          effects.spawnText(480, 250, 'VAULT SHATTERED! +28 ENERGY', '#38bdf8', 1.2);
          this.bannerBadge = 'CHRONO SEAL BROKEN';
          this.bannerText = 'Vault Barrier shattered and Wardens stunned! Finish the wave!';
        }
      } else if (target.mode === 'sentinel_lock') {
        const activeCount = this.switches.filter((s) => s.active).length;
        const total = this.switches.length;
        effects.spawnText(target.x, target.y - 26, `LOCK ${activeCount}/${total} UNLOCKED`, '#fbbf24', 1.05);
        if (activeCount >= total) {
          const boss = enemies.find((e) => e.alive && e.type === 'sentinel');
          if (boss) {
            boss.invulnerable = false;
            boss.stun(1.4);
            effects.spawnRing(boss.x, boss.y, 120, '#fbbf24', 5, 0.45);
            effects.spawnText(boss.x, boss.y - 44, 'SHIELD SHATTERED!', '#fbbf24', 1.25);
          }
          this.bannerBadge = 'SHIELD BROKEN';
          this.bannerText = 'The Sentinel is exposed! Encircle and finish it!';
        }
      } else if (target.mode === 'lord_shield') {
        const activeCount = this.switches.filter((s) => !s.disabled && s.active).length;
        const total = this.switches.filter((s) => !s.disabled).length;
        effects.spawnText(target.x, target.y - 26, `PYLON ${activeCount}/${total}`, '#38bdf8', 1.1);
        if (activeCount >= total) {
          for (const sw of this.switches) sw.disabled = true;
          const lord = enemies.find((e) => e.alive && e.type === 'shadow_lord');
          if (lord) {
            lord.invulnerable = false;
            lord.stun(2.0);
            effects.spawnRing(lord.x, lord.y, 145, '#38bdf8', 5, 0.5);
            effects.spawnText(lord.x, lord.y - 48, 'ECLIPSE WARD SHATTERED!', '#38bdf8', 1.25);
          }
          shadow.addEnergy(30);
          this.bannerBadge = 'WARD SHATTERED';
          this.bannerText = 'Shadow Lord exposed! Unleash Eclipse Strikes!';
        }
      }
      return true;
    }

    update(dt, player, shadow, enemies, effects, arena) {
      if (this.completed) return;
      this.levelTime += dt;

      // Update moving blocks / platforms and safely push overlapping entities
      for (const b of this.barriers) {
        if (!b.active || b.kind !== 'moving_block') continue;
        const offset = Math.sin(this.levelTime * b.speed + (b.phaseOffset || 0)) * b.range;
        if (b.axis === 'x') b.x = b.baseX + offset;
        else b.y = b.baseY + offset;

        C.resolveCircleRect(player, b);
        if (arena) {
          const pad = arena.margin + player.radius;
          player.x = C.clamp(player.x, pad, arena.width - pad);
          player.y = C.clamp(player.y, pad, arena.height - pad);
        }
        for (const e of enemies) {
          if (e.alive) C.resolveCircleRect(e, b);
        }
      }

      // Update telegraphed floor traps
      for (const trap of this.traps) {
        trap.timer = (trap.timer + dt) % trap.cycle;
        const activeStart = trap.cycle - trap.activeDuration;
        const warnStart = activeStart - trap.warnDuration;
        if (trap.timer >= activeStart) {
          trap.state = 'active';
        } else if (trap.timer >= warnStart) {
          trap.state = 'warn';
        } else {
          trap.state = 'idle';
        }
      }

      // Update timed Chrono switches (Level 3)
      for (const sw of this.switches) {
        if (!sw.disabled && sw.mode === 'chrono' && sw.active && sw.timer > 0) {
          sw.timer -= dt;
          if (sw.timer <= 0) {
            sw.active = false;
            sw.timer = 0;
            effects.spawnText(sw.x, sw.y - 24, 'RUNE EXPIRED!', '#fb923c', 0.9);
          }
        }
      }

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
          this.crystalsCollected++;
          shadow.addEnergy(pk.amount);
          SA.audio.playPickup();
          effects.spawnBurst(pk.x, pk.y, '#c084fc', 12, 50, 170, 3);
          effects.spawnText(pk.x, pk.y - 16, `+${pk.amount} SHADOW`, '#c084fc', 0.95);
        }
      }

      const aliveCount = enemies.filter((e) => e.alive).length;

      if (this.levelId === 1) {
        this._updateLevel1(player, shadow, enemies, aliveCount, effects);
      } else if (this.levelId === 2) {
        this._updateLevel2(enemies, aliveCount, effects);
      } else if (this.levelId === 3) {
        this._updateLevel3(enemies, aliveCount, effects);
      } else if (this.levelId === 4) {
        this._updateLevel4(enemies, aliveCount, effects);
      } else {
        this._updateLevel5(enemies, aliveCount, effects);
      }
    }

    checkTrapHits(player, enemies, effects) {
      let playerHitTrap = null;
      for (const trap of this.traps) {
        if (trap.state !== 'active') continue;

        if (!playerHitTrap && !player.isDashing) {
          const cx = C.clamp(player.x, trap.x, trap.x + trap.w);
          const cy = C.clamp(player.y, trap.y, trap.y + trap.h);
          if (C.distSq(player.x, player.y, cx, cy) < player.radius * player.radius) {
            playerHitTrap = trap;
          }
        }

        for (const e of enemies) {
          if (!e.alive || e.type === 'shadow_lord' || e.invulnerable) continue;
          if (e.trapBurnCooldown && e.trapBurnCooldown > this.levelTime) continue;
          const ex = C.clamp(e.x, trap.x, trap.x + trap.w);
          const ey = C.clamp(e.y, trap.y, trap.y + trap.h);
          if (C.distSq(e.x, e.y, ex, ey) < e.radius * e.radius) {
            e.trapBurnCooldown = this.levelTime + 0.85;
            e.takeDamage(14, false, { x: trap.x + trap.w / 2, y: trap.y + trap.h / 2 }, effects);
          }
        }
      }
      return playerHitTrap;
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

    _updateLevel3(enemies, aliveCount, effects) {
      if (this.phase === 0) {
        this.objectiveText = `Clear Dungeon Patrol (${aliveCount} remaining)`;
        if (aliveCount === 0) {
          this._spawnLevel3Wave2(enemies, effects);
        }
      } else if (this.phase === 1) {
        const activeChrono = this.switches.filter((s) => !s.disabled && s.active).length;
        const vault = this.barriers.find((b) => b.id === 'b_vault');
        if (vault && vault.active) {
          this.objectiveText = `Light Chrono Runes (${activeChrono}/2) • ${aliveCount} foes`;
        } else {
          this.objectiveText = `Defeat Dungeon Wardens (${aliveCount} remaining)`;
        }
        if (aliveCount === 0) {
          this._spawnLevel3Wave3(enemies, effects);
        }
      } else if (this.phase === 2) {
        this.objectiveText = `Defeat Dungeon Sentinel & guards (${aliveCount} left)`;
        if (aliveCount === 0) {
          this.completed = true;
        }
      }
    }

    _updateLevel4(enemies, aliveCount, effects) {
      if (this.phase === 0) {
        this.objectiveText = `Clear Fortress Vanguard (${aliveCount} remaining)`;
        if (aliveCount === 0) {
          this._spawnLevel4Wave2(enemies, effects);
        }
      } else if (this.phase === 1) {
        this.objectiveText = `Defeat Fortress Phalanx (${aliveCount} remaining)`;
        if (aliveCount === 0) {
          this._spawnLevel4Wave3(enemies, effects);
        }
      } else if (this.phase === 2) {
        const activeLocks = this.switches.filter((s) => s.active).length;
        const boss = enemies.find((e) => e.alive && e.type === 'sentinel');
        if (boss && boss.invulnerable) {
          this.objectiveText = `Strike Fortress Locks (${activeLocks}/3)`;
        } else {
          this.objectiveText = `Eliminate Fortress Sentinel & guards (${aliveCount} left)`;
        }
        if (aliveCount === 0) {
          this.completed = true;
        }
      }
    }

    _updateLevel5(enemies, aliveCount, effects) {
      const lord = enemies.find((e) => e.alive && e.type === 'shadow_lord');
      if (lord && lord.pendingPhaseEvent) {
        const ev = lord.pendingPhaseEvent;
        lord.pendingPhaseEvent = 0;
        SA.audio.playBossPhase();
        effects.addShake(11, 0.34);

        if (ev === 2) {
          this.phase = 1;
          for (const sw of this.switches) {
            sw.disabled = false;
            sw.active = false;
          }
          enemies.push(
            new SA.Enemy('stalker', 140, 140),
            new SA.Enemy('stalker', 820, 140)
          );
          this.waveLabel = 'FINAL BOSS • PHASE II';
          this.bannerBadge = 'ECLIPSE WARD ACTIVE';
          this.bannerText = 'Shadow Lord raised an Eclipse Ward! Strike BOTH Eclipse Pylons with your shadow to break it!';
          effects.spawnRing(lord.x, lord.y, 175, '#38bdf8', 5, 0.55);
          effects.spawnRing(lord.x, lord.y, 110, '#e0f2fe', 3, 0.35);
          effects.spawnText(lord.x, lord.y - 52, 'PHASE II • ECLIPSE WARD!', '#38bdf8', 1.25);
        } else if (ev === 3) {
          this.phase = 2;
          for (const sw of this.switches) sw.disabled = true;
          for (const tr of this.traps) {
            tr.cycle = 3.4;
          }
          this.waveLabel = 'FINAL BOSS • PHASE III';
          this.bannerBadge = 'ETERNAL COLLAPSE';
          this.bannerText = 'Final Phase! Avoid void traps & nova rings — deliver the finishing Shadow Attack!';
          effects.spawnRing(lord.x, lord.y, 195, '#f43f5e', 5, 0.55);
          effects.spawnRing(lord.x, lord.y, 125, '#fbbf24', 3.5, 0.35);
          effects.spawnText(lord.x, lord.y - 52, 'PHASE III • ETERNAL COLLAPSE!', '#f43f5e', 1.3);
        }
      }

      if (lord) {
        if (lord.invulnerable) {
          const lit = this.switches.filter((s) => !s.disabled && s.active).length;
          this.objectiveText = `Shatter Eclipse Pylons (${lit}/2) to expose Shadow Lord`;
        } else {
          this.objectiveText = `Defeat The Shadow Lord (${Math.max(0, Math.round(lord.hp))} HP)`;
        }
      } else {
        this.objectiveText = `Clear remaining shades (${aliveCount} left)`;
      }

      if (aliveCount === 0) {
        this.completed = true;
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

      // Level 2 Forgotten Forest ambient rune rings near corner groves
      if (this.levelId === 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.16)';
        ctx.lineWidth = 1.5;
        for (const [fx, fy] of [[92, 92], [868, 92], [92, 508], [868, 508]]) {
          ctx.beginPath();
          ctx.arc(fx, fy, 34 + Math.sin(time * 2 + fx) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (this.levelId === 3) {
        ctx.save();
        ctx.strokeStyle = 'rgba(129, 140, 248, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(180, 120, 600, 360);
        ctx.restore();
      } else if (this.levelId === 4) {
        ctx.save();
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.16)';
        ctx.lineWidth = 2;
        for (const [bx, by] of [[100, 100], [860, 100], [100, 500], [860, 500]]) {
          ctx.strokeRect(bx - 18, by - 18, 36, 36);
        }
        ctx.restore();
      } else if (this.levelId === 5) {
        ctx.save();
        ctx.translate(480, 300);
        ctx.rotate(time * 0.22);
        ctx.strokeStyle = 'rgba(217, 70, 239, 0.22)';
        ctx.lineWidth = 2;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, 215, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Floor Void Traps
      for (const trap of this.traps) {
        ctx.save();
        if (trap.state === 'idle') {
          ctx.fillStyle = 'rgba(30, 20, 52, 0.35)';
          ctx.strokeStyle = 'rgba(139, 92, 246, 0.22)';
          ctx.lineWidth = 1.5;
          ctx.fillRect(trap.x, trap.y, trap.w, trap.h);
          ctx.strokeRect(trap.x, trap.y, trap.w, trap.h);
          const warnStart = Math.max(0.01, trap.cycle - trap.activeDuration - trap.warnDuration);
          const charge = C.clamp(trap.timer / warnStart, 0, 1);
          ctx.fillStyle = 'rgba(192, 132, 252, 0.35)';
          ctx.fillRect(trap.x + 6, trap.y + trap.h - 9, (trap.w - 12) * charge, 3);
        } else if (trap.state === 'warn') {
          const flash = 0.4 + Math.abs(Math.sin(time * 16)) * 0.4;
          ctx.fillStyle = `rgba(245, 158, 11, ${flash * 0.25})`;
          ctx.strokeStyle = `rgba(251, 191, 36, ${flash + 0.2})`;
          ctx.lineWidth = 2.5;
          ctx.fillRect(trap.x, trap.y, trap.w, trap.h);
          ctx.strokeRect(trap.x, trap.y, trap.w, trap.h);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '800 13px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', trap.x + trap.w / 2, trap.y + trap.h / 2);
        } else {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 2.5;
          ctx.shadowBlur = 16;
          ctx.shadowColor = '#f43f5e';
          ctx.fillRect(trap.x, trap.y, trap.w, trap.h);
          ctx.strokeRect(trap.x, trap.y, trap.w, trap.h);
          // Crossed hazard blades
          ctx.beginPath();
          ctx.moveTo(trap.x + 8, trap.y + 8);
          ctx.lineTo(trap.x + trap.w - 8, trap.y + trap.h - 8);
          ctx.moveTo(trap.x + trap.w - 8, trap.y + 8);
          ctx.lineTo(trap.x + 8, trap.y + trap.h - 8);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Floor conduit lines from switches to barriers / boss zone
      for (const sw of this.switches) {
        if (sw.disabled) continue;
        let tx = 480;
        let ty = 150;
        if (sw.mode === 'barrier') {
          const b = this.barriers.find((item) => item.id === sw.targetBarrierId);
          if (b) {
            tx = b.x + b.w / 2;
            ty = b.y + b.h / 2;
          }
        } else if (sw.mode === 'chrono') {
          tx = 480;
          ty = 291;
        } else if (sw.mode === 'lord_shield') {
          tx = 480;
          ty = 155;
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

        if (ob.cooldown <= 0) {
          const readyR = ob.radius + 8 + Math.sin(time * 5) * 3;
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, readyR, 0, Math.PI * 2);
          ctx.stroke();
        }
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
        if (sw.disabled) continue;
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
          : (sw.mode === 'sentinel_lock' || sw.mode === 'lord_shield')
            ? '#fbbf24'
            : sw.mode === 'chrono'
              ? '#818cf8'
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

        // Timed Chrono Rune countdown ring
        if (sw.mode === 'chrono' && sw.active && sw.timer > 0) {
          const ratio = Math.max(0, sw.timer / (sw.timedDuration || 9));
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, sw.radius + 6, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = swColor;
        ctx.beginPath();
        ctx.arc(0, 0, sw.active ? 8 : 5 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = swColor;
        ctx.font = '700 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sw.active ? 'ACTIVE' : sw.label, 0, sw.radius + 15);
        if (!sw.active && (sw.mode === 'sentinel_lock' || sw.mode === 'lord_shield' || sw.mode === 'chrono')) {
          ctx.fillStyle = sw.mode === 'chrono' ? 'rgba(129, 140, 248, 0.9)' : 'rgba(251, 191, 36, 0.85)';
          ctx.font = '700 9px "Segoe UI", sans-serif';
          ctx.fillText(sw.mode === 'chrono' ? 'TIMED RUNE' : 'SHADOW STRIKE', 0, -sw.radius - 11);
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
        if (b.kind === 'moving_block') {
          // Track rail showing block travel path
          ctx.strokeStyle = 'rgba(129, 140, 248, 0.22)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 7]);
          ctx.beginPath();
          if (b.axis === 'x') {
            ctx.moveTo(b.baseX - b.range + b.w / 2, b.baseY + b.h / 2);
            ctx.lineTo(b.baseX + b.range + b.w / 2, b.baseY + b.h / 2);
          } else {
            ctx.moveTo(b.baseX + b.w / 2, b.baseY - b.range + b.h / 2);
            ctx.lineTo(b.baseX + b.w / 2, b.baseY + b.range + b.h / 2);
          }
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#181a36';
          ctx.strokeStyle = '#a5b4fc';
          ctx.lineWidth = 2.4;
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#818cf8';
          ctx.fillRect(b.x, b.y, b.w, b.h);
          ctx.strokeRect(b.x, b.y, b.w, b.h);
          ctx.strokeStyle = 'rgba(199, 210, 254, 0.38)';
          ctx.lineWidth = 1;
          ctx.strokeRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
          ctx.restore();
          continue;
        }
        ctx.fillStyle = b.color === '#f43f5e' ? 'rgba(244, 63, 94, 0.22)' : 'rgba(99, 102, 241, 0.24)';
        ctx.strokeStyle = b.color || '#818cf8';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 16;
        ctx.shadowColor = b.color || '#6366f1';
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

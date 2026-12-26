const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');

function makeClassList() {
  const set = new Set();
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    toggle: (c, force) => (force ? set.add(c) : set.delete(c)),
    contains: (c) => set.has(c)
  };
}

function makeElement(id = '') {
  const listeners = {};
  let _innerHTML = '';
  const classList = makeClassList();
  const el = {
    id,
    textContent: '',
    get innerHTML() { return _innerHTML; },
    set innerHTML(val) {
      _innerHTML = String(val);
      if (_innerHTML === '') el.children.length = 0;
    },
    get className() { return ''; },
    set className(val) {
      String(val).split(/\s+/).filter(Boolean).forEach((c) => classList.add(c));
    },
    style: {},
    classList,
    children: [],
    appendChild(child) { this.children.push(child); },
    addEventListener(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); },
    click() { (listeners.click || []).forEach((fn) => fn()); },
    querySelector() { return makeElement(); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 960, height: 600 }; }
  };
  return el;
}

const elements = {};
const getEl = (id) => (elements[id] = elements[id] || makeElement(id));

const fakeCtx = new Proxy({}, {
  get(_, prop) {
    if (prop === 'createRadialGradient') {
      return () => ({ addColorStop() {} });
    }
    return () => {};
  },
  set() { return true; }
});

const canvas = Object.assign(makeElement('game-canvas'), {
  width: 960,
  height: 600,
  getContext: () => fakeCtx
});
elements['game-canvas'] = canvas;

const storage = {};
const winListeners = {};

const context = vm.createContext({
  console,
  Math,
  Number,
  String,
  Boolean,
  Array,
  Object,
  Set,
  Map,
  JSON,
  devicePixelRatio: 1,
  setTimeout: (fn) => fn(),
  performance: { now: () => context.__now },
  requestAnimationFrame: () => {},
  __now: 0,
  localStorage: {
    getItem: (k) => (k in storage ? storage[k] : null),
    setItem: (k, v) => { storage[k] = String(v); }
  },
  document: {
    getElementById: getEl,
    createElement: () => makeElement()
  },
  window: null
});
context.window = context;
context.window.addEventListener = (evt, fn) => {
  (winListeners[evt] = winListeners[evt] || []).push(fn);
};

const scripts = [
  'src/config.js',
  'src/audio.js',
  'src/input.js',
  'src/effects.js',
  'src/collision.js',
  'src/shadow.js',
  'src/player.js',
  'src/enemies.js',
  'src/levels.js',
  'src/hud.js',
  'src/ui.js',
  'src/game.js',
  'src/main.js'
];

for (const rel of scripts) {
  const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  vm.runInContext(code, context, { filename: rel });
}

// Fire DOMContentLoaded
(winListeners.DOMContentLoaded || []).forEach((fn) => fn());
const game = context.__shadowAttack;
assert(game, 'Game instance should be created on DOMContentLoaded');
assert.strictEqual(game.state, 'menu');

// 1. Test UI buttons: Instructions & Level Select
getEl('btn-instructions').click();
assert(!getEl('screen-instructions').classList.contains('hidden'));
getEl('btn-instructions-back').click();
assert(!getEl('screen-menu').classList.contains('hidden'));

getEl('btn-levels').click();
assert(!getEl('screen-levels').classList.contains('hidden'));
assert.strictEqual(getEl('level-cards').children.length, 5, 'Level Select should render 5 level cards');
assert.strictEqual(context.SA.LEVEL_METADATA.length, 5, 'LEVEL_METADATA should define 5 levels');
assert.strictEqual(game.ui.isLevelUnlocked(1), true, 'Level 1 must be unlocked initially');
for (let id = 2; id <= 5; id++) {
  assert.strictEqual(game.ui.isLevelUnlocked(id), false, `Level ${id} must start locked`);
  assert.strictEqual(game.startLevel(id), false, `Locked Level ${id} must not launch`);
}

// Verify Pause, Restart, Return to Menu, and Game Over never unlock Level 2
assert.strictEqual(game.startLevel(1), true);
game.togglePause();
assert.strictEqual(game.ui.isLevelUnlocked(2), false, 'Pause must not unlock Level 2');
game.restartLevel();
assert.strictEqual(game.ui.isLevelUnlocked(2), false, 'Restart must not unlock Level 2');
game.player.invulnTimer = 0;
game.player.hp = 1;
game.player.takeDamage(1, 0, 0, game.effects);
game._triggerGameOver('test');
assert.strictEqual(game.ui.isLevelUnlocked(2), false, 'Game Over must not unlock Level 2');
game.returnToMenu();
assert.strictEqual(game.ui.isLevelUnlocked(2), false, 'Returning to menu must not unlock Level 2');

// 2. Test Level 1 Start & Tutorial Progression
assert.strictEqual(game.startLevel(1), true);
assert.strictEqual(game.state, 'playing');
assert.strictEqual(game.level.levelId, 1);
assert.strictEqual(game.shadow.resourceLimited, false);

// Simulate moving right + Shadow Dash to verify dash ghosts & trail creation
game.input.keys.add('KeyD');
game.input.justPressed.add('ShiftLeft');
for (let i = 0; i < 48; i++) {
  game._updateGameplay(1 / 60);
}
game.input.keys.delete('KeyD');
assert(game.player.dashCount >= 1, 'Player dash should register');
assert(game.level.phase >= 1, `Expected Level 1 phase >= 1 after movement, got ${game.level.phase}`);
assert.strictEqual(game.enemies.length, 1);
assert.strictEqual(game.enemies[0].type, 'dummy');

// Evaluate targeting tether links & attack Training Shade
const dummy = game.enemies[0];
game.shadow.nodes.push({ x: dummy.x - 20, y: dummy.y, life: 2, maxLife: 2 });
game.shadow.nodes.push({ x: dummy.x + 20, y: dummy.y, life: 2, maxLife: 2 });
game.shadow.evaluateTargets(game.enemies, []);
assert(game.shadow.targetLinks.length >= 1, 'Shadow target tether link should be generated for marked enemy');
game.input.justPressed.add('Space');
game._updateGameplay(1 / 60);
assert.strictEqual(game.level.phase, 2, 'Should advance to Step 3 after defeating first dummy');
assert.strictEqual(game.enemies.length, 2, 'Step 3 should spawn 2 dummies');
assert(game.score > 0, 'Score should increase after defeating Training Shade');

// Test Eclipse encirclement detection on a dummy
const d2 = game.enemies[0];
game.shadow.nodes = [
  { x: d2.x - 40, y: d2.y - 40, life: 2, maxLife: 2 },
  { x: d2.x + 40, y: d2.y - 40, life: 2, maxLife: 2 },
  { x: d2.x + 40, y: d2.y + 40, life: 2, maxLife: 2 },
  { x: d2.x - 40, y: d2.y + 40, life: 2, maxLife: 2 },
  { x: d2.x - 40, y: d2.y - 40, life: 2, maxLife: 2 },
  { x: d2.x - 20, y: d2.y - 45, life: 2, maxLife: 2 },
  { x: d2.x - 35, y: d2.y - 30, life: 2, maxLife: 2 }
];
game.shadow._detectEclipseLoop();
assert(game.shadow.eclipseLoop !== null, 'Eclipse loop should be detected when trail closes around enemy');

// Defeat Step 3 dummies -> Wave 2 (verify safe spawn distance) -> Wave 3 -> Win
game.player.x = 140;
game.player.y = 140;
for (const e of game.enemies) e.takeDamage(200, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.level.phase, 3, 'Should advance to Wave 2 (Shade Stalkers)');
assert.strictEqual(game.enemies.length, 4);
for (const e of game.enemies) {
  assert(
    Math.hypot(e.x - game.player.x, e.y - game.player.y) >= 160,
    'Wave 2 enemies must spawn safely away from player'
  );
}

for (const e of game.enemies) e.takeDamage(200, false, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.level.phase, 4, 'Should advance to Final Wave (Stalkers + Strikers)');
assert.strictEqual(game.enemies.length, 5);

for (const e of game.enemies) e.takeDamage(200, false, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.state, 'win', 'Level 1 should enter win state after Final Wave');
assert(getEl('win-subtitle').textContent.includes('Time Bonus'), 'Win screen should show bonus breakdown');
const savedAfterL1 = JSON.parse(storage['shadowAttack_progress_v2']);
assert.strictEqual(savedAfterL1.levels[1].completed, true, 'Level 1 completion should persist in localStorage v2');
assert.strictEqual(savedAfterL1.levels[2].unlocked, true, 'Level 2 should unlock after winning Level 1');
assert.strictEqual(savedAfterL1.levels[3].unlocked, false, 'Level 3 should remain locked until Level 2 is won');
assert.strictEqual(game.startLevel(1), true, 'Completed Level 1 must remain replayable');
assert.strictEqual(game.startLevel(3), false, 'Locked Level 3 must remain blocked');

// 3. Test Pause, Resume, Restart
game.startLevel(1);
game.togglePause();
assert.strictEqual(game.state, 'paused');
game.resume();
assert.strictEqual(game.state, 'playing');
game.restartLevel();
assert.strictEqual(game.state, 'playing');
assert.strictEqual(game.score, 0);

// 4. Test Level 2 (The Forgotten Forest): Resource Limit, Switches, Barriers, Obelisk, Sentinel Boss
game.startLevel(2);
assert.strictEqual(game.level.levelId, 2);
assert.strictEqual(game.level.config.name, 'The Forgotten Forest');
assert.strictEqual(game.shadow.resourceLimited, true);
const startEnergy = game.shadow.energy;
assert.strictEqual(startEnergy, 100);

// Move to verify energy drains, then collect a Shadow Crystal to verify refill
game.input.keys.add('KeyA');
for (let i = 0; i < 30; i++) game._updateGameplay(1 / 60);
game.input.keys.delete('KeyA');
assert(game.shadow.energy < startEnergy, 'Moving in Level 2 should consume Shadow Energy');
const crystal = game.level.pickups[0];
const energyBeforeCrystal = game.shadow.energy;
game.player.x = crystal.x;
game.player.y = crystal.y;
game._updateGameplay(1 / 60);
assert.strictEqual(crystal.active, false, 'Shadow Crystal should be collected');
assert(game.shadow.energy > energyBeforeCrystal, 'Collecting Shadow Crystal should restore Shadow Energy');

// Strike West Conduit switch with shadow attack -> barrier should lower
const westSw = game.level.switches.find((s) => s.id === 'sw_west');
const westBarrier = game.level.barriers.find((b) => b.id === 'b_west');
assert.strictEqual(westBarrier.active, true);
game.shadow.nodes = [
  { x: westSw.x - 20, y: westSw.y, life: 2, maxLife: 2 },
  { x: westSw.x + 20, y: westSw.y, life: 2, maxLife: 2 }
];
game.input.justPressed.add('Space');
game._updateGameplay(1 / 60);
assert.strictEqual(westSw.active, true, 'West switch should activate on Shadow Attack');
assert.strictEqual(westBarrier.active, false, 'West barrier should lower when West switch activates');

// Strike Pulse Obelisk -> should stun nearby enemies and strip Warden shield
const warden = game.enemies.find((e) => e.type === 'warden');
assert.strictEqual(warden.shielded, true);
warden.x = 480;
warden.y = 260;
const ob = game.level.obelisks[0];
game.shadow.cooldown = 0;
game.shadow.nodes = [
  { x: ob.x - 15, y: ob.y, life: 2, maxLife: 2 },
  { x: ob.x + 15, y: ob.y, life: 2, maxLife: 2 }
];
game.input.justPressed.add('Space');
game._updateGameplay(1 / 60);
assert(ob.cooldown > 0, 'Obelisk should enter cooldown after firing pulse');
assert.strictEqual(warden.shielded, false, 'Obelisk pulse should strip Aegis Warden shield');
assert(warden.stunTimer > 0, 'Obelisk pulse should stun enemies in radius');

// Clear Wave 1 & Wave 2 -> Wave 3 Sentinel Boss
for (const e of game.enemies) e.takeDamage(500, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.level.phase, 1, 'Should reach Level 2 Wave 2');
for (const e of game.enemies) e.takeDamage(500, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.level.phase, 2, 'Should reach Level 2 Wave 3 (Shadow Sentinel)');

const boss = game.enemies.find((e) => e.type === 'sentinel');
assert(boss && boss.invulnerable === true, 'Shadow Sentinel should start invulnerable');
assert.strictEqual(boss.takeDamage(100, false, game.player, game.effects), 0, 'Invulnerable Sentinel takes 0 dmg');

// Strike both Sanctum Locks -> Boss shield shatters
for (const sw of game.level.switches) {
  game.level.handleTargetHit(sw, game.enemies, game.shadow, game.effects);
}
assert.strictEqual(boss.invulnerable, false, 'Sentinel shield must break after both Sanctum Locks');

for (const e of game.enemies) e.takeDamage(500, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.state, 'win', 'Level 2 should win after defeating Sentinel');
assert.strictEqual(game.ui.isLevelUnlocked(3), true, 'Level 3 should unlock after winning Level 2');
assert.strictEqual(game.ui.isLevelUnlocked(4), false, 'Level 4 should remain locked');

// Refresh Level Select cards and check statuses
game.ui.renderLevelCards();
assert.strictEqual(getEl('level-cards').children.length, 5);
assert(getEl('level-cards').children[0].classList.contains('cleared'), 'Level 1 card should be cleared');
assert(getEl('level-cards').children[1].classList.contains('cleared'), 'Level 2 card should be cleared');
assert(getEl('level-cards').children[2].classList.contains('unlocked'), 'Level 3 card should be unlocked');
assert(getEl('level-cards').children[3].classList.contains('locked'), 'Level 4 card should be locked');
assert(getEl('level-cards').children[4].classList.contains('locked'), 'Level 5 card should be locked');

// 5. Test Level 3 (The Shadow Dungeon): Moving blocks, Floor traps, Timed Chrono Runes
assert.strictEqual(game.startLevel(3), true);
assert.strictEqual(game.level.config.name, 'The Shadow Dungeon');
const mb = game.level.barriers.find((b) => b.kind === 'moving_block');
assert(mb, 'Level 3 must contain moving dungeon blocks');
const mbStartY = mb.y;
for (let i = 0; i < 20; i++) game._updateGameplay(1 / 60);
assert(mb.y !== mbStartY, 'Moving dungeon block must oscillate over time');

// Verify active floor trap damages non-dashing player
const trap1 = game.level.traps[0];
trap1.timer = trap1.cycle - 0.5;
game.player.invulnTimer = 0;
const hpBeforeTrap = game.player.hp;
game.player.x = trap1.x + trap1.w / 2;
game.player.y = trap1.y + trap1.h / 2;
game._updateGameplay(1 / 60);
assert.strictEqual(trap1.state, 'active', 'Trap should enter active state');
assert.strictEqual(game.player.hp, hpBeforeTrap - 1, 'Active floor trap should damage player');

// Clear Wave 1 -> Wave 2 (Timed Chrono Runes)
for (const e of game.enemies) e.takeDamage(500, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.level.phase, 1, 'Level 3 should reach Wave 2 (Timed Rune Trial)');
const vault = game.level.barriers.find((b) => b.id === 'b_vault');
assert.strictEqual(vault.active, true, 'Vault barrier should be active in Wave 2');
const chronoA = game.level.switches[0];
const chronoB = game.level.switches[1];
game.level.handleTargetHit(chronoA, game.enemies, game.shadow, game.effects);
assert.strictEqual(chronoA.active, true);
// Simulate timer expiring before Rune B is hit -> Chrono A resets
chronoA.timer = 0.01;
game._updateGameplay(0.05);
assert.strictEqual(chronoA.active, false, 'Expired Chrono Rune should reset cleanly');

// Hit both Chrono Runes within window -> Vault Barrier shatters
game.level.handleTargetHit(chronoA, game.enemies, game.shadow, game.effects);
game.level.handleTargetHit(chronoB, game.enemies, game.shadow, game.effects);
assert.strictEqual(vault.active, false, 'Lighting both Chrono Runes must shatter Vault Barrier');

// Clear Wave 2 -> Wave 3 (Dungeon Sentinel) -> Win -> Unlocks Level 4
for (const e of game.enemies) e.takeDamage(500, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.level.phase, 2, 'Level 3 should reach Wave 3 (Dungeon Sentinel)');
for (const e of game.enemies) e.takeDamage(500, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.state, 'win', 'Level 3 should win after defeating Dungeon Sentinel');
assert.strictEqual(game.ui.isLevelUnlocked(4), true, 'Level 4 should unlock after winning Level 3');
assert.strictEqual(game.ui.isLevelUnlocked(5), false, 'Level 5 must remain locked');

// 6. Test Level 4 (Eclipse Fortress): 3 Gates, Dual Obelisks, 3 Waves, 3-Lock Sentinel
assert.strictEqual(game.startLevel(4), true);
assert.strictEqual(game.level.config.name, 'Eclipse Fortress');
assert.strictEqual(game.level.obelisks.length, 2, 'Level 4 should have Dual Obelisks');
assert.strictEqual(game.level.switches.length, 3, 'Level 4 should have 3 Gate Switches');
// Trigger an obelisk & gate switch
game.level.handleTargetHit(game.level.obelisks[0], game.enemies, game.shadow, game.effects);
assert(game.level.obelisks[0].cooldown > 0, 'Left Obelisk should fire and enter cooldown');
game.level.handleTargetHit(game.level.switches[0], game.enemies, game.shadow, game.effects);
assert.strictEqual(game.level.barriers.find((b) => b.id === 'b_gate_w').active, false, 'West Fortress Gate should drop');

// Clear Wave 1 & Wave 2 -> Wave 3 (Triple Seal Sentinel)
for (const e of game.enemies) e.takeDamage(500, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.level.phase, 1, 'Level 4 should reach Wave 2');
for (const e of game.enemies) e.takeDamage(500, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.level.phase, 2, 'Level 4 should reach Wave 3 (Fortress Sentinel)');
const fBoss = game.enemies.find((e) => e.type === 'sentinel');
assert(fBoss && fBoss.invulnerable === true, 'Fortress Sentinel must start invulnerable');
for (const sw of game.level.switches) {
  game.level.handleTargetHit(sw, game.enemies, game.shadow, game.effects);
}
assert.strictEqual(fBoss.invulnerable, false, 'All 3 Fortress Locks must break Sentinel shield');
for (const e of game.enemies) e.takeDamage(500, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.state, 'win', 'Level 4 should win after clearing Fortress Finale');
assert.strictEqual(game.ui.isLevelUnlocked(5), true, 'Level 5 should unlock after winning Level 4');

// 7. Test Level 5 (The Eternal Eclipse): Shadow Lord 3-Phase Boss, HUD Bar, Victory Sequence
assert.strictEqual(game.startLevel(5), true);
assert.strictEqual(game.level.config.name, 'The Eternal Eclipse');
const lord = game.enemies.find((e) => e.type === 'shadow_lord');
assert(lord, 'Level 5 must spawn The Shadow Lord');
assert.strictEqual(lord.bossPhase, 1);
assert(!getEl('hud-boss-bar').classList.contains('hidden'), 'Boss health bar must be visible in Level 5');

// Push Shadow Lord into Phase 2 (< 66% HP)
lord.takeDamage(230, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(lord.bossPhase, 2, 'Shadow Lord should enter Phase 2');
assert.strictEqual(lord.invulnerable, true, 'Shadow Lord Phase 2 should activate Eclipse Ward');
assert.strictEqual(game.level.switches.every((s) => !s.disabled), true, 'Phase 2 should enable Eclipse Pylons');

// Shatter Eclipse Pylons to expose Shadow Lord
for (const sw of game.level.switches) {
  game.level.handleTargetHit(sw, game.enemies, game.shadow, game.effects);
}
assert.strictEqual(lord.invulnerable, false, 'Shattering both Eclipse Pylons should expose Shadow Lord');

// Push Shadow Lord into Phase 3 (< 33% HP)
lord.takeDamage(210, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(lord.bossPhase, 3, 'Shadow Lord should enter Phase 3');
assert.strictEqual(lord.invulnerable, false);

// Defeat Shadow Lord & remaining shades -> triggers Victory Sequence -> Grand Victory Screen
for (const e of game.enemies) e.takeDamage(600, true, game.player, game.effects);
game._updateGameplay(1 / 60);
assert.strictEqual(game.state, 'victory_anim', 'Defeating Level 5 should start celebratory victory animation');
for (let i = 0; i < 80; i++) {
  if (game.state === 'victory_anim') game._updateVictorySequence(1 / 60);
}
assert.strictEqual(game.state, 'win', 'Victory animation should transition to final Grand Victory Screen');
assert(!getEl('win-grand-badge').classList.contains('hidden'), 'Level 5 win must display Grand Victory badge');
assert(getEl('btn-win-next').classList.contains('hidden'), 'Level 5 win should hide Next Level button');

// Verify simulated browser reload preserves all 5 unlocked/completed levels
const reloadedUI = new context.SA.UIManager(game);
for (let id = 1; id <= 5; id++) {
  assert.strictEqual(reloadedUI.isLevelUnlocked(id), true, `Reloaded Level ${id} must remain unlocked`);
  assert.strictEqual(reloadedUI.isLevelCompleted(id), true, `Reloaded Level ${id} must remain completed`);
}

// 8. Test Game Over when player HP drops to 0
game.startLevel(2);
game.player.invulnTimer = 0;
game.player.hp = 1;
const stalker = game.enemies[0];
stalker.x = game.player.x;
stalker.y = game.player.y;
game._updateGameplay(1 / 60);
assert.strictEqual(game.state, 'gameover', 'Should trigger gameover when player HP reaches 0');

// 9. Test migration from legacy shadowAttack_progress_v1
delete storage['shadowAttack_progress_v2'];
storage['shadowAttack_progress_v1'] = JSON.stringify({
  levels: {
    1: { completed: true, bestScore: 2400, bestTime: 41.5 },
    2: { completed: false, bestScore: 300, bestTime: null }
  }
});
const migratedUI = new context.SA.UIManager(game);
assert.strictEqual(migratedUI.isLevelCompleted(1), true, 'Legacy Level 1 completion should migrate');
assert.strictEqual(migratedUI.progress.levels[1].bestScore, 2400, 'Legacy Level 1 score should migrate');
assert.strictEqual(migratedUI.isLevelUnlocked(2), true, 'Migrated completed Level 1 should unlock Level 2');
assert.strictEqual(migratedUI.isLevelUnlocked(3), false, 'Migrated incomplete Level 2 should keep Level 3 locked');
assert(storage['shadowAttack_progress_v2'], 'Migration should write shadowAttack_progress_v2');

// 10. Test collision math helpers
const C = context.SA.Collision;
assert.strictEqual(C.lerp(0, 10, 0.5), 5, 'lerp midpoint should be 5');
const n = C.normalize(3, 4);
assert(Math.abs(n.x - 0.6) < 1e-6 && Math.abs(n.y - 0.8) < 1e-6, 'normalize(3,4) should equal (0.6, 0.8)');
const z = C.normalize(0, 0);
assert.strictEqual(z.x, 0, 'normalize(0,0).x should be 0');
assert.strictEqual(z.y, 0, 'normalize(0,0).y should be 0');
assert(Math.abs(C.angleLerp(0, Math.PI / 2, 0.5) - Math.PI / 4) < 1e-6, 'angleLerp midpoint should match');

// 11. Test particle and projectile caps
game.effects.clear();
for (let i = 0; i < 30; i++) {
  game.effects.spawnBurst(100, 100, '#c084fc', 12, 10, 50, 2);
}
assert(
  game.effects.particles.length <= context.SA.CONFIG.MAX_PARTICLES,
  'Particle count must stay within MAX_PARTICLES cap'
);
game.projectiles.length = 0;
for (let i = 0; i < 90; i++) {
  game.projectiles.push({ x: 400, y: 300, vx: 1, vy: 0, radius: 5, life: 5, color: '#fff' });
}
game.startLevel(1);
for (let i = 0; i < 90; i++) {
  game.projectiles.push({ x: 400, y: 300, vx: 1, vy: 0, radius: 5, life: 5, color: '#fff' });
}
game._updateGameplay(1 / 60);
assert(
  game.projectiles.length <= context.SA.CONFIG.MAX_PROJECTILES,
  'Projectile count must stay within MAX_PROJECTILES cap'
);

// 12. Test accuracy helper and total best score
game.shadow.attacksFired = 4;
game.shadow.attacksLanded = 3;
assert.strictEqual(game.shadow.getAccuracyPercent(), 75, 'Accuracy 3/4 should be 75%');
assert(typeof game.ui.getTotalBestScore() === 'number', 'getTotalBestScore should return a number');
assert(game.ui.getTotalBestScore() > 0, 'Total best score should be positive after winning levels');

console.log('ALL_TESTS_PASSED');

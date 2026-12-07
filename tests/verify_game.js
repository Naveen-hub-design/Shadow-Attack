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
  return {
    id,
    textContent: '',
    innerHTML: '',
    style: {},
    classList: makeClassList(),
    children: [],
    appendChild(child) { this.children.push(child); },
    addEventListener(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); },
    click() { (listeners.click || []).forEach((fn) => fn()); },
    querySelector() { return makeElement(); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 960, height: 600 }; }
  };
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
assert.strictEqual(getEl('level-cards').children.length, 2, 'Level Select should render 2 level cards');

// 2. Test Level 1 Start & Tutorial Progression
game.startLevel(1);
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
const savedAfterL1 = JSON.parse(storage['shadowAttack_progress_v1']);
assert.strictEqual(savedAfterL1.levels[1].completed, true, 'Level 1 completion should persist in localStorage');

// 3. Test Pause, Resume, Restart
game.startLevel(1);
game.togglePause();
assert.strictEqual(game.state, 'paused');
game.resume();
assert.strictEqual(game.state, 'playing');
game.restartLevel();
assert.strictEqual(game.state, 'playing');
assert.strictEqual(game.score, 0);

// 4. Test Level 2: Resource Limit, Switches, Barriers, Obelisk, Sentinel Boss
game.startLevel(2);
assert.strictEqual(game.level.levelId, 2);
assert.strictEqual(game.shadow.resourceLimited, true);
const startEnergy = game.shadow.energy;
assert.strictEqual(startEnergy, 100);

// Move to verify energy drains
game.input.keys.add('KeyA');
for (let i = 0; i < 30; i++) game._updateGameplay(1 / 60);
game.input.keys.delete('KeyA');
assert(game.shadow.energy < startEnergy, 'Moving in Level 2 should consume Shadow Energy');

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

// 5. Test Game Over when player HP drops to 0
game.startLevel(2);
game.player.invulnTimer = 0;
game.player.hp = 1;
const stalker = game.enemies[0];
stalker.x = game.player.x;
stalker.y = game.player.y;
game._updateGameplay(1 / 60);
assert.strictEqual(game.state, 'gameover', 'Should trigger gameover when player HP reaches 0');

console.log('ALL_TESTS_PASSED');

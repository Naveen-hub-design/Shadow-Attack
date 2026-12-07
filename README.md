# Shadow Attack

A polished 2D single-arena action game built with HTML5 Canvas, JavaScript, CSS, and HTML.

In **Shadow Attack**, your movement carves the weapon. Every step weaves a glowing shadow trail across the arena—position your shadow through or around enemies, enclose them in an **Eclipse Loop**, and trigger devastating **Shadow Attacks** while managing environmental switches and finite Shadow Energy.

---

## How to Run Locally

### Option 1: Local HTTP Server (Recommended)
Run a static server from the project root directory:

```bash
# Using Python 3
python -m http.server 8123
```

Then open **http://localhost:8123/** in any modern desktop browser (Chrome, Edge, Firefox).

*(Note: A local HTTP server is already convenient via Python or `npx serve .`, and the game is also structured with ordered `defer` scripts so opening `index.html` directly works locally without module CORS issues.)*

---

## Controls & Core Mechanics

| Input | Action |
| --- | --- |
| `W A S D` or `Arrow Keys` | Move & weave your glowing **Shadow Trail** |
| `Space` or `Left Click` (or `J`) | Trigger **Shadow Attack** along your active trail |
| `Shift` (or `K`) | **Shadow Dash** (brief invulnerability + dense trail) |
| `P` or `Escape` | Pause / Resume game |
| `R` | Quick Restart current level |
| `M` | Toggle synthesized Web Audio SFX |

### Shadow Attack Rules
1. **Movement Creates Your Shadow**: Moving lays down glowing purple shadow nodes behind you. Any enemy or switch touched by your trail becomes **MARKED**.
2. **Shadow Attack**: Pressing `Space` or `Left Click` erupts shadow blades along the entire active trail, damaging all marked enemies and activating marked switches.
3. **Eclipse Encirclement (2× Damage)**: Cross your own shadow path (or close a loop) around enemies to turn them **ECLIPSED** (cyan aura) for **2× critical vortex damage**, shield-breaking power, and bonus Shadow Energy refunds in Level 2.

---

## Levels

### Level 1 — Shadow Awakening
- **Guided Interactive Tutorial**: Teaches movement shadow weaving, marking & attacking a Training Shade, Shadow Dashing, and Eclipse Loops.
- **Unlimited Shadow Essence (`∞`)**: Focus on mastering movement angles and encirclements.
- **Gradual Wave Ramp**: Progresses from Training Shades to **Shade Stalkers** and dashing **Void Strikers**.

### Level 2 — Shadow Control
- **Strict Shadow Energy Limit (`100` max)**: Moving to weave shadow nodes consumes energy. Standing still preserves energy, and precision hits / Eclipse strikes refund energy.
- **Environmental Switches & Interactive Objects**:
  - **Conduit Switches (`WEST CONDUIT` / `EAST CONDUIT`)**: Strike with your shadow to lower protective **Void Barriers** and gain energy bursts.
  - **Pulse Obelisk**: Strike the central obelisk to unleash a `235px` shockwave that **stuns** enemies and **strips armor shields** from **Aegis Wardens**.
  - **Shadow Crystals**: Collectible crystals around the arena that restore `+34` Shadow Energy and respawn over time.
- **Finale Boss — Shadow Sentinel**: Protected by an invulnerable shield until you strike **both Sanctum Locks** with Shadow Attacks to expose and defeat it.

---

## Project Structure

```text
Shadow Attack/
├── index.html          # Main game canvas, HUD overlay, and UI screens
├── style.css           # Midnight/violet dark action-game theme & animations
├── README.md           # Setup, mechanics, and gameplay documentation
├── .gitignore          # Standard OS/editor/temp ignores
└── src/
    ├── audio.js        # Procedural Web Audio API SFX & mute persistence
    ├── collision.js    # Circle/segment/rect/polygon & loop intersection math
    ├── effects.js      # Particles, shockwave rings, slashes, floating text, shake
    ├── enemies.js      # Training Shade, Stalker, Striker, Warden, Sentinel AI
    ├── game.js         # Core loop, state machine, combat & physics integration
    ├── hud.js          # Live HUD updates (HP, score, combo, timer, energy, banner)
    ├── input.js        # Keyboard & pointer input manager
    ├── levels.js       # Level 1 & Level 2 waves, switches, barriers, obelisks
    ├── main.js         # Application bootstrap
    ├── player.js       # Smooth movement, Shadow Dash, player rendering
    ├── shadow.js       # Trail weaving, Eclipse detection, Shadow Attack execution
    └── ui.js           # Menus, Level Select, Instructions, Pause, Win/Lose & localStorage
└── tests/
    └── verify_game.js  # Automated Node verification suite for both levels & mechanics
```

---

## Automated Verification

Run the zero-dependency verification suite with Node.js:

```bash
node tests/verify_game.js
```

This checks UI transitions, Level 1 tutorial & wave progression, Eclipse loop detection, safe wave spawns, Level 2 Shadow Energy limits, Conduit Switches, Pulse Obelisk armor-strip/stun, Sanctum Locks, Win/Game Over states, and `localStorage` persistence.

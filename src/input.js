(function (SA) {
  'use strict';

  class InputManager {
    constructor(canvas) {
      this.canvas = canvas;
      this.keys = new Set();
      this.justPressed = new Set();
      this.pointerAttackQueued = false;
      this.attackBufferTimer = 0;
      this.lastInputMode = 'keyboard';
      this.mousePos = { x: canvas.width / 2, y: canvas.height / 2 };

      this._onKeyDown = this._onKeyDown.bind(this);
      this._onKeyUp = this._onKeyUp.bind(this);
      this._onMouseDown = this._onMouseDown.bind(this);
      this._onMouseMove = this._onMouseMove.bind(this);
      this._onBlur = this._onBlur.bind(this);

      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);
      canvas.addEventListener('mousedown', this._onMouseDown);
      canvas.addEventListener('mousemove', this._onMouseMove);
    }

    _onKeyDown(e) {
      const code = e.code;
      const gameKeys = [
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
        'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD',
        'ShiftLeft', 'ShiftRight', 'KeyP', 'Escape', 'KeyR', 'KeyM'
      ];
      if (gameKeys.includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        this.justPressed.add(code);
      }
      this.keys.add(code);
      this.lastInputMode = 'keyboard';
      SA.audio.init();
    }

    _onKeyUp(e) {
      this.keys.delete(e.code);
    }

    _onMouseDown(e) {
      if (e.button === 0) {
        this._updateMouse(e);
        this.pointerAttackQueued = true;
        this.lastInputMode = 'pointer';
        SA.audio.init();
      }
    }

    _onMouseMove(e) {
      this._updateMouse(e);
    }

    _updateMouse(e) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.mousePos.x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
      this.mousePos.y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
    }

    _onBlur() {
      this.keys.clear();
      this.justPressed.clear();
      this.pointerAttackQueued = false;
    }

    getMoveVector() {
      let x = 0;
      let y = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;

      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }
      return { x, y };
    }

    hasAttackBuffered() {
      return this.attackBufferTimer > 0;
    }

    consumeAttack() {
      const keyHit = this.justPressed.has('Space') || this.justPressed.has('KeyJ');
      const mouseHit = this.pointerAttackQueued;
      this.justPressed.delete('Space');
      this.justPressed.delete('KeyJ');
      this.pointerAttackQueued = false;
      if (keyHit || mouseHit) {
        this.attackBufferTimer = 0;
        return true;
      }
      return false;
    }

    consumeDash() {
      const hit = this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight') || this.justPressed.has('KeyK');
      this.justPressed.delete('ShiftLeft');
      this.justPressed.delete('ShiftRight');
      this.justPressed.delete('KeyK');
      return hit;
    }

    consumePause() {
      const hit = this.justPressed.has('Escape') || this.justPressed.has('KeyP');
      this.justPressed.delete('Escape');
      this.justPressed.delete('KeyP');
      return hit;
    }

    consumeRestart() {
      const hit = this.justPressed.has('KeyR');
      this.justPressed.delete('KeyR');
      return hit;
    }

    consumeMute() {
      const hit = this.justPressed.has('KeyM');
      this.justPressed.delete('KeyM');
      return hit;
    }

    endFrame() {
      this.justPressed.clear();
      this.pointerAttackQueued = false;
    }
  }

  SA.InputManager = InputManager;
})(window.SA = window.SA || {});

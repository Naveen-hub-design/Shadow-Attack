(function (SA) {
  'use strict';

  window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    const game = new SA.Game(canvas);
    window.__shadowAttack = game; // Useful for debugging and automated verification
    game.start();
  });
})(window.SA = window.SA || {});

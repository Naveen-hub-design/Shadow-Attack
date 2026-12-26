(function (SA) {
  'use strict';

  SA.CONFIG = {
    ARENA_WIDTH: 960,
    ARENA_HEIGHT: 600,
    ARENA_MARGIN: 22,
    MAX_DPR: 2,
    MAX_DT: 0.05,
    TOTAL_LEVELS: 5,
    MAX_PARTICLES: 220,
    MAX_PROJECTILES: 64
  };

  SA.getArenaBounds = function (marginOffset = 0) {
    const pad = SA.CONFIG.ARENA_MARGIN + marginOffset;
    return {
      minX: pad,
      maxX: SA.CONFIG.ARENA_WIDTH - pad,
      minY: pad,
      maxY: SA.CONFIG.ARENA_HEIGHT - pad
    };
  };
})(window.SA = window.SA || {});

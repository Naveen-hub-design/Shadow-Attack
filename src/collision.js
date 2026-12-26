(function (SA) {
  'use strict';

  const Collision = {
    clamp(val, min, max) {
      return Math.max(min, Math.min(max, val));
    },

    lerp(a, b, t) {
      return a + (b - a) * t;
    },

    normalize(x, y) {
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },

    angleLerp(a, b, t) {
      let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return a + diff * t;
    },

    distSq(ax, ay, bx, by) {
      const dx = bx - ax;
      const dy = by - ay;
      return dx * dx + dy * dy;
    },

    dist(ax, ay, bx, by) {
      return Math.hypot(bx - ax, by - ay);
    },

    closestPointOnSegment(px, py, ax, ay, bx, by) {
      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = abx * abx + aby * aby;
      if (lenSq === 0) return { x: ax, y: ay, distSq: this.distSq(px, py, ax, ay) };
      const t = this.clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
      const cx = ax + t * abx;
      const cy = ay + t * aby;
      return { x: cx, y: cy, distSq: this.distSq(px, py, cx, cy) };
    },

    distToSegmentSq(px, py, ax, ay, bx, by) {
      return this.closestPointOnSegment(px, py, ax, ay, bx, by).distSq;
    },

    circleIntersectsCircle(ax, ay, ar, bx, by, br) {
      const r = ar + br;
      return this.distSq(ax, ay, bx, by) <= r * r;
    },

    resolveCircleRect(circle, rect) {
      const closestX = this.clamp(circle.x, rect.x, rect.x + rect.w);
      const closestY = this.clamp(circle.y, rect.y, rect.y + rect.h);
      const dx = circle.x - closestX;
      const dy = circle.y - closestY;
      const d2 = dx * dx + dy * dy;
      if (d2 >= circle.radius * circle.radius) return false;

      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        const overlap = circle.radius - d;
        circle.x += (dx / d) * overlap;
        circle.y += (dy / d) * overlap;
      } else {
        // Center is inside rect; push out along shortest axis
        const left = circle.x - rect.x;
        const right = rect.x + rect.w - circle.x;
        const top = circle.y - rect.y;
        const bottom = rect.y + rect.h - circle.y;
        const minSide = Math.min(left, right, top, bottom);
        if (minSide === left) circle.x = rect.x - circle.radius;
        else if (minSide === right) circle.x = rect.x + rect.w + circle.radius;
        else if (minSide === top) circle.y = rect.y - circle.radius;
        else circle.y = rect.y + rect.h + circle.radius;
      }
      return true;
    },

    segmentsIntersect(a, b, c, d) {
      const ccw = (p1, p2, p3) => (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
      return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
    },

    pointInPolygon(px, py, polygon) {
      if (!polygon || polygon.length < 3) return false;
      let inside = false;
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i].x, yi = polygon[i].y;
        const xj = polygon[j].x, yj = polygon[j].y;
        const intersect = ((yi > py) !== (yj > py)) &&
          (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    },

    polygonAreaCentroid(polygon) {
      let sx = 0;
      let sy = 0;
      for (const p of polygon) {
        sx += p.x;
        sy += p.y;
      }
      const n = polygon.length || 1;
      return { x: sx / n, y: sy / n };
    }
  };

  SA.Collision = Collision;
})(window.SA = window.SA || {});

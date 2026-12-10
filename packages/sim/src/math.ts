export interface Vec2 {
  x: number;
  y: number;
}

export const TAU = Math.PI * 2;

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a: number): number {
  let r = a % TAU;
  if (r > Math.PI) r -= TAU;
  else if (r <= -Math.PI) r += TAU;
  return r;
}

/** Ease-out curve on 0..1: fast at first, settling at the end. */
export function easeOutQuad(u: number): number {
  return 1 - (1 - u) * (1 - u);
}

/** Move `v` toward `target` by at most `maxDelta`. */
export function approach(v: number, target: number, maxDelta: number): number {
  if (v < target) return Math.min(v + maxDelta, target);
  return Math.max(v - maxDelta, target);
}

export interface SegmentHit {
  /** Closest point on the segment. */
  x: number;
  y: number;
  /** Distance from the query point to the closest point. */
  dist: number;
  /** Parameter 0..1 along the segment. */
  t: number;
}

export function closestOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): SegmentHit {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  const x = ax + dx * t;
  const y = ay + dy * t;
  return { x, y, dist: Math.hypot(px - x, py - y), t };
}

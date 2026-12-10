import type { Vec2 } from "./math";

export type ObstacleKind = "pothole" | "stone" | "bump";

/** An obstacle is a capsule: a segment a-b grown by `radius` (a circle when a == b). */
export interface Obstacle {
  kind: ObstacleKind;
  a: Vec2;
  b: Vec2;
  radius: number;
  /** Fraction of speed lost on contact (before the Racer's collisionPenalty). */
  speedLoss: number;
  /** Wobble added on contact. */
  wobble: number;
  /** If true, speedLoss and wobble scale with (speed / topSpeed)². */
  speedScaled: boolean;
  /** Solid obstacles can cause a Lost Tyre at high impact speed. */
  solid: boolean;
}

export interface Track {
  halfWidth: number;
  /** Closed centreline, sampled roughly 1 m apart. */
  points: Vec2[];
  /** Unit tangent at each point. */
  tangents: Vec2[];
  /** Cumulative arc length at each point. */
  arc: number[];
  length: number;
  obstacles: Obstacle[];
}

export interface TrackDef {
  halfWidth: number;
  /** Control points of a closed Catmull-Rom spline. */
  control: Vec2[];
  /** Placed by arc-length fraction (0..1) and lateral offset (m, + is left of travel direction). */
  obstacles: { kind: ObstacleKind; at: number; offset: number }[];
}

const OBSTACLE_TEMPLATES: Record<ObstacleKind, Omit<Obstacle, "a" | "b" | "kind">> = {
  pothole: { radius: 0.75, speedLoss: 0.4, wobble: 0.28, speedScaled: false, solid: false },
  stone: { radius: 0.5, speedLoss: 0.55, wobble: 0.45, speedScaled: false, solid: true },
  bump: { radius: 0.3, speedLoss: 0.2, wobble: 0.55, speedScaled: true, solid: false },
};

function catmullRom(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const t2 = t * t;
  const t3 = t2 * t;
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
}

export function buildTrack(def: TrackDef): Track {
  const n = def.control.length;
  const dense: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = def.control[(i + n - 1) % n]!;
    const p1 = def.control[i]!;
    const p2 = def.control[(i + 1) % n]!;
    const p3 = def.control[(i + 2) % n]!;
    const steps = Math.max(8, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) * 2));
    for (let s = 0; s < steps; s++) dense.push(catmullRom(p0, p1, p2, p3, s / steps));
  }
  // Resample at ~1 m spacing.
  let total = 0;
  const cum: number[] = [0];
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i]!;
    const b = dense[(i + 1) % dense.length]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
    cum.push(total);
  }
  const count = Math.round(total);
  const points: Vec2[] = [];
  let j = 0;
  for (let k = 0; k < count; k++) {
    const target = (k / count) * total;
    while (cum[j + 1]! < target) j++;
    const a = dense[j]!;
    const b = dense[(j + 1) % dense.length]!;
    const seg = cum[j + 1]! - cum[j]!;
    const t = seg === 0 ? 0 : (target - cum[j]!) / seg;
    points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  const tangents: Vec2[] = [];
  const arc: number[] = [];
  let acc = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    const prev = points[(i + points.length - 1) % points.length]!;
    const dx = b.x - prev.x;
    const dy = b.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    tangents.push({ x: dx / len, y: dy / len });
    arc.push(acc);
    acc += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const track: Track = { halfWidth: def.halfWidth, points, tangents, arc, length: acc, obstacles: [] };
  for (const o of def.obstacles) {
    const tpl = OBSTACLE_TEMPLATES[o.kind];
    const at = sampleTrack(track, o.at * track.length);
    // Left of travel direction in a y-down world is (ty, -tx).
    const nx = at.tangent.y;
    const ny = -at.tangent.x;
    const cx = at.x + nx * o.offset;
    const cy = at.y + ny * o.offset;
    if (o.kind === "bump") {
      const hw = def.halfWidth;
      track.obstacles.push({ kind: o.kind, a: { x: at.x - nx * hw, y: at.y - ny * hw }, b: { x: at.x + nx * hw, y: at.y + ny * hw }, ...tpl });
    } else {
      track.obstacles.push({ kind: o.kind, a: { x: cx, y: cy }, b: { x: cx, y: cy }, ...tpl });
    }
  }
  return track;
}

export interface TrackSample {
  x: number;
  y: number;
  tangent: Vec2;
}

/** Point and tangent at arc length s (wraps around the closed loop). */
export function sampleTrack(track: Track, s: number): TrackSample {
  const n = track.points.length;
  const ss = ((s % track.length) + track.length) % track.length;
  let i = Math.min(n - 1, Math.floor((ss / track.length) * n));
  while (i < n - 1 && track.arc[i + 1]! <= ss) i++;
  while (i > 0 && track.arc[i]! > ss) i--;
  const a = track.points[i]!;
  const b = track.points[(i + 1) % n]!;
  const nextArc = i + 1 < n ? track.arc[i + 1]! : track.length;
  const seg = nextArc - track.arc[i]!;
  const t = seg === 0 ? 0 : (ss - track.arc[i]!) / seg;
  const ta = track.tangents[i]!;
  const tb = track.tangents[(i + 1) % n]!;
  const tx = ta.x + (tb.x - ta.x) * t;
  const ty = ta.y + (tb.y - ta.y) * t;
  const len = Math.hypot(tx, ty) || 1;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, tangent: { x: tx / len, y: ty / len } };
}

export interface TrackQuery {
  /** Index of the nearest centreline segment. */
  index: number;
  /** Arc length of the projection. */
  s: number;
  /** Signed lateral offset: positive is left of the travel direction. */
  lateral: number;
  tangent: Vec2;
}

/**
 * Nearest-centreline query. With a `hint` (the previous result's index) only a
 * span around it is searched; it falls back to the whole loop if the point
 * has strayed far from the span's best match.
 */
export function queryTrack(track: Track, x: number, y: number, hint?: number): TrackQuery {
  const n = track.points.length;
  const span = 24;
  let found = hint === undefined ? undefined : searchRange(track, x, y, hint - span, hint + span);
  if (found === undefined || found.dist > track.halfWidth * 3) found = searchRange(track, x, y, 0, n - 1);
  const bi = ((found.index % n) + n) % n;
  const a = track.points[bi]!;
  const b = track.points[(bi + 1) % n]!;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const segLen = Math.hypot(dx, dy);
  const len = segLen || 1;
  const tangent = { x: dx / len, y: dy / len };
  // Left normal in y-down coordinates is (ty, -tx).
  const lateral = (x - found.x) * tangent.y + (y - found.y) * -tangent.x;
  return { index: bi, s: track.arc[bi]! + segLen * found.t, lateral, tangent };
}

function searchRange(track: Track, px: number, py: number, from: number, to: number) {
  const n = track.points.length;
  let best = Infinity;
  let bi = 0;
  let bt = 0;
  let bx = 0;
  let by = 0;
  for (let k = from; k <= to; k++) {
    const i = ((k % n) + n) % n;
    const a = track.points[i]!;
    const b = track.points[(i + 1) % n]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = a.x + dx * t;
    const cy = a.y + dy * t;
    const d = (px - cx) * (px - cx) + (py - cy) * (py - cy);
    if (d < best) {
      best = d;
      bi = i;
      bt = t;
      bx = cx;
      by = cy;
    }
  }
  return { index: bi, t: bt, x: bx, y: by, dist: Math.sqrt(best) };
}

/** The spike's test area: a loop with a long straight, an S-bend, a hairpin-ish turn and obstacles. */
export const GREYBOX_TRACK_DEF: TrackDef = {
  halfWidth: 4.5,
  control: [
    { x: 0, y: 0 },
    { x: 40, y: 0 },
    { x: 80, y: 0 },
    { x: 115, y: -10 },
    { x: 140, y: -40 },
    { x: 140, y: -80 },
    { x: 120, y: -110 },
    { x: 85, y: -120 },
    { x: 55, y: -105 },
    { x: 35, y: -125 },
    { x: 5, y: -135 },
    { x: -30, y: -125 },
    { x: -50, y: -95 },
    { x: -45, y: -60 },
    { x: -25, y: -35 },
    { x: -10, y: -15 },
  ],
  obstacles: [
    { kind: "pothole", at: 0.07, offset: -1.5 },
    { kind: "pothole", at: 0.1, offset: 2 },
    { kind: "stone", at: 0.14, offset: 0.5 },
    { kind: "bump", at: 0.2 , offset: 0 },
    { kind: "stone", at: 0.33, offset: -2 },
    { kind: "pothole", at: 0.4, offset: 0 },
    { kind: "stone", at: 0.46, offset: 2 },
    { kind: "bump", at: 0.56, offset: 0 },
    { kind: "pothole", at: 0.62, offset: -2 },
    { kind: "stone", at: 0.7, offset: 0 },
    { kind: "pothole", at: 0.78, offset: 1.5 },
    { kind: "bump", at: 0.9, offset: 0 },
  ],
};

export function createGreyboxTrack(): Track {
  return buildTrack(GREYBOX_TRACK_DEF);
}

import type Phaser from "phaser";
import { SIM_CONSTANTS, type Obstacle, type Sim, type StatProfile } from "@burnedin/sim";
import { P, type View } from "./view";

type G = Phaser.GameObjects.Graphics;

// ------------------------------------------------------------------ scratch polygon buffer (no per-frame allocation)

const buf = new Float64Array(256);
let n = 0;
const a = new Float64Array(4);
const b = new Float64Array(4);
const c = new Float64Array(4);
const d = new Float64Array(4);

function begin(): void {
  n = 0;
}
function add(x: number, y: number): void {
  buf[n++] = x;
  buf[n++] = y;
}
function path(g: G, close: boolean): void {
  g.beginPath();
  g.moveTo(buf[0]!, buf[1]!);
  for (let i = 2; i < n; i += 2) g.lineTo(buf[i]!, buf[i + 1]!);
  if (close) g.closePath();
}
function fill(g: G, color: number, alpha = 1): void {
  if (n < 6) return;
  g.fillStyle(color, alpha);
  path(g, true);
  g.fillPath();
}

/** Fill the quad (p, q, r, s) given as projected [x, y, ...] arrays. */
function quad(g: G, color: number, alpha: number, p: Float64Array, q: Float64Array, r: Float64Array, s: Float64Array): void {
  begin();
  add(p[P.x]!, p[P.y]!);
  add(q[P.x]!, q[P.y]!);
  add(r[P.x]!, r[P.y]!);
  add(s[P.x]!, s[P.y]!);
  fill(g, color, alpha);
}

const COLORS = {
  grass: 0x2b5a35,
  grassFar: 0x24492c,
  sky: 0x7db7e0,
  roadA: 0x555a61,
  roadB: 0x4d5258,
  kerbRed: 0xc23b32,
  kerbWhite: 0xe9e9e4,
  wall: 0x2e3338,
  wallTop: 0x6a7078,
  centre: 0xd9d2a0,
};

function lerpColor(c1: number, c2: number, t: number): number {
  const r = ((c1 >> 16) & 255) + (((c2 >> 16) & 255) - ((c1 >> 16) & 255)) * t;
  const g = ((c1 >> 8) & 255) + (((c2 >> 8) & 255) - ((c1 >> 8) & 255)) * t;
  const bl = (c1 & 255) + ((c2 & 255) - (c1 & 255)) * t;
  return ((r & 255) << 16) | ((g & 255) << 8) | (bl & 255);
}

export interface Pose {
  kidX: number;
  kidY: number;
  kidHeading: number;
  tyreX: number;
  tyreY: number;
  tyreHeading: number;
  tilt: number;
}

function lerpAngle(from: number, to: number, t: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  else if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * t;
}

export function interpolatedPose(sim: Sim): Pose {
  const { prev, state, alpha } = sim;
  const t = Math.min(1, Math.max(0, alpha));
  return {
    kidX: prev.kidX + (state.kid.x - prev.kidX) * t,
    kidY: prev.kidY + (state.kid.y - prev.kidY) * t,
    kidHeading: lerpAngle(prev.kidHeading, state.kid.heading, t),
    tyreX: prev.tyreX + (state.tyre.x - prev.tyreX) * t,
    tyreY: prev.tyreY + (state.tyre.y - prev.tyreY) * t,
    tyreHeading: lerpAngle(prev.tyreHeading, state.tyre.heading, t),
    tilt: prev.tilt + (state.tyre.tilt - prev.tilt) * t,
  };
}

// ------------------------------------------------------------------ world

export function drawWorld(g: G, view: View, sim: Sim, pose: Pose, profile: StatProfile): void {
  g.clear();
  const w = view.width;
  const h = view.height;
  const horizon = view.horizonY();

  // Ground (and sky in chase view).
  g.fillStyle(COLORS.grass, 1);
  g.fillRect(0, 0, w, h);
  if (view.mode === "chase") {
    g.fillStyle(COLORS.sky, 1);
    g.fillRect(0, 0, w, horizon);
    g.fillStyle(COLORS.grassFar, 1);
    g.fillRect(0, horizon, w, h * 0.08);
  }

  drawRoad(g, view, sim);

  // Depth-sorted things standing on the road.
  const items: { depth: number; draw: () => void }[] = [];
  for (const o of sim.track.obstacles) {
    const cx = (o.a.x + o.b.x) / 2;
    const cy = (o.a.y + o.b.y) / 2;
    if (Math.hypot(cx - pose.tyreX, cy - pose.tyreY) > view.drawAhead() + 10) continue;
    if (!view.project(cx, cy, 0, a)) continue;
    items.push({ depth: a[P.depth]!, draw: () => drawObstacle(g, view, o) });
  }
  if (view.project(pose.tyreX, pose.tyreY, 0, a)) {
    items.push({ depth: a[P.depth]!, draw: () => drawTyre(g, view, sim, pose) });
  }
  if (view.project(pose.kidX, pose.kidY, 0, a)) {
    items.push({ depth: a[P.depth]! + 0.01, draw: () => drawKid(g, view, sim, pose) });
  }
  items.sort((p, q) => q.depth - p.depth);
  for (const it of items) it.draw();

  void profile;
}

function drawRoad(g: G, view: View, sim: Sim): void {
  const { track } = sim;
  const count = track.points.length;
  const center = sim.state.trackIndex;
  const ahead = Math.ceil(view.drawAhead());
  const behind = Math.ceil(view.drawBehind());
  const hw = track.halfWidth;
  const stride = 2;
  const kerb = 0.55;
  const wallH = 0.5;

  // Far to near so closer strips overlap farther ones.
  for (let off = ahead; off >= -behind; off -= stride) {
    const i = (((center + off) % count) + count) % count;
    const j = (i + stride) % count;
    const p0 = track.points[i]!;
    const p1 = track.points[j]!;
    const t0 = track.tangents[i]!;
    const t1 = track.tangents[j]!;
    // Left normal (y-down) is (ty, -tx).
    const l0x = p0.x + t0.y * hw;
    const l0y = p0.y - t0.x * hw;
    const r0x = p0.x - t0.y * hw;
    const r0y = p0.y + t0.x * hw;
    const l1x = p1.x + t1.y * hw;
    const l1y = p1.y - t1.x * hw;
    const r1x = p1.x - t1.y * hw;
    const r1y = p1.y + t1.x * hw;

    const stripe = (Math.floor(i / 4) & 1) === 0;
    if (view.project(l0x, l0y, 0, a) && view.project(l1x, l1y, 0, b) && view.project(r1x, r1y, 0, c) && view.project(r0x, r0y, 0, d)) {
      quad(g, stripe ? COLORS.roadA : COLORS.roadB, 1, a, b, c, d);
    } else continue;

    // Kerb stripes just inside each edge.
    const kc = stripe ? COLORS.kerbRed : COLORS.kerbWhite;
    for (const side of [1, -1]) {
      const ox0 = (t0.y * (hw - kerb) * side);
      const oy0 = (-t0.x * (hw - kerb) * side);
      const ox1 = (t1.y * (hw - kerb) * side);
      const oy1 = (-t1.x * (hw - kerb) * side);
      const ex0 = p0.x + t0.y * hw * side;
      const ey0 = p0.y - t0.x * hw * side;
      const ex1 = p1.x + t1.y * hw * side;
      const ey1 = p1.y - t1.x * hw * side;
      if (
        view.project(p0.x + ox0, p0.y + oy0, 0, a) &&
        view.project(p1.x + ox1, p1.y + oy1, 0, b) &&
        view.project(ex1, ey1, 0, c) &&
        view.project(ex0, ey0, 0, d)
      ) {
        quad(g, kc, 1, a, b, c, d);
      }
      // Low wall on the edge.
      if (view.project(ex0, ey0, 0, a) && view.project(ex1, ey1, 0, b) && view.project(ex1, ey1, wallH, c) && view.project(ex0, ey0, wallH, d)) {
        quad(g, COLORS.wall, 1, a, b, c, d);
        g.lineStyle(Math.max(1, a[P.k]! * 0.05), COLORS.wallTop, 1);
        g.beginPath();
        g.moveTo(d[P.x]!, d[P.y]!);
        g.lineTo(c[P.x]!, c[P.y]!);
        g.strokePath();
      }
    }

    // Dashed centre line.
    if (stripe && view.project(p0.x, p0.y, 0, a) && view.project(p1.x, p1.y, 0, b)) {
      const lw = Math.max(1, a[P.k]! * 0.12);
      g.lineStyle(lw, COLORS.centre, 0.8);
      g.beginPath();
      g.moveTo(a[P.x]!, a[P.y]!);
      g.lineTo(b[P.x]!, b[P.y]!);
      g.strokePath();
    }
  }
}

// ------------------------------------------------------------------ obstacles

function groundRing(g: G, view: View, cx: number, cy: number, z: number, r: number, color: number, alpha: number, sides = 14): void {
  begin();
  for (let k = 0; k < sides; k++) {
    const th = (k / sides) * Math.PI * 2;
    if (!view.project(cx + Math.cos(th) * r, cy + Math.sin(th) * r, z, a)) return;
    add(a[P.x]!, a[P.y]!);
  }
  fill(g, color, alpha);
}

function drawObstacle(g: G, view: View, o: Obstacle): void {
  if (o.kind === "pothole") {
    groundRing(g, view, o.a.x, o.a.y, 0.01, o.radius * 1.2, 0x6a5a48, 1);
    groundRing(g, view, o.a.x, o.a.y, 0.02, o.radius * 0.95, 0x15171a, 1);
  } else if (o.kind === "stone") {
    groundRing(g, view, o.a.x, o.a.y, 0.01, o.radius * 1.15, 0x000000, 0.3);
    groundRing(g, view, o.a.x, o.a.y, 0.02, o.radius, 0x5d6167, 1, 10);
    groundRing(g, view, o.a.x, o.a.y, 0.3, o.radius * 0.8, 0x7b8087, 1, 10);
    groundRing(g, view, o.a.x, o.a.y, 0.55, o.radius * 0.45, 0x9aa0a8, 1, 10);
  } else {
    // Speed bump: a striped ridge across the road.
    const dx = o.b.x - o.a.x;
    const dy = o.b.y - o.a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    // Thickness runs along the road: perpendicular to the ridge.
    const px = -uy * o.radius;
    const py = ux * o.radius;
    const segs = 9;
    for (let k = 0; k < segs; k++) {
      const t0 = k / segs;
      const t1 = (k + 1) / segs;
      const x0 = o.a.x + dx * t0;
      const y0 = o.a.y + dy * t0;
      const x1 = o.a.x + dx * t1;
      const y1 = o.a.y + dy * t1;
      if (
        view.project(x0 - px, y0 - py, 0.02, a) &&
        view.project(x1 - px, y1 - py, 0.02, b) &&
        view.project(x1 + px, y1 + py, 0.02, c) &&
        view.project(x0 + px, y0 + py, 0.02, d)
      ) {
        quad(g, k % 2 === 0 ? 0xe6c229 : 0x1a1a1a, 1, a, b, c, d);
      }
      // Ridge top, raised.
      if (
        view.project(x0 - px * 0.4, y0 - py * 0.4, 0.2, a) &&
        view.project(x1 - px * 0.4, y1 - py * 0.4, 0.2, b) &&
        view.project(x1 + px * 0.4, y1 + py * 0.4, 0.2, c) &&
        view.project(x0 + px * 0.4, y0 + py * 0.4, 0.2, d)
      ) {
        quad(g, k % 2 === 0 ? 0xffe066 : 0x333333, 1, a, b, c, d);
      }
    }
  }
}

// ------------------------------------------------------------------ Racer

const RING = 16;
const ringX = new Float64Array(RING * 2);
const ringY = new Float64Array(RING * 2);

function drawTyre(g: G, view: View, sim: Sim, pose: Pose): void {
  const R = SIM_CONSTANTS.tyreRadius;
  const t = sim.state.tyre;
  const hd = pose.tyreHeading;
  const fx = Math.cos(hd);
  const fy = Math.sin(hd);
  // Right of travel in the y-down world.
  const rx = -fy;
  const ry = fx;
  const lean = pose.tilt;
  const sl = Math.sin(lean);
  const cl = Math.cos(lean);
  // Wheel plane axes: A forward, B "up" leaned toward the right by `lean`. Axle N is perpendicular.
  const bxy = sl; // component along right
  const bz = cl;
  const nxy = cl;
  const nz = -sl;
  const half = 0.11;
  const baseZ = t.fall > 0.5 ? 0.04 : 0;
  const cxw = pose.tyreX + rx * bxy * R;
  const cyw = pose.tyreY + ry * bxy * R;
  const czw = baseZ + bz * R;

  // Shadow.
  if (t.fall < 0.5) groundRing(g, view, pose.tyreX, pose.tyreY, 0.005, R * 1.1, 0x000000, 0.28);

  // Boost streaks behind the Tyre.
  if (sim.state.racer === "Boost") {
    for (const s of [-0.3, 0, 0.3]) {
      const sx = pose.tyreX + rx * s;
      const sy = pose.tyreY + ry * s;
      if (view.project(sx - fx * 0.5, sy - fy * 0.5, 0.35 + s * 0.2, a) && view.project(sx - fx * 3.2, sy - fy * 3.2, 0.35 + s * 0.2, b)) {
        g.lineStyle(Math.max(2, a[P.k]! * 0.1), 0x7fe1ff, 0.7);
        g.beginPath();
        g.moveTo(a[P.x]!, a[P.y]!);
        g.lineTo(b[P.x]!, b[P.y]!);
        g.strokePath();
      }
    }
  }

  // Which side of the Tyre is nearer the camera? Draw the far ring first.
  const sideA = projectCenter(view, cxw + rx * nxy * half, cyw + ry * nxy * half, czw + nz * half, c);
  const sideB = projectCenter(view, cxw - rx * nxy * half, cyw - ry * nxy * half, czw - nz * half, d);
  if (!sideA || !sideB) return;
  const aNearer = c[P.depth]! < d[P.depth]!;
  const wob = Math.min(1, t.wobble * 1.6);
  const tread = lerpColor(0x1b1b1d, 0xd9541e, wob);
  const wallCol = lerpColor(0x2a2a2d, 0xff8a3d, wob);
  const hub = lerpColor(0x8e949c, 0xffd08a, wob);

  for (let side = 0; side < 2; side++) {
    const s = side === 0 ? (aNearer ? -1 : 1) : aNearer ? 1 : -1; // far side first
    const ox = rx * nxy * half * s;
    const oy = ry * nxy * half * s;
    const oz = nz * half * s;
    let ok = true;
    begin();
    for (let k = 0; k < RING; k++) {
      const th = (k / RING) * Math.PI * 2;
      const ca = Math.cos(th) * R;
      const sa = Math.sin(th) * R;
      const wx = cxw + ox + fx * ca + rx * bxy * sa;
      const wy = cyw + oy + fy * ca + ry * bxy * sa;
      const wz = czw + oz + bz * sa;
      if (!view.project(wx, wy, wz, a)) {
        ok = false;
        break;
      }
      ringX[side * RING + k] = a[P.x]!;
      ringY[side * RING + k] = a[P.y]!;
      add(a[P.x]!, a[P.y]!);
    }
    if (!ok) return;
    if (side === 0) {
      // Tread band joins the two rings: draw it once, after the far ring is known.
      fill(g, wallCol, 1);
    } else {
      // Near ring: build tread quads between far and near rings, then the near face.
      for (let k = 0; k < RING; k++) {
        const k2 = (k + 1) % RING;
        begin();
        add(ringX[k]!, ringY[k]!);
        add(ringX[k2]!, ringY[k2]!);
        add(ringX[RING + k2]!, ringY[RING + k2]!);
        add(ringX[RING + k]!, ringY[RING + k]!);
        fill(g, tread, 1);
      }
      begin();
      for (let k = 0; k < RING; k++) add(ringX[RING + k]!, ringY[RING + k]!);
      fill(g, wallCol, 1);
      // Hub.
      begin();
      for (let k = 0; k < RING; k++) {
        const th = (k / RING) * Math.PI * 2;
        const ca = Math.cos(th) * R * 0.5;
        const sa = Math.sin(th) * R * 0.5;
        const wx = cxw + ox + fx * ca + rx * bxy * sa;
        const wy = cyw + oy + fy * ca + ry * bxy * sa;
        const wz = czw + oz + bz * sa;
        if (!view.project(wx, wy, wz, a)) return;
        add(a[P.x]!, a[P.y]!);
      }
      fill(g, hub, 1);
    }
  }
}

function projectCenter(view: View, x: number, y: number, z: number, out: Float64Array): boolean {
  return view.project(x, y, z, out);
}

function drawKid(g: G, view: View, sim: Sim, pose: Pose): void {
  const s = sim.state;
  if (!view.project(pose.kidX, pose.kidY, 0, a)) return;
  const k = a[P.k]!;
  const kv = view.vertical(k);
  const fx = a[P.x]!;
  const fyy = a[P.y]!;

  // Shadow.
  groundRing(g, view, pose.kidX, pose.kidY, 0.005, 0.35, 0x000000, 0.3, 10);

  const running = s.kid.speed > 0.3;
  const phase = s.time * (6 + s.kid.speed * 1.1);
  const stride = running ? Math.sin(phase) : 0;
  const bob = running ? Math.abs(Math.cos(phase)) * 0.05 : 0;

  // Legs.
  g.lineStyle(Math.max(2, k * 0.11), 0x2f3a5a, 1);
  g.beginPath();
  g.moveTo(fx - k * 0.08, fyy - kv * (0.55 + bob));
  g.lineTo(fx - k * 0.08 + stride * k * 0.22, fyy);
  g.moveTo(fx + k * 0.08, fyy - kv * (0.55 + bob));
  g.lineTo(fx + k * 0.08 - stride * k * 0.22, fyy);
  g.strokePath();

  // Body.
  const bw = k * 0.24;
  begin();
  add(fx - bw, fyy - kv * (0.5 + bob));
  add(fx + bw, fyy - kv * (0.5 + bob));
  add(fx + bw * 0.85, fyy - kv * (1.15 + bob));
  add(fx - bw * 0.85, fyy - kv * (1.15 + bob));
  fill(g, sim.state.racer === "LostTyre" ? 0xf2c14e : 0xf2a541, 1);

  // Head, with a dot showing which way the kid faces on screen.
  const hr = Math.max(3, k * 0.19);
  const hy = fyy - kv * (1.35 + bob);
  g.fillStyle(0xc98b5a, 1);
  g.fillCircle(fx, hy, hr);
  if (view.project(pose.kidX + Math.cos(pose.kidHeading), pose.kidY + Math.sin(pose.kidHeading), 0, b)) {
    const dx = b[P.x]! - fx;
    const dy = b[P.y]! - fyy;
    const len = Math.hypot(dx, dy) || 1;
    g.fillStyle(0x1b1209, 1);
    g.fillCircle(fx + (dx / len) * hr * 0.55, hy + (dy / len) * hr * 0.15, Math.max(1.5, hr * 0.22));
  }

  // Stick: from the kid's hand to the Tyre.
  const hx = pose.kidX + Math.cos(pose.kidHeading) * 0.2;
  const hyw = pose.kidY + Math.sin(pose.kidHeading) * 0.2;
  const R = SIM_CONSTANTS.tyreRadius;
  const tz = sim.state.tyre.fall > 0.5 ? 0.05 : R * 1.3;
  if (view.project(hx, hyw, 0.8, a) && view.project(pose.tyreX, pose.tyreY, tz, b)) {
    g.lineStyle(Math.max(2, a[P.k]! * 0.07), 0xb98c4e, 1);
    g.beginPath();
    g.moveTo(a[P.x]!, a[P.y]!);
    g.lineTo(b[P.x]!, b[P.y]!);
    g.strokePath();
  }
}

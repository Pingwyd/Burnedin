import type { RacerState } from "@burnedin/sim";

export interface MapPoint {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface MapTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface IconFade {
  /** Steady alpha under reduced motion. */
  dimAlpha: number;
  /** Lowest alpha of the gentle blink. */
  blinkAlpha: number;
  blinkHz: number;
}

/** Smallest span (m) used so a degenerate track never divides by zero. */
const MIN_SPAN = 1e-6;
const FULL_ALPHA = 1;
const HALF = 2;

export function boundsOf(points: readonly MapPoint[]): Bounds {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const p of points) {
    if (p.x < b.minX) b.minX = p.x;
    if (p.x > b.maxX) b.maxX = p.x;
    if (p.y < b.minY) b.minY = p.y;
    if (p.y > b.maxY) b.maxY = p.y;
  }
  return b;
}

/** Uniform scale that fits `bounds` in the box with `padding` on every side, centred. Sim +y is screen down: no flip, so headings keep their angle. */
export function fitTransform(bounds: Bounds, box: { width: number; height: number }, padding: number): MapTransform {
  const spanX = Math.max(bounds.maxX - bounds.minX, MIN_SPAN);
  const spanY = Math.max(bounds.maxY - bounds.minY, MIN_SPAN);
  const scale = Math.min((box.width - padding * HALF) / spanX, (box.height - padding * HALF) / spanY);
  const offsetX = (box.width - spanX * scale) / HALF - bounds.minX * scale;
  const offsetY = (box.height - spanY * scale) / HALF - bounds.minY * scale;
  return { scale, offsetX, offsetY };
}

/** Sim world (x, y) to map pixels; writes into `out` (no allocation). */
export function worldToMap(t: MapTransform, x: number, y: number, out: MapPoint): MapPoint {
  out.x = x * t.scale + t.offsetX;
  out.y = y * t.scale + t.offsetY;
  return out;
}

/** Icon opacity: full while racing; steady dim (reduced motion) or a gentle blink while the Tyre is lost or being recovered. */
export function iconAlpha(state: RacerState, time: number, reducedMotion: boolean, fade: IconFade): number {
  if (state !== "LostTyre" && state !== "Recovering") return FULL_ALPHA;
  if (reducedMotion) return fade.dimAlpha;
  const wave = (Math.sin(time * fade.blinkHz * Math.PI * HALF) + FULL_ALPHA) / HALF;
  return fade.blinkAlpha + (fade.dimAlpha - fade.blinkAlpha) * wave;
}

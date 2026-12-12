import { SIM_CONSTANTS, SIM_RULES } from "./config";
import { emit, type RacerContext } from "./context";
import type { SimInput } from "./types";

const { dt } = SIM_CONSTANTS;
const R = SIM_RULES;

/**
 * Timing quality of a manual Push, from the time since the last one.
 * Spamming is weak, the interval is best, waiting too long loses a little.
 */
export function pushQuality(sinceLast: number, interval: number): number {
  const r = sinceLast / interval;
  const w = R.pushWindows;
  const q = R.pushQuality;
  if (r < w.spamBelow) return q.spam;
  if (r < w.earlyBelow) return q.early;
  if (r < w.goodBelow) return q.good;
  if (r <= w.perfectUpTo) return q.perfect;
  if (r <= w.goodUpTo) return q.good;
  return q.late;
}

/** Queue speed from a Push and reset the Push timer. */
function applyPush(ctx: RacerContext, quality: number, auto: boolean, cap: number): void {
  const { state: s, profile: p } = ctx;
  const room = Math.max(0, 1 - s.tyre.speed / cap);
  s.pendingSpeed += p.pushStrength * quality * room;
  s.pushTimer = 0;
  s.stats.pushes++;
  emit(ctx, { type: "push", quality, auto });
}

/** Manual Push on a new press with timing quality, or auto-Push at the interval. Not during Collision. */
export function updatePush(ctx: RacerContext, input: SimInput, pushPressed: boolean, cap: number): void {
  const { state: s, profile: p } = ctx;
  s.pushTimer += dt;
  if (s.racer === "Collision") return;
  if (input.autoPush) {
    if (s.pushTimer >= p.pushInterval) applyPush(ctx, p.autoPushEfficiency, true, cap);
  } else if (pushPressed) {
    applyPush(ctx, pushQuality(s.pushTimer, p.pushInterval), false, cap);
  }
}

/** Turn queued Push speed into real speed, add Boost acceleration, apply drag and the cap. */
export function updateSpeed(ctx: RacerContext, cap: number): void {
  const { state: s, profile: p } = ctx;
  const t = s.tyre;
  const gain = Math.min(s.pendingSpeed, p.acceleration * dt);
  s.pendingSpeed -= gain;
  t.speed += gain;
  if (s.boosting) t.speed = Math.min(cap, t.speed + p.boostAccel * dt);
  t.speed -= (p.coastDrag + p.dragCoef * t.speed) * dt;
  if (t.speed > cap) t.speed = Math.max(cap, t.speed - R.overspeedDragRate * (t.speed - cap) * dt - R.overspeedDragConstant * dt);
  t.speed = Math.max(0, t.speed);
}

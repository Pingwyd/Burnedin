import { SIM_CONSTANTS, SIM_RULES } from "./config";
import { clamp } from "./math";
import { emit, type RacerContext } from "./context";

const { dt } = SIM_CONSTANTS;
const R = SIM_RULES;

export type MeterReason = "cleanCorner" | "nearMiss" | "wobbleSaved";

/** Add to the Boost meter (clamped to 0..1) and report the gain. */
export function gainMeter(ctx: RacerContext, reason: MeterReason, amount: number): void {
  const s = ctx.state;
  const before = s.boostMeter;
  s.boostMeter = clamp(before + amount, 0, 1);
  if (s.boostMeter > before) emit(ctx, { type: "meterGain", reason, amount: s.boostMeter - before });
}

/** End a Boost in progress, with its event. */
export function stopBoost(ctx: RacerContext): void {
  if (!ctx.state.boosting) return;
  ctx.state.boosting = false;
  emit(ctx, { type: "boostEnd" });
}

/**
 * Start, hold or end a Boost from the held button and the meter, and drain the
 * meter. Only Rolling and Boost can boost, and a start needs the minimum meter.
 */
export function updateBoost(ctx: RacerContext, boostHeld: boolean): void {
  const { state: s, profile: p } = ctx;
  const canBoost = s.racer === "Rolling" || s.racer === "Boost";
  const wasBoosting = s.boosting;
  s.boosting = boostHeld && canBoost && s.boostMeter > (wasBoosting ? 0 : Math.max(p.boostMinMeter, R.boostMeterEpsilon));
  if (s.boosting && !wasBoosting) {
    emit(ctx, { type: "boostStart" });
    s.tyre.wobble = clamp(s.tyre.wobble + R.boostStartWobble, 0, 1);
  }
  if (!s.boosting && wasBoosting) emit(ctx, { type: "boostEnd" });
  if (s.boosting) s.boostMeter = Math.max(0, s.boostMeter - p.boostDrain * dt);
}

/** Boost meter awards for clean corners: hard cornering with no Wobble, hit or wall touch. */
export function updateCorners(ctx: RacerContext): void {
  const { state: s, profile: p } = ctx;
  const driving = s.racer === "Rolling" || s.racer === "Boost";
  const hard = s.stress >= R.cornerStartStress && s.tyre.speed >= R.cornerMinSpeed;
  if (hard && driving) {
    s.cornerTime += dt;
    return;
  }
  if (s.cornerTime > 0 && (s.stress < R.cornerEndStress || !driving || s.tyre.speed < R.cornerMinSpeed)) {
    if (driving && !s.cornerDirty && s.cornerTime >= R.cleanCornerMinTime) {
      s.stats.cleanCorners++;
      gainMeter(ctx, "cleanCorner", p.fillCleanCorner);
    }
    s.cornerTime = 0;
    s.cornerDirty = false;
  } else if (!driving && s.cornerTime === 0) {
    s.cornerDirty = false;
  }
}

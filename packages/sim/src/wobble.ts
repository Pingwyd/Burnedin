import { SIM_CONSTANTS, SIM_RULES } from "./config";
import { clamp, TAU } from "./math";
import { emit, type RacerContext } from "./context";

const { dt, maxTilt } = SIM_CONSTANTS;
const R = SIM_RULES;

/**
 * Wobble for one step: build from cornering stress, calm decay, Boost risk,
 * self-excite while in Wobble, and the player's correction taps. Updates the
 * visual tilt and returns the sideways heading drift (rad/s) it causes.
 */
export function updateWobble(ctx: RacerContext, correctPressed: boolean): number {
  const { state: s, profile: p } = ctx;
  const t = s.tyre;

  const excess = s.stress - p.wobbleThreshold;
  if (excess > 0) t.wobble += excess * p.wobbleBuild * dt;
  else if (s.racer !== "Wobble" && !s.boosting) t.wobble -= p.wobbleDecay * (R.wobbleDecayBase + p.stability) * dt;
  if (s.boosting) t.wobble += p.boostWobbleRate * dt;
  if (s.racer === "Wobble") t.wobble += p.wobbleSelfExcite * dt;

  s.correctCooldown = Math.max(0, s.correctCooldown - dt);
  if (correctPressed && s.correctCooldown <= 0) {
    const effective = t.wobble > R.effectiveCorrectionMin;
    t.wobble -= p.correctStrength * (R.correctionBase + p.stability);
    s.correctCooldown = p.correctCooldown;
    emit(ctx, { type: "correct", effective });
  }
  t.wobble = clamp(t.wobble, 0, 1);
  t.wobblePhase = (t.wobblePhase + (R.wobblePhaseBaseRate + R.wobblePhaseRatePerWobble * t.wobble) * dt) % TAU;
  t.tilt = Math.sin(t.wobblePhase) * t.wobble * maxTilt;

  return Math.sin(t.wobblePhase * R.wobbleDriftPhaseFactor) * t.wobble * p.wobbleDrift;
}

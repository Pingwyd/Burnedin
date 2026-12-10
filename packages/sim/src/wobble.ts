import { SIM_CONSTANTS } from "./config";
import { clamp, TAU } from "./math";
import type { SimContext } from "./context";

const { dt, maxTilt } = SIM_CONSTANTS;

/**
 * Wobble for one step: build from cornering stress, calm decay, Boost risk,
 * self-excite while in Wobble, and the player's correction taps. Updates the
 * visual tilt and returns the sideways heading drift (rad/s) it causes.
 */
export function updateWobble(ctx: SimContext, correctPressed: boolean): number {
  const { state: s, profile: p } = ctx;
  const t = s.tyre;

  const excess = s.stress - p.wobbleThreshold;
  if (excess > 0) t.wobble += excess * p.wobbleBuild * dt;
  else if (s.racer !== "Wobble" && !s.boosting) t.wobble -= p.wobbleDecay * (0.4 + p.stability) * dt;
  if (s.boosting) t.wobble += p.boostWobbleRate * dt;
  if (s.racer === "Wobble") t.wobble += p.wobbleSelfExcite * dt;

  s.correctCooldown = Math.max(0, s.correctCooldown - dt);
  if (correctPressed && s.correctCooldown <= 0) {
    const effective = t.wobble > 0.05;
    t.wobble -= p.correctStrength * (0.5 + p.stability);
    s.correctCooldown = p.correctCooldown;
    ctx.events.push({ type: "correct", effective });
  }
  t.wobble = clamp(t.wobble, 0, 1);
  t.wobblePhase = (t.wobblePhase + (5 + 9 * t.wobble) * dt) % TAU;
  t.tilt = Math.sin(t.wobblePhase) * t.wobble * maxTilt;

  return Math.sin(t.wobblePhase * 0.5) * t.wobble * p.wobbleDrift;
}

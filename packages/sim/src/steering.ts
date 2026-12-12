import { SIM_CONSTANTS } from "./config";
import { approach, wrapAngle } from "./math";
import type { RacerContext } from "./context";

const { dt } = SIM_CONSTANTS;

/** Steering input slews toward the target. */
export function slewSteer(ctx: RacerContext, target: number): void {
  const { state: s, profile: p } = ctx;
  s.steer = approach(s.steer, target, p.steerSlew * dt);
}

/**
 * Turn rate (rad/s) from the smoothed steer and speed: the radius grows with
 * speed, so rate = v / radius. Also records stress (lateral acceleration / grip).
 */
export function turnRate(ctx: RacerContext): number {
  const { state: s, profile: p } = ctx;
  const speed = s.tyre.speed;
  const radius = p.turnRadius + p.turnRadiusSpeedGain * speed;
  const rate = (s.steer * speed) / radius;
  s.stress = (Math.abs(rate) * speed) / p.grip;
  return rate;
}

/** Turn by `rate` rad/s and roll forward one step. */
export function moveTyre(ctx: RacerContext, rate: number): void {
  const t = ctx.state.tyre;
  t.heading = wrapAngle(t.heading + rate * dt);
  t.x += Math.cos(t.heading) * t.speed * dt;
  t.y += Math.sin(t.heading) * t.speed * dt;
}

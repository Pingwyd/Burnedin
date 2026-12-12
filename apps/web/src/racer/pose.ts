import { wrapAngle, type Sim } from "@burnedin/sim";

/** Interpolated positions on the ground plane (sim y is three z) and headings, for drawing between fixed steps. */
export interface Pose {
  kidX: number;
  kidZ: number;
  kidHeading: number;
  tyreX: number;
  tyreZ: number;
  tyreHeading: number;
  tilt: number;
}

export function createPose(): Pose {
  return { kidX: 0, kidZ: 0, kidHeading: 0, tyreX: 0, tyreZ: 0, tyreHeading: 0, tilt: 0 };
}

function lerpAngle(from: number, to: number, t: number): number {
  return from + wrapAngle(to - from) * t;
}

/** Blend the previous and latest sim step of Racer `index` by `sim.alpha`. Writes into `out` (no allocation). */
export function interpolatePose(sim: Sim, index: number, out: Pose): Pose {
  const prev = sim.prevPoses[index]!;
  const state = sim.state.racers[index]!;
  const { alpha } = sim;
  const t = Math.min(1, Math.max(0, alpha));
  out.kidX = prev.kidX + (state.kid.x - prev.kidX) * t;
  out.kidZ = prev.kidY + (state.kid.y - prev.kidY) * t;
  out.kidHeading = lerpAngle(prev.kidHeading, state.kid.heading, t);
  out.tyreX = prev.tyreX + (state.tyre.x - prev.tyreX) * t;
  out.tyreZ = prev.tyreY + (state.tyre.y - prev.tyreY) * t;
  out.tyreHeading = lerpAngle(prev.tyreHeading, state.tyre.heading, t);
  out.tilt = prev.tilt + (state.tyre.tilt - prev.tilt) * t;
  return out;
}

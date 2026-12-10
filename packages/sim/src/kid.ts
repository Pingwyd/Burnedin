import { SIM_CONSTANTS, SIM_RULES } from "./config";
import { wrapAngle } from "./math";
import type { SimContext } from "./context";

const { dt, kidBack, kidSide } = SIM_CONSTANTS;

/** Where the kid runs relative to a Tyre at (x, y) with this heading: behind and to its left. */
export function kidSpot(x: number, y: number, heading: number): { x: number; y: number } {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  // Left of travel in a y-down world is (sin, -cos).
  return { x: x - c * kidBack + s * kidSide, y: y - s * kidBack - c * kidSide };
}

/** While the Tyre is attached, the kid eases toward the spot beside it. */
export function followWithKid(ctx: SimContext): void {
  const { tyre: t, kid: k } = ctx.state;
  const { x: tx, y: ty } = kidSpot(t.x, t.y, t.heading);
  const f = Math.min(1, SIM_RULES.kidFollow * dt);
  k.x += (tx - k.x) * f;
  k.y += (ty - k.y) * f;
  k.heading = wrapAngle(k.heading + wrapAngle(t.heading - k.heading) * f);
  k.speed = t.speed;
}

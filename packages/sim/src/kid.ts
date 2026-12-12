import { SIM_CONSTANTS, SIM_RULES } from "./config";
import { wrapAngle } from "./math";
import { collideKid, spotBlockedByWall } from "./collision";
import { emit, type RacerContext } from "./context";

const { dt, kidBack, kidSide, kidBehindBack } = SIM_CONSTANTS;

/** Where the kid runs relative to a Tyre at (x, y) with this heading: behind and to its left. */
export function kidSpot(x: number, y: number, heading: number): { x: number; y: number } {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  // Left of travel in a y-down world is (sin, -cos).
  return { x: x - c * kidBack + s * kidSide, y: y - s * kidBack - c * kidSide };
}

/** Where the kid stands directly behind the Tyre when the side spot is blocked by a wall. */
function kidBehindSpot(x: number, y: number, heading: number): { x: number; y: number } {
  return { x: x - Math.cos(heading) * kidBehindBack, y: y - Math.sin(heading) * kidBehindBack };
}

/**
 * Keep the kid inside the road and out of stones, and track the scrape: the
 * `kidScrape` event fires when contact starts. Returns true while in contact.
 * Used in every Racer state; the speed drag is only applied while attached.
 */
export function keepKidInWorld(ctx: RacerContext): boolean {
  const s = ctx.state;
  const touched = collideKid(ctx);
  if (touched !== null && !s.kidScraping) emit(ctx, { type: "kidScrape", source: touched });
  s.kidScraping = touched !== null;
  return s.kidScraping;
}

/**
 * While the Tyre is attached, the kid moves with it and eases toward the spot beside it, or
 * directly behind it when a wall is in the way, and scrapes (a small drag on
 * the Tyre's speed, never a hit) if it still touches a wall or a stone.
 */
export function followWithKid(ctx: RacerContext): void {
  const { tyre: t, kid: k } = ctx.state;
  const side = kidSpot(t.x, t.y, t.heading);
  const { x: tx, y: ty } = spotBlockedByWall(ctx, side.x, side.y) ? kidBehindSpot(t.x, t.y, t.heading) : side;
  // Carry the Tyre's velocity first, so the kid keeps pace at any speed; the ease only corrects the offset.
  k.x += Math.cos(t.heading) * t.speed * dt;
  k.y += Math.sin(t.heading) * t.speed * dt;
  const f = Math.min(1, SIM_RULES.kidFollow * dt);
  k.x += (tx - k.x) * f;
  k.y += (ty - k.y) * f;
  k.heading = wrapAngle(k.heading + wrapAngle(t.heading - k.heading) * f);
  k.speed = t.speed;
  if (keepKidInWorld(ctx)) t.speed *= 1 - ctx.profile.kidScrapeDrag * dt;
}

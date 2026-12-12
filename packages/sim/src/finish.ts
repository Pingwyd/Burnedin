import { RACE_RULES, SIM_CONSTANTS } from "./config";
import { approach } from "./math";
import { followWithKid } from "./kid";
import { keepTyreOnRoad } from "./collision";
import { moveTyre } from "./steering";
import type { RacerContext } from "./context";

const { dt } = SIM_CONSTANTS;

/** Finished: the Tyre rolls straight on and coasts to a stop; input is ignored. */
export function updateFinished(ctx: RacerContext): void {
  const t = ctx.state.tyre;
  t.speed = approach(t.speed, 0, RACE_RULES.finishedDrag * dt);
  moveTyre(ctx, 0);
  keepTyreOnRoad(ctx);
  followWithKid(ctx);
}

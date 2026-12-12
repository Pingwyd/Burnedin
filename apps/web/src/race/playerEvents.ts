import type { SimEvent } from "@burnedin/sim";
import { PLAYER_INDEX } from "../config/aiRacers";

/** True for race-wide events and for the player's own events; false for another Racer's event. */
export function isPlayerEvent(event: SimEvent): boolean {
  return !("racer" in event) || event.racer === PLAYER_INDEX;
}

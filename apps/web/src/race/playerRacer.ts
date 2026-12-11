import type { Sim, SimState } from "@burnedin/sim";

/**
 * The player's Racer state: the one place the web picks "which Racer is mine".
 * Today the sim holds a single Racer, so this is the whole state; with several Racers it will index into them.
 * Race-wide fields (phase, countdown, time) are read from `sim.state` directly.
 */
export function playerRacer(sim: Sim): SimState {
  return sim.state;
}

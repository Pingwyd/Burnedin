import type { RacerSim, Sim, SimState } from "@burnedin/sim";

/** The player's Racer plus the race-wide fields the HUD reads (clock, phase, countdown). */
export type PlayerRacer = RacerSim & Pick<SimState, "time" | "phase" | "countdownRemaining">;

const view = {} as PlayerRacer;

/**
 * The player's Racer state (index 0 of the sim's Racers): the one place the web
 * picks "which Racer is mine". The returned object is reused every call (no
 * per-frame allocation); read it, do not keep it.
 */
export function playerRacer(sim: Sim): PlayerRacer {
  const { time, phase, countdownRemaining } = sim.state;
  return Object.assign(view, sim.player, { time, phase, countdownRemaining });
}

import type { StatProfile } from "./config";
import type { Track } from "./track";
import type { RacerEventBody, RacerSim, SimEvent, SimState } from "./types";

/**
 * What every rule module works on for one Racer: that Racer's state and profile,
 * plus the shared things it reads or appends to. The `Sim` builds one per Racer
 * and keeps it current; modules never create one.
 */
export interface RacerContext {
  readonly track: Track;
  /** Laps to complete before the Racer is Finished. */
  readonly lapCount: number;
  /** This Racer's index in `SimState.racers` (0 = the player). */
  readonly index: number;
  profile: StatProfile;
  state: RacerSim;
  /** The race-wide state, for the clock (`time`). */
  clock: SimState;
  /** One queue shared by every Racer. */
  readonly events: SimEvent[];
}

/** Queue an event for this Racer, stamped with its index. */
export function emit(ctx: RacerContext, event: RacerEventBody): void {
  ctx.events.push({ ...event, racer: ctx.index } as SimEvent);
}

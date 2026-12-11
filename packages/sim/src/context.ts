import type { StatProfile } from "./config";
import type { Track } from "./track";
import type { SimEvent, SimState } from "./types";

/**
 * What every rule module works on: the run's state plus the things it reads or
 * appends to. The `Sim` owns one and keeps it current; modules never create one.
 */
export interface SimContext {
  readonly track: Track;
  /** Laps to complete before the race is Finished. */
  readonly lapCount: number;
  /** Seconds of countdown before Go (0 = none). */
  readonly countdownSeconds: number;
  profile: StatProfile;
  state: SimState;
  events: SimEvent[];
}

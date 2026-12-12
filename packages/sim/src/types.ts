export type RacerState = "Ready" | "Rolling" | "Wobble" | "Boost" | "Collision" | "LostTyre" | "Recovering" | "Finished";

/**
 * One tick of player (or AI) input. The full input sequence determines the run,
 * so settings that change handling mid-play (autoPush) travel with the input.
 */
/** Race-wide phase: Racers are held still in Countdown; timers run in Racing. */
export type RacePhase = "Countdown" | "Racing";

export interface SimInput {
  /** -1 (left) .. 1 (right). */
  steer: number;
  /** Push button held. A new press is a Push (ignored when autoPush). */
  push: boolean;
  /** Boost held; spends the Boost meter. */
  boost: boolean;
  /** Correct-Wobble button held; a new press is one correction. */
  correct: boolean;
  /** Push automatically at the profile's push interval. */
  autoPush: boolean;
}

export const NEUTRAL_INPUT: SimInput = { steer: 0, push: false, boost: false, correct: false, autoPush: true };

export interface KidState {
  x: number;
  y: number;
  heading: number;
  speed: number;
}

export interface TyreBody {
  x: number;
  y: number;
  /** Rolling direction (rad, y-down world: 0 = +x). */
  heading: number;
  speed: number;
  /** Wobble level 0..1; 1 is a Lost Tyre. */
  wobble: number;
  /** Oscillation phase for the visual tilt. */
  wobblePhase: number;
  /** Visual lean in radians (+ leans right of travel). Wobble level shown as tilt. */
  tilt: number;
  /** 0 upright .. 1 lying down (Lost Tyre). */
  fall: number;
  /** +1 / -1: which side the Tyre fell. */
  fallSide: number;
}

export type ObstacleStatus = 0 | 1 | 2 | 3; // idle, near, hit (cooling down), near-miss awarded (cooling down)

export interface RunStats {
  distance: number;
  cleanCorners: number;
  nearMisses: number;
  wobblesSaved: number;
  collisions: number;
  lostTyres: number;
  pushes: number;
}

/** Circuit Race progress: Checkpoints, Laps and ranking progress. */
export interface RaceState {
  /** Laps completed. */
  lap: number;
  /** Index of the next Checkpoint to pass; equal to the Checkpoint count means the start/finish line is next. */
  nextCheckpoint: number;
  /** Track arc length at the previous step, to detect gates crossed this step. */
  lastArc: number;
  /** `SimState.time` when the current Lap began. */
  lapStartTime: number;
  /** Validated race progress: completed Laps plus the fraction of the current Lap, never past the next unpassed gate. Rank on this. */
  progress: number;
  /** `SimState.time` at the finish, or null while racing. */
  finishTime: number | null;
}

/** Everything one Racer owns. Race-wide fields (tick, time, phase) live on `SimState`. */
export interface RacerSim {
  racer: RacerState;
  /** Seconds in the current racer state. */
  stateTime: number;
  kid: KidState;
  tyre: TyreBody;
  /** Boost meter 0..1. */
  boostMeter: number;
  /** Smoothed steering actually applied, -1..1. */
  steer: number;
  /** Stress from cornering as a fraction of grip. */
  stress: number;
  /** Speed (m/s) queued from Pushes and not yet turned into speed. */
  pendingSpeed: number;
  /** Seconds since the last Push (manual or auto). */
  pushTimer: number;
  /** Seconds until the next correction is allowed. */
  correctCooldown: number;
  prevPushHeld: boolean;
  prevCorrectHeld: boolean;
  boosting: boolean;
  /** Seconds spent cornering hard in the current corner. */
  cornerTime: number;
  /** The current corner already went wrong (Wobble, hit), so it will not pay out. */
  cornerDirty: boolean;
  /** Recovering: the kid has the Tyre and is setting it rolling. */
  grabbed: boolean;
  obstacleStatus: ObstacleStatus[];
  /** Arc length along the track and lateral offset of the Tyre. */
  progress: { s: number; lateral: number };
  /** The kid is touching a wall or solid obstacle (a scrape in progress). */
  kidScraping: boolean;
  /** The Tyre is in continuous wall contact (the hit was already charged). */
  wallSliding: boolean;
  /** Centreline segment last nearest to the Tyre; a search hint, not gameplay state. */
  trackIndex: number;
  stats: RunStats;
  race: RaceState;
}

/** The whole run: race-wide fields plus one `RacerSim` per Racer (index 0 is the player). */
export interface SimState {
  tick: number;
  /** Race-wide phase. In Countdown nothing moves and `time` stays 0. */
  phase: RacePhase;
  /** Seconds until Go; 0 once Racing. Draw "3, 2, 1" from `ceil` of this. */
  countdownRemaining: number;
  time: number;
  racers: RacerSim[];
}

/** Events about one Racer; `SimEvent` adds the Racer's index. */
export type RacerEventBody =
  | { type: "stateChange"; from: RacerState; to: RacerState }
  | { type: "push"; quality: number; auto: boolean }
  | { type: "correct"; effective: boolean }
  | { type: "boostStart" }
  | { type: "boostEnd" }
  | { type: "meterGain"; reason: "cleanCorner" | "nearMiss" | "wobbleSaved"; amount: number }
  | { type: "collision"; source: "wall" | "pothole" | "stone" | "bump"; major: boolean }
  | { type: "lostTyre" }
  | { type: "recovered" }
  /** The kid starts scraping a wall or a stone: a small continuous drag, no hit. */
  | { type: "kidScrape"; source: "wall" | "stone" }
  /** This Racer's Tyre bumped another Racer's (sent to both). `kind`: along (rear) or across (side) this Racer's heading; `impact` is the closing speed (m/s). */
  | { type: "racerBump"; other: number; kind: "side" | "rear"; impact: number }
  /** This Racer's kid starts scraping another Racer's kid or Tyre: a push apart and a slight drag, no hit. */
  | { type: "racerScrape"; other: number }
  | { type: "checkpointPassed"; index: number; lap: number }
  /** The Racer crossed a later Checkpoint (or the line) forwards while `index` was still owed. Once per crossing. */
  | { type: "checkpointMissed"; index: number; lap: number }
  | { type: "lapCompleted"; lap: number; lapTime: number }
  | { type: "raceFinished"; time: number };

/** Events for the whole race, not one Racer. */
export type RaceEvent =
  /** Countdown shows a new whole number (3, 2, 1). */
  | { type: "countdownTick"; count: number }
  /** Go: the race has started and the timers run from here. */
  | { type: "raceStarted" };

/** Every event; Racer events carry the index of their Racer (0 = the player). */
export type SimEvent = (RacerEventBody & { racer: number }) | RaceEvent;

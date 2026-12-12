
/** What the game asks the sound layer to play. Every cue is for the player only (`racer === 0`); routing filters. */
export interface SoundCue {
  /** The player's Tyre bumped another Racer. `impact` is the closing speed in m/s (as in the sim's `racerBump`). */
  bump(impact: number): void;
  /** The player's kid scraped a Racer or a wall. */
  scrape(): void;
  /** The countdown showed 3, 2, 1. */
  countdownTick(): void;
  /** The race started (GO!). */
  raceStarted(): void;
  /** The player pushed. `auto` is true for an automatic Push (played quieter). */
  push(auto: boolean): void;
  /** Boost started. */
  boostStart(): void;
  /** The Tyre started to Wobble. */
  wobbleStart(): void;
  /** A Wobble was corrected. */
  wobbleSaved(): void;
  /** The Tyre was lost. */
  lostTyre(): void;
  /** Recovering finished: the Tyre is rolling again. */
  recovered(): void;
  /** The player passed a Checkpoint. */
  checkpoint(): void;
  /** The player completed a Lap. */
  lapCompleted(): void;
  /** The player crossed a later Checkpoint with one still owed. */
  checkpointMissed(): void;
  /** The player finished the race. */
  finished(): void;
  /** Called every frame for the continuous sounds: the Tyre's speed (m/s) and what the player's Racer is doing. */
  loops(speed: number, state: LoopState): void;
  /** Silence the loops at once (race reset). */
  stopLoops(): void;
}

/** Which continuous sounds should be on. */
export interface LoopState {
  rolling: boolean;
  boosting: boolean;
}


const nothing = (): void => {};

/** Default: silent. Tests build cues with `{ ...NO_SOUND, ... }`. */
export const NO_SOUND: SoundCue = {
  bump: nothing,
  scrape: nothing,
  countdownTick: nothing,
  raceStarted: nothing,
  push: nothing,
  boostStart: nothing,
  wobbleStart: nothing,
  wobbleSaved: nothing,
  lostTyre: nothing,
  recovered: nothing,
  checkpoint: nothing,
  lapCompleted: nothing,
  checkpointMissed: nothing,
  finished: nothing,
  loops: nothing,
  stopLoops: nothing,
};

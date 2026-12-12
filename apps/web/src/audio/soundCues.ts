/** What the game asks the sound layer to play. The Audio lane supplies a real implementation; until then every cue does nothing. */
export interface SoundCue {
  /** The player's Tyre bumped another Racer. `impact` is the closing speed in m/s (as in the sim's `racerBump`). */
  bump(impact: number): void;
  /** The player's kid scraped a Racer or a wall. */
  scrape(): void;
  /** The countdown showed 3, 2, 1. */
  countdownTick(): void;
  /** The race started (GO!). */
  raceStarted(): void;
}

const nothing = (): void => {};

/** Default: silent. */
export const NO_SOUND: SoundCue = { bump: nothing, scrape: nothing, countdownTick: nothing, raceStarted: nothing };

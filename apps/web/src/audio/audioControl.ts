/** What the pause and settings code needs from the sound layer. A small seam so tests can use a fake. */
export interface AudioControl {
  /** Silence everything (the game paused). */
  suspend(): void;
  /** Sound is back (the game itself resumed; showing the tab again does not call this). */
  resume(): void;
  /** Re-read volume and mute settings after they changed. */
  applySettings(): void;
}

export const NO_AUDIO_CONTROL: AudioControl = { suspend: () => {}, resume: () => {}, applySettings: () => {} };

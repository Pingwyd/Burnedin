/** Sound rows on the settings screen. See docs/tuning.md section 7c. */
export const SOUND_UI = {
  /** Slider and -/+ button step, as a fraction of full volume. */
  volumeStep: 0.1,
  /** Smallest gap (ms) between preview blips while a slider is dragged. */
  previewThrottleMs: 150,
  /** The short cue played after a volume change so the player hears the level. */
  previewCue: "checkpoint",
  /** Volume 0..1 is shown as 0..100. */
  percent: 100,
  decrease: "−",
  increase: "+",
} as const;

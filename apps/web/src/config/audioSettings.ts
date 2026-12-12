/** Defaults for the saved sound settings (settings.ts). Volumes are 0..1. See docs/tuning.md section 7c. */
export const DEFAULT_AUDIO_SETTINGS = {
  /** Overall volume. */
  masterVolume: 0.8,
  /** Sound-effect volume (all sounds today; music would get its own later). */
  sfxVolume: 1,
  muted: false,
} as const;

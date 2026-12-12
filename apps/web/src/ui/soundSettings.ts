import type { AudioControl } from "../audio/audioControl";
import { SOUND_UI } from "../config/soundSettingsUi";
import { saveSettings, type Settings } from "../settings";

export type VolumeKey = "masterVolume" | "sfxVolume";

/** Applies sound setting changes at once: save, tell the audio layer, play a throttled preview blip for volume changes. */
export class SoundSettings {
  private lastPreviewMs = -Infinity;

  constructor(
    private readonly settings: Settings,
    private readonly audio: AudioControl,
    private readonly preview: () => void,
    private readonly now: () => number = () => performance.now(),
  ) {}

  setMuted(muted: boolean): void {
    this.settings.muted = muted;
    this.commit();
  }

  setVolume(key: VolumeKey, value: number): void {
    // Snap to the step grid, so slider, buttons and saved values agree.
    const snapped = Math.round(value / SOUND_UI.volumeStep) * SOUND_UI.volumeStep;
    this.settings[key] = Math.min(1, Math.max(0, snapped));
    this.commit();
    const t = this.now();
    if (!this.settings.muted && t - this.lastPreviewMs >= SOUND_UI.previewThrottleMs) {
      this.lastPreviewMs = t;
      this.preview();
    }
  }

  /** -1 or +1 step (the -/+ buttons). */
  step(key: VolumeKey, direction: -1 | 1): void {
    this.setVolume(key, this.settings[key] + direction * SOUND_UI.volumeStep);
  }

  private commit(): void {
    saveSettings(this.settings);
    this.audio.applySettings();
  }
}

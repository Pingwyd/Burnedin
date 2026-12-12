import { actionFor } from "../config/keyBindings";
import type { Settings } from "../settings";
import { saveSettings } from "../settings";
import { AudioEngine } from "./audioEngine";
import { WebAudioSoundCues } from "./webAudioSoundCues";

/** Events that count as a user gesture for mobile browsers. Touch needs `pointerup`/`touchend`, not `pointerdown`. */
const UNLOCK_EVENTS = ["pointerdown", "pointerup", "touchend", "keydown"] as const;

export interface AudioHandle {
  engine: AudioEngine;
  cues: WebAudioSoundCues;
  /** Re-reads the volume and mute settings (call after changing them). */
  applySettings(): void;
}

/**
 * Wires sound into the page: unlocks the AudioContext on the first gesture, silences it while the tab is hidden,
 * and handles the dev mute key. Returns the cues to assign to `Game.sound`.
 * Pause calls `suspend()` and `resume()` through `AudioControl` (see `audioControl.ts`). `onSettingsChanged` runs after the M key.
 */
export function installAudio(settings: Settings, target: Window = window, onSettingsChanged: () => void = () => {}): AudioHandle {
  const engine = new AudioEngine();
  const cues = new WebAudioSoundCues(engine);
  const applySettings = (): void => engine.setVolumes(settings);
  applySettings();

  const unlock = (): void => {
    engine.unlock();
    // Keep listening until the browser actually lets the context run; the first gesture may be too early.
    if (engine.running) for (const type of UNLOCK_EVENTS) target.removeEventListener(type, unlock);
  };
  for (const type of UNLOCK_EVENTS) target.addEventListener(type, unlock);

  target.document.addEventListener("visibilitychange", () => engine.setHidden(target.document.hidden));
  target.addEventListener("keydown", (e) => {
    if (e.repeat || actionFor(e.code) !== "mute") return;
    settings.muted = !settings.muted;
    saveSettings(settings);
    applySettings();
    onSettingsChanged();
  });
  return { engine, cues, applySettings };
}

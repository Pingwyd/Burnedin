import type { AudioControl } from "../audio/audioControl";
import type { PauseHooks } from "./pauseController";

/** Adds sound to pause hooks: silent while the game is paused, back only when the game itself resumes. */
export function withPauseAudio(hooks: PauseHooks, audio: AudioControl): PauseHooks {
  return {
    ...hooks,
    onPause: () => {
      audio.suspend();
      hooks.onPause();
    },
    onResume: () => {
      hooks.onResume();
      audio.resume();
    },
  };
}

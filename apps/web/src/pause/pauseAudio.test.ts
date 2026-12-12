import { describe, expect, it } from "vitest";
import type { AudioControl } from "../audio/audioControl";
import { withPauseAudio } from "./pauseAudio";
import { PauseController } from "./pauseController";

function setup() {
  const calls: string[] = [];
  const audio: AudioControl = { suspend: () => calls.push("suspend"), resume: () => calls.push("resume"), applySettings: () => {} };
  const pause = new PauseController(
    withPauseAudio({ canPause: () => true, onPause: () => {}, onResumeCount: () => {}, onResume: () => {} }, audio),
    { resumeCountSteps: 0, resumeStepMs: 0 },
  );
  return { pause, calls };
}

describe("pause and audio", () => {
  it("pause suspends and resume resumes", () => {
    const { pause, calls } = setup();
    pause.pause();
    pause.resume();
    expect(calls).toEqual(["suspend", "resume"]);
  });

  it("auto-pause (blur, hidden) then the tab is shown again: audio stays suspended until Resume", () => {
    const { pause, calls } = setup();
    pause.pause(); // visibilitychange hidden / blur
    pause.pause(); // blur and hidden can both fire
    // The tab becomes visible again: the audio layer handles that itself and never calls the game's resume.
    expect(calls).toEqual(["suspend"]);
    pause.resume();
    expect(calls).toEqual(["suspend", "resume"]);
  });
});

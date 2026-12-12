import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PauseController, type PauseHooks } from "./pauseController";

function setup(options: { resumeCountSteps?: number; allowed?: boolean } = {}) {
  const log: string[] = [];
  let allowed = options.allowed ?? true;
  const hooks: PauseHooks = {
    canPause: () => allowed,
    onPause: () => log.push("pause"),
    onResumeCount: (n) => log.push(`count${n}`),
    onResume: () => log.push("resume"),
  };
  const pause = new PauseController(hooks, { resumeCountSteps: options.resumeCountSteps ?? 0, resumeStepMs: 100 });
  return { pause, log, allow: (v: boolean) => (allowed = v) };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("PauseController", () => {
  it("pauses once and resumes straight away by default", () => {
    const { pause, log } = setup();
    expect(pause.pause()).toBe(true);
    expect(pause.pause()).toBe(false);
    expect(pause.paused).toBe(true);
    pause.resume();
    expect(pause.paused).toBe(false);
    expect(log).toEqual(["pause", "resume"]);
  });

  it("refuses to pause when the race does not allow it", () => {
    const { pause, log, allow } = setup({ allowed: false });
    expect(pause.pause()).toBe(false);
    expect(pause.paused).toBe(false);
    allow(true);
    expect(pause.pause()).toBe(true);
    expect(log).toEqual(["pause"]);
  });

  it("resume while running does nothing", () => {
    const { pause, log } = setup();
    pause.resume();
    expect(log).toEqual([]);
  });

  it("toggle flips between paused and running", () => {
    const { pause } = setup();
    pause.toggle();
    expect(pause.paused).toBe(true);
    pause.toggle();
    expect(pause.paused).toBe(false);
  });

  it("with a resume count, stays paused (no sim steps) until the count ends", () => {
    const { pause, log } = setup({ resumeCountSteps: 3 });
    pause.pause();
    pause.resume();
    expect(pause.paused).toBe(true);
    vi.advanceTimersByTime(100);
    vi.advanceTimersByTime(100);
    expect(pause.paused).toBe(true);
    vi.advanceTimersByTime(100);
    expect(pause.paused).toBe(false);
    expect(log).toEqual(["pause", "count3", "count2", "count1", "resume"]);
  });

  it("pausing again during the resume count cancels it", () => {
    const { pause, log } = setup({ resumeCountSteps: 3 });
    pause.pause();
    pause.resume();
    pause.pause();
    vi.advanceTimersByTime(1000);
    expect(pause.paused).toBe(true);
    expect(log).not.toContain("resume");
  });

  it("resumeNow skips the count", () => {
    const { pause, log } = setup({ resumeCountSteps: 3 });
    pause.pause();
    pause.resumeNow();
    expect(pause.paused).toBe(false);
    expect(log).toEqual(["pause", "resume"]);
  });
});

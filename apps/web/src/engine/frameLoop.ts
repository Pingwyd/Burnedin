import { createPacer, paceFrame } from "./framePacer";

/**
 * requestAnimationFrame loop that hands each drawn frame its real length in seconds.
 * `minFrameMs` is read every callback so the player can change the cap live (0 = every refresh).
 * Skipped callbacks just wait for the next rAF; no timers, so drawing stays in step with the display.
 */
export function startFrameLoop(frame: (frameSeconds: number) => void, minFrameMs: () => number): void {
  const pacer = createPacer(performance.now());
  const tick = (now: number) => {
    const seconds = paceFrame(pacer, now, minFrameMs());
    if (seconds >= 0) frame(seconds);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

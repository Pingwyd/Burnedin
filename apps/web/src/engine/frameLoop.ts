import { createPacer, paceFrame } from "./framePacer";

export interface FrameLoop {
  /** Stop drawing: no more rAF callbacks are queued (saves battery while paused). */
  stop(): void;
  /** Start again with a fresh clock, so the first frame is not a catch-up of the whole pause. */
  start(): void;
}

/**
 * requestAnimationFrame loop that hands each drawn frame its real length in seconds.
 * `minFrameMs` is read every callback so the player can change the cap live (0 = every refresh).
 * Skipped callbacks just wait for the next rAF; no timers, so drawing stays in step with the display.
 */
export function createFrameLoop(frame: (frameSeconds: number) => void, minFrameMs: () => number): FrameLoop {
  let handle = 0;
  let running = false;
  let pacer = createPacer(performance.now());
  const tick = (now: number) => {
    if (!running) return;
    const seconds = paceFrame(pacer, now, minFrameMs());
    if (seconds >= 0) frame(seconds);
    // The frame may have paused the game (stop()); do not queue another callback then.
    if (running) handle = requestAnimationFrame(tick);
  };
  return {
    start() {
      if (running) return;
      running = true;
      pacer = createPacer(performance.now());
      handle = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      cancelAnimationFrame(handle);
    },
  };
}

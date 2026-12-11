import { FRAME_PACING } from "../config/frameRate";

/** Pacing memory. `anchorMs` is the ideal schedule position; `drawnMs` is when we really last drew. */
export interface PacerState {
  anchorMs: number;
  drawnMs: number;
}

export function createPacer(startMs: number): PacerState {
  return { anchorMs: startMs, drawnMs: startMs };
}

/**
 * Decide whether this rAF callback should draw. Returns the real seconds since the last drawn
 * frame, or -1 to skip. Keeping the schedule on `anchorMs` (not on the last draw) means jittery
 * timestamps cannot make the average rate drift below the cap.
 */
export function paceFrame(state: PacerState, nowMs: number, minIntervalMs: number): number {
  const sinceAnchor = nowMs - state.anchorMs;
  if (minIntervalMs > 0 && sinceAnchor < minIntervalMs - FRAME_PACING.earlyToleranceMs) return -1;
  const stalled = minIntervalMs <= 0 || sinceAnchor > minIntervalMs * FRAME_PACING.stallIntervals;
  // Advance by whole intervals; the tolerance makes a slightly early callback count as a full one.
  const intervals = stalled ? 0 : Math.floor((sinceAnchor + FRAME_PACING.earlyToleranceMs) / minIntervalMs);
  state.anchorMs = stalled ? nowMs : state.anchorMs + intervals * minIntervalMs;
  const seconds = (nowMs - state.drawnMs) / FRAME_PACING.msPerSecond;
  state.drawnMs = nowMs;
  return seconds;
}

import type { RacePhase } from "@burnedin/sim";
import { RACE_TEXT } from "../config/race";

/** What the big centre overlay says, or null for nothing. `goFlash` is true for a moment after the race starts. */
export function countdownText(phase: RacePhase, countdownRemaining: number, goFlash: boolean): string | null {
  if (phase === "Countdown") return String(Math.ceil(countdownRemaining));
  return goFlash ? RACE_TEXT.go : null;
}

import type { SimEvent } from "@burnedin/sim";
import type { PlayerRacer } from "./playerRacer";
import { RACE_TEXT, RACE_UI } from "../config/race";
import { isPlayerEvent } from "./playerEvents";

/** "m:ss.cc"; a missing time shows the placeholder. */
export function formatTime(seconds: number | null): string {
  if (seconds === null) return RACE_TEXT.noTime;
  const total = Math.round(seconds * RACE_UI.hundredthsPerSecond);
  const hundredths = total % RACE_UI.hundredthsPerSecond;
  const whole = Math.floor(total / RACE_UI.hundredthsPerSecond);
  const secs = whole % RACE_UI.secondsPerMinute;
  const mins = Math.floor(whole / RACE_UI.secondsPerMinute);
  return `${mins}:${String(secs).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
}

/** The Lap being run, 1-based, clamped to the Lap count once the race is over. */
export function currentLap(state: PlayerRacer, lapCount: number): number {
  return Math.min(state.race.lap + 1, lapCount);
}

/** Seconds in the current Lap; frozen at the finish. */
export function lapClock(state: PlayerRacer): number {
  const end = state.race.finishTime ?? state.time;
  return Math.max(0, end - state.race.lapStartTime);
}

/** Best Lap and finish time of the current race, collected from sim events. */
export class RaceRecord {
  bestLap: number | null = null;
  totalTime: number | null = null;

  reset(): void {
    this.bestLap = null;
    this.totalTime = null;
  }

  /** Reads the first `count` entries (the buffer past that is stale). Returns true if the race finished. */
  apply(events: readonly SimEvent[], count: number): boolean {
    let finished = false;
    for (let i = 0; i < count; i++) {
      const e = events[i]!;
      if (!isPlayerEvent(e)) continue;
      if (e.type === "lapCompleted") this.bestLap = this.bestLap === null ? e.lapTime : Math.min(this.bestLap, e.lapTime);
      else if (e.type === "raceFinished") {
        this.totalTime = e.time;
        finished = true;
      }
    }
    return finished;
  }
}

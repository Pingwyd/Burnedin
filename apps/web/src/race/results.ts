import { RACE_TEXT } from "../config/race";
import { formatTime } from "./raceRecord";

/** A results-table time cell: the finish time, or "Racing…" while the Racer is still going. */
export function resultTimeText(finishTime: number | null): string {
  return finishTime === null ? RACE_TEXT.stillRacing : formatTime(finishTime);
}

/** Which way the player's place moved: 1 = gained a place (smaller number), -1 = lost one, 0 = same. */
export function placeChange(previous: number, current: number): -1 | 0 | 1 {
  if (current < previous) return 1;
  return current > previous ? -1 : 0;
}

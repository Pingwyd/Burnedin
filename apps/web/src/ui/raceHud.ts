import type { PlayerRacer } from "../race/playerRacer";
import { RACE_TEXT } from "../config/race";
import { currentLap, formatTime, lapClock, type RaceRecord } from "../race/raceRecord";
import { el } from "./dom";

/** Top-centre strip: "LAP 1/2", the Lap clock and the best Lap. Writes the DOM only when text changes. */
export class RaceHud {
  readonly root = el("div", "racehud");
  private readonly lap = el("div", "racelap");
  private readonly clock = el("div", "raceclock");
  private readonly best = el("div", "racebest");
  private lastLap = "";
  private lastClock = "";
  private lastBest = "";

  constructor(
    private readonly lapCount: number,
    private readonly record: RaceRecord,
  ) {
    this.root.append(this.lap, this.clock, this.best);
  }

  update(state: PlayerRacer): void {
    const lap = RACE_TEXT.lap(currentLap(state, this.lapCount), this.lapCount);
    if (lap !== this.lastLap) this.lap.textContent = this.lastLap = lap;
    const { finishTime } = state.race;
    const clock = finishTime === null ? `${RACE_TEXT.lapTimeLabel} ${formatTime(lapClock(state))}` : `${RACE_TEXT.totalLabel} ${formatTime(finishTime)}`;
    if (clock !== this.lastClock) this.clock.textContent = this.lastClock = clock;
    const best = `${RACE_TEXT.bestLabel} ${formatTime(this.record.bestLap)}`;
    if (best !== this.lastBest) this.best.textContent = this.lastBest = best;
  }
}

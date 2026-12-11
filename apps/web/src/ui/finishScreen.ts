import { RACE_TEXT, RACE_UI } from "../config/race";
import { formatTime, type RaceRecord } from "../race/raceRecord";
import { el, tap } from "./dom";

/** Shown when the race is Finished: total time, best Lap and a big "Race again" button. */
export class FinishScreen {
  readonly root = el("div", "finish hidden");
  private readonly total = el("div", "finishtime");
  private readonly best = el("div", "finishbest");
  private readonly again = el("button", "primary again", RACE_TEXT.raceAgain);
  private timer = 0;

  constructor(
    private readonly record: RaceRecord,
    onRaceAgain: () => void,
  ) {
    const card = el("div", "card");
    card.append(el("h2", "", RACE_TEXT.finishTitle), this.total, this.best, this.again, el("div", "hint", RACE_TEXT.raceAgainHint));
    this.root.append(card);
    tap(this.again, onRaceAgain);
  }

  /** Open after a short delay, so the crossing of the line is seen first. */
  show(): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.total.textContent = `${RACE_TEXT.totalLabel}  ${formatTime(this.record.totalTime)}`;
      this.best.textContent = `${RACE_TEXT.bestLapLabel}  ${formatTime(this.record.bestLap)}`;
      this.root.classList.remove("hidden");
      this.again.focus({ preventScroll: true });
    }, RACE_UI.finishScreenDelayMs);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.root.classList.add("hidden");
  }
}

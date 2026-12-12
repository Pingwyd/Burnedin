import type { RacerSim } from "@burnedin/sim";
import { racerName, PLAYER_INDEX } from "../config/aiRacers";
import { RACE_TEXT, RACE_UI } from "../config/race";
import { formatTime, type RaceRecord } from "../race/raceRecord";
import { resultTimeText } from "../race/results";
import { el, tap } from "./dom";

interface ResultRow {
  root: HTMLElement;
  place: HTMLElement;
  name: HTMLElement;
  time: HTMLElement;
  lastKey: string;
}

/** Shown when the player finishes: place table (live while AI Racers are still racing), total time, best Lap and a big "Race again" button. */
export class FinishScreen {
  readonly root = el("div", "finish hidden");
  private readonly total = el("div", "finishtime");
  private readonly best = el("div", "finishbest");
  private readonly table = el("div", "results");
  private readonly rows: ResultRow[] = [];
  private readonly again = el("button", "primary again", RACE_TEXT.raceAgain);
  private timer = 0;
  private open = false;

  constructor(
    private readonly record: RaceRecord,
    racerCount: number,
    onRaceAgain: () => void,
  ) {
    for (let i = 0; i < racerCount; i++) {
      const row: ResultRow = { root: el("div", "resultrow"), place: el("span", "rplace"), name: el("span", "rname"), time: el("span", "rtime"), lastKey: "" };
      row.root.append(row.place, row.name, row.time);
      this.table.append(row.root);
      this.rows.push(row);
    }
    const card = el("div", "card");
    card.append(el("h2", "", RACE_TEXT.finishTitle), this.total, this.best, this.table, this.again, el("div", "hint", RACE_TEXT.raceAgainHint));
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
      this.open = true;
      this.again.focus({ preventScroll: true });
    }, RACE_UI.finishScreenDelayMs);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.root.classList.add("hidden");
    this.open = false;
  }

  /** Refresh the table while open: `order` is Racer indices first to last (sim.order()). Touches the DOM only when a row changed. */
  update(order: readonly number[], racers: readonly RacerSim[]): void {
    if (!this.open) return;
    for (let place = 0; place < order.length; place++) {
      const index = order[place]!;
      const row = this.rows[place]!;
      const time = resultTimeText(racers[index]!.race.finishTime);
      const key = `${index}|${time}`;
      if (key === row.lastKey) continue;
      row.lastKey = key;
      row.place.textContent = `${place + 1}`;
      row.name.textContent = racerName(index);
      row.time.textContent = time;
      row.root.classList.toggle("you", index === PLAYER_INDEX);
    }
  }
}

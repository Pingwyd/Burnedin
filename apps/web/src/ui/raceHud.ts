import type { RacerSim } from "@burnedin/sim";
import { RACE_TEXT, RACE_UI } from "../config/race";
import { currentLap, formatTime, lapClock, type RaceRecord } from "../race/raceRecord";
import { placeChange } from "../race/results";
import { el } from "./dom";

/** Top-centre strip: "LAP 1/2", place "2/4", the Lap clock and the best Lap. Writes the DOM only when text changes. */
export class RaceHud {
  readonly root = el("div", "racehud");
  private readonly lap = el("div", "racelap");
  private readonly place = el("div", "racepos");
  private readonly placeArrow = el("span", "placearrow");
  private readonly placeText = el("span", "placetext");
  private readonly clock = el("div", "raceclock");
  private readonly best = el("div", "racebest");
  private lastLap = "";
  private lastPlace = 0;
  private lastClock = "";
  private lastBest = "";
  private highlightTimer = 0;

  constructor(
    private readonly lapCount: number,
    private readonly record: RaceRecord,
  ) {
    this.place.append(this.placeArrow, this.placeText);
    this.root.append(this.lap, this.place, this.clock, this.best);
  }

  /** A new race: forget the last place so the first place shown is not a "change". */
  reset(): void {
    window.clearTimeout(this.highlightTimer);
    this.place.classList.remove("changed");
    this.lastPlace = 0;
  }

  update(racer: RacerSim, time: number, place: number, racerCount: number): void {
    const lap = RACE_TEXT.lap(currentLap(racer, this.lapCount), this.lapCount);
    if (lap !== this.lastLap) this.lap.textContent = this.lastLap = lap;
    if (place !== this.lastPlace) this.setPlace(place, racerCount);
    const { finishTime } = racer.race;
    const clock = finishTime === null ? `${RACE_TEXT.lapTimeLabel} ${formatTime(lapClock(racer, time))}` : `${RACE_TEXT.totalLabel} ${formatTime(finishTime)}`;
    if (clock !== this.lastClock) this.clock.textContent = this.lastClock = clock;
    const best = `${RACE_TEXT.bestLabel} ${formatTime(this.record.bestLap)}`;
    if (best !== this.lastBest) this.best.textContent = this.lastBest = best;
  }

  /** Show the new place; if it moved, flash a highlight with an arrow (shape, not only colour) for a moment. */
  private setPlace(place: number, racerCount: number): void {
    const change = this.lastPlace === 0 ? 0 : placeChange(this.lastPlace, place);
    this.lastPlace = place;
    this.placeText.textContent = RACE_TEXT.place(place, racerCount);
    if (change === 0) return;
    this.placeArrow.textContent = change > 0 ? RACE_TEXT.placeUp : RACE_TEXT.placeDown;
    this.place.dataset.change = change > 0 ? "up" : "down";
    this.place.classList.remove("changed");
    void this.place.offsetWidth; // restart the CSS animation
    this.place.classList.add("changed");
    window.clearTimeout(this.highlightTimer);
    this.highlightTimer = window.setTimeout(() => this.place.classList.remove("changed"), RACE_UI.placeHighlightMs);
  }
}

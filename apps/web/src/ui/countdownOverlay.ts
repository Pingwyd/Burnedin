import type { RacePhase, SimEvent } from "@burnedin/sim";
import { RACE_UI } from "../config/race";
import { countdownText } from "../race/countdownText";
import { el } from "./dom";

/** Big centred "3", "2", "1", "GO!". Shown from the sim's phase; GO! flashes on `raceStarted`. Writes the DOM only on change. */
export class CountdownOverlay {
  readonly root = el("div", "countdown hidden");
  private goFlash = false;
  private goTimer = 0;
  private lastText: string | null = null;

  update(phase: RacePhase, countdownRemaining: number, events: readonly SimEvent[], count: number): void {
    for (let i = 0; i < count; i++) if (events[i]!.type === "raceStarted") this.flashGo();
    this.setText(countdownText(phase, countdownRemaining, this.goFlash));
  }

  /** A new race: drop any leftover GO! flash. */
  reset(): void {
    window.clearTimeout(this.goTimer);
    this.goFlash = false;
    this.setText(null);
  }

  private flashGo(): void {
    this.goFlash = true;
    window.clearTimeout(this.goTimer);
    this.goTimer = window.setTimeout(() => (this.goFlash = false), RACE_UI.goFlashMs);
  }

  private setText(text: string | null): void {
    if (text === this.lastText) return;
    this.lastText = text;
    this.root.classList.toggle("hidden", text === null);
    if (text === null) return;
    this.root.textContent = text;
    // Restart the pop animation for each new number.
    this.root.classList.remove("pop");
    void this.root.offsetWidth;
    this.root.classList.add("pop");
  }
}

import type { RacerState, SimState } from "@burnedin/sim";
import { UI_CONFIG } from "../config/ui";
import { el } from "./dom";

const STATE_LABEL: Record<RacerState, string> = {
  Ready: "Ready",
  Rolling: "Rolling",
  Wobble: "WOBBLE",
  Boost: "BOOST",
  Collision: "Collision",
  LostTyre: "Lost Tyre",
  Recovering: "Recovering",
  Finished: "Finished",
};

/** Top-left read-out: state, speed, Boost meter, Wobble level, run stats. Redraws only what changed. */
export class Hud {
  readonly root = el("div", "hud");
  readonly warning = el("div", "warning", "WOBBLE! tap FIX");
  private readonly state = el("div", "pill");
  private readonly speed = el("div", "speed");
  private readonly meterFill = el("div", "fill boostfill");
  private readonly wobbleFill = el("div", "fill wobblefill");
  private readonly stats = el("div", "stats");
  private lastLabel = "";

  constructor() {
    const meter = el("div", "bar");
    meter.append(this.meterFill, el("span", "barlabel", "BOOST"));
    const wobble = el("div", "bar");
    wobble.append(this.wobbleFill, el("span", "barlabel", "WOBBLE"));
    this.root.append(this.state, this.speed, meter, wobble, this.stats);
  }

  update(state: SimState, autoPush: boolean): void {
    const readyText = autoPush ? "Ready: steer or tap PUSH to go" : "Ready: tap PUSH (Space) to go";
    const label = state.racer === "Ready" ? readyText : STATE_LABEL[state.racer];
    if (label !== this.lastLabel) {
      this.state.textContent = label;
      this.state.dataset.state = state.racer;
      this.lastLabel = label;
    }
    const pct = UI_CONFIG.percent;
    this.speed.textContent = `${(state.tyre.speed * UI_CONFIG.kmhPerMetreSecond).toFixed(0)} km/h`;
    this.meterFill.style.width = `${(state.boostMeter * pct).toFixed(0)}%`;
    this.meterFill.classList.toggle("full", state.boostMeter >= 1);
    this.wobbleFill.style.width = `${(state.tyre.wobble * pct).toFixed(0)}%`;
    this.warning.classList.toggle("show", state.racer === "Wobble");
    const s = state.stats;
    this.stats.textContent = `Clean corners ${s.cleanCorners}  Near misses ${s.nearMisses}  Saves ${s.wobblesSaved}  Lost ${s.lostTyres}`;
  }
}

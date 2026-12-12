import type { StatProfile } from "@burnedin/sim";
import type { PlayerRacer } from "../race/playerRacer";
import type { InputState } from "../input";
import { el, hold } from "./dom";

/** Right-thumb PUSH, BOOST and FIX buttons. */
export class ActionButtons {
  readonly root = el("div", "actions");
  private readonly push = el("button", "act push", "PUSH");
  private readonly boost = el("button", "act boost", "BOOST");
  private readonly fix = el("button", "act fix", "FIX");

  constructor(input: InputState) {
    this.root.append(this.fix, this.boost, this.push);
    hold(this.push, (d) => {
      input.touchPush = d;
      if (d) input.pressPush();
    });
    hold(this.boost, (d) => (input.touchBoost = d));
    hold(this.fix, (d) => {
      input.touchCorrect = d;
      if (d) input.pressCorrect();
    });
  }

  setAutoPush(auto: boolean): void {
    this.push.classList.toggle("auto", auto);
    this.push.textContent = auto ? "AUTO" : "PUSH";
  }

  update(state: PlayerRacer, profile: StatProfile): void {
    // The sim ignores input until Go, so the controls look idle meanwhile.
    this.root.classList.toggle("idle", state.phase === "Countdown");
    const wobbling = state.racer === "Wobble";
    this.fix.classList.toggle("alert", wobbling);
    this.fix.textContent = wobbling ? "FIX!" : "FIX";
    this.boost.classList.toggle("ready", state.boostMeter >= Math.max(profile.boostMinMeter, Number.EPSILON));
  }
}

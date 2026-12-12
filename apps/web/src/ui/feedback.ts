import type { SimEvent } from "@burnedin/sim";
import { RACE_TEXT, RACE_UI } from "../config/race";
import { UI_CONFIG } from "../config/ui";
import { isPlayerEvent } from "../race/playerEvents";
import type { Toasts } from "./toasts";

const COLLISION_TEXT = { wall: "Wall!", pothole: "Pothole!", stone: "Stone!", bump: "Speed bump!" } as const;
const METER_TEXT = { cleanCorner: "Clean corner! +Boost", nearMiss: "Near miss! +Boost", wobbleSaved: "Wobble saved! +Boost" } as const;

/** Turns sim events into feedback messages. */
export function showEventFeedback(events: readonly SimEvent[], count: number, lapCount: number, toasts: Toasts): void {
  for (let i = 0; i < count; i++) {
    const e = events[i]!;
    if (!isPlayerEvent(e)) continue;
    switch (e.type) {
      case "meterGain":
        toasts.show(METER_TEXT[e.reason], "good");
        break;
      case "collision":
        toasts.show(COLLISION_TEXT[e.source], "bad");
        break;
      case "lostTyre":
        toasts.show("Lost Tyre!", "bad");
        break;
      case "recovered":
        toasts.show("Back rolling", "info");
        break;
      case "push":
        if (!e.auto) {
          const text = e.quality >= UI_CONFIG.pushPerfect ? "Perfect push" : e.quality >= UI_CONFIG.pushGood ? "Good push" : e.quality <= UI_CONFIG.pushTooFast ? "Too fast" : "Push";
          toasts.show(text, e.quality >= UI_CONFIG.pushGood ? "info" : "dim", "push");
        }
        break;
      case "boostStart":
        toasts.show("BOOST", "info", "boost");
        break;
      case "checkpointPassed":
        toasts.show(RACE_TEXT.checkpoint, "info");
        break;
      case "checkpointMissed":
        toasts.show(RACE_TEXT.missedGate, "bad", "missedGate", RACE_UI.missedGateThrottleMs);
        break;
      case "lapCompleted":
        // The last Lap ends in the finish screen instead.
        if (e.lap < lapCount) toasts.show(e.lap + 1 === lapCount ? RACE_TEXT.finalLap : RACE_TEXT.nextLap(e.lap + 1), "good");
        break;
      default:
        break;
    }
  }
}

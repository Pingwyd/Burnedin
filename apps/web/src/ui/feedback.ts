import type { SimEvent } from "@burnedin/sim";
import { UI_CONFIG } from "../config/ui";
import type { Toasts } from "./toasts";

const COLLISION_TEXT = { wall: "Wall!", pothole: "Pothole!", stone: "Stone!", bump: "Speed bump!" } as const;
const METER_TEXT = { cleanCorner: "Clean corner! +Boost", nearMiss: "Near miss! +Boost", wobbleSaved: "Wobble saved! +Boost" } as const;

/** Turns sim events into feedback messages. */
export function showEventFeedback(events: readonly SimEvent[], toasts: Toasts): void {
  for (const e of events) {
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
      default:
        break;
    }
  }
}

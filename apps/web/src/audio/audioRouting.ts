import type { RacerState, SimEvent } from "@burnedin/sim";
import { PLAYER_INDEX } from "../config/aiRacers";
import type { SoundCue } from "./soundCues";
import { loopStateOf } from "./soundMapping";

/**
 * Sends the player's one-shot sound events to the cues; other Racers' events are ignored. Allocates nothing.
 * Contact and countdown cues (bump, scrape, tick, go) are routed in `feedback/contactRouting.ts`.
 */
export function routeSoundEvents(events: readonly SimEvent[], count: number, sound: SoundCue): void {
  for (let i = 0; i < count; i++) {
    const e = events[i]!;
    if (!("racer" in e) || e.racer !== PLAYER_INDEX) continue;
    switch (e.type) {
      case "push":
        sound.push(e.auto);
        break;
      case "boostStart":
        sound.boostStart();
        break;
      case "stateChange":
        if (e.to === "Wobble") sound.wobbleStart();
        break;
      case "meterGain":
        if (e.reason === "wobbleSaved") sound.wobbleSaved();
        break;
      case "lostTyre":
        sound.lostTyre();
        break;
      case "recovered":
        sound.recovered();
        break;
      case "checkpointPassed":
        sound.checkpoint();
        break;
      case "checkpointMissed":
        sound.checkpointMissed();
        break;
      case "lapCompleted":
        sound.lapCompleted();
        break;
      case "raceFinished":
        sound.finished();
        break;
      default:
        break;
    }
  }
}

/** Per-frame: tells the cues the player's speed and whether the rolling and Boost loops should be on. */
export function updateLoopCues(state: RacerState, speed: number, sound: SoundCue): void {
  sound.loops(speed, loopStateOf(state));
}

import type { SimEvent } from "@burnedin/sim";
import { describe, expect, it } from "vitest";
import { NO_SOUND, type SoundCue } from "./soundCues";
import { routeSoundEvents } from "./audioRouting";

function route(events: SimEvent[]): string[] {
  const log: string[] = [];
  const sound: SoundCue = {
    ...NO_SOUND,
    push: (auto) => log.push(`push ${auto}`),
    boostStart: () => log.push("boost"),
    wobbleStart: () => log.push("wobble"),
    wobbleSaved: () => log.push("saved"),
    lostTyre: () => log.push("lost"),
    recovered: () => log.push("recovered"),
    checkpoint: () => log.push("checkpoint"),
    lapCompleted: () => log.push("lap"),
    checkpointMissed: () => log.push("missed"),
    finished: () => log.push("finished"),
  };
  routeSoundEvents(events, events.length, sound);
  return log;
}

describe("routeSoundEvents", () => {
  it("maps the player's events to cues", () => {
    expect(
      route([
        { type: "push", racer: 0, quality: 1, auto: true },
        { type: "push", racer: 0, quality: 1, auto: false },
        { type: "boostStart", racer: 0 },
        { type: "stateChange", racer: 0, from: "Rolling", to: "Wobble" },
        { type: "meterGain", racer: 0, reason: "wobbleSaved", amount: 0.1 },
        { type: "lostTyre", racer: 0 },
        { type: "recovered", racer: 0 },
        { type: "checkpointPassed", racer: 0, index: 1, lap: 0 },
        { type: "checkpointMissed", racer: 0, index: 1, lap: 0 },
        { type: "lapCompleted", racer: 0, lap: 1, lapTime: 40 },
        { type: "raceFinished", racer: 0, time: 80 },
      ]),
    ).toEqual(["push true", "push false", "boost", "wobble", "saved", "lost", "recovered", "checkpoint", "missed", "lap", "finished"]);
  });
  it("ignores other Racers' events, and state changes that are not Wobble", () => {
    expect(
      route([
        { type: "push", racer: 2, quality: 1, auto: true },
        { type: "lostTyre", racer: 3 },
        { type: "raceFinished", racer: 1, time: 90 },
        { type: "stateChange", racer: 0, from: "Wobble", to: "Rolling" },
        { type: "meterGain", racer: 0, reason: "cleanCorner", amount: 0.1 },
      ]),
    ).toEqual([]);
  });
});

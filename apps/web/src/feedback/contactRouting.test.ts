import type { SimEvent } from "@burnedin/sim";
import { describe, expect, it } from "vitest";
import { NO_SOUND, type SoundCue } from "../audio/soundCues";
import { CONTACT_FEEDBACK } from "../config/contactFeedback";
import { impactStrength, NO_OTHER_RACER, routeFeedbackEvents, type ContactEffects, type PuffKind } from "./contactRouting";

function recorder() {
  const log: string[] = [];
  const effects: ContactEffects = {
    puff: (kind: PuffKind, racer, other, strength) => log.push(`puff ${kind} ${racer} ${other} ${strength.toFixed(2)}`),
    playerBump: (strength) => log.push(`shake ${strength.toFixed(2)}`),
  };
  const sound: SoundCue = {
    ...NO_SOUND,
    bump: (impact) => log.push(`sound bump ${impact}`),
    scrape: () => log.push("sound scrape"),
    countdownTick: () => log.push("sound tick"),
    raceStarted: () => log.push("sound go"),
  };
  return { log, effects, sound };
}

const route = (events: SimEvent[]) => {
  const r = recorder();
  routeFeedbackEvents(events, events.length, r.effects, r.sound);
  return r.log;
};

describe("impactStrength", () => {
  it("scales with impact, floors at minStrength and caps at 1", () => {
    expect(impactStrength(0)).toBe(CONTACT_FEEDBACK.minStrength);
    expect(impactStrength(CONTACT_FEEDBACK.impactForFull / 2)).toBeCloseTo(0.5);
    expect(impactStrength(CONTACT_FEEDBACK.impactForFull * 5)).toBe(1);
  });
});

describe("routeFeedbackEvents", () => {
  it("the player's bump gives one puff, a shake and a sound", () => {
    const log = route([
      { type: "racerBump", racer: 0, other: 2, kind: "rear", impact: 3 },
      { type: "racerBump", racer: 2, other: 0, kind: "rear", impact: 3 },
    ]);
    expect(log).toEqual(["puff bump 0 2 0.50", "shake 0.50", "sound bump 3"]);
  });

  it("an AI-vs-AI bump gives a puff only: no shake, no sound", () => {
    const log = route([
      { type: "racerBump", racer: 1, other: 3, kind: "side", impact: 6 },
      { type: "racerBump", racer: 3, other: 1, kind: "side", impact: 6 },
    ]);
    expect(log).toEqual(["puff bump 1 3 1.00"]);
  });

  it("scrapes give a light puff for any Racer and a sound only for the player", () => {
    const s = CONTACT_FEEDBACK.scrapeStrength.toFixed(2);
    expect(route([{ type: "racerScrape", racer: 2, other: 1 }])).toEqual([`puff scrape 2 ${NO_OTHER_RACER} ${s}`]);
    expect(route([{ type: "kidScrape", racer: 0, source: "wall" }])).toEqual([`puff scrape 0 ${NO_OTHER_RACER} ${s}`, "sound scrape"]);
  });

  it("a scrape never shakes the camera", () => {
    expect(route([{ type: "racerScrape", racer: 0, other: 1 }]).some((l) => l.startsWith("shake"))).toBe(false);
  });

  it("forwards the countdown cues and reads only `count` events", () => {
    const events: SimEvent[] = [{ type: "countdownTick", count: 3 }, { type: "raceStarted" }, { type: "racerScrape", racer: 0, other: 1 }];
    const r = recorder();
    routeFeedbackEvents(events, 2, r.effects, r.sound);
    expect(r.log).toEqual(["sound tick", "sound go"]);
  });
});

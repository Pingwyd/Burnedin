import { describe, expect, it } from "vitest";
import { createGreyboxTrack, DEFAULT_PROFILE, NEUTRAL_INPUT, Sim } from "../index";
import { AI_PRESETS } from "./config";
import { aiDecide, createAiState, type AiView } from "./controller";
import { MAX_RACE_STEPS, RACE_TEST_TIMEOUT, SEED_BASE, yieldToWorker } from "../../test/raceSupport";

describe("AI with other Racers", () => {
  /** Racer 0 is an easy AI held to a slow top speed (so it stays in the way); Racer 1 is tough and starts behind it. */
  const SLOW_TOP_SPEED = 5;
  const SLOW = 0;
  const TOUGH = 1;
  const SEEDS_WITH_BLOCKER = Array.from({ length: 8 }, (_, i) => i + SEED_BASE);
  /** A tough Racer held up behind a Racer this slow for a race would take well over this; passing keeps it near its normal 78 s. */
  const MAX_PASSER_FINISH = 90;

  function blockedRace(seed: number) {
    const profiles = [{ ...DEFAULT_PROFILE, topSpeed: SLOW_TOP_SPEED }, { ...DEFAULT_PROFILE }];
    const sim = new Sim({ track: createGreyboxTrack(), profiles, ai: ["easy", "tough"], seed, countdown: 0 });
    let bumps = 0;
    let wasBehind = false;
    let overtook = false;
    for (let i = 0; i < MAX_RACE_STEPS; i++) {
      sim.step([]);
      for (const e of sim.drainEvents()) if (e.type === "racerBump" && e.racer === TOUGH) bumps++;
      const toughAhead = sim.order()[0] === TOUGH;
      if (!toughAhead) wasBehind = true;
      else if (wasBehind) overtook = true;
      if (sim.state.racers[TOUGH]!.race.finishTime !== null) break;
    }
    return { finish: sim.state.racers[TOUGH]!.race.finishTime, bumps, overtook, slowFinished: sim.state.racers[SLOW]!.race.finishTime };
  }

  it("passes a slower Racer instead of sitting in the back of it, over many seeds", { timeout: RACE_TEST_TIMEOUT }, async () => {
    for (const seed of SEEDS_WITH_BLOCKER) {
      const r = blockedRace(seed);
      await yieldToWorker();
      expect(r.overtook, `seed ${seed}`).toBe(true);
      expect(r.finish, `seed ${seed}`).not.toBeNull();
      expect(r.finish!, `seed ${seed}`).toBeLessThan(MAX_PASSER_FINISH);
    }
  });

  it("bumps the Racer in front less than it would if it did not look for it (no ramming)", { timeout: RACE_TEST_TIMEOUT }, async () => {
    const total = async (): Promise<number> => {
      let sum = 0;
      for (const seed of SEEDS_WITH_BLOCKER) {
        sum += blockedRace(seed).bumps;
        await yieldToWorker();
      }
      return sum;
    };
    const looking = await total();
    const lookAhead = AI_PRESETS.tough.passLookAhead;
    AI_PRESETS.tough.passLookAhead = 0; // nothing counts as ahead: it drives as if alone
    try {
      expect(looking).toBeLessThan(await total());
    } finally {
      AI_PRESETS.tough.passLookAhead = lookAhead;
    }
  });

  it("steers to the side with more room when a slower Racer is dead ahead", () => {
    const track = createGreyboxTrack();
    for (const side of [-1, 1]) {
      const sim = new Sim({ track, profiles: [{ ...DEFAULT_PROFILE }, { ...DEFAULT_PROFILE }], ai: ["tough", "easy"], countdown: 0 });
      const [passer, slow] = sim.state.racers as [(typeof sim.state.racers)[0], (typeof sim.state.racers)[0]];
      // The slow Racer sits 5 m ahead, a little left (side = 1) or right (-1) of the centre, so the nearer clear side is the other way.
      passer.progress.s = 100;
      passer.progress.lateral = 0;
      slow.progress.s = 105;
      slow.progress.lateral = side * 0.5;
      passer.tyre.speed = 9;
      slow.tyre.speed = 5;
      passer.racer = "Rolling";
      slow.racer = "Rolling";
      const ai = createAiState(track, "tough", 1);
      const view: AiView = { track, profile: DEFAULT_PROFILE, racer: passer, phase: "Racing", leadOverPlayer: null, racers: sim.state.racers, index: 0 };
      for (let i = 0; i < 60; i++) aiDecide(view, ai, { ...NEUTRAL_INPUT });
      expect(Math.sign(ai.line), `slow Racer on side ${side}`).toBe(-side);
    }
  });
});

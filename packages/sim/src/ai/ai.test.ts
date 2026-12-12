import { describe, expect, it } from "vitest";
import { createGreyboxTrack, createRng, DEFAULT_PROFILE, nextRandom, NEUTRAL_INPUT, Sim, type RacerState, type SimEvent, type SimInput } from "../index";
import { AI_PRESETS, AI_RULES, type AiPreset, type AiSkill } from "./config";
import { aiDecide, catchUpFactor, createAiState, type AiState, type AiView } from "./controller";
import { aiTrackInfo } from "./trackInfo";

const SKILLS: AiSkill[] = ["easy", "medium", "tough"];
const MAX_RACE_STEPS = 60 * 400;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
/** A whole race per seed: slower than a unit test. */
const RACE_TEST_TIMEOUT = 120_000;
/** Seconds apart the fastest and slowest finish of one skill must be over the seeds: the AI is not a fixed lap time. */
const MIN_FINISH_SPREAD = 3;

interface RaceResult {
  /** Finish time per Racer, null if it did not finish. */
  finish: (number | null)[];
  lostTyres: number[];
  lapsDone: number[];
  /** The Racer states each Racer entered, in order. */
  states: RacerState[][];
}

/** Run a race of AI Racers (no human) until all finish. */
function race(skills: AiSkill[], seed: number): RaceResult {
  const sim = new Sim({
    track: createGreyboxTrack(),
    profiles: skills.map(() => ({ ...DEFAULT_PROFILE })),
    ai: skills,
    seed,
    countdown: 0,
  });
  const lost = skills.map(() => 0);
  const states: RacerState[][] = skills.map(() => []);
  for (let i = 0; i < MAX_RACE_STEPS; i++) {
    sim.step([]);
    for (const e of sim.drainEvents()) {
      if (e.type === "lostTyre") lost[e.racer]!++;
      if (e.type === "stateChange") states[e.racer]!.push(e.to);
    }
    if (sim.state.racers.every((r) => r.race.finishTime !== null)) break;
  }
  return {
    finish: sim.state.racers.map((r) => r.race.finishTime),
    lostTyres: lost,
    lapsDone: sim.state.racers.map((r) => r.race.lap),
    states,
  };
}

/** Seeds for the statistics below: enough for the rates to separate, few enough to stay quick. */
const STAT_SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const fieldCache = new Map<string, RaceResult>();
/** Four Racers of one skill racing each other: four samples per seed (they do not touch). Cached across tests. */
function field(skill: AiSkill, seed: number): RaceResult {
  const key = `${skill}:${seed}`;
  let r = fieldCache.get(key);
  if (!r) {
    r = race([skill, skill, skill, skill], seed);
    fieldCache.set(key, r);
  }
  return r;
}
const finishTimes = (skill: AiSkill): number[] => STAT_SEEDS.flatMap((seed) => field(skill, seed).finish as number[]);
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const lostTyreRate = (skill: AiSkill): number => {
  const results = STAT_SEEDS.flatMap((seed) => field(skill, seed).lostTyres);
  return results.filter((n) => n > 0).length / results.length;
};

describe("seeded random numbers", () => {
  it("repeat for a seed and differ between seeds", () => {
    const a = createRng(7);
    const b = createRng(7);
    const c = createRng(8);
    const seqA = [nextRandom(a), nextRandom(a), nextRandom(a)];
    expect([nextRandom(b), nextRandom(b), nextRandom(b)]).toEqual(seqA);
    expect(nextRandom(c)).not.toBe(seqA[0]);
    for (const v of seqA) expect(v).toBeGreaterThanOrEqual(0);
    for (const v of seqA) expect(v).toBeLessThan(1);
  });
});

describe("AI presets", () => {
  it("get easier to harder in every skill lever", () => {
    const [e, m, t] = SKILLS.map((s) => AI_PRESETS[s]) as [typeof AI_PRESETS.easy, typeof AI_PRESETS.easy, typeof AI_PRESETS.easy];
    expect(e.caution).toBeLessThan(m.caution);
    expect(m.caution).toBeLessThan(t.caution);
    expect(e.reactionDelayMin).toBeGreaterThan(m.reactionDelayMin);
    expect(m.reactionDelayMin).toBeGreaterThan(t.reactionDelayMin);
    expect(e.wander).toBeGreaterThan(m.wander);
    expect(m.wander).toBeGreaterThan(t.wander);
    expect(e.boostEagerness).toBeLessThan(t.boostEagerness);
    expect(e.obstacleClearance).toBeGreaterThan(m.obstacleClearance);
    expect(m.obstacleClearance).toBeGreaterThan(t.obstacleClearance);
    expect(e.bumpSpeedFraction).toBeLessThan(m.bumpSpeedFraction);
    expect(m.bumpSpeedFraction).toBeLessThan(t.bumpSpeedFraction);
    expect(e.speedFraction).toBeLessThan(m.speedFraction);
    expect(m.speedFraction).toBeLessThan(t.speedFraction);
    for (const s of SKILLS) {
      const p = AI_PRESETS[s];
      expect(p.speedFraction).toBeLessThanOrEqual(1);
      expect(p.reactionDelayMin).toBeLessThanOrEqual(p.reactionDelayMax);
      expect(p.brakeScaleMin).toBeLessThanOrEqual(p.brakeScaleMax);
      for (const chance of [p.correctMissChance, p.riskChance, p.boostIntoCornerChance]) {
        expect(chance).toBeGreaterThanOrEqual(0);
        expect(chance).toBeLessThanOrEqual(1);
      }
    }
  });

  for (const skill of SKILLS) {
    it(`${skill}: four of them finish 2 Laps on the greybox loop, for several seeds, and finish times spread from seed to seed`, () => {
      for (const seed of SEEDS) {
        const r = field(skill, seed);
        expect(r.finish.every((t) => t !== null), `${skill} seed ${seed} finished: ${JSON.stringify(r.finish)}`).toBe(true);
        expect(r.lapsDone.every((l) => l === 2)).toBe(true);
      }
      const times = finishTimes(skill);
      expect(Math.max(...times) - Math.min(...times)).toBeGreaterThan(MIN_FINISH_SPREAD);
    }, RACE_TEST_TIMEOUT);
  }

  it("tough beats easy on average over several seeds", () => {
    let easyTotal = 0;
    let toughTotal = 0;
    let toughWins = 0;
    for (const seed of SEEDS) {
      const r = race(["tough", "easy"], seed);
      easyTotal += r.finish[1]!;
      toughTotal += r.finish[0]!;
      if (r.finish[0]! < r.finish[1]!) toughWins++;
    }
    expect(toughTotal / SEEDS.length).toBeLessThan(easyTotal / SEEDS.length);
    expect(toughWins).toBeGreaterThan(SEEDS.length / 2);
  }, RACE_TEST_TIMEOUT);

  it("mean finish times rank tough < medium < easy", () => {
    const [e, m, t] = [mean(finishTimes("easy")), mean(finishTimes("medium")), mean(finishTimes("tough"))];
    expect(t).toBeLessThan(m);
    expect(m).toBeLessThan(e);
  }, RACE_TEST_TIMEOUT);

  it("Lost Tyre is reachable at every skill, more often the easier the AI", () => {
    const [e, m, t] = [lostTyreRate("easy"), lostTyreRate("medium"), lostTyreRate("tough")];
    expect(t).toBeGreaterThan(0);
    expect(m).toBeGreaterThan(t);
    expect(e).toBeGreaterThan(m);
  }, RACE_TEST_TIMEOUT);

  it("an AI that loses its Tyre goes through Recovering like the player and carries on to the finish", () => {
    let checked = 0;
    for (const skill of SKILLS) {
      for (const seed of STAT_SEEDS) {
        const r = field(skill, seed);
        r.states.forEach((states, i) => {
          const lost = states.indexOf("LostTyre");
          if (lost < 0) return;
          checked++;
          expect(states[lost + 1], `${skill} seed ${seed} racer ${i}`).toBe("Recovering");
          expect(states[lost + 2]).toBe("Rolling");
          expect(r.finish[i]).not.toBeNull();
        });
      }
    }
    expect(checked).toBeGreaterThan(0);
  }, RACE_TEST_TIMEOUT);
});

describe("AI determinism", () => {
  const run = (seed: number): string => {
    const sim = new Sim({ track: createGreyboxTrack(), profiles: [0, 1, 2, 3].map(() => ({ ...DEFAULT_PROFILE })), ai: [null, "easy", "medium", "tough"], seed });
    const events: SimEvent[] = [];
    for (let i = 0; i < 1500; i++) {
      sim.step({ ...NEUTRAL_INPUT, steer: Math.sin(i / 50) });
      events.push(...sim.drainEvents());
    }
    return JSON.stringify({ s: sim.state, e: events });
  };

  it("the same seed gives the same four-Racer race", () => {
    expect(run(11)).toBe(run(11));
  });

  it("another seed changes the AI Racers' runs", () => {
    expect(run(11)).not.toBe(run(12));
  });

  it("the human Racer is not affected by the AI Racers", () => {
    const solo = new Sim({ track: createGreyboxTrack() });
    const field = new Sim({ track: createGreyboxTrack(), profiles: [0, 1, 2, 3].map(() => ({ ...DEFAULT_PROFILE })), ai: [null, "easy", "medium", "tough"], seed: 3 });
    for (let i = 0; i < 700; i++) {
      const input = { ...NEUTRAL_INPUT, steer: Math.sin(i / 50) };
      solo.step(input);
      field.step(input);
    }
    expect(JSON.stringify(field.player)).toBe(JSON.stringify(solo.player));
  });
});

describe("AI catch-up (decisions #31)", () => {
  const track = createGreyboxTrack();
  const view = (lead: number | null): AiView => {
    const sim = new Sim({ track, countdown: 0 });
    sim.step(NEUTRAL_INPUT);
    return { track, profile: DEFAULT_PROFILE, racer: sim.player, phase: "Racing", leadOverPlayer: lead };
  };
  const limitAt = (lead: number | null, skill: AiSkill = "tough"): number => {
    const ai = createAiState(track, skill, 1);
    aiDecide(view(lead), ai, { ...NEUTRAL_INPUT });
    return ai.speedLimit;
  };

  it("has no effect up to the catch-up distance, behind the player, or with no player", () => {
    const normal = limitAt(null);
    expect(catchUpFactor(null)).toBe(1);
    for (const lead of [-500, -1, 0, AI_RULES.catchUpDistance]) {
      expect(catchUpFactor(lead)).toBe(1);
      expect(limitAt(lead)).toBe(normal);
    }
  });

  it("eases off, by at most the minimum factor, once far ahead", () => {
    const normal = limitAt(null);
    const part = AI_RULES.catchUpDistance + AI_RULES.catchUpRamp / 2;
    const far = AI_RULES.catchUpDistance + AI_RULES.catchUpRamp;
    expect(limitAt(part)).toBeLessThan(normal);
    expect(limitAt(far)).toBeLessThan(limitAt(part));
    expect(limitAt(far)).toBeCloseTo(normal * AI_RULES.catchUpMinSpeedFactor, 6);
    expect(limitAt(10_000)).toBeCloseTo(normal * AI_RULES.catchUpMinSpeedFactor, 6);
    expect(AI_RULES.catchUpMinSpeedFactor).toBeLessThan(1);
    expect(AI_RULES.catchUpMinSpeedFactor).toBeGreaterThan(0.5); // "slightly"
  });

  it("never lets the speed limit rise above the AI's own normal limit, whatever the lead", () => {
    for (const skill of SKILLS) {
      const normal = limitAt(null, skill);
      expect(normal).toBeLessThanOrEqual(DEFAULT_PROFILE.topSpeed * DEFAULT_PROFILE.boostSpeedMult * AI_PRESETS[skill].speedFraction + 1e-9);
      for (const lead of [-1000, -50, 0, 20, 45, 100, 1e6]) expect(limitAt(lead, skill)).toBeLessThanOrEqual(normal + 1e-9);
    }
  });

  it("does not Boost while easing off", () => {
    const sim = new Sim({ track, countdown: 0 });
    sim.step(NEUTRAL_INPUT);
    sim.player.boostMeter = 1;
    sim.player.tyre.speed = 8;
    const v: AiView = { track, profile: DEFAULT_PROFILE, racer: sim.player, phase: "Racing", leadOverPlayer: 1000 };
    const out: SimInput = { ...NEUTRAL_INPUT };
    aiDecide(v, createAiState(track, "tough", 1), out);
    expect(out.boost).toBe(false);
  });

  it("in a race an AI far ahead of a parked player covers less ground, on average over seeds, than the same AI with no player to ease off for", () => {
    const distance = (human: boolean, seed: number): number => {
      const sim = new Sim({ track: createGreyboxTrack(), profiles: [0, 1].map(() => ({ ...DEFAULT_PROFILE })), ai: [human ? null : "tough", "tough"], seed, countdown: 0 });
      for (let i = 0; i < 60 * 40; i++) sim.step([{ ...NEUTRAL_INPUT, autoPush: false }]);
      return sim.state.racers[1]!.race.progress;
    };
    // A single seed can flip: a Lost Tyre in one run and not the other swamps the ease-off.
    const mean = (human: boolean): number => SEEDS.reduce((sum, seed) => sum + distance(human, seed), 0) / SEEDS.length;
    expect(mean(true)).toBeLessThan(mean(false));
  }, RACE_TEST_TIMEOUT);
});

describe("AI controller", () => {
  it("steers back toward the road when off the line and never outputs more than full lock", () => {
    const track = createGreyboxTrack();
    const sim = new Sim({ track, countdown: 0 });
    sim.step(NEUTRAL_INPUT);
    const r = sim.player;
    r.tyre.speed = 6;
    // Shift the Tyre 3 m left of the line, still facing along the track.
    r.tyre.y -= 3;
    r.progress.lateral = 3;
    const out: SimInput = { ...NEUTRAL_INPUT };
    aiDecide({ track, profile: DEFAULT_PROFILE, racer: r, phase: "Racing", leadOverPlayer: null }, createAiState(track, "tough", 1), out);
    expect(Math.abs(out.steer)).toBeLessThanOrEqual(1);
    expect(out.steer).toBeGreaterThan(0); // right, back toward the centre (y-down world, heading +x)
    expect(out.autoPush || out.push).toBe(true);
  });

  it("taps Correct on a Wobble only after its reaction delay, and not faster than the cooldown", () => {
    const track = createGreyboxTrack();
    const sim = new Sim({ track, countdown: 0 });
    sim.step(NEUTRAL_INPUT);
    const r = sim.player;
    r.tyre.speed = 6;
    r.tyre.wobble = 0.5;
    const ai = createAiState(track, "easy", 1);
    const out: SimInput = { ...NEUTRAL_INPUT };
    const taps: number[] = [];
    const steps = 600;
    for (let i = 0; i < steps; i++) {
      aiDecide({ track, profile: DEFAULT_PROFILE, racer: r, phase: "Racing", leadOverPlayer: null }, ai, out);
      if (out.correct) taps.push(i / 60);
    }
    expect(taps.length).toBeGreaterThan(0);
    expect(taps[0]!).toBeGreaterThanOrEqual(AI_PRESETS.easy.reactionDelayMin - 1 / 60);
    for (let i = 1; i < taps.length; i++) expect(taps[i]! - taps[i - 1]!).toBeGreaterThanOrEqual(DEFAULT_PROFILE.correctCooldown - 1e-9);
  });

  it("only Boosts with enough meter and on a straight", () => {
    const track = createGreyboxTrack();
    const sim = new Sim({ track, countdown: 0 });
    sim.step(NEUTRAL_INPUT);
    const r = sim.player;
    r.tyre.speed = 8;
    const out: SimInput = { ...NEUTRAL_INPUT };
    const view: AiView = { track, profile: DEFAULT_PROFILE, racer: r, phase: "Racing", leadOverPlayer: null };
    r.boostMeter = 0;
    aiDecide(view, createAiState(track, "tough", 1), out);
    expect(out.boost).toBe(false);
    r.boostMeter = 1; // the start line is on the long straight
    aiDecide(view, createAiState(track, "tough", 1), out);
    expect(out.boost).toBe(true);
    r.progress.s = track.length * 0.6; // heading into a bend
    r.progress.lateral = 0;
    aiDecide(view, createAiState(track, "tough", 1), out);
    expect(out.boost).toBe(false);
  });

  /** An AI state whose preset has some numbers overridden, for testing one lever alone. */
  const withPreset = (skill: AiSkill, override: Partial<AiPreset>, seed = 1): AiState => {
    const state = createAiState(createGreyboxTrack(), skill, seed);
    return { ...state, preset: { ...state.preset, ...override } };
  };
  const wobblingRacer = (): { view: AiView; sim: Sim } => {
    const track = createGreyboxTrack();
    const sim = new Sim({ track, countdown: 0 });
    sim.step(NEUTRAL_INPUT);
    sim.player.tyre.speed = 6;
    sim.player.tyre.wobble = 0.5;
    return { sim, view: { track, profile: DEFAULT_PROFILE, racer: sim.player, phase: "Racing", leadOverPlayer: null } };
  };
  const countTaps = (ai: AiState, view: AiView, steps: number): number => {
    const out: SimInput = { ...NEUTRAL_INPUT };
    let taps = 0;
    for (let i = 0; i < steps; i++) {
      aiDecide(view, ai, out);
      if (out.correct) taps++;
    }
    return taps;
  };

  it("never taps Correct when it always misses, and does when it never misses", () => {
    const steps = 300;
    expect(countTaps(withPreset("tough", { correctMissChance: 1 }), wobblingRacer().view, steps)).toBe(0);
    expect(countTaps(withPreset("tough", { correctMissChance: 0 }), wobblingRacer().view, steps)).toBeGreaterThan(0);
  });

  it("draws a reaction delay from its range for each new Wobble", () => {
    const { sim, view } = wobblingRacer();
    const ai = createAiState(view.track, "medium", 4);
    const { reactionDelayMin: lo, reactionDelayMax: hi } = AI_PRESETS.medium;
    const seen = new Set<number>();
    const out: SimInput = { ...NEUTRAL_INPUT };
    for (let wobble = 0; wobble < 6; wobble++) {
      sim.player.tyre.wobble = 0.5;
      aiDecide(view, ai, out);
      expect(ai.reaction).toBeGreaterThanOrEqual(lo);
      expect(ai.reaction).toBeLessThanOrEqual(hi);
      seen.add(ai.reaction);
      sim.player.tyre.wobble = 0; // the Wobble ends; the next one draws again
      aiDecide(view, ai, out);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("taps Push by hand near the Push interval when its preset says so, and leaves auto Push on otherwise", () => {
    const track = createGreyboxTrack();
    const sim = new Sim({ track, countdown: 0 });
    sim.step(NEUTRAL_INPUT);
    sim.player.tyre.speed = 5;
    const view: AiView = { track, profile: DEFAULT_PROFILE, racer: sim.player, phase: "Racing", leadOverPlayer: null };
    const out: SimInput = { ...NEUTRAL_INPUT };
    const manual = withPreset("tough", { manualPush: true, pushTimingJitter: 0 });
    const pushSteps: number[] = [];
    for (let i = 0; i < 240; i++) {
      aiDecide(view, manual, out);
      expect(out.autoPush).toBe(false);
      if (out.push) pushSteps.push(i);
    }
    expect(pushSteps.length).toBeGreaterThan(3);
    for (let i = 1; i < pushSteps.length; i++) expect((pushSteps[i]! - pushSteps[i - 1]!) / 60).toBeCloseTo(DEFAULT_PROFILE.pushInterval, 1);
    aiDecide(view, withPreset("easy", { manualPush: false }), out);
    expect(out.autoPush).toBe(true);
    expect(out.push).toBe(false);
  });

  it("holds a Boost back for a bend it plans to Boost into, then goes into it; without the plan it Boosts on the straight", () => {
    const track = createGreyboxTrack();
    const corner = aiTrackInfo(track).corners[0]!;
    const boostAt = (arc: number, boostIntoCornerChance: number): boolean => {
      const sim = new Sim({ track, countdown: 0 });
      sim.step(NEUTRAL_INPUT);
      const r = sim.player;
      r.tyre.speed = 8;
      r.boostMeter = 1;
      r.progress.s = arc;
      r.progress.lateral = 0;
      const out: SimInput = { ...NEUTRAL_INPUT };
      aiDecide({ track, profile: DEFAULT_PROFILE, racer: r, phase: "Racing", leadOverPlayer: null }, withPreset("tough", { boostIntoCornerChance, riskChance: 0 }), out);
      return out.boost;
    };
    const farBefore = corner.peak - 100;
    const justBefore = corner.peak - 10;
    expect(boostAt(farBefore, 1)).toBe(false);
    expect(boostAt(justBefore, 1)).toBe(true);
    expect(boostAt(justBefore, 0)).toBe(false); // the stone-free straight rule: a bump lies within 40 m of this spot
  });

  it("is idle (neutral) while the race has not started", () => {
    const track = createGreyboxTrack();
    const sim = new Sim({ track });
    const out: SimInput = { ...NEUTRAL_INPUT, steer: 1, boost: true };
    aiDecide({ track, profile: DEFAULT_PROFILE, racer: sim.player, phase: "Countdown", leadOverPlayer: null }, createAiState(track, "tough", 1), out);
    expect(out.steer).toBe(0);
    expect(out.boost).toBe(false);
  });
});

describe("AI with other Racers", () => {
  /** Racer 0 is an easy AI held to a slow top speed (so it stays in the way); Racer 1 is tough and starts behind it. */
  const SLOW_TOP_SPEED = 5;
  const SLOW = 0;
  const TOUGH = 1;
  const SEEDS_WITH_BLOCKER = Array.from({ length: 12 }, (_, i) => i + 1);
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

  it("passes a slower Racer instead of sitting in the back of it, over many seeds", { timeout: RACE_TEST_TIMEOUT }, () => {
    for (const seed of SEEDS_WITH_BLOCKER) {
      const r = blockedRace(seed);
      expect(r.overtook, `seed ${seed}`).toBe(true);
      expect(r.finish, `seed ${seed}`).not.toBeNull();
      expect(r.finish!, `seed ${seed}`).toBeLessThan(MAX_PASSER_FINISH);
    }
  });

  it("bumps the Racer in front less than it would if it did not look for it (no ramming)", { timeout: RACE_TEST_TIMEOUT }, () => {
    const total = () => SEEDS_WITH_BLOCKER.reduce((sum, seed) => sum + blockedRace(seed).bumps, 0);
    const looking = total();
    const lookAhead = AI_PRESETS.tough.passLookAhead;
    AI_PRESETS.tough.passLookAhead = 0; // nothing counts as ahead: it drives as if alone
    try {
      expect(looking).toBeLessThan(total());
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

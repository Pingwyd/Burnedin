import { describe, expect, it } from "vitest";
import { createGreyboxTrack, createRng, DEFAULT_PROFILE, nextRandom, NEUTRAL_INPUT, Sim, type SimEvent, type SimInput } from "../index";
import { AI_PRESETS, AI_RULES, type AiSkill } from "./config";
import { aiDecide, catchUpFactor, createAiState, type AiView } from "./controller";

const SKILLS: AiSkill[] = ["easy", "medium", "tough"];
const MAX_RACE_STEPS = 60 * 400;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
/** A whole race per seed: slower than a unit test. */
const RACE_TEST_TIMEOUT = 60_000;

interface RaceResult {
  /** Finish time per Racer, null if it did not finish. */
  finish: (number | null)[];
  lostTyres: number[];
  lapsDone: number[];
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
  for (let i = 0; i < MAX_RACE_STEPS; i++) {
    sim.step([]);
    for (const e of sim.drainEvents()) if (e.type === "lostTyre") lost[e.racer]!++;
    if (sim.state.racers.every((r) => r.race.finishTime !== null)) break;
  }
  return {
    finish: sim.state.racers.map((r) => r.race.finishTime),
    lostTyres: lost,
    lapsDone: sim.state.racers.map((r) => r.race.lap),
  };
}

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
    expect(e.reactionDelay).toBeGreaterThan(m.reactionDelay);
    expect(m.reactionDelay).toBeGreaterThan(t.reactionDelay);
    expect(e.wander).toBeGreaterThan(m.wander);
    expect(m.wander).toBeGreaterThan(t.wander);
    expect(e.boostEagerness).toBeLessThan(t.boostEagerness);
    for (const s of SKILLS) expect(AI_PRESETS[s].speedFraction).toBeLessThanOrEqual(1);
  });

  for (const skill of SKILLS) {
    it(`${skill}: four of them finish 2 Laps on the greybox loop with no Lost Tyre, for several seeds`, () => {
      for (const seed of SEEDS) {
        const r = race([skill, skill, skill, skill], seed);
        expect(r.finish.every((t) => t !== null), `${skill} seed ${seed} finished: ${JSON.stringify(r.finish)}`).toBe(true);
        expect(r.lapsDone.every((l) => l === 2)).toBe(true);
        expect(r.lostTyres, `${skill} seed ${seed}`).toEqual([0, 0, 0, 0]);
      }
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

  it("medium sits between easy and tough on average", () => {
    const mean = (skill: AiSkill): number => SEEDS.reduce((sum, seed) => sum + race([skill, skill], seed).finish[0]!, 0) / SEEDS.length;
    const [e, m, t] = [mean("easy"), mean("medium"), mean("tough")];
    expect(t).toBeLessThan(m);
    expect(m).toBeLessThan(e);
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

  it("in a race an AI far ahead of a parked player covers less ground than the same AI with no player to ease off for", () => {
    const distance = (human: boolean): number => {
      const sim = new Sim({ track: createGreyboxTrack(), profiles: [0, 1].map(() => ({ ...DEFAULT_PROFILE })), ai: [human ? null : "tough", "tough"], seed: 5, countdown: 0 });
      for (let i = 0; i < 60 * 40; i++) sim.step([{ ...NEUTRAL_INPUT, autoPush: false }]);
      return sim.state.racers[1]!.race.progress;
    };
    expect(distance(true)).toBeLessThan(distance(false));
  });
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
    expect(out.autoPush).toBe(true);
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
    const steps = 120;
    for (let i = 0; i < steps; i++) {
      aiDecide({ track, profile: DEFAULT_PROFILE, racer: r, phase: "Racing", leadOverPlayer: null }, ai, out);
      if (out.correct) taps.push(i / 60);
    }
    expect(taps.length).toBeGreaterThan(0);
    expect(taps[0]!).toBeGreaterThanOrEqual(AI_PRESETS.easy.reactionDelay - 1 / 60);
    expect(taps[0]!).toBeLessThan(AI_PRESETS.easy.reactionDelay + 0.1);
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

  it("is idle (neutral) while the race has not started", () => {
    const track = createGreyboxTrack();
    const sim = new Sim({ track });
    const out: SimInput = { ...NEUTRAL_INPUT, steer: 1, boost: true };
    aiDecide({ track, profile: DEFAULT_PROFILE, racer: sim.player, phase: "Countdown", leadOverPlayer: null }, createAiState(track, "tough", 1), out);
    expect(out.steer).toBe(0);
    expect(out.boost).toBe(false);
  });
});

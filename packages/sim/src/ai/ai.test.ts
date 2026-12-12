import { describe, expect, it } from "vitest";
import { createGreyboxTrack, createRng, DEFAULT_PROFILE, nextRandom, NEUTRAL_INPUT, Sim, type SimEvent, type SimInput } from "../index";
import { AI_PRESETS, AI_RULES, type AiPreset, type AiSkill } from "./config";
import { aiDecide, catchUpFactor, createAiState, type AiState, type AiView } from "./controller";
import { RACE_TEST_TIMEOUT, SEEDS, SKILLS, yieldToWorker } from "../../test/raceSupport";
import { aiTrackInfo } from "./trackInfo";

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

  it("in a race an AI far ahead of a parked player covers less ground, on average over seeds, than the same AI with no player to ease off for", async () => {
    const distance = (human: boolean, seed: number): number => {
      const sim = new Sim({ track: createGreyboxTrack(), profiles: [0, 1].map(() => ({ ...DEFAULT_PROFILE })), ai: [human ? null : "tough", "tough"], seed, countdown: 0 });
      for (let i = 0; i < 60 * 40; i++) sim.step([{ ...NEUTRAL_INPUT, autoPush: false }]);
      return sim.state.racers[1]!.race.progress;
    };
    // A single seed can flip: a Lost Tyre in one run and not the other swamps the ease-off.
    const mean = async (human: boolean): Promise<number> => {
      let sum = 0;
      for (const seed of SEEDS) {
        sum += distance(human, seed);
        await yieldToWorker();
      }
      return sum / SEEDS.length;
    };
    expect(await mean(true)).toBeLessThan(await mean(false));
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


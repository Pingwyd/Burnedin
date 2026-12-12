/** Shared by the seeded AI race tests (src/ai/aiField.test.ts, aiPassing.test.ts, ai.test.ts). */
import { createGreyboxTrack, DEFAULT_PROFILE, Sim, type RacerState } from "../src/index";
import type { AiSkill } from "../src/ai/config";

export const SKILLS: AiSkill[] = ["easy", "medium", "tough"];
export const MAX_RACE_STEPS = 60 * 400;
/** First seed of every batch; shift it to check the assertions hold for other seeds, not only these. */
export const SEED_BASE = 1;
export const SEEDS = Array.from({ length: 8 }, (_, i) => i + SEED_BASE);
/** A whole race per seed: slower than a unit test. */
export const RACE_TEST_TIMEOUT = 120_000;
/** Seconds apart the fastest and slowest finish of one skill must be over the seeds: the AI is not a fixed lap time. */
export const MIN_FINISH_SPREAD = 3;

export interface RaceResult {
  /** Finish time per Racer, null if it did not finish. */
  finish: (number | null)[];
  lostTyres: number[];
  lapsDone: number[];
  /** The Racer states each Racer entered, in order. */
  states: RacerState[][];
}

/** Run a race of AI Racers (no human) until all finish. */
export function race(skills: AiSkill[], seed: number): RaceResult {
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

/**
 * A race is a long synchronous loop; vitest's worker needs the event loop now and then to report back
 * ("Timeout calling onTaskUpdate" otherwise). Batches await this between races.
 */
/** Timers are banned in src/ (ADR 0001); the tests run in Node, which has one. */
declare function setTimeout(callback: () => void, ms: number): unknown;
export const yieldToWorker = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

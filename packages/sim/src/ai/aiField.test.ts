import { beforeAll, describe, expect, it } from "vitest";
import { AI_PRESETS, type AiSkill } from "./config";
import { MIN_FINISH_SPREAD, RACE_TEST_TIMEOUT, race, SEED_BASE, SEEDS, SKILLS, yieldToWorker, type RaceResult } from "../../test/raceSupport";

/**
 * Seeds for the statistics below. The assertions are about ordering and reachability (tough < medium < easy,
 * Lost Tyre happens), not exact rates, so 20 seeds x 4 Racers: fewer made the medium-vs-tough Lost Tyre ordering flip for some seed ranges (measured over 60 seeds).
 * The full 40-seed calibration measurement is a separate script, not a test.
 */
const STAT_SEED_COUNT = 20;
const STAT_SEEDS = Array.from({ length: STAT_SEED_COUNT }, (_, i) => i + SEED_BASE);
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
/** Race every STAT_SEEDS field of one skill once, yielding between races. */
async function fillField(skill: AiSkill): Promise<void> {
  for (const seed of STAT_SEEDS) {
    field(skill, seed);
    await yieldToWorker();
  }
}
const finishTimes = (skill: AiSkill): number[] => STAT_SEEDS.flatMap((seed) => field(skill, seed).finish as number[]);
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const lostTyreRate = (skill: AiSkill): number => {
  const results = STAT_SEEDS.flatMap((seed) => field(skill, seed).lostTyres);
  return results.filter((n) => n > 0).length / results.length;
};

describe("AI presets", () => {
  // Race each skill's seed batch once; every statistic below reads the cache.
  beforeAll(async () => {
    for (const skill of SKILLS) await fillField(skill);
  }, RACE_TEST_TIMEOUT);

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

  it("tough beats easy on average over several seeds", async () => {
    let easyTotal = 0;
    let toughTotal = 0;
    let toughWins = 0;
    for (const seed of SEEDS) {
      const r = race(["tough", "easy"], seed);
      easyTotal += r.finish[1]!;
      toughTotal += r.finish[0]!;
      if (r.finish[0]! < r.finish[1]!) toughWins++;
      await yieldToWorker();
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


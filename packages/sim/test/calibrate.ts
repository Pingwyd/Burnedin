import { it } from "vitest";
import { AI_FIELD } from "../src/ai/config";
import { race, yieldToWorker } from "./raceSupport";

/** Seeds per skill; each seed is a pack of four same-skill Racers, so samples = seeds x PACK_SIZE. Tuning needs 40+ (docs/workstreams/core.md). */
const CALIBRATION_SEEDS = 40;
const PACK_SIZE = 4;
const PERCENT = 100;
const DECIMALS = 1;
const SKILL_COLUMN_WIDTH = 8;

/** Node has a console; the sim tsconfig carries no Node types. */
declare const console: { log(message: string): void };

/** Prints the AI preset table (mean / min / max finish, Lost Tyre rate) for re-measuring after a tuning change. */
it("AI preset calibration table", async () => {
  const rows: string[] = ["skill   samples  mean(s)  min(s)  max(s)  lostTyre%"];
  for (const skill of AI_FIELD) {
    const finishes: number[] = [];
    let lost = 0;
    for (let seed = 1; seed <= CALIBRATION_SEEDS; seed++) {
      const r = race(Array<typeof skill>(PACK_SIZE).fill(skill), seed);
      finishes.push(...(r.finish as number[]));
      lost += r.lostTyres.filter((n) => n > 0).length;
      await yieldToWorker();
    }
    const mean = finishes.reduce((a, b) => a + b, 0) / finishes.length;
    const f = (x: number): string => x.toFixed(DECIMALS);
    rows.push(
      `${skill.padEnd(SKILL_COLUMN_WIDTH)}${String(finishes.length).padEnd(SKILL_COLUMN_WIDTH)}${f(mean).padEnd(SKILL_COLUMN_WIDTH)} ${f(Math.min(...finishes)).padEnd(SKILL_COLUMN_WIDTH - 1)} ${f(Math.max(...finishes)).padEnd(SKILL_COLUMN_WIDTH - 1)} ${f((PERCENT * lost) / finishes.length)}`,
    );
  }
  console.log("\n" + rows.join("\n"));
});

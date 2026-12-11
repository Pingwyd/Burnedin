import { describe, expect, it } from "vitest";
import { createPacer, paceFrame } from "./framePacer";
import { minFrameMs } from "../config/frameRate";

const HZ120_MS = 1000 / 120;

/** Run `callbacks` rAF callbacks at a display rate; return the indices that drew and their lengths. */
function run(cap: "max" | "60" | "30", callbacks: number, timestamp: (i: number) => number) {
  const pacer = createPacer(timestamp(0));
  const drawn: number[] = [];
  const lengths: number[] = [];
  for (let i = 1; i <= callbacks; i++) {
    const dt = paceFrame(pacer, timestamp(i), minFrameMs(cap));
    if (dt >= 0) {
      drawn.push(i);
      lengths.push(dt);
    }
  }
  return { drawn, lengths };
}

describe("paceFrame at a 120 Hz display", () => {
  const clean = (i: number) => i * HZ120_MS;

  it("Max draws every callback", () => {
    expect(run("max", 12, clean).drawn).toHaveLength(12);
  });

  it("60 draws every 2nd callback", () => {
    expect(run("60", 12, clean).drawn).toEqual([2, 4, 6, 8, 10, 12]);
  });

  it("30 draws every 4th callback", () => {
    expect(run("30", 12, clean).drawn).toEqual([4, 8, 12]);
  });

  it("hands on the real time since the last drawn frame", () => {
    const { lengths } = run("30", 12, clean);
    for (const l of lengths) expect(l).toBeCloseTo(1 / 30, 5);
  });

  it("jittery timestamps keep the average rate at the cap", () => {
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const times: number[] = [0];
    for (let i = 1; i <= 1200; i++) times.push(i * HZ120_MS + (rand() - 0.5) * 2);
    const { drawn, lengths } = run("60", 1200, (i) => times[i]!);
    const seconds = times[1200]! / 1000;
    expect(drawn.length / seconds).toBeGreaterThan(58);
    expect(drawn.length / seconds).toBeLessThanOrEqual(60.5);
    expect(lengths.reduce((a, b) => a + b, 0)).toBeCloseTo(times[drawn[drawn.length - 1]!]! / 1000, 5);
  });

  it("restarts the schedule after a stall instead of bursting", () => {
    const pacer = createPacer(0);
    expect(paceFrame(pacer, 5000, minFrameMs("30"))).toBeCloseTo(5, 5);
    expect(paceFrame(pacer, 5000 + HZ120_MS, minFrameMs("30"))).toBe(-1);
  });
});

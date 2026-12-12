import { describe, expect, it } from "vitest";
import { DUST_PUFF } from "../config/contactFeedback";
import { PuffPool } from "./puffPool";

const seeded = () => {
  let s = 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

describe("PuffPool", () => {
  it("a stronger puff spawns more particles, and no share spawns none", () => {
    expect(PuffPool.countFor(1, 1)).toBe(DUST_PUFF.bumpCount);
    expect(PuffPool.countFor(1, 1)).toBeGreaterThan(PuffPool.countFor(0.2, 1));
    expect(PuffPool.countFor(1, DUST_PUFF.lowEffectsShare)).toBeLessThan(PuffPool.countFor(1, 1));
    expect(PuffPool.countFor(1, 0)).toBe(0);
  });

  it("never holds more than its capacity, however many puffs arrive", () => {
    const pool = new PuffPool(10, seeded());
    for (let i = 0; i < 20; i++) pool.spawn({ x: 0, z: 0, strength: 1, share: 1 });
    expect(pool.liveCount).toBe(10);
  });

  it("particles fade and die, leaving nothing alive and nothing visible", () => {
    const pool = new PuffPool(DUST_PUFF.maxParticles, seeded());
    pool.spawn({ x: 3, z: 4, strength: 1, share: 1 });
    expect(pool.liveCount).toBe(DUST_PUFF.bumpCount);
    pool.update(0.05);
    expect(Math.max(...pool.alphas)).toBeGreaterThan(0);
    expect(Math.max(...pool.alphas)).toBeLessThanOrEqual(DUST_PUFF.alpha);
    for (let i = 0; i < 100; i++) pool.update(0.05);
    expect(pool.liveCount).toBe(0);
    expect(Math.max(...pool.alphas)).toBe(0);
    expect(Math.max(...pool.sizes)).toBe(0);
  });
});

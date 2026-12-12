import { describe, expect, it } from "vitest";
import { AUDIO, ROLLING_LOOP } from "../config/audio";
import { bumpMapping, loopStateOf, masterLevel, rollingMapping } from "./soundMapping";

describe("rollingMapping", () => {
  it("is silent when stopped or crawling", () => {
    expect(rollingMapping(0).gain).toBe(0);
    expect(rollingMapping(ROLLING_LOOP.minSpeed - 0.01).gain).toBe(0);
  });
  it("gets louder and higher with speed, and caps at speedForFull", () => {
    const slow = rollingMapping(3);
    const fast = rollingMapping(10);
    expect(fast.gain).toBeGreaterThan(slow.gain);
    expect(fast.rumbleHz).toBeGreaterThan(slow.rumbleHz);
    expect(fast.noiseHz).toBeGreaterThan(slow.noiseHz);
    const full = rollingMapping(ROLLING_LOOP.speedForFull);
    expect(full.gain).toBeCloseTo(ROLLING_LOOP.maxGain);
    expect(rollingMapping(ROLLING_LOOP.speedForFull * 3)).toEqual(full);
  });
});

describe("bumpMapping", () => {
  it("is quieter and higher for a light bump, louder and lower for a hard one", () => {
    const light = bumpMapping(0);
    const hard = bumpMapping(AUDIO.bump.impactForFull * 2);
    expect(light.gain).toBeCloseTo(AUDIO.bump.minGainShare);
    expect(hard.gain).toBe(1);
    expect(light.pitch).toBeGreaterThan(hard.pitch);
    expect(hard.pitch).toBeCloseTo(AUDIO.bump.pitchHard);
  });
});

describe("masterLevel", () => {
  it("is the volume, clamped to 0..1, and 0 when muted", () => {
    expect(masterLevel(0.7, false)).toBe(0.7);
    expect(masterLevel(0.7, true)).toBe(0);
    expect(masterLevel(2, false)).toBe(1);
    expect(masterLevel(-1, false)).toBe(0);
  });
});

describe("loopStateOf", () => {
  it("rolls in moving states, boosts only in Boost, is silent otherwise", () => {
    expect(loopStateOf("Rolling")).toEqual({ rolling: true, boosting: false });
    expect(loopStateOf("Wobble")).toEqual({ rolling: true, boosting: false });
    expect(loopStateOf("Boost")).toEqual({ rolling: true, boosting: true });
    for (const s of ["Ready", "LostTyre", "Recovering", "Finished"] as const) expect(loopStateOf(s)).toEqual({ rolling: false, boosting: false });
  });
});

import { describe, expect, it } from "vitest";
import { VoiceLimiter } from "./voiceLimiter";

const gaps = { a: 0.1, b: 0 };

describe("VoiceLimiter", () => {
  it("throttles repeats of the same cue but not other cues", () => {
    const l = new VoiceLimiter<string>(4, gaps);
    expect(l.acquire("a", 1, 0)).toBeGreaterThanOrEqual(0);
    expect(l.acquire("a", 1, 0.05)).toBe(-1);
    expect(l.acquire("b", 1, 0.05)).toBeGreaterThanOrEqual(0);
    expect(l.acquire("a", 1, 0.11)).toBeGreaterThanOrEqual(0);
  });
  it("caps voices: drops the new sound if it is the quietest", () => {
    const l = new VoiceLimiter<string>(2, gaps);
    l.occupy(l.acquire("b", 0.5, 0), 0.5, 10, "x");
    l.occupy(l.acquire("b", 0.6, 0), 0.6, 10, "y");
    expect(l.acquire("b", 0.2, 0)).toBe(-1);
  });
  it("caps voices: evicts the quietest when the new one is louder", () => {
    const evicted: string[] = [];
    const l = new VoiceLimiter<string>(2, gaps, (h) => evicted.push(h));
    l.occupy(l.acquire("b", 0.5, 0), 0.5, 10, "quiet");
    l.occupy(l.acquire("b", 0.9, 0), 0.9, 10, "loud");
    expect(l.acquire("b", 0.7, 0)).toBeGreaterThanOrEqual(0);
    expect(evicted).toEqual(["quiet"]);
  });
  it("frees a voice when its sound has ended", () => {
    const l = new VoiceLimiter<string>(1, gaps);
    l.occupy(l.acquire("b", 0.5, 0), 0.5, 1, "x");
    expect(l.acquire("b", 0.1, 0.5)).toBe(-1);
    expect(l.acquire("b", 0.1, 1.5)).toBeGreaterThanOrEqual(0);
  });
});

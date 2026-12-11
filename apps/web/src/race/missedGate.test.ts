import { describe, expect, it } from "vitest";
import { MissedGateDetector } from "./missedGate";

const track = { length: 100, startArc: 0, checkpoints: [25, 50, 75] };
const make = () => new MissedGateDetector(track, 10);

describe("MissedGateDetector", () => {
  it("is quiet when the expected gate is crossed", () => {
    const d = make();
    d.update(20, 0);
    expect(d.update(30, 0)).toBe(false);
  });
  it("reports a skipped Checkpoint", () => {
    const d = make();
    d.update(45, 0);
    expect(d.update(55, 0)).toBe(true);
  });
  it("reports the start line when Checkpoints are still owed, across the wrap", () => {
    const d = make();
    d.update(95, 1);
    expect(d.update(103 % 100, 1)).toBe(true);
  });
  it("ignores driving backwards and big jumps", () => {
    const d = make();
    d.update(55, 0);
    expect(d.update(45, 0)).toBe(false);
    expect(d.update(90, 0)).toBe(false);
  });
  it("expects the start line after the last Checkpoint", () => {
    const d = make();
    d.update(95, 3);
    expect(d.update(102 % 100, 3)).toBe(false);
  });
  it("forgets the last position on reset", () => {
    const d = make();
    d.update(45, 0);
    d.reset();
    expect(d.update(55, 0)).toBe(false);
  });
});

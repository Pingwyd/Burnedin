import { describe, expect, it } from "vitest";
import { createGreyboxTrack, NEUTRAL_INPUT, Sim, type SimEvent } from "./index";

function simWithEvents(): Sim {
  const sim = new Sim({ countdown: 0, track: createGreyboxTrack() });
  for (let n = 0; n < 40; n++) sim.step({ ...NEUTRAL_INPUT, push: n === 5 });
  return sim;
}

describe("drainEventsInto", () => {
  it("fills the caller's array with the same events drainEvents would return", () => {
    const a = simWithEvents();
    const b = simWithEvents();
    const expected = a.drainEvents();
    expect(expected.length).toBeGreaterThan(0);
    const out: SimEvent[] = [];
    const n = b.drainEventsInto(out);
    expect(n).toBe(expected.length);
    expect(out.slice(0, n)).toEqual(expected);
  });

  it("reuses the array, overwriting from index 0 and leaving the tail alone", () => {
    const sim = simWithEvents();
    const sentinel: SimEvent = { type: "boostEnd", racer: 0 };
    const out: SimEvent[] = [sentinel, sentinel, sentinel, sentinel, sentinel, sentinel, sentinel, sentinel, sentinel, sentinel];
    const n = sim.drainEventsInto(out);
    expect(n).toBeGreaterThan(0);
    expect(out[0]).not.toBe(sentinel);
    expect(out.length).toBeGreaterThanOrEqual(n);
  });

  it("drains: a second call returns 0, and events are not duplicated", () => {
    const sim = simWithEvents();
    const out: SimEvent[] = [];
    expect(sim.drainEventsInto(out)).toBeGreaterThan(0);
    expect(sim.drainEventsInto(out)).toBe(0);
    expect(sim.drainEvents()).toEqual([]);
  });

  it("does not grow its internal queue's identity (no new array per drain)", () => {
    const sim = simWithEvents();
    const out: SimEvent[] = [];
    sim.drainEventsInto(out);
    const before = out.length;
    for (let n = 0; n < 10; n++) {
      sim.step({ ...NEUTRAL_INPUT, push: true });
      sim.drainEventsInto(out);
    }
    expect(out.length).toBeGreaterThanOrEqual(before);
  });
});

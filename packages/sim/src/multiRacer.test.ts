import { describe, expect, it } from "vitest";
import { createGreyboxTrack, DEFAULT_PROFILE, NEUTRAL_INPUT, queryTrack, RACE_RULES, Sim, type SimInput } from "./index";

const FIELD = 4;
const profiles = (n: number) => Array.from({ length: n }, () => ({ ...DEFAULT_PROFILE }));
const make = (n = FIELD, countdown = 0) => new Sim({ track: createGreyboxTrack(), profiles: profiles(n), countdown });
const input = (over: Partial<SimInput> = {}): SimInput => ({ ...NEUTRAL_INPUT, ...over });

describe("start grid", () => {
  it("puts every Racer in its own slot behind the line (the pole Racer on it), on the road, facing along the track", () => {
    const sim = make();
    const { track } = sim;
    const spots = new Set<string>();
    sim.state.racers.forEach((r, i) => {
      const q = queryTrack(track, r.tyre.x, r.tyre.y);
      const slot = track.startGrid[i]!;
      expect(q.s).toBeCloseTo(track.startArc - slot.back, 0);
      expect(q.lateral).toBeCloseTo(slot.lateral, 1);
      expect(Math.abs(q.lateral)).toBeLessThan(track.halfWidth - 1);
      expect(Math.cos(r.tyre.heading - Math.atan2(q.tangent.y, q.tangent.x))).toBeGreaterThan(0.99);
      expect(r.racer).toBe("Ready");
      spots.add(`${r.tyre.x.toFixed(2)},${r.tyre.y.toFixed(2)}`);
    });
    expect(spots.size).toBe(FIELD);
    expect(track.startGrid[0]).toEqual({ back: 0, lateral: 0 });
  });

  it("slot 0 is exactly where the single-Racer sim starts", () => {
    const solo = make(1);
    const field = make();
    expect(JSON.stringify(field.player)).toBe(JSON.stringify(solo.player));
  });

  it("refuses a field larger than the grid", () => {
    expect(() => make(RACE_RULES.maxRacers + 1)).toThrow();
  });

  it("all Racers leave Ready together at Go", () => {
    const sim = make(FIELD, 1);
    const events: string[] = [];
    for (let i = 0; i < 61; i++) {
      sim.step(input());
      for (const e of sim.drainEvents()) events.push(e.type === "stateChange" ? `${e.racer}:${e.to}` : e.type);
    }
    expect(events.filter((e) => e === "raceStarted")).toHaveLength(1);
    expect(events.filter((e) => e.endsWith(":Rolling"))).toEqual(["0:Rolling", "1:Rolling", "2:Rolling", "3:Rolling"]);
  });
});

describe("Racers are independent", () => {
  it("one Racer's input does not change another Racer's run", () => {
    const solo = make(1);
    const field = make();
    for (let i = 0; i < 400; i++) {
      solo.step(input({ steer: Math.sin(i / 30) }));
      field.step([input({ steer: Math.sin(i / 30) }), input({ steer: 1, boost: true }), input({ autoPush: false }), input({ steer: -1 })]);
    }
    expect(JSON.stringify(field.player)).toBe(JSON.stringify(solo.player));
    expect(field.state.racers[1]!.tyre.x).not.toBe(field.state.racers[2]!.tyre.x);
  });

  it("a Lost Tyre for one Racer leaves the others rolling", () => {
    const sim = make();
    sim.state.racers[1]!.tyre.wobble = 1;
    for (let i = 0; i < 5; i++) sim.step(input());
    expect(sim.state.racers.map((r) => r.racer)).toEqual(["Rolling", "LostTyre", "Rolling", "Rolling"]);
  });

  it("events carry the index of the Racer they belong to", () => {
    const sim = make();
    sim.state.racers[2]!.tyre.wobble = 1;
    for (let i = 0; i < 3; i++) sim.step(input());
    const lost = sim.drainEvents().filter((e) => e.type === "lostTyre");
    expect(lost).toEqual([{ type: "lostTyre", racer: 2 }]);
  });

  it("a missing input is neutral and a single input drives only Racer 0", () => {
    const sim = make();
    for (let i = 0; i < 120; i++) sim.step(input());
    expect(sim.state.racers[0]!.tyre.speed).toBeGreaterThan(0);
    const other = make();
    for (let i = 0; i < 120; i++) other.step([input()]);
    expect(JSON.stringify(other.state)).toBe(JSON.stringify(sim.state));
  });

  it("is deterministic with four Racers", () => {
    const run = () => {
      const sim = make();
      for (let i = 0; i < 600; i++) {
        const s = Math.sin(i / 40);
        sim.step([input({ steer: s }), input({ steer: -s, boost: i % 90 < 30 }), input({ steer: s / 2 }), input({ steer: 0.3, autoPush: i % 2 === 0 })]);
      }
      return JSON.stringify({ s: sim.state, e: sim.drainEvents() });
    };
    expect(run()).toBe(run());
  });
});

describe("ranking", () => {
  const withProgress = (values: number[]): Sim => {
    const sim = make();
    values.forEach((p, i) => (sim.state.racers[i]!.race.progress = p));
    return sim;
  };

  it("ranks by race progress, furthest first", () => {
    const sim = withProgress([0.5, 1.2, 0.9, 0.1]);
    expect(sim.order()).toEqual([1, 2, 0, 3]);
    expect(sim.positions()).toEqual([3, 1, 2, 4]);
  });

  it("breaks progress ties by the lower index (grid order)", () => {
    expect(withProgress([0.4, 0.4, 0.4, 0.4]).order()).toEqual([0, 1, 2, 3]);
  });

  it("puts Finished Racers first, ordered by finish time, whatever the progress of the others", () => {
    const sim = withProgress([1.9, 2, 2, 2]);
    for (const [i, t] of [[1, 70], [2, 65], [3, 70]] as const) {
      sim.state.racers[i]!.racer = "Finished";
      sim.state.racers[i]!.race.finishTime = t;
    }
    expect(sim.order()).toEqual([2, 1, 3, 0]); // 1 and 3 tie on time: lower index first
    expect(sim.positions()).toEqual([4, 2, 1, 3]);
  });

  it("ranks Racers behind the line by how close they are to it", () => {
    const sim = make();
    // Nobody has moved: grid order.
    sim.step(input());
    expect(sim.order()).toEqual([0, 1, 2, 3]);
    expect(sim.state.racers[3]!.race.progress).toBeLessThan(sim.state.racers[1]!.race.progress + 1e-9);
    expect(sim.state.racers[3]!.race.progress).toBeLessThan(0);
  });

  it("a Racer that overtakes another is ranked ahead of it", () => {
    const sim = make();
    // Racer 3 starts last but is the only one driving.
    for (let i = 0; i < 300; i++) sim.step([input({ autoPush: false }), input({ autoPush: false }), input({ autoPush: false }), input()]);
    expect(sim.order()[0]).toBe(3);
  });
});

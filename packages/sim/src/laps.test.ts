import { describe, expect, it } from "vitest";
import { createGreyboxTrack, NEUTRAL_INPUT, RACE_RULES, sampleTrack, Sim, SIM_CONSTANTS, type SimEvent } from "./index";

const STRIDE = 0.25; // metres per step: well under maxProgressStep

function makeSim(lapCount?: number): Sim {
  const track = createGreyboxTrack();
  track.obstacles.length = 0;
  const sim = new Sim({ track, lapCount });
  sim.state.racer = "Rolling";
  return sim;
}

/** Put the Tyre on the centreline at arc `s`, facing along the track, then run one step. */
function placeAndStep(sim: Sim, s: number, events: SimEvent[]): void {
  const at = sampleTrack(sim.track, s);
  const t = sim.state.tyre;
  t.x = at.x;
  t.y = at.y;
  t.heading = Math.atan2(at.tangent.y, at.tangent.x);
  t.speed = 0;
  sim.step({ ...NEUTRAL_INPUT, autoPush: false });
  events.push(...sim.drainEvents());
}

/** Walk along the arc from `from` to `to` (to may be below from to go backwards). */
function walk(sim: Sim, from: number, to: number, events: SimEvent[]): void {
  const dir = Math.sign(to - from);
  for (let s = from; dir > 0 ? s <= to : s >= to; s += dir * STRIDE) placeAndStep(sim, s, events);
}

/** Drive forwards over `distance` metres starting from arc `from` (wraps around the loop). */
function drive(sim: Sim, from: number, distance: number, events: SimEvent[]): void {
  walk(sim, from, from + distance, events);
}

const types = (events: SimEvent[]): string[] => events.map((e) => e.type);

describe("track data", () => {
  it("has ordered Checkpoints between the start line and the end of the lap", () => {
    const track = createGreyboxTrack();
    expect(track.checkpoints.length).toBeGreaterThanOrEqual(3);
    let last = 0;
    for (const arc of track.checkpoints) {
      const lapDistance = (((arc - track.startArc) % track.length) + track.length) % track.length;
      expect(lapDistance).toBeGreaterThan(last);
      last = lapDistance;
    }
    expect(last).toBeLessThan(track.length);
  });
});

describe("Laps", () => {
  it("counts a Lap only after every Checkpoint in order, then the line", () => {
    const sim = makeSim();
    const events: SimEvent[] = [];
    const L = sim.track.length;
    const start = sim.track.startArc;
    drive(sim, start, L - 2, events); // just short of the line
    const checkpoints = events.filter((e) => e.type === "checkpointPassed");
    expect(checkpoints.map((e) => (e as { index: number }).index)).toEqual([0, 1, 2]);
    expect(sim.state.race.lap).toBe(0);
    drive(sim, start + L - 2, 4, events);
    expect(sim.state.race.lap).toBe(1);
    expect(events.filter((e) => e.type === "lapCompleted")).toHaveLength(1);
    expect(sim.state.racer).toBe("Rolling");
    expect(sim.state.race.nextCheckpoint).toBe(0);
  });

  it("does not count a Lap from crossing the start line alone", () => {
    const sim = makeSim();
    const events: SimEvent[] = [];
    const start = sim.track.startArc;
    // Hop back and forth over the line without going round.
    for (let k = 0; k < 4; k++) {
      walk(sim, start + 3, start - 3, events);
      walk(sim, start - 3, start + 3, events);
    }
    expect(sim.state.race.lap).toBe(0);
    expect(types(events)).not.toContain("lapCompleted");
  });

  it("does not count a Lap if a Checkpoint was skipped", () => {
    const sim = makeSim();
    const events: SimEvent[] = [];
    const L = sim.track.length;
    const start = sim.track.startArc;
    const [, second] = sim.track.checkpoints;
    drive(sim, start, second! - start - 3, events); // passes Checkpoint 0 only
    // Jump past Checkpoint 1 in one go (a shortcut), then carry on round to the line.
    placeAndStep(sim, second! + 3, events);
    drive(sim, second! + 3, start + L + 6 - (second! + 3), events);
    expect(sim.state.race.lap).toBe(0);
    expect(types(events)).not.toContain("lapCompleted");
    expect(events.filter((e) => e.type === "checkpointPassed")).toHaveLength(1);
    // The missed Checkpoint is still the next one to pass.
    expect(sim.state.race.nextCheckpoint).toBe(1);
  });

  it("race progress does not gain from a shortcut", () => {
    const sim = makeSim();
    const events: SimEvent[] = [];
    const [first, second] = sim.track.checkpoints;
    drive(sim, sim.track.startArc, first! + 1 - sim.track.startArc, events);
    const before = sim.state.race.progress;
    placeAndStep(sim, second! + 20, events); // jumped well past Checkpoint 1
    expect(sim.state.race.progress).toBeLessThanOrEqual(
      (second! - sim.track.startArc) / sim.track.length + 1e-9,
    );
    expect(sim.state.race.progress).toBeGreaterThanOrEqual(before - 1e-9);
  });

  it("does not count driving backwards over Checkpoints or the line", () => {
    const sim = makeSim();
    const events: SimEvent[] = [];
    const L = sim.track.length;
    const start = sim.track.startArc;
    // Back over the line from just behind the start, all the way round the wrong way.
    walk(sim, start, start - 2, events);
    walk(sim, start - 2 + L, start - L + 2 + L, events);
    expect(sim.state.race.lap).toBe(0);
    expect(types(events)).not.toContain("lapCompleted");
    expect(types(events)).not.toContain("checkpointPassed");
  });

  it("reversing back over a passed Checkpoint does not pass it twice", () => {
    const sim = makeSim();
    const events: SimEvent[] = [];
    const [first] = sim.track.checkpoints;
    walk(sim, sim.track.startArc, first! + 3, events);
    walk(sim, first! + 3, first! - 3, events);
    walk(sim, first! - 3, first! + 3, events);
    expect(events.filter((e) => e.type === "checkpointPassed")).toHaveLength(1);
  });

  it("progress is completed Laps plus the fraction of the current Lap", () => {
    const sim = makeSim();
    const events: SimEvent[] = [];
    const L = sim.track.length;
    const start = sim.track.startArc;
    expect(sim.state.race.progress).toBeCloseTo(0, 6);
    drive(sim, start, L * 0.1, events);
    expect(sim.state.race.progress).toBeCloseTo(0.1, 2);
    drive(sim, start + L * 0.1, L * 0.95, events); // round the line into Lap 2
    expect(sim.state.race.lap).toBe(1);
    expect(sim.state.race.progress).toBeCloseTo(1.05, 2);
  });

  it("finishes after the configured number of Laps and stops driving", () => {
    expect(RACE_RULES.lapCount).toBe(2);
    const sim = makeSim();
    const events: SimEvent[] = [];
    const L = sim.track.length;
    const start = sim.track.startArc;
    drive(sim, start, L * 2 + 4, events);
    expect(types(events).filter((t) => t === "lapCompleted")).toHaveLength(2);
    expect(types(events).filter((t) => t === "raceFinished")).toHaveLength(1);
    expect(sim.state.racer).toBe("Finished");
    expect(sim.state.race.finishTime).not.toBeNull();
    expect(sim.state.race.progress).toBe(2);
    const fin = events.find((e) => e.type === "raceFinished");
    expect(fin).toMatchObject({ type: "raceFinished", time: sim.state.race.finishTime });
  });

  it("honours a custom Lap count", () => {
    const sim = makeSim(1);
    const events: SimEvent[] = [];
    drive(sim, sim.track.startArc, sim.track.length + 4, events);
    expect(sim.state.racer).toBe("Finished");
  });

  it("a finished Racer coasts to a stop on the road", () => {
    const sim = makeSim(1);
    const events: SimEvent[] = [];
    drive(sim, sim.track.startArc, sim.track.length + 4, events);
    sim.state.tyre.speed = 9;
    for (let n = 0; n < 60 * 10; n++) sim.step({ ...NEUTRAL_INPUT, steer: 1 });
    expect(sim.state.tyre.speed).toBe(0);
    expect(Math.abs(sim.state.progress.lateral)).toBeLessThanOrEqual(sim.track.halfWidth);
    expect(sim.state.racer).toBe("Finished");
  });

  it("is deterministic", () => {
    const run = (): string => {
      const sim = makeSim();
      const events: SimEvent[] = [];
      drive(sim, sim.track.startArc, sim.track.length * 2 + 4, events);
      return JSON.stringify({ events, state: sim.state });
    };
    expect(run()).toBe(run());
  });

  it("has a sensible step size limit", () => {
    expect(STRIDE).toBeLessThan(RACE_RULES.maxProgressStep);
    expect(SIM_CONSTANTS.dt).toBeGreaterThan(0);
  });
});

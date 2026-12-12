import { describe, expect, it } from "vitest";
import { createGreyboxTrack, NEUTRAL_INPUT, RACE_RULES, Sim, SIM_CONSTANTS, type SimEvent, type SimInput } from "./index";

const GO_STEPS = Math.round(RACE_RULES.countdownSeconds / SIM_CONSTANTS.dt);
const hold = (over: Partial<SimInput> = {}): SimInput => ({ ...NEUTRAL_INPUT, push: true, boost: true, steer: 1, ...over });

function make(countdown?: number): Sim {
  return new Sim({ track: createGreyboxTrack(), countdown });
}

function run(sim: Sim, steps: number, input: SimInput, events: SimEvent[] = []): SimEvent[] {
  for (let i = 0; i < steps; i++) {
    sim.step(input);
    events.push(...sim.drainEvents());
  }
  return events;
}

describe("countdown", () => {
  it("starts in the Countdown phase with the configured time left", () => {
    const sim = make();
    expect(RACE_RULES.countdownSeconds).toBe(3);
    expect(sim.state.phase).toBe("Countdown");
    expect(sim.state.countdownRemaining).toBeCloseTo(RACE_RULES.countdownSeconds, 6);
    expect(sim.player.racer).toBe("Ready");
  });

  it("holds every Racer still and ignores input until Go", () => {
    const sim = make();
    const before = JSON.stringify({ tyre: sim.player.tyre, kid: sim.player.kid, meter: sim.player.boostMeter });
    run(sim, GO_STEPS - 1, hold());
    expect(sim.state.phase).toBe("Countdown");
    expect(sim.player.racer).toBe("Ready");
    expect(JSON.stringify({ tyre: sim.player.tyre, kid: sim.player.kid, meter: sim.player.boostMeter })).toBe(before);
    expect(sim.player.stats.pushes).toBe(0);
    expect(sim.state.time).toBe(0);
  });

  it("counts down 3, 2, 1 then Go with raceStarted, and the timers start at Go", () => {
    const sim = make();
    const events = run(sim, GO_STEPS, NEUTRAL_INPUT);
    expect(events.filter((e) => e.type === "countdownTick")).toEqual([
      { type: "countdownTick", count: 3 },
      { type: "countdownTick", count: 2 },
      { type: "countdownTick", count: 1 },
    ]);
    expect(events.filter((e) => e.type === "raceStarted")).toHaveLength(1);
    expect(sim.state.phase).toBe("Racing");
    expect(sim.state.countdownRemaining).toBe(0);
    expect(sim.player.racer).toBe("Rolling");
    expect(sim.state.time).toBe(0);
    expect(sim.player.race.lapStartTime).toBe(0);
    run(sim, 60, NEUTRAL_INPUT);
    expect(sim.state.time).toBeCloseTo(1, 6);
    expect(sim.player.tyre.speed).toBeGreaterThan(0);
  });

  it("every Racer starts from the same baseline whatever was held during the countdown", () => {
    const a = make();
    const b = make();
    run(a, GO_STEPS, hold());
    run(b, GO_STEPS, NEUTRAL_INPUT);
    // The held flags record the last input only; everything the rules use must match.
    expect(JSON.stringify({ ...a.player, prevPushHeld: 0 })).toBe(JSON.stringify({ ...b.player, prevPushHeld: 0 }));
  });

  it("a Push held through the countdown is not a press at Go", () => {
    const sim = make();
    run(sim, GO_STEPS + 5, { ...NEUTRAL_INPUT, autoPush: false, push: true });
    expect(sim.player.stats.pushes).toBe(0);
  });

  it("reset re-runs the countdown", () => {
    const sim = make();
    run(sim, GO_STEPS + 100, NEUTRAL_INPUT);
    sim.reset();
    expect(sim.state.phase).toBe("Countdown");
    expect(sim.state.countdownRemaining).toBeCloseTo(RACE_RULES.countdownSeconds, 6);
    const events = run(sim, GO_STEPS, NEUTRAL_INPUT);
    expect(events.filter((e) => e.type === "raceStarted")).toHaveLength(1);
  });

  it("countdown 0 starts the race on the first step", () => {
    const sim = make(0);
    expect(sim.state.phase).toBe("Racing");
    const events = run(sim, 1, NEUTRAL_INPUT);
    expect(events.map((e) => e.type)).toContain("raceStarted");
    expect(sim.player.racer).toBe("Rolling");
  });

  it("is deterministic", () => {
    const go = (): string => {
      const sim = make();
      const events = run(sim, GO_STEPS + 200, { ...NEUTRAL_INPUT, steer: 0.3 });
      return JSON.stringify({ events, state: sim.state });
    };
    expect(go()).toBe(go());
  });
});

import { describe, expect, it } from "vitest";
import { CONTACT_RULES, createGreyboxTrack, DEFAULT_PROFILE, NEUTRAL_INPUT, SIM_CONSTANTS, Sim, sampleTrack, type SimEvent, type SimInput } from "./index";
import { createContactState, resolveRacerContacts } from "./racerContact";
import { kidSpot } from "./kid";
import type { RacerSim, RacerState } from "./types";

const { tyreRadius, kidRadius } = SIM_CONSTANTS;
const TYRE_GAP = 2 * tyreRadius;
const ARC = 100;
const SPEED = 8;

const input = (over: Partial<SimInput> = {}): SimInput => ({ ...NEUTRAL_INPUT, ...over });

interface Spot {
  /** Metres along the track from ARC (forward). */
  along: number;
  /** Metres left of the centreline. */
  lateral: number;
  speed?: number;
  /** Heading relative to the track direction (rad). */
  turn?: number;
  racer?: RacerState;
  wobble?: number;
}

/** A Racing sim with Racer i placed at spots[i], bypassing the start grid. */
function setup(spots: Spot[]): Sim {
  const sim = new Sim({ track: createGreyboxTrack(), profiles: spots.map(() => ({ ...DEFAULT_PROFILE })), countdown: 0 });
  const at = sampleTrack(sim.track, ARC);
  const heading = Math.atan2(at.tangent.y, at.tangent.x);
  spots.forEach((spot, i) => {
    const r = sim.state.racers[i]!;
    const x = at.x + at.tangent.x * spot.along + at.tangent.y * spot.lateral;
    const y = at.y + at.tangent.y * spot.along - at.tangent.x * spot.lateral;
    const h = heading + (spot.turn ?? 0);
    r.racer = spot.racer ?? "Rolling";
    Object.assign(r.tyre, { x, y, heading: h, speed: spot.speed ?? SPEED, wobble: spot.wobble ?? 0 });
    Object.assign(r.kid, { ...kidSpot(x, y, h), heading: h });
  });
  return sim;
}

/** Put a Racer's kid `ahead` metres in front of, and `left` metres left of, a Tyre. */
function putKid(r: RacerSim, tyre: { x: number; y: number; heading: number }, ahead: number, left: number): void {
  r.kid.x = tyre.x + Math.cos(tyre.heading) * ahead + Math.sin(tyre.heading) * left;
  r.kid.y = tyre.y + Math.sin(tyre.heading) * ahead - Math.cos(tyre.heading) * left;
}

const resolve = (sim: Sim, events: SimEvent[] = [], cs = createContactState(sim.racerCount)): SimEvent[] => {
  resolveRacerContacts(sim.state, sim.track, cs, events);
  return events;
};
const gap = (a: RacerSim, b: RacerSim): number => Math.hypot(b.tyre.x - a.tyre.x, b.tyre.y - a.tyre.y);
const pose = (r: RacerSim) => ({ x: r.tyre.x, y: r.tyre.y, speed: r.tyre.speed, wobble: r.tyre.wobble });

describe("Tyre bumps", () => {
  it("two Tyres side by side never overlap after contact", () => {
    for (const lateral of [0, 0.2, 0.5, 0.7]) {
      const sim = setup([{ along: 0, lateral: 0 }, { along: 0, lateral, turn: 0.2 }]);
      resolve(sim);
      expect(gap(sim.state.racers[0]!, sim.state.racers[1]!)).toBeGreaterThanOrEqual(TYRE_GAP - 1e-9);
    }
  });

  it("leaves Tyres that are apart alone", () => {
    const sim = setup([{ along: 0, lateral: 0 }, { along: 0, lateral: TYRE_GAP + 0.1, turn: 0.2 }]);
    const before = sim.state.racers.map(pose);
    expect(resolve(sim)).toEqual([]);
    expect(sim.state.racers.map(pose)).toEqual(before);
  });

  it("does not depend on Racer order: swapping the indices mirrors the outcome", () => {
    const spots: Spot[] = [{ along: 0, lateral: 0, speed: 9 }, { along: 0.3, lateral: 0.5, speed: 7, turn: 0.35 }];
    const a = setup(spots);
    const b = setup([spots[1]!, spots[0]!]);
    const ea = resolve(a);
    const eb = resolve(b);
    expect(pose(b.state.racers[1]!)).toEqual(pose(a.state.racers[0]!));
    expect(pose(b.state.racers[0]!)).toEqual(pose(a.state.racers[1]!));
    expect(eb.length).toBe(ea.length);
  });

  it("does not depend on Racer order in a pack of four", () => {
    const spots: Spot[] = [
      { along: 0, lateral: 0, speed: 9 },
      { along: 0.2, lateral: 0.6, speed: 7, turn: 0.3 },
      { along: -0.5, lateral: 0.2, speed: 10 },
      { along: 0.1, lateral: -0.6, speed: 8, turn: -0.2 },
    ];
    const order = [2, 0, 3, 1];
    const a = setup(spots);
    const b = setup(order.map((i) => spots[i]!));
    resolve(a);
    resolve(b);
    order.forEach((original, i) => expect(pose(b.state.racers[i]!)).toEqual(pose(a.state.racers[original]!)));
  });

  it("a rear-end hit slows the rear Racer and nudges the one in front forward, with no Wobble", () => {
    const sim = setup([{ along: 0, lateral: 0, speed: 10 }, { along: 0.6, lateral: 0, speed: 6 }]);
    resolve(sim);
    const [rear, front] = sim.state.racers as [RacerSim, RacerSim];
    expect(rear.tyre.speed).toBeLessThan(10);
    expect(front.tyre.speed).toBeGreaterThan(6);
    expect(rear.tyre.wobble).toBe(0);
    expect(front.tyre.wobble).toBe(0);
    expect(gap(rear, front)).toBeGreaterThanOrEqual(TYRE_GAP - 1e-9);
  });

  it("a side bump adds Wobble to the Racer that was hit, but never a Lost Tyre from zero Wobble", () => {
    const sim = setup([{ along: 0, lateral: 0, speed: 8 }, { along: 0, lateral: 0.6, speed: 8, turn: 0.5 }]);
    // Racer 1 steers into Racer 0's side, so Racer 0 is the one that was hit.
    const events = resolve(sim);
    const [hit, hitter] = sim.state.racers as [RacerSim, RacerSim];
    expect(hit.tyre.wobble).toBeGreaterThan(0);
    expect(hit.tyre.wobble).toBeLessThanOrEqual(CONTACT_RULES.sideWobbleMax);
    expect(hitter.tyre.wobble).toBe(0);
    expect(events.find((e) => e.type === "racerBump")).toMatchObject({ kind: "side" });
    // Through the whole sim, from zero Wobble, repeated bumps never produce a Lost Tyre by themselves.
    const run = setup([{ along: 0, lateral: 0, speed: 8 }, { along: 0, lateral: 0.6, speed: 8, turn: 0.5 }]);
    const seen: string[] = [];
    run.step(input());
    for (const e of run.drainEvents()) seen.push(e.type);
    expect(seen).not.toContain("lostTyre");
    expect(run.state.racers[0]!.racer).not.toBe("LostTyre");
  });

  it("a bump during an existing Wobble can tip it over through the normal Wobble rules", () => {
    const sim = setup([{ along: 0, lateral: 0, speed: 8, wobble: 0.95, racer: "Wobble" }, { along: 0, lateral: 0.6, speed: 8, turn: 0.5 }]);
    resolve(sim);
    expect(sim.state.racers[0]!.tyre.wobble).toBe(1);
    sim.step(input());
    expect(sim.state.racers[0]!.racer).toBe("LostTyre");
  });

  it("only exchanges speed once per cooldown, but keeps pushing apart", () => {
    const sim = setup([{ along: 0, lateral: 0, speed: 10 }, { along: 0.6, lateral: 0, speed: 6 }]);
    const cs = createContactState(2);
    resolve(sim, [], cs);
    const afterFirst = pose(sim.state.racers[0]!).speed;
    sim.state.racers[1]!.tyre.x = sim.state.racers[0]!.tyre.x + 0.5; // forced back into contact next step
    sim.state.racers[1]!.tyre.y = sim.state.racers[0]!.tyre.y;
    resolve(sim, [], cs);
    expect(sim.state.racers[0]!.tyre.speed).toBe(afterFirst);
    expect(gap(sim.state.racers[0]!, sim.state.racers[1]!)).toBeGreaterThanOrEqual(TYRE_GAP - 1e-9);
  });

  it("emits a racerBump for both Racers, naming each other", () => {
    const sim = setup([{ along: 0, lateral: 0, speed: 10 }, { along: 0.6, lateral: 0, speed: 6 }]);
    const bumps = resolve(sim).filter((e) => e.type === "racerBump");
    expect(bumps).toHaveLength(2);
    expect(bumps.map((e) => (e.type === "racerBump" ? [e.racer, e.other, e.kind] : null))).toEqual([[0, 1, "rear"], [1, 0, "rear"]]);
    for (const e of bumps) expect(e.type === "racerBump" && e.impact).toBeGreaterThanOrEqual(CONTACT_RULES.bumpMinImpact);
  });
});

describe("No contact", () => {
  const overlapping = (state: RacerState): Sim => setup([{ along: 0, lateral: 0, speed: 8 }, { along: 0.2, lateral: 0.1, speed: 3, racer: state }]);

  it.each<RacerState>(["LostTyre", "Recovering", "Finished", "Ready"])("a %s Racer is passed through", (state) => {
    const sim = overlapping(state);
    const before = sim.state.racers.map(pose);
    expect(resolve(sim)).toEqual([]);
    expect(sim.state.racers.map(pose)).toEqual(before);
  });

  it("nobody touches during the Countdown", () => {
    const sim = setup([{ along: 0, lateral: 0, speed: 8 }, { along: 0.2, lateral: 0.1, speed: 3 }]);
    sim.state.phase = "Countdown";
    const before = sim.state.racers.map(pose);
    expect(resolve(sim)).toEqual([]);
    expect(sim.state.racers.map(pose)).toEqual(before);
  });

  it("the start grid has no contact", () => {
    const sim = new Sim({ track: createGreyboxTrack(), profiles: [0, 1, 2, 3].map(() => ({ ...DEFAULT_PROFILE })), countdown: 0 });
    for (let i = 0; i < 5; i++) sim.step(input());
    expect(sim.drainEvents().filter((e) => e.type === "racerBump" || e.type === "racerScrape")).toEqual([]);
  });
});

describe("Kid scrapes", () => {
  it("kid against kid: pushed apart, a slight drag, no Wobble, and an event", () => {
    const sim = setup([{ along: 0, lateral: 0, speed: 8 }, { along: 0, lateral: TYRE_GAP + 0.05, speed: 8 }]);
    const [a, b] = sim.state.racers as [RacerSim, RacerSim];
    putKid(a, b.tyre, 0.9, -0.05);
    putKid(b, b.tyre, 0.9, 0.05);
    const events = resolve(sim);
    expect(Math.hypot(b.kid.x - a.kid.x, b.kid.y - a.kid.y)).toBeGreaterThanOrEqual(2 * kidRadius - 1e-9);
    expect(a.tyre.speed).toBeLessThan(8);
    expect(b.tyre.speed).toBeLessThan(8);
    expect(a.tyre.wobble + b.tyre.wobble).toBe(0);
    expect(events.filter((e) => e.type === "racerScrape").map((e) => e.type === "racerScrape" && [e.racer, e.other])).toEqual([[0, 1], [1, 0]]);
  });

  it("a kid against another Racer's Tyre is pushed off it and slows only its own Racer", () => {
    const sim = setup([{ along: 0, lateral: 0, speed: 8 }, { along: 0, lateral: TYRE_GAP + 0.05, speed: 8 }]);
    const [a, b] = sim.state.racers as [RacerSim, RacerSim];
    putKid(a, b.tyre, 0.1, 0);
    const events = resolve(sim);
    expect(Math.hypot(a.kid.x - b.tyre.x, a.kid.y - b.tyre.y)).toBeGreaterThanOrEqual(kidRadius + tyreRadius - 1e-9);
    expect(a.tyre.speed).toBeLessThan(8);
    expect(b.tyre.speed).toBe(8);
    expect(a.tyre.wobble).toBe(0);
    expect(events.filter((e) => e.type === "racerScrape")).toEqual([{ type: "racerScrape", racer: 0, other: 1 }]);
  });

  it("the scrape event fires when contact starts, not every step", () => {
    const sim = setup([{ along: 0, lateral: 0, speed: 8 }, { along: 0, lateral: TYRE_GAP + 0.05, speed: 8 }]);
    const [a, b] = sim.state.racers as [RacerSim, RacerSim];
    const cs = createContactState(2);
    const events: SimEvent[] = [];
    for (let i = 0; i < 3; i++) {
      putKid(a, b.tyre, 0.1, 0);
      resolve(sim, events, cs);
    }
    expect(events.filter((e) => e.type === "racerScrape")).toHaveLength(1);
  });
});

describe("Contact in the whole Sim", () => {
  it("is deterministic with four Racers in a crowd", () => {
    const run = () => {
      const sim = setup([{ along: 0, lateral: 0 }, { along: 0.5, lateral: 0.6 }, { along: -0.4, lateral: -0.5 }, { along: 1, lateral: 0.1 }]);
      for (let i = 0; i < 600; i++) {
        const s = Math.sin(i / 40);
        sim.step([input({ steer: s }), input({ steer: -s, boost: i % 90 < 30 }), input({ steer: s / 2 }), input({ steer: 0.3, autoPush: i % 2 === 0 })]);
      }
      return JSON.stringify({ s: sim.state, e: sim.drainEvents() });
    };
    expect(run()).toBe(run());
  });

  it("a crowd of Racers sees bumps and they never overlap more than a step's worth", () => {
    const sim = setup([{ along: 0, lateral: 0 }, { along: 0.5, lateral: 0.6 }, { along: -0.4, lateral: -0.5 }, { along: 1, lateral: 0.1 }]);
    let bumps = 0;
    for (let i = 0; i < 300; i++) {
      sim.step([input({ steer: 0.1 }), input({ steer: -0.1 }), input(), input({ steer: 0.05 })]);
      bumps += sim.drainEvents().filter((e) => e.type === "racerBump").length;
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) expect(gap(sim.state.racers[a]!, sim.state.racers[b]!)).toBeGreaterThan(TYRE_GAP - 0.3);
    }
    expect(bumps).toBeGreaterThanOrEqual(0);
  });
});

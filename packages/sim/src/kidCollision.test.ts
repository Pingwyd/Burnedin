import { describe, expect, it } from "vitest";
import { createGreyboxTrack, mergeProfile, OBSTACLE_TEMPLATES, NEUTRAL_INPUT, Sim, SIM_CONSTANTS, SIM_RULES, sampleTrack, queryTrack, type SimEvent, type SimInput } from "./index";

const input = (over: Partial<SimInput> = {}): SimInput => ({ ...NEUTRAL_INPUT, autoPush: false, ...over });
const kidLimit = (sim: Sim): number => sim.track.halfWidth - SIM_CONSTANTS.kidRadius;
const kidLateral = (sim: Sim): number => queryTrack(sim.track, sim.player.kid.x, sim.player.kid.y).lateral;

/** A Rolling Tyre on the centreline at arc `s`, `lateral` m left of it, heading along the track. */
function onTrack(s: number, lateral: number, speed: number, withObstacles = false): Sim {
  const track = createGreyboxTrack();
  if (!withObstacles) track.obstacles.length = 0;
  const sim = new Sim({ countdown: 0, track, profile: mergeProfile({}) });
  const at = sampleTrack(track, s);
  const t = sim.player.tyre;
  t.x = at.x + at.tangent.y * lateral;
  t.y = at.y - at.tangent.x * lateral;
  t.heading = Math.atan2(at.tangent.y, at.tangent.x);
  t.speed = speed;
  sim.player.racer = "Rolling";
  sim.player.trackIndex = Math.round(s);
  sim.player.kid.x = t.x;
  sim.player.kid.y = t.y;
  return sim;
}

describe("kid spacing", () => {
  it("stands close beside the Tyre (about 0.7 m)", () => {
    expect(Math.hypot(SIM_CONSTANTS.kidBack, SIM_CONSTANTS.kidSide)).toBeLessThan(0.8);
  });
});

describe("kid collision", () => {
  it("the kid never ends a step outside the wall limit, even driving into walls", () => {
    for (const steer of [-1, 1]) {
      const sim = onTrack(20, 0, 9);
      for (let n = 0; n < 600; n++) {
        sim.step(input({ steer, autoPush: true }));
        expect(Math.abs(kidLateral(sim)), `steer ${steer} step ${n}`).toBeLessThanOrEqual(kidLimit(sim) + 1e-6);
      }
    }
  });

  it("slides in behind the Tyre against a wall on its side, and back beside it later", () => {
    const limit = kidLimit(onTrack(20, 0, 0));
    const tyreLateral = limit - 0.1; // Tyre hugging the left wall (kid is on the left)
    const sim = onTrack(20, tyreLateral, 6);
    for (let n = 0; n < 60; n++) sim.step(input());
    const k = sim.player.kid;
    const t = sim.player.tyre;
    const rel = { x: k.x - t.x, y: k.y - t.y };
    const fwd = { x: Math.cos(t.heading), y: Math.sin(t.heading) };
    const along = rel.x * fwd.x + rel.y * fwd.y;
    const side = rel.x * fwd.y - rel.y * fwd.x; // + is left of travel
    expect(along).toBeLessThan(-SIM_CONSTANTS.kidBack);
    expect(Math.abs(side)).toBeLessThan(SIM_CONSTANTS.kidSide / 2);
    // Move the Tyre to mid-road: the kid returns to the side spot.
    const at = sampleTrack(sim.track, sim.player.progress.s);
    t.x = at.x;
    t.y = at.y;
    t.heading = Math.atan2(at.tangent.y, at.tangent.x);
    for (let n = 0; n < 90; n++) sim.step(input());
    const rel2 = { x: sim.player.kid.x - t.x, y: sim.player.kid.y - t.y };
    const f2 = { x: Math.cos(t.heading), y: Math.sin(t.heading) };
    expect(rel2.x * f2.y - rel2.y * f2.x).toBeGreaterThan(SIM_CONSTANTS.kidSide * 0.8);
  });

  it("never overlaps a stone", () => {
    const base = createGreyboxTrack();
    const stoneIndex = base.obstacles.findIndex((o) => o.kind === "stone");
    const stone = base.obstacles[stoneIndex]!;
    // Drive the Tyre so the kid's path runs over the stone: put the Tyre a kid-side to the right of it.
    const sim = new Sim({ countdown: 0, track: createGreyboxTrack(), profile: mergeProfile({}) });
    const q = queryTrack(sim.track, stone.a.x, stone.a.y);
    const at = sampleTrack(sim.track, q.s - 8);
    const lateral = q.lateral - SIM_CONSTANTS.kidSide;
    const t = sim.player.tyre;
    t.x = at.x + at.tangent.y * lateral;
    t.y = at.y - at.tangent.x * lateral;
    t.heading = Math.atan2(at.tangent.y, at.tangent.x);
    t.speed = 7;
    sim.player.racer = "Rolling";
    sim.player.trackIndex = Math.round(q.s - 8);
    sim.player.kid.x = t.x;
    sim.player.kid.y = t.y;
    for (let n = 0; n < 240; n++) {
      sim.step(input({ autoPush: true }));
      for (const o of sim.track.obstacles) {
        if (!o.solid) continue;
        const dx = sim.player.kid.x - o.a.x;
        const dy = sim.player.kid.y - o.a.y;
        expect(Math.hypot(dx, dy), `step ${n} ${sim.player.racer} ${sim.player.kidScraping}`).toBeGreaterThanOrEqual(o.radius + SIM_CONSTANTS.kidRadius - 1e-6);
      }
    }
  });

  it("does not collide with potholes or bumps (stepped over)", () => {
    const sim = onTrack(20, 0, 0);
    const spot = { x: sim.player.kid.x, y: sim.player.kid.y };
    sim.track.obstacles.push({ kind: "pothole", a: spot, b: spot, ...OBSTACLE_TEMPLATES.pothole });
    sim.track.obstacles.push({ kind: "bump", a: spot, b: spot, ...OBSTACLE_TEMPLATES.bump });
    sim.player.obstacleStatus.push(0, 0);
    const before = { ...spot };
    const events: SimEvent[] = [];
    for (let n = 0; n < 5; n++) {
      sim.player.kid.x = before.x;
      sim.player.kid.y = before.y;
      sim.step(input());
      events.push(...sim.drainEvents());
    }
    expect(events.some((e) => e.type === "kidScrape")).toBe(false);
  });

  it("a wall scrape by the kid slows the Racer a little, with no Wobble, Collision or Lost Tyre", () => {
    // Tyre mid-road but the kid dragged to the wall: put the kid outside the limit.
    const sim = onTrack(20, 0, 8);
    const events: SimEvent[] = [];
    const k = sim.player.kid;
    const speeds: number[] = [];
    for (let n = 0; n < 30; n++) {
      // Hold the kid against the left wall each step (as if the Tyre was hugging it).
      const at = sampleTrack(sim.track, sim.player.progress.s);
      k.x = at.x + at.tangent.y * (sim.track.halfWidth + 4);
      k.y = at.y - at.tangent.x * (sim.track.halfWidth + 4);
      sim.step(input({ autoPush: true }));
      events.push(...sim.drainEvents());
      speeds.push(sim.player.tyre.speed);
    }
    expect(Math.abs(kidLateral(sim))).toBeLessThanOrEqual(kidLimit(sim) + 1e-6);
    expect(events.filter((e) => e.type === "kidScrape").length).toBeGreaterThanOrEqual(1);
    expect(events.some((e) => e.type === "collision" || e.type === "lostTyre")).toBe(false);
    expect(sim.player.racer).toBe("Rolling");
    expect(sim.player.tyre.wobble).toBe(0);
    expect(sim.player.stats.collisions).toBe(0);
    // Drag works: compare with the same run with no scraping.
    const free = onTrack(20, 0, 8);
    for (let n = 0; n < 30; n++) free.step(input({ autoPush: true }));
    expect(sim.player.tyre.speed).toBeLessThan(free.player.tyre.speed);
    expect(sim.player.tyre.speed).toBeGreaterThan(free.player.tyre.speed * 0.5);
    expect(SIM_RULES).toBeDefined();
  });

  it("kid contact starts one scrape event, not one per step", () => {
    const sim = onTrack(20, 0, 8);
    const events: SimEvent[] = [];
    for (let n = 0; n < 30; n++) {
      const at = sampleTrack(sim.track, sim.player.progress.s);
      sim.player.kid.x = at.x + at.tangent.y * (sim.track.halfWidth + 4);
      sim.player.kid.y = at.y - at.tangent.x * (sim.track.halfWidth + 4);
      sim.step(input());
      events.push(...sim.drainEvents());
    }
    expect(events.filter((e) => e.type === "kidScrape")).toHaveLength(1);
  });

  it("keeps the kid inside the walls in Lost Tyre and Recovering too", () => {
    const sim = onTrack(20, 3.5, 12);
    sim.player.tyre.wobble = 1;
    const sawStates = new Set<string>();
    for (let n = 0; n < 60 * 8; n++) {
      sim.step(input({ steer: 1 }));
      sawStates.add(sim.player.racer);
      expect(Math.abs(kidLateral(sim)), `step ${n} ${sim.player.racer}`).toBeLessThanOrEqual(kidLimit(sim) + 1e-6);
    }
    expect(sawStates.has("LostTyre")).toBe(true);
  });

  it("is deterministic", () => {
    const run = (): string => {
      const sim = onTrack(20, 0, 9, true);
      for (let n = 0; n < 900; n++) sim.step(input({ steer: Math.sin(n / 40), autoPush: true }));
      return JSON.stringify(sim.state);
    };
    expect(run()).toBe(run());
  });
});

describe("kid keeps up at speed", () => {
  const target = Math.hypot(SIM_CONSTANTS.kidBack, SIM_CONSTANTS.kidSide);
  const gap = (sim: Sim): number => Math.hypot(sim.player.kid.x - sim.player.tyre.x, sim.player.kid.y - sim.player.tyre.y);

  it("stays within the tolerance of its spot at top speed", () => {
    const sim = onTrack(20, 0, 9);
    for (let n = 0; n < 40; n++) {
      sim.player.tyre.speed = 9;
      sim.step(input());
    }
    expect(Math.abs(gap(sim) - target)).toBeLessThanOrEqual(SIM_RULES.kidFollowTolerance);
  });

  it("stays within the tolerance of its spot in Boost", () => {
    const sim = onTrack(20, 0, 12);
    for (let n = 0; n < 40; n++) {
      sim.player.tyre.speed = 12;
      sim.step(input());
    }
    expect(Math.abs(gap(sim) - target)).toBeLessThanOrEqual(SIM_RULES.kidFollowTolerance);
  });

  it("settles beside a stopped Tyre as before", () => {
    const sim = onTrack(20, 0, 0);
    for (let n = 0; n < 120; n++) sim.step(input());
    expect(gap(sim)).toBeCloseTo(target, 2);
  });
});

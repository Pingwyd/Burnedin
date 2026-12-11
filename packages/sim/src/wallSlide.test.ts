import { describe, expect, it } from "vitest";
import { createGreyboxTrack, mergeProfile, NEUTRAL_INPUT, Sim, SIM_CONSTANTS, SIM_RULES, sampleTrack, queryTrack, wrapAngle, type SimInput } from "./index";

const dt = SIM_CONSTANTS.dt;
const input = (over: Partial<SimInput> = {}): SimInput => ({ ...NEUTRAL_INPUT, autoPush: false, ...over });

/** A Rolling Tyre at the left road edge, heading `angle` rad into the wall; no obstacles. */
function atLeftWall(angle: number, speed: number): Sim {
  const track = { ...createGreyboxTrack(), obstacles: [] };
  const sim = new Sim({ countdown: 0, track, profile: mergeProfile({}) });
  const at = sampleTrack(track, 20);
  const limit = track.halfWidth - SIM_CONSTANTS.tyreRadius;
  const t = sim.state.tyre;
  t.x = at.x + at.tangent.y * (limit - 0.05);
  t.y = at.y - at.tangent.x * (limit - 0.05);
  t.heading = Math.atan2(at.tangent.y, at.tangent.x) - angle;
  t.speed = speed;
  sim.state.racer = "Rolling";
  return sim;
}

describe("wall slide", () => {
  it("eases the heading toward the wall tangent over several steps", () => {
    const sim = atLeftWall(0.6, 9);
    const maxTurn = SIM_RULES.wallSlideTurnRate * dt;
    // Wobble drift from the hit adds a little on top of the slide itself.
    const slack = 0.01;
    let steps = 0;
    let sliding = 0;
    for (let n = 0; n < 60; n++) {
      const before = sim.state.tyre.heading;
      sim.step(input());
      if (sim.state.wallSliding) {
        sliding++;
        expect(Math.abs(wrapAngle(sim.state.tyre.heading - before)), `step ${n}`).toBeLessThanOrEqual(maxTurn + slack);
      }
      steps++;
    }
    expect(steps).toBe(60);
    // 0.6 rad at the max rate takes more than a couple of steps.
    expect(sliding).toBeGreaterThan(3);
  });

  it("ends up travelling along the wall", () => {
    const sim = atLeftWall(0.6, 9);
    for (let n = 0; n < 120; n++) sim.step(input());
    const q = queryTrack(sim.track, sim.state.tyre.x, sim.state.tyre.y);
    const diff = wrapAngle(sim.state.tyre.heading - Math.atan2(q.tangent.y, q.tangent.x));
    expect(Math.abs(diff)).toBeLessThan(0.15);
    expect(sim.state.tyre.speed).toBeGreaterThan(1);
  });

  it("still costs speed, and the hit penalty is paid once per contact, not every step", () => {
    const sim = atLeftWall(0.6, 9);
    sim.step(input());
    expect(sim.state.tyre.speed).toBeLessThan(9 * (1 - SIM_RULES.wallScrub) + 1e-9);
    const collisions = sim.state.stats.collisions;
    for (let n = 0; n < 30; n++) sim.step(input());
    expect(sim.state.stats.collisions).toBe(collisions);
  });

  it("never tunnels through the wall and does not stick to it", () => {
    for (const angle of [0.1, 0.6, 1.2, 1.5]) {
      const sim = atLeftWall(angle, 9);
      const start = sim.state.progress.s;
      for (let n = 0; n < 180; n++) {
        sim.step(input({ autoPush: true }));
        expect(Math.abs(sim.state.progress.lateral), `angle ${angle}`).toBeLessThanOrEqual(sim.track.halfWidth);
      }
      expect(sim.state.progress.s, `angle ${angle}`).toBeGreaterThan(start + 5);
    }
  });

  it("clears the sliding flag once the Tyre leaves the wall", () => {
    const sim = atLeftWall(0.3, 9);
    for (let n = 0; n < 2; n++) sim.step(input());
    expect(sim.state.wallSliding).toBe(true);
    for (let n = 0; n < 60; n++) sim.step(input({ steer: 1 }));
    // Steering away from the wall (right) ends the contact.
    expect(sim.state.wallSliding).toBe(false);
  });
});

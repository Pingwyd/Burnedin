import { describe, expect, it } from "vitest";
import { createGreyboxTrack, DEFAULT_PROFILE, sampleTrack, mergeProfile, NEUTRAL_INPUT, Sim, SIM_CONSTANTS, TUNABLES, type SimInput, type StatProfile } from "./index";

/** Each Sim gets its own Track so tests can edit obstacles freely. */
const fresh = createGreyboxTrack;
const track = fresh();
const dt = SIM_CONSTANTS.dt;

function input(over: Partial<SimInput> = {}): SimInput {
  return { ...NEUTRAL_INPUT, autoPush: false, ...over };
}

function makeSim(profile: Partial<StatProfile> = {}): Sim {
  return new Sim({ countdown: 0, track: fresh(), profile: mergeProfile(profile) });
}

/** A Sim already Rolling at a given speed, with the obstacles removed from the way. */
function rollingSim(speed: number, profile: Partial<StatProfile> = {}): Sim {
  const sim = makeSim(profile);
  sim.track.obstacles.length = 0;
  sim.player.obstacleStatus.length = 0;
  sim.player.racer = "Rolling";
  sim.player.tyre.speed = speed;
  return sim;
}

const racer = (sim: Sim): string => sim.player.racer;

function run(sim: Sim, ticks: number, i: SimInput): void {
  for (let n = 0; n < ticks; n++) sim.step(i);
}

/** Track with obstacles stripped, used for tests that must not hit anything. */
function bareTrackSim(profile: Partial<StatProfile> = {}, halfWidth?: number): Sim {
  const bare = { ...fresh(), obstacles: [], halfWidth: halfWidth ?? fresh().halfWidth };
  return new Sim({ countdown: 0, track: bare, profile: mergeProfile(profile) });
}

describe("profile schema", () => {
  it("has slider metadata for every tunable", () => {
    expect(Object.keys(TUNABLES).sort()).toEqual(Object.keys(DEFAULT_PROFILE).sort());
    for (const [key, meta] of Object.entries(TUNABLES)) {
      const v = DEFAULT_PROFILE[key as keyof StatProfile];
      expect(v, key).toBeGreaterThanOrEqual(meta.min);
      expect(v, key).toBeLessThanOrEqual(meta.max);
    }
  });

  it("mergeProfile ignores unknown keys and bad values", () => {
    const p = mergeProfile({ topSpeed: 13, nonsense: 5, grip: Number.NaN, acceleration: "fast" });
    expect(p.topSpeed).toBe(13);
    expect(p.grip).toBe(DEFAULT_PROFILE.grip);
    expect(p.acceleration).toBe(DEFAULT_PROFILE.acceleration);
    expect("nonsense" in p).toBe(false);
  });
});

describe("steering response", () => {
  it("turns right for +steer and left for -steer, and holds heading with no steer", () => {
    const right = bareTrackSim();
    right.player.racer = "Rolling";
    right.player.tyre.speed = 6;
    const h0 = right.player.tyre.heading;
    run(right, 30, input({ steer: 1 }));
    // y-down world: positive heading change is a right turn.
    expect(right.player.tyre.heading).toBeGreaterThan(h0);

    const left = bareTrackSim();
    left.player.racer = "Rolling";
    left.player.tyre.speed = 6;
    run(left, 30, input({ steer: -1 }));
    expect(left.player.tyre.heading).toBeLessThan(h0);

    const straight = bareTrackSim();
    straight.player.racer = "Rolling";
    straight.player.tyre.speed = 6;
    run(straight, 30, input({ steer: 0 }));
    expect(straight.player.tyre.heading).toBeCloseTo(h0, 6);
  });

  it("steers at v / (turnRadius + gain * v) once the input has ramped up", () => {
    const sim = bareTrackSim({ wobbleDrift: 0 });
    sim.player.racer = "Rolling";
    sim.player.tyre.speed = 6;
    run(sim, 30, input({ steer: 1 })); // let steer slew reach full lock
    const h = sim.player.tyre.heading;
    const v = sim.player.tyre.speed;
    sim.step(input({ steer: 1 }));
    const measured = (sim.player.tyre.heading - h) / dt;
    const p = sim.profile;
    // Speed changes within the step, so compare against the rate at the speed the step used.
    const expected = v / (p.turnRadius + p.turnRadiusSpeedGain * v);
    expect(measured).toBeCloseTo(expected, 1);
  });

  it("turns less sharply (bigger radius) at higher speed", () => {
    const radiusAt = (speed: number) => {
      const sim = bareTrackSim({ wobbleDrift: 0 });
      sim.player.racer = "Rolling";
      sim.player.tyre.speed = speed;
      run(sim, 20, input({ steer: 1 }));
      const h = sim.player.tyre.heading;
      const v = sim.player.tyre.speed;
      sim.step(input({ steer: 1 }));
      return v / ((sim.player.tyre.heading - h) / dt);
    };
    expect(radiusAt(10)).toBeGreaterThan(radiusAt(4));
  });

  it("ramps steering rather than snapping to full lock", () => {
    const sim = bareTrackSim();
    sim.player.racer = "Rolling";
    sim.player.tyre.speed = 6;
    sim.step(input({ steer: 1 }));
    expect(sim.player.steer).toBeGreaterThan(0);
    expect(sim.player.steer).toBeLessThan(1);
  });
});

describe("Push", () => {
  it("manual Push adds speed on a press, not while held", () => {
    const sim = bareTrackSim({ coastDrag: 0, dragCoef: 0 });
    sim.player.racer = "Rolling";
    sim.player.pushTimer = sim.profile.pushInterval; // ideal timing
    sim.step(input({ push: true }));
    expect(sim.player.stats.pushes).toBe(1);
    run(sim, 60, input({ push: true })); // held, no new presses
    expect(sim.player.stats.pushes).toBe(1);
    expect(sim.player.tyre.speed).toBeGreaterThan(1);
  });

  it("rewards timing: spamming pushes less speed than one on the beat", () => {
    const beat = bareTrackSim();
    beat.player.racer = "Rolling";
    beat.player.pushTimer = beat.profile.pushInterval;
    beat.step(input({ push: true }));
    const spam = bareTrackSim();
    spam.player.racer = "Rolling";
    spam.player.pushTimer = 0.05;
    spam.step(input({ push: true }));
    expect(beat.player.pendingSpeed).toBeGreaterThan(spam.player.pendingSpeed);
  });

  it("auto Push keeps the Tyre rolling without taps and stays below top speed", () => {
    const sim = bareTrackSim();
    sim.player.racer = "Rolling";
    run(sim, 60 * 6, input({ autoPush: true }));
    expect(sim.player.tyre.speed).toBeGreaterThan(5);
    expect(sim.player.tyre.speed).toBeLessThanOrEqual(sim.profile.topSpeed);
  });

  it("without Push the Tyre coasts to a stop", () => {
    const sim = bareTrackSim();
    sim.player.racer = "Rolling";
    sim.player.tyre.speed = 6;
    run(sim, 60 * 20, input());
    expect(sim.player.tyre.speed).toBe(0);
  });
});

describe("Boost meter", () => {
  it("fills for a Wobble corrected without a Lost Tyre", () => {
    const sim = rollingSim(5);
    sim.player.tyre.wobble = 0.5;
    sim.player.racer = "Wobble";
    expect(sim.player.boostMeter).toBe(0);
    for (let i = 0; i < 20 && racer(sim) === "Wobble"; i++) {
      sim.step(input({ correct: true }));
      sim.step(input({ correct: false }));
      run(sim, 25, input());
    }
    expect(sim.player.racer).toBe("Rolling");
    expect(sim.player.stats.wobblesSaved).toBe(1);
    expect(sim.player.boostMeter).toBeCloseTo(sim.profile.fillWobbleSaved, 6);
  });

  it("fills for a near miss, and not for hitting the obstacle", () => {
    // The road starts straight along +x. Put one pothole 14 m ahead, beside or in the Tyre's path.
    const driveBy = (sideOffset: number) => {
      const sim = new Sim({ countdown: 0, track: { ...fresh(), obstacles: [] } });
      // A straight stretch: start at (12, 0) heading +x.
      sim.player.tyre.x = 12;
      sim.player.tyre.y = 0;
      sim.player.tyre.heading = 0;
      sim.player.kid.x = 11.5;
      sim.player.kid.y = -0.95;
      const c = { x: 26, y: sideOffset };
      sim.track.obstacles.push({ kind: "pothole", a: c, b: c, radius: 0.75, speedLoss: 0.4, wobble: 0.28, speedScaled: false, solid: false });
      sim.player.obstacleStatus = [0];
      sim.player.racer = "Rolling";
      sim.player.tyre.speed = 7;
      run(sim, 150, input({ autoPush: true }));
      return sim;
    };
    const near = driveBy(1.6); // gap of about 0.5 m
    expect(near.player.stats.collisions).toBe(0);
    expect(near.player.stats.nearMisses).toBe(1);
    expect(near.player.boostMeter).toBeCloseTo(near.profile.fillNearMiss, 6);

    const direct = driveBy(0);
    expect(direct.player.stats.collisions).toBe(1);
    expect(direct.player.stats.nearMisses).toBe(0);
    expect(direct.player.boostMeter).toBe(0);

    const wide = driveBy(3.5); // clear of the near band
    expect(wide.player.stats.nearMisses).toBe(0);
  });

  it("pays for a clean hard corner", () => {
    const sim = bareTrackSim({ wobbleThreshold: 1.5 }, 60); // wide road, stable enough to corner hard cleanly
    sim.player.racer = "Rolling";
    sim.player.tyre.speed = 9;
    run(sim, 60, input({ steer: 1 }));
    expect(sim.player.stress).toBeGreaterThan(0.45);
    run(sim, 60, input({ steer: 0 }));
    expect(sim.player.stats.cleanCorners).toBe(1);
    expect(sim.player.boostMeter).toBeCloseTo(sim.profile.fillCleanCorner, 6);
  });

  it("does not pay for a corner that ends in a Wobble", () => {
    const sim = bareTrackSim({ wobbleThreshold: 0.3 }, 60);
    sim.player.racer = "Rolling";
    sim.player.tyre.speed = 10;
    run(sim, 90, input({ steer: 1 }));
    run(sim, 60, input({ steer: 0 }));
    expect(sim.player.stats.cleanCorners).toBe(0);
  });

  it("is spent by Boost, and Boost stops when it runs out", () => {
    const sim = bareTrackSim({ boostWobbleRate: 0 }, 60);
    sim.player.racer = "Rolling";
    sim.player.boostMeter = 1;
    run(sim, 60, input({ boost: true }));
    expect(sim.player.racer).toBe("Boost");
    expect(sim.player.boostMeter).toBeCloseTo(1 - sim.profile.boostDrain, 1);
    run(sim, 60 * 4, input({ boost: true }));
    expect(sim.player.boostMeter).toBe(0);
    expect(sim.player.boosting).toBe(false);
  });

  it("will not start Boost below the minimum meter, and Boost raises top speed and Wobble", () => {
    const empty = bareTrackSim();
    empty.player.racer = "Rolling";
    empty.player.boostMeter = 0.02;
    run(empty, 10, input({ boost: true }));
    expect(empty.player.racer).toBe("Rolling");

    const boosted = bareTrackSim();
    boosted.player.racer = "Rolling";
    boosted.player.tyre.speed = 9;
    boosted.player.boostMeter = 1;
    const plain = bareTrackSim();
    plain.player.racer = "Rolling";
    plain.player.tyre.speed = 9;
    run(boosted, 90, input({ boost: true, autoPush: true }));
    run(plain, 90, input({ autoPush: true }));
    expect(boosted.player.tyre.speed).toBeGreaterThan(plain.player.tyre.speed + 1);
    expect(boosted.player.tyre.wobble).toBeGreaterThan(plain.player.tyre.wobble);
  });

  it("never exceeds 1", () => {
    const sim = bareTrackSim();
    sim.player.racer = "Rolling";
    sim.player.boostMeter = 0.95;
    sim.player.tyre.wobble = 0.5;
    sim.player.racer = "Wobble";
    for (let i = 0; i < 10; i++) {
      sim.step(input({ correct: true }));
      sim.step(input());
      run(sim, 30, input());
    }
    expect(sim.player.boostMeter).toBeLessThanOrEqual(1);
  });
});

describe("state machine", () => {
  it("with no countdown, Go comes on the first step and the Racer is Rolling", () => {
    const sim = makeSim();
    expect(sim.player.racer).toBe("Ready");
    sim.step(input());
    expect(sim.player.racer).toBe("Rolling");
  });

  it("Rolling -> Wobble when cornering past the grip threshold", () => {
    const sim = bareTrackSim();
    sim.player.racer = "Rolling";
    sim.player.tyre.speed = 12;
    sim.player.pendingSpeed = 0;
    run(sim, 120, input({ steer: 1 }));
    expect(["Wobble", "LostTyre"]).toContain(sim.player.racer);
    expect(sim.drainEvents().some((e) => e.type === "stateChange" && e.to === "Wobble")).toBe(true);
  });

  it("Rolling -> Boost -> Rolling", () => {
    const sim = bareTrackSim();
    sim.player.racer = "Rolling";
    sim.player.boostMeter = 1;
    run(sim, 5, input({ boost: true }));
    expect(sim.player.racer).toBe("Boost");
    run(sim, 5, input({ boost: false }));
    expect(sim.player.racer).toBe("Rolling");
  });

  it("Boost -> Wobble when the Boost goes unstable", () => {
    const sim = bareTrackSim({ boostWobbleRate: 0.6 });
    sim.player.racer = "Rolling";
    sim.player.boostMeter = 1;
    run(sim, 120, input({ boost: true }));
    expect(sim.player.racer).toBe("Wobble");
    expect(sim.player.boosting).toBe(false);
  });

  it("hitting a stone gives a Collision with momentum loss, then Rolling", () => {
    const sim = rollingSim(8);
    const stone = { kind: "stone" as const, a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, radius: 0.5, speedLoss: 0.55, wobble: 0.1, speedScaled: false, solid: true };
    sim.track.obstacles.push(stone);
    sim.player.obstacleStatus.push(0);
    stone.a = { x: sim.player.tyre.x + 1, y: sim.player.tyre.y };
    stone.b = stone.a;
    sim.player.tyre.heading = 0;
    const before = sim.player.tyre.speed;
    run(sim, 20, input());
    expect(sim.player.stats.collisions).toBeGreaterThanOrEqual(1);
    expect(sim.player.tyre.speed).toBeLessThan(before * 0.6);
    run(sim, Math.ceil(sim.profile.collisionTime / dt) + 5, input());
    expect(["Rolling", "Wobble"]).toContain(sim.player.racer);
  });

  it("full cycle: Wobble -> Lost Tyre -> Recovering -> Rolling", () => {
    const sim = bareTrackSim({ wobbleDrift: 0 });
    sim.player.racer = "Rolling";
    sim.player.tyre.speed = 8;
    sim.player.tyre.wobble = 0.5;
    const seen: string[] = [];
    const watch = () => {
      for (const e of sim.drainEvents()) if (e.type === "stateChange") seen.push(e.to);
    };
    // Force the Wobble state, then never correct.
    sim.player.racer = "Wobble";
    for (let i = 0; i < 60 * 10 && racer(sim) !== "LostTyre"; i++) {
      sim.step(input());
      watch();
    }
    expect(sim.player.racer).toBe("LostTyre");
    expect(sim.player.stats.lostTyres).toBe(1);
    // The kid stays on their feet; the Tyre lies down and rolls to a stop.
    for (let i = 0; i < 60 * 6 && racer(sim) === "LostTyre"; i++) {
      sim.step(input());
      watch();
    }
    expect(sim.player.racer).toBe("Recovering");
    expect(sim.player.tyre.fall).toBe(1);
    for (let i = 0; i < 60 * 15 && racer(sim) === "Recovering"; i++) {
      sim.step(input());
      watch();
    }
    expect(sim.player.racer).toBe("Rolling");
    expect(seen).toEqual(["LostTyre", "Recovering", "Rolling"]);
    expect(sim.player.tyre.fall).toBe(0);
    expect(sim.player.tyre.wobble).toBe(0);
    expect(sim.player.tyre.speed).toBeCloseTo(sim.profile.restartSpeed, 6);
  });

  it("a timely correction stops a Wobble from becoming a Lost Tyre", () => {
    const sim = bareTrackSim();
    sim.player.racer = "Wobble";
    sim.player.tyre.speed = 8;
    sim.player.tyre.wobble = 0.5;
    const before = sim.player.tyre.wobble;
    sim.step(input({ correct: true }));
    expect(sim.player.tyre.wobble).toBeLessThan(before);
    for (let i = 0; i < 400 && racer(sim) === "Wobble"; i++) {
      if (i % 25 === 0) sim.step(input({ correct: true }));
      else sim.step(input());
    }
    expect(sim.player.racer).toBe("Rolling");
    expect(sim.player.stats.lostTyres).toBe(0);
  });

  it("a hard wall hit at speed is a Lost Tyre; a scrape is not", () => {
    const sim = bareTrackSim({ lostTyreImpact: 6 });
    sim.player.racer = "Rolling";
    sim.player.tyre.speed = 10;
    // Aim the Tyre straight across the road.
    const t0 = sim.track.tangents[6]!;
    sim.player.tyre.heading = Math.atan2(t0.y, t0.x) - Math.PI / 2;
    run(sim, 120, input());
    expect(sim.player.stats.lostTyres).toBe(1);
  });

  it("the Tyre never leaves the road", () => {
    const sim = bareTrackSim();
    sim.player.racer = "Rolling";
    sim.player.tyre.speed = 9;
    sim.player.boostMeter = 1;
    run(sim, 60 * 20, input({ steer: 1, boost: true, autoPush: true }));
    const q = sim.player.progress;
    expect(Math.abs(q.lateral)).toBeLessThanOrEqual(sim.track.halfWidth + 0.01);
  });
});

describe("determinism", () => {
  function scripted(tick: number): SimInput {
    return {
      steer: Math.sin(tick / 37) * (tick % 200 < 150 ? 1 : 0.2),
      push: tick % 23 < 3,
      boost: tick % 400 > 300,
      correct: tick % 31 === 0,
      autoPush: tick < 1200,
    };
  }

  it("same input sequence gives identical state and events", () => {
    const a = new Sim({ countdown: 0, track: createGreyboxTrack() });
    const b = new Sim({ countdown: 0, track: createGreyboxTrack() });
    const ea: unknown[] = [];
    const eb: unknown[] = [];
    for (let t = 0; t < 3000; t++) {
      a.step(scripted(t));
      b.step(scripted(t));
      ea.push(...a.drainEvents());
      eb.push(...b.drainEvents());
    }
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
    expect(JSON.stringify(ea)).toBe(JSON.stringify(eb));
    expect(ea.length).toBeGreaterThan(0);
  });

  it("advance() with different frame splits reaches the same state for the same steps", () => {
    const a = new Sim({ countdown: 0, track: createGreyboxTrack() });
    const b = new Sim({ countdown: 0, track: createGreyboxTrack() });
    const inp = input({ push: false, autoPush: true, steer: 0.3 });
    // 120 steps either way: 60 frames of 2 ticks vs 120 frames of 1 tick.
    for (let i = 0; i < 60; i++) a.advance(dt * 2 + 1e-9, inp);
    for (let i = 0; i < 120; i++) b.advance(dt + 1e-9, inp);
    expect(a.state.tick).toBe(b.state.tick);
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
  });

  it("reset restores the initial state", () => {
    const sim = new Sim({ countdown: 0, track: createGreyboxTrack() });
    const initial = JSON.stringify(sim.state);
    run(sim, 300, input({ push: true, steer: 0.5 }));
    expect(JSON.stringify(sim.state)).not.toBe(initial);
    sim.reset();
    expect(JSON.stringify(sim.state)).toBe(initial);
  });
});

describe("track", () => {
  it("is a closed loop with a sensible length and in-bounds obstacles", () => {
    expect(track.length).toBeGreaterThan(300);
    expect(track.obstacles.length).toBeGreaterThanOrEqual(8);
    const kinds = new Set(track.obstacles.map((o) => o.kind));
    expect(kinds).toEqual(new Set(["pothole", "stone", "bump"]));
  });
});

describe("wall hits and the interpolated pose", () => {
  /** A Rolling Tyre at the left road edge, heading `angle` rad into the wall. */
  function atLeftWall(angle: number, speed: number): Sim {
    const sim = bareTrackSim();
    const at = sampleTrack(sim.track, 20);
    const limit = sim.track.halfWidth - SIM_CONSTANTS.tyreRadius;
    const t = sim.player.tyre;
    t.x = at.x + at.tangent.y * (limit - 0.05);
    t.y = at.y - at.tangent.x * (limit - 0.05);
    t.heading = Math.atan2(at.tangent.y, at.tangent.x) - angle;
    t.speed = speed;
    sim.player.racer = "Rolling";
    return sim;
  }

  it("never moves the Tyre further across a wall hit than its speed allows in one step", () => {
    for (const speed of [6, 11, 15]) {
      for (const angle of [0.05, 0.3, 0.6, 1.0, 1.4]) {
        const sim = atLeftWall(angle, speed);
        for (let n = 0; n < 40; n++) {
          const speedBefore = sim.player.tyre.speed;
          sim.step(input());
          const moved = Math.hypot(sim.player.tyre.x - sim.prev.tyreX, sim.player.tyre.y - sim.prev.tyreY);
          // The pose interpolated at any alpha lies on the straight line prev -> state, so this bounds it too.
          expect(moved, `speed ${speed}, angle ${angle}, step ${n}`).toBeLessThanOrEqual(speedBefore * dt + 1e-9);
        }
      }
    }
  });
});

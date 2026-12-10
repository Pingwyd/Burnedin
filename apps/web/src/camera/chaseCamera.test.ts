import { describe, expect, it } from "vitest";
import { createChaseCamera, snapChaseCamera, stepChaseCamera, type ChaseCameraOutput, type ChaseTarget } from "./chaseCamera";
import { DEFAULT_CAMERA_TUNING, type CameraTuning } from "./cameraTuning";

const TUNING: CameraTuning = { ...DEFAULT_CAMERA_TUNING };
const SPEED = 10;
const DURATION = 3;

function target(x: number, z: number, heading: number, speed = 0, boosting = false): ChaseTarget {
  return { x, z, heading, speed, boosting };
}

/** Substep (s) used to integrate the test target's path, so frame rate does not change the path. */
const PATH_STEP = 1 / 960;

/** A target that drives at SPEED along a heading given by headingAt(t), sampled at a frame rate. */
function run(fps: number, tuning: CameraTuning, headingAt: (t: number) => number, seconds = DURATION) {
  const frames = Math.round(seconds * fps);
  const cam = createChaseCamera();
  const out: ChaseCameraOutput = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 0, yaw: 0 };
  snapChaseCamera(cam, target(0, 0, headingAt(0), SPEED));
  const trace: ChaseCameraOutput[] = [];
  let x = 0;
  let z = 0;
  let t = 0;
  for (let i = 1; i <= frames; i++) {
    const frameEnd = i / fps;
    while (t < frameEnd - 1e-9) {
      const h = headingAt(t);
      x += Math.cos(h) * SPEED * PATH_STEP;
      z += Math.sin(h) * SPEED * PATH_STEP;
      t += PATH_STEP;
    }
    stepChaseCamera(cam, target(x, z, headingAt(frameEnd), SPEED), 1 / fps, tuning, out);
    trace.push({ ...out });
  }
  return trace;
}

describe("chase camera", () => {
  it("sits behind and above a steadily moving target with no lag", () => {
    const trace = run(60, TUNING, () => 0);
    const last = trace[trace.length - 1]!;
    expect(last.x).toBeCloseTo(SPEED * DURATION - TUNING.distance, 2);
    expect(last.y).toBeCloseTo(TUNING.height, 5);
    expect(last.z).toBeCloseTo(0, 5);
  });

  it("converges to a new heading without overshoot", () => {
    const turn = Math.PI / 2;
    const trace = run(60, TUNING, (t) => (t >= 0.5 ? turn : 0), 6);
    let prev = 0;
    for (const f of trace) {
      expect(f.yaw).toBeLessThanOrEqual(turn + 1e-9);
      expect(f.yaw).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = f.yaw;
    }
    expect(trace[trace.length - 1]!.yaw).toBeCloseTo(turn, 2);
  });

  it("gives the same result at 30 and 60 fps", () => {
    const turn = 1.2;
    // A ramp, not a step: a step sampled at two frame rates is two different inputs.
    const heading = (t: number) => Math.min(1, Math.max(0, (t - 1) / 0.5)) * turn;
    const at60 = run(60, TUNING, heading)[DURATION * 60 - 1]!;
    const at30 = run(30, TUNING, heading)[DURATION * 30 - 1]!;
    expect(at30.x).toBeCloseTo(at60.x, 3);
    expect(at30.z).toBeCloseTo(at60.z, 3);
    expect(at30.yaw).toBeCloseTo(at60.yaw, 3);
  });

  it("does not jump when the target heading changes sharply", () => {
    const turn = 0.6;
    const trace = run(60, TUNING, (t) => (t >= 1 ? turn : 0));
    let maxStep = 0;
    for (let i = 1; i < trace.length; i++) {
      const a = trace[i - 1]!;
      const b = trace[i]!;
      maxStep = Math.max(maxStep, Math.hypot(b.x - a.x, b.z - a.z));
    }
    // Normal motion is SPEED / 60 per frame; the swing may add a little, but never a jump.
    expect(maxStep).toBeLessThan(SPEED / 60 + 0.2);
    // The camera yaw takes the first frames slowly (critically damped: starts from rest).
    const start = trace[60]!;
    expect(start.yaw).toBeLessThan(turn * 0.05);
    expect(start.yaw).toBeGreaterThan(0);
  });

  it("absorbs a sudden shift in the target position (a wall push-back) smoothly", () => {
    const cam = createChaseCamera();
    const out: ChaseCameraOutput = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 0, yaw: 0 };
    snapChaseCamera(cam, target(0, 0, 0, SPEED));
    const dt = 1 / 60;
    let x = 0;
    for (let i = 0; i < 30; i++) {
      x += SPEED * dt;
      stepChaseCamera(cam, target(x, 0, 0, SPEED), dt, TUNING, out);
    }
    const before = out.z;
    // The Tyre is pushed half a metre sideways in one step.
    x += SPEED * dt;
    stepChaseCamera(cam, target(x, 0.5, 0, SPEED), dt, TUNING, out);
    expect(Math.abs(out.z - before)).toBeLessThan(0.1);
    let prevZ = out.z;
    for (let i = 0; i < 180; i++) {
      x += SPEED * dt;
      stepChaseCamera(cam, target(x, 0.5, 0, SPEED), dt, TUNING, out);
      expect(out.z).toBeGreaterThanOrEqual(prevZ - 1e-9);
      expect(out.z).toBeLessThanOrEqual(0.5 + 1e-9);
      prevZ = out.z;
    }
    expect(out.z).toBeCloseTo(0.5, 2);
  });

  it("turns the short way across the +/- pi seam", () => {
    const cam = createChaseCamera();
    const out: ChaseCameraOutput = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 0, yaw: 0 };
    snapChaseCamera(cam, target(0, 0, Math.PI - 0.1));
    stepChaseCamera(cam, target(0, 0, -Math.PI + 0.1), 1 / 60, TUNING, out);
    expect(Math.abs(out.yaw)).toBeGreaterThan(Math.PI - 0.2);
  });

  it("copes with a long stall without blowing up", () => {
    const cam = createChaseCamera();
    const out: ChaseCameraOutput = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 0, yaw: 0 };
    snapChaseCamera(cam, target(0, 0, 0));
    stepChaseCamera(cam, target(5, 5, 1), 5, TUNING, out);
    expect(Number.isFinite(out.x) && Number.isFinite(out.yaw)).toBe(true);
  });

  it("widens the view during Boost and eases back", () => {
    const cam = createChaseCamera();
    const out: ChaseCameraOutput = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 0, yaw: 0 };
    snapChaseCamera(cam, target(0, 0, 0));
    stepChaseCamera(cam, target(0, 0, 0), 1 / 60, TUNING, out);
    const base = out.fov;
    for (let i = 0; i < 120; i++) stepChaseCamera(cam, target(0, 0, 0, 0, true), 1 / 60, TUNING, out);
    expect(out.fov).toBeGreaterThan(base + TUNING.boostFov * 0.9);
    for (let i = 0; i < 240; i++) stepChaseCamera(cam, target(0, 0, 0, 0, false), 1 / 60, TUNING, out);
    expect(out.fov).toBeCloseTo(base, 1);
  });
});

import { describe, expect, it } from "vitest";
import { CAMERA_SHAKE } from "../config/contactFeedback";
import { createChaseCamera, snapChaseCamera, stepChaseCamera, type ChaseCameraOutput, type ChaseTarget } from "./chaseCamera";
import { addShake, createShake, stepShake, type ShakeOffset } from "./cameraShake";
import { DEFAULT_CAMERA_TUNING } from "./cameraTuning";

const DT = 1 / 60;

describe("camera shake", () => {
  it("does nothing without a bump", () => {
    const shake = createShake();
    const out: ShakeOffset = { side: 9, up: 9 };
    stepShake(shake, DT, out);
    expect(out).toEqual({ side: 0, up: 0 });
  });

  it("scales with strength, is capped, and decays to exactly zero", () => {
    const weak = createShake();
    const strong = createShake();
    addShake(weak, 0.3);
    addShake(strong, 1);
    expect(weak.amplitude).toBeLessThan(strong.amplitude);
    for (let i = 0; i < 20; i++) addShake(strong, 1);
    expect(strong.amplitude).toBe(CAMERA_SHAKE.maxAmplitude);

    const out: ShakeOffset = { side: 0, up: 0 };
    let peak = 0;
    for (let i = 0; i < 120; i++) {
      stepShake(strong, DT, out);
      peak = Math.max(peak, Math.abs(out.side));
      expect(Math.abs(out.side)).toBeLessThanOrEqual(CAMERA_SHAKE.maxAmplitude);
    }
    expect(peak).toBeGreaterThan(0);
    expect(out).toEqual({ side: 0, up: 0 });
  });
});

describe("chase camera with shake", () => {
  const target: ChaseTarget = { x: 0, z: 0, heading: 0, speed: 0, boosting: false };
  const fresh = (): ChaseCameraOutput => ({ x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 0, yaw: 0 });

  it("moves only the camera position, then returns to the unshaken spot, without disturbing the springs", () => {
    const calm = createChaseCamera();
    const shaken = createChaseCamera();
    snapChaseCamera(calm, target);
    snapChaseCamera(shaken, target);
    addShake(shaken.shake, 1);
    const a = fresh();
    const b = fresh();
    let moved = 0;
    for (let i = 0; i < 90; i++) {
      stepChaseCamera(calm, target, DT, DEFAULT_CAMERA_TUNING, a);
      stepChaseCamera(shaken, target, DT, DEFAULT_CAMERA_TUNING, b);
      expect(b.lookX).toBe(a.lookX);
      expect(b.lookZ).toBe(a.lookZ);
      moved = Math.max(moved, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
    }
    expect(moved).toBeGreaterThan(0.01);
    expect(b.x).toBe(a.x);
    expect(b.y).toBe(a.y);
    expect(b.z).toBe(a.z);
    expect(shaken.focusX).toBe(calm.focusX);
  });
});

import { clamp, wrapAngle } from "@burnedin/sim";
import { createShake, stepShake, type ShakeOffset, type ShakeState } from "./cameraShake";
import type { CameraTuning } from "./cameraTuning";

/**
 * Pure chase-camera math (no Three.js): follows a target on the ground plane (x, z) heading
 * `heading` (rad, 0 = +x). Frame-rate independent: every smoother uses the exact closed form of a
 * critically damped spring, so 30 and 60 fps give the same camera.
 *
 * Why it does not rubber-band:
 * - Position: the focus is carried along by the target's own movement, and the spring only works on
 *   the leftover error. A steady run has zero lag; a sudden shift (a wall push-back) decays smoothly.
 * - Heading: a critically damped spring from rest, so a sharp turn of the target is eased in and
 *   never overshoots.
 */
export interface ChaseTarget {
  x: number;
  z: number;
  /** Direction of travel in radians (0 = +x). */
  heading: number;
  /** Speed in m/s along `heading`; used to carry the focus without lag. */
  speed: number;
  boosting: boolean;
}

export interface ChaseCameraState {
  focusX: number;
  focusZ: number;
  /** Target position at the previous frame, to measure how far it really moved. */
  prevTargetX: number;
  prevTargetZ: number;
  /** Velocity (m/s) of the focus error spring. */
  errVx: number;
  errVz: number;
  yaw: number;
  yawVel: number;
  /** Boost blend 0..1. */
  boost: number;
  /** Bump shake. Applied to the output only, after every spring, so it never feeds back into them. */
  shake: ShakeState;
  shakeOffset: ShakeOffset;
}

export interface ChaseCameraOutput {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  /** Vertical field of view in degrees. */
  fov: number;
  yaw: number;
}

/**
 * The camera follows the target's real movement, but only up to `speed * dt` forwards and this
 * slack (m) backwards or sideways. Anything more is a teleport (a wall push-back) and is eased in
 * by the spring instead of being followed 1:1.
 */
const TELEPORT_SLACK = 0.05;

/** Longest frame (s) the camera simulates in one go; a stalled tab must not fling it. */
const MAX_FRAME_SECONDS = 0.1;

export function createChaseCamera(): ChaseCameraState {
  return { focusX: 0, focusZ: 0, prevTargetX: 0, prevTargetZ: 0, errVx: 0, errVz: 0, yaw: 0, yawVel: 0, boost: 0, shake: createShake(), shakeOffset: { side: 0, up: 0 } };
}

/** Put the camera exactly behind the target with no motion (start of a run, restart). */
export function snapChaseCamera(cam: ChaseCameraState, target: ChaseTarget): void {
  cam.focusX = target.x;
  cam.focusZ = target.z;
  cam.prevTargetX = target.x;
  cam.prevTargetZ = target.z;
  cam.errVx = 0;
  cam.errVz = 0;
  cam.yaw = target.heading;
  cam.yawVel = 0;
  cam.boost = target.boosting ? 1 : 0;
  cam.shake.amplitude = 0;
  cam.shake.time = 0;
}

/** Closed-form step of a critically damped spring pulling `err` (velocity `vel`) to zero: the new error. */
function dampedError(err: number, vel: number, omega: number, dt: number): number {
  const c = vel + omega * err;
  return (err + c * dt) * Math.exp(-omega * dt);
}

/** The matching new velocity. */
function dampedVelocity(err: number, vel: number, omega: number, dt: number): number {
  const c = vel + omega * err;
  return (vel - omega * c * dt) * Math.exp(-omega * dt);
}

export function stepChaseCamera(cam: ChaseCameraState, target: ChaseTarget, frameSeconds: number, tuning: CameraTuning, out: ChaseCameraOutput): void {
  const dt = Math.min(Math.max(frameSeconds, 0), MAX_FRAME_SECONDS);

  // Focus: carry it along with how far the target really moved (capped, so a teleport is not
  // followed 1:1), then ease out whatever error is left.
  const dx = target.x - cam.prevTargetX;
  const dz = target.z - cam.prevTargetZ;
  const fwdX = Math.cos(target.heading);
  const fwdZ = Math.sin(target.heading);
  const along = clamp(dx * fwdX + dz * fwdZ, -TELEPORT_SLACK, Math.abs(target.speed) * dt + TELEPORT_SLACK);
  const across = clamp(-dx * fwdZ + dz * fwdX, -TELEPORT_SLACK, TELEPORT_SLACK);
  const moveX = fwdX * along - fwdZ * across;
  const moveZ = fwdZ * along + fwdX * across;
  cam.prevTargetX = target.x;
  cam.prevTargetZ = target.z;
  const carriedX = cam.focusX + moveX;
  const carriedZ = cam.focusZ + moveZ;
  const ex = carriedX - target.x;
  const ez = carriedZ - target.z;
  const w = tuning.positionStiffness;
  const newEx = dampedError(ex, cam.errVx, w, dt);
  const newEz = dampedError(ez, cam.errVz, w, dt);
  cam.errVx = dampedVelocity(ex, cam.errVx, w, dt);
  cam.errVz = dampedVelocity(ez, cam.errVz, w, dt);
  cam.focusX = target.x + newEx;
  cam.focusZ = target.z + newEz;

  // Heading: spring on the shortest signed difference.
  const ey = wrapAngle(cam.yaw - target.heading);
  const wy = tuning.yawStiffness;
  const newEy = dampedError(ey, cam.yawVel, wy, dt);
  cam.yawVel = dampedVelocity(ey, cam.yawVel, wy, dt);
  cam.yaw = target.heading + newEy;

  // Boost effect blends in and out.
  cam.boost += ((target.boosting ? 1 : 0) - cam.boost) * (1 - Math.exp(-tuning.boostEase * dt));

  const yx = Math.cos(cam.yaw);
  const yz = Math.sin(cam.yaw);
  const back = tuning.distance + tuning.boostPullBack * cam.boost;
  // Shake: sideways along the camera's right vector (-yz, yx) and up; the aim point stays put.
  stepShake(cam.shake, dt, cam.shakeOffset);
  const { side, up } = cam.shakeOffset;
  out.x = cam.focusX - yx * back - yz * side;
  out.y = tuning.height + up;
  out.z = cam.focusZ - yz * back + yx * side;
  out.lookX = cam.focusX + yx * tuning.lookAhead;
  out.lookY = tuning.lookHeight;
  out.lookZ = cam.focusZ + yz * tuning.lookAhead;
  out.fov = tuning.fov + tuning.boostFov * cam.boost;
  out.yaw = cam.yaw;
}

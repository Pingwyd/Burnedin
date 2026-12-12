import { CAMERA_SHAKE } from "../config/contactFeedback";

const FULL_TURN = Math.PI * 2;

/** A short decaying shake. `amplitude` is the current size (m); `time` drives the oscillation. */
export interface ShakeState {
  amplitude: number;
  time: number;
}

export interface ShakeOffset {
  /** Metres to the camera's right. */
  side: number;
  /** Metres up. */
  up: number;
}

export function createShake(): ShakeState {
  return { amplitude: 0, time: 0 };
}

/** A bump of `strength` (0..1) adds to the shake, capped at `maxAmplitude`. */
export function addShake(shake: ShakeState, strength: number): void {
  shake.amplitude = Math.min(CAMERA_SHAKE.maxAmplitude, shake.amplitude + CAMERA_SHAKE.amplitude * strength);
}

/** Advance by `dt` and write the offset. Decays to exactly zero. Allocation-free. */
export function stepShake(shake: ShakeState, dt: number, out: ShakeOffset): void {
  if (shake.amplitude <= 0) {
    out.side = 0;
    out.up = 0;
    return;
  }
  shake.time += dt;
  shake.amplitude *= Math.exp(-dt / CAMERA_SHAKE.decayTime);
  if (shake.amplitude < CAMERA_SHAKE.cutoff * CAMERA_SHAKE.maxAmplitude) {
    shake.amplitude = 0;
    shake.time = 0;
    out.side = 0;
    out.up = 0;
    return;
  }
  out.side = shake.amplitude * Math.sin(FULL_TURN * CAMERA_SHAKE.frequencyX * shake.time);
  out.up = shake.amplitude * CAMERA_SHAKE.verticalShare * Math.sin(FULL_TURN * CAMERA_SHAKE.frequencyY * shake.time);
}

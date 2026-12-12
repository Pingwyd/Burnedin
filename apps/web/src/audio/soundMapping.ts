import type { RacerState } from "@burnedin/sim";
import { AUDIO, ROLLING_LOOP } from "../config/audio";
import type { LoopState } from "./soundCues";

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export interface RollingValues {
  /** Loop level 0..1; 0 when stopped. */
  gain: number;
  rumbleHz: number;
  noiseHz: number;
}

/** Rolling-loop level and pitch for a Tyre speed (m/s). Allocates only the small result; pass `out` to reuse one. */
export function rollingMapping(speed: number, out: RollingValues = { gain: 0, rumbleHz: 0, noiseHz: 0 }): RollingValues {
  const t = clamp01(speed / ROLLING_LOOP.speedForFull);
  out.gain = speed < ROLLING_LOOP.minSpeed ? 0 : lerp(ROLLING_LOOP.minGain, ROLLING_LOOP.maxGain, t);
  out.rumbleHz = lerp(ROLLING_LOOP.rumbleHzMin, ROLLING_LOOP.rumbleHzMax, t);
  out.noiseHz = lerp(ROLLING_LOOP.noiseHzMin, ROLLING_LOOP.noiseHzMax, t);
  return out;
}

/** Bump loudness share (0..1) and pitch factor from the closing speed: a harder bump is louder and lower. */
export function bumpMapping(impact: number): { gain: number; pitch: number } {
  const { impactForFull, minGainShare, pitchLight, pitchHard } = AUDIO.bump;
  const t = clamp01(impact / impactForFull);
  return { gain: lerp(minGainShare, 1, t), pitch: lerp(pitchLight, pitchHard, t) };
}

/** Master gain: the master volume (clamped 0..1), or 0 when muted. */
export function masterLevel(masterVolume: number, muted: boolean): number {
  return muted ? 0 : clamp01(masterVolume);
}

const SILENT: LoopState = { rolling: false, boosting: false };
const ROLLING: LoopState = { rolling: true, boosting: false };
const BOOSTING: LoopState = { rolling: true, boosting: true };

/** Which loops play in a Racer state. Returns shared constants; do not modify them. */
export function loopStateOf(state: RacerState): LoopState {
  switch (state) {
    case "Rolling":
    case "Wobble":
    case "Collision":
      return ROLLING;
    case "Boost":
      return BOOSTING;
    default:
      return SILENT;
  }
}

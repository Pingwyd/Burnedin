import { DEFAULT_PROFILE, mergeProfile, PROFILE_KEYS, type StatProfile } from "@burnedin/sim";
import { DEFAULT_FRAME_RATE, isFrameRateCap, type FrameRateCap } from "./config/frameRate";
import { CAMERA_TUNING_KEYS, DEFAULT_CAMERA_TUNING, mergeCameraTuning, type CameraTuning } from "./camera/cameraTuning";

export interface Settings {
  autoPush: boolean;
  frameRate: FrameRateCap;
  /** Fewer dust particles for budget phones. */
  lowEffects: boolean;
  /** Show the mini map overlay. */
  miniMap: boolean;
  profile: StatProfile;
  camera: CameraTuning;
}

const KEY = "burnedin.web.v1";
/** Saved tuning is dropped if the set of tunables changes, so stale values never linger. */
const SIGNATURE = [...PROFILE_KEYS, "|", ...CAMERA_TUNING_KEYS].join(",");

function defaults(): Settings {
  return { autoPush: true, frameRate: DEFAULT_FRAME_RATE, lowEffects: false, miniMap: true, profile: { ...DEFAULT_PROFILE }, camera: { ...DEFAULT_CAMERA_TUNING } };
}

function frameRateOf(value: unknown): FrameRateCap {
  return isFrameRateCap(value) ? value : DEFAULT_FRAME_RATE;
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const saved = JSON.parse(raw) as Partial<{ autoPush: boolean; frameRate: unknown; lowEffects: boolean; miniMap: unknown; profile: Record<string, unknown>; camera: Record<string, unknown>; sig: string }>;
    if (saved.sig !== SIGNATURE) return { ...defaults(), autoPush: saved.autoPush !== false, frameRate: frameRateOf(saved.frameRate), lowEffects: saved.lowEffects === true, miniMap: saved.miniMap !== false };
    return { autoPush: saved.autoPush !== false, frameRate: frameRateOf(saved.frameRate), lowEffects: saved.lowEffects === true, miniMap: saved.miniMap !== false, profile: mergeProfile(saved.profile), camera: mergeCameraTuning(saved.camera) };
  } catch {
    return defaults();
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ autoPush: s.autoPush, frameRate: s.frameRate, lowEffects: s.lowEffects, miniMap: s.miniMap, profile: s.profile, camera: s.camera, sig: SIGNATURE }));
  } catch {
    // Storage can be unavailable (private mode); settings just will not persist.
  }
}

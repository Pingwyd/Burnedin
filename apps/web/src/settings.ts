import { DEFAULT_PROFILE, mergeProfile, PROFILE_KEYS, type StatProfile } from "@burnedin/sim";
import { CAMERA_TUNING_KEYS, DEFAULT_CAMERA_TUNING, mergeCameraTuning, type CameraTuning } from "./camera/cameraTuning";

export interface Settings {
  autoPush: boolean;
  profile: StatProfile;
  camera: CameraTuning;
}

const KEY = "burnedin.web.v1";
/** Saved tuning is dropped if the set of tunables changes, so stale values never linger. */
const SIGNATURE = [...PROFILE_KEYS, "|", ...CAMERA_TUNING_KEYS].join(",");

function defaults(): Settings {
  return { autoPush: true, profile: { ...DEFAULT_PROFILE }, camera: { ...DEFAULT_CAMERA_TUNING } };
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const saved = JSON.parse(raw) as Partial<{ autoPush: boolean; profile: Record<string, unknown>; camera: Record<string, unknown>; sig: string }>;
    if (saved.sig !== SIGNATURE) return { ...defaults(), autoPush: saved.autoPush !== false };
    return { autoPush: saved.autoPush !== false, profile: mergeProfile(saved.profile), camera: mergeCameraTuning(saved.camera) };
  } catch {
    return defaults();
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ autoPush: s.autoPush, profile: s.profile, camera: s.camera, sig: SIGNATURE }));
  } catch {
    // Storage can be unavailable (private mode); settings just will not persist.
  }
}

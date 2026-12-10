import { DEFAULT_PROFILE, mergeProfile, PROFILE_KEYS, type StatProfile } from "@burnedin/sim";
import type { CameraMode } from "./view";

export interface Settings {
  camera: CameraMode;
  autoPush: boolean;
  profile: StatProfile;
}

const KEY = "burnedin.spike.v1";
/** Saved tuning is dropped if the set of tunables changes, so stale values never linger. */
const SIGNATURE = PROFILE_KEYS.join(",");

export function loadSettings(): Settings {
  const defaults: Settings = { camera: "threeQuarter", autoPush: true, profile: { ...DEFAULT_PROFILE } };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<{ camera: string; autoPush: boolean; profile: Record<string, unknown>; sig: string }>;
    return {
      camera: saved.camera === "chase" ? "chase" : "threeQuarter",
      autoPush: saved.autoPush !== false,
      profile: saved.sig === SIGNATURE ? mergeProfile(saved.profile) : defaults.profile,
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ camera: s.camera, autoPush: s.autoPush, profile: s.profile, sig: SIGNATURE }));
  } catch {
    // Storage can be unavailable (private mode); settings just will not persist.
  }
}

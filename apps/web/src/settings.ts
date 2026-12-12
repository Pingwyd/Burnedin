import { DEFAULT_PROFILE, mergeProfile, PROFILE_KEYS, type StatProfile } from "@burnedin/sim";
import { DEFAULT_AUDIO_SETTINGS } from "./config/audioSettings";
import { DEFAULT_FRAME_RATE, isFrameRateCap, type FrameRateCap } from "./config/frameRate";
import { DEFAULT_REDUCED_MOTION, type ReducedMotionPref } from "./config/accessibility";
import { reducedMotionOf } from "./accessibility/motionPreference";
import { CAMERA_TUNING_KEYS, DEFAULT_CAMERA_TUNING, mergeCameraTuning, type CameraTuning } from "./camera/cameraTuning";

export interface Settings {
  autoPush: boolean;
  frameRate: FrameRateCap;
  /** Fewer dust particles for budget phones. */
  lowEffects: boolean;
  /** Show the mini map overlay. */
  miniMap: boolean;
  /** Show the FPS / draw-call readout. Defaults to on in dev builds only. */
  showFps: boolean;
  reducedMotion: ReducedMotionPref;
  /** Overall volume, 0..1. */
  masterVolume: number;
  /** Sound-effect volume, 0..1. */
  sfxVolume: number;
  muted: boolean;
  profile: StatProfile;
  camera: CameraTuning;
}

const KEY = "burnedin.web.v1";
/** Saved tuning is dropped if the set of tunables changes, so stale values never linger. */
const SIGNATURE = [...PROFILE_KEYS, "|", ...CAMERA_TUNING_KEYS].join(",");

/** The player-facing settings only (everything except the dev tuning values). */
type Preferences = Omit<Settings, "profile" | "camera">;

function defaultPreferences(): Preferences {
  return { autoPush: true, frameRate: DEFAULT_FRAME_RATE, lowEffects: false, miniMap: true, showFps: import.meta.env.DEV, reducedMotion: DEFAULT_REDUCED_MOTION, ...DEFAULT_AUDIO_SETTINGS };
}

function defaults(): Settings {
  return { ...defaultPreferences(), profile: { ...DEFAULT_PROFILE }, camera: { ...DEFAULT_CAMERA_TUNING } };
}

function volumeOf(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

/** Reads each saved preference, falling back to its default, so saves from older versions still load. */
function preferencesOf(saved: Record<string, unknown>): Preferences {
  const d = defaultPreferences();
  return {
    autoPush: saved.autoPush !== false,
    frameRate: isFrameRateCap(saved.frameRate) ? saved.frameRate : d.frameRate,
    lowEffects: saved.lowEffects === true,
    miniMap: saved.miniMap !== false,
    showFps: typeof saved.showFps === "boolean" ? saved.showFps : d.showFps,
    reducedMotion: reducedMotionOf(saved.reducedMotion, d.reducedMotion),
    masterVolume: volumeOf(saved.masterVolume, d.masterVolume),
    sfxVolume: volumeOf(saved.sfxVolume, d.sfxVolume),
    muted: saved.muted === true,
  };
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const saved = JSON.parse(raw) as Record<string, unknown>;
    const preferences = preferencesOf(saved);
    if (saved.sig !== SIGNATURE) return { ...defaults(), ...preferences };
    return { ...preferences, profile: mergeProfile(saved.profile as Record<string, unknown>), camera: mergeCameraTuning(saved.camera as Record<string, unknown>) };
  } catch {
    return defaults();
  }
}

export function saveSettings(s: Settings): void {
  try {
    const { profile, camera, ...preferences } = s;
    localStorage.setItem(KEY, JSON.stringify({ ...preferences, profile, camera, sig: SIGNATURE }));
  } catch {
    // Storage can be unavailable (private mode); settings just will not persist.
  }
}

/** Chase camera settings. Every value is live-tunable from the dev tuning panel and listed in docs/tuning.md. */
export interface CameraTuning {
  /** Metres behind the Racer. */
  distance: number;
  /** Metres above the road. */
  height: number;
  /** Vertical field of view in degrees. */
  fov: number;
  /** Metres ahead of the Racer that the camera looks at. */
  lookAhead: number;
  /** Height (m) of the point the camera looks at. */
  lookHeight: number;
  /** Position stiffness (1/s): how fast a sudden shift of the Racer is absorbed. Higher = tighter. */
  positionStiffness: number;
  /** Heading stiffness (1/s): how fast the camera swings round behind a new heading. Higher = tighter. */
  yawStiffness: number;
  /** Extra field of view (degrees) at full Boost. */
  boostFov: number;
  /** Extra distance (m) at full Boost. */
  boostPullBack: number;
  /** How fast the Boost effect blends in and out (1/s). */
  boostEase: number;
}

export const DEFAULT_CAMERA_TUNING: CameraTuning = {
  distance: 5.5,
  height: 2.6,
  fov: 58,
  lookAhead: 4,
  lookHeight: 0.6,
  positionStiffness: 12,
  yawStiffness: 5,
  boostFov: 10,
  boostPullBack: 1.2,
  boostEase: 4,
};

export interface CameraTunableMeta {
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

/** Slider metadata for the dev tuning panel. Typed so no setting can be forgotten. */
export const CAMERA_TUNABLES: Record<keyof CameraTuning, CameraTunableMeta> = {
  distance: { label: "Distance behind", min: 3, max: 10, step: 0.1, unit: "m" },
  height: { label: "Height", min: 1, max: 6, step: 0.1, unit: "m" },
  fov: { label: "Field of view", min: 40, max: 90, step: 1, unit: "deg" },
  lookAhead: { label: "Look-ahead", min: 0, max: 10, step: 0.25, unit: "m" },
  lookHeight: { label: "Look-at height", min: 0, max: 2, step: 0.05, unit: "m" },
  positionStiffness: { label: "Position smoothing", min: 2, max: 30, step: 0.5, unit: "1/s" },
  yawStiffness: { label: "Turn smoothing", min: 1, max: 20, step: 0.5, unit: "1/s" },
  boostFov: { label: "Boost extra FOV", min: 0, max: 25, step: 1, unit: "deg" },
  boostPullBack: { label: "Boost pull-back", min: 0, max: 4, step: 0.1, unit: "m" },
  boostEase: { label: "Boost blend speed", min: 1, max: 12, step: 0.5, unit: "1/s" },
};

export const CAMERA_TUNING_KEYS = Object.keys(DEFAULT_CAMERA_TUNING) as (keyof CameraTuning)[];

/** Overlay saved values on the defaults, ignoring unknown keys and non-finite numbers. */
export function mergeCameraTuning(partial: Partial<Record<string, unknown>> | undefined): CameraTuning {
  const out: CameraTuning = { ...DEFAULT_CAMERA_TUNING };
  if (!partial) return out;
  for (const key of CAMERA_TUNING_KEYS) {
    const v = partial[key];
    if (typeof v === "number" && Number.isFinite(v)) out[key] = v;
  }
  return out;
}

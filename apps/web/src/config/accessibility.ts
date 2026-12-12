/** Reduced-motion setting. "system" follows the device's prefers-reduced-motion. See docs/tuning.md section 7c. */
export type ReducedMotionPref = "system" | "on" | "off";

export const DEFAULT_REDUCED_MOTION: ReducedMotionPref = "system";

export function isReducedMotionPref(value: unknown): value is ReducedMotionPref {
  return value === "system" || value === "on" || value === "off";
}

/** Class put on <html> while motion is reduced; style.css switches animations off under it. */
export const REDUCED_MOTION_CLASS = "reduce-motion";

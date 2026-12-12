import { isReducedMotionPref, REDUCED_MOTION_CLASS, type ReducedMotionPref } from "../config/accessibility";

/** The one rule: On and Off win; "system" follows the device. */
export function resolveReducedMotion(pref: ReducedMotionPref, systemPrefersReduced: boolean): boolean {
  return pref === "system" ? systemPrefersReduced : pref === "on";
}

export function reducedMotionOf(value: unknown, fallback: ReducedMotionPref): ReducedMotionPref {
  return isReducedMotionPref(value) ? value : fallback;
}

/**
 * Single place that decides "is motion reduced?". Game code reads `reduced`; CSS reads the class on <html>.
 * Nothing else may query `prefers-reduced-motion` directly.
 */
export class MotionPreference {
  private readonly media = window.matchMedia("(prefers-reduced-motion: reduce)");
  private pref: ReducedMotionPref;

  constructor(initial: ReducedMotionPref, private readonly root: HTMLElement = document.documentElement) {
    this.pref = initial;
    this.media.addEventListener("change", () => this.apply());
    this.apply();
  }

  get reduced(): boolean {
    return resolveReducedMotion(this.pref, this.media.matches);
  }

  set(pref: ReducedMotionPref): void {
    this.pref = pref;
    this.apply();
  }

  private apply(): void {
    this.root.classList.toggle(REDUCED_MOTION_CLASS, this.reduced);
  }
}

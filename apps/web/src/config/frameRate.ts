/** Player frame-rate setting. See docs/tuning.md section 7. */
export type FrameRateCap = "max" | "60" | "30";

export interface FrameRateOption {
  value: FrameRateCap;
  label: string;
  /** Frames per second to draw at most; 0 means every display refresh. */
  fps: number;
}

/** Options in toolbar order. Add an entry here to offer another cap. */
export const FRAME_RATE_OPTIONS: readonly FrameRateOption[] = [
  { value: "max", label: "Max", fps: 0 },
  { value: "60", label: "60", fps: 60 },
  { value: "30", label: "30", fps: 30 },
];

export const DEFAULT_FRAME_RATE: FrameRateCap = "max";

export const FRAME_RATE_LABEL = "FPS";

export const FRAME_PACING = {
  /** A callback this many ms early still counts as on time (display timestamps jitter). */
  earlyToleranceMs: 1.5,
  /** After a gap longer than this many cap intervals (a stall) the pacing phase restarts. */
  stallIntervals: 4,
  msPerSecond: 1000,
} as const;

export function isFrameRateCap(value: unknown): value is FrameRateCap {
  return FRAME_RATE_OPTIONS.some((o) => o.value === value);
}

export function minFrameMs(cap: FrameRateCap): number {
  const fps = FRAME_RATE_OPTIONS.find((o) => o.value === cap)?.fps ?? 0;
  return fps === 0 ? 0 : FRAME_PACING.msPerSecond / fps;
}

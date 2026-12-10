/** UI behaviour numbers. Sizes of touch controls live in style.css as variables. See docs/tuning.md section 7. */
export const UI_CONFIG = {
  /** Touch steer pad: fraction of the pad half-width that is a dead zone, and the fraction that gives full lock. */
  steerDeadZone: 0.08,
  steerTravel: 0.8,
  /** Feedback messages. */
  toastThrottleMs: 600,
  toastPushThrottleMs: 250,
  toastLifeMs: 1400,
  toastMax: 4,
  /** Push quality thresholds for the feedback text. */
  pushPerfect: 1.15,
  pushGood: 1,
  pushTooFast: 0.35,
  /** m/s to km/h. */
  kmhPerMetreSecond: 3.6,
  percent: 100,
  /** FPS readout: how often it repaints (ms) and how strongly each frame moves the average. */
  fpsRepaintMs: 500,
  fpsSmoothing: 0.1,
  /** Decimals shown on tuning sliders for fine and coarse steps. */
  fineStepLimit: 0.01,
  fineDecimals: 3,
  coarseDecimals: 2,
} as const;

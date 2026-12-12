import type { ReducedMotionPref } from "./accessibility";

/** Pause behaviour. See docs/tuning.md section 7c. */
export const PAUSE_CONFIG = {
  /** 0 = resume straight away. N (for example 3) = show an N-to-1 count first, with the game still frozen. */
  resumeCountSteps: 0,
  resumeStepMs: 700,
  /** Restart needs a second tap within this time, so it is not hit by accident. */
  restartConfirmMs: 3000,
} as const;

export const PAUSE_TEXT = {
  title: "PAUSED",
  resume: "RESUME",
  restart: "RESTART RACE",
  restartConfirm: "TAP AGAIN TO RESTART",
  settings: "SETTINGS",
  help: "HELP",
  /** Shown in the top-left banner. The Track has no name in the sim yet. */
  trackName: "COMPOUND RUN",
  lap: "LAP",
  pauseButtonLabel: "Pause",
  settingsButtonLabel: "Settings",
  fullscreenButtonLabel: "Fullscreen",
  tuningButtonLabel: "Tuning panel (T)",
  resumeCountLabel: "Resuming",
} as const;

export interface SegmentOption<T> {
  value: T;
  label: string;
}

/** Settings screen wording and choices. Each row's help line is one short sentence. */
export const SETTINGS_TEXT = {
  title: "SETTINGS",
  done: "BACK",
  sound: "Sound",
  controls: "Controls",
  display: "Display",
  accessibility: "Accessibility",
  soundOn: {
    label: "Sound",
    help: "All game sound. The M key also mutes.",
    options: onOff(),
  },
  masterVolume: { label: "Master volume", help: "Overall loudness." },
  sfxVolume: { label: "Effects volume", help: "Rolling, bumps, Boost and the race cues." },
  push: {
    label: "Push mode",
    help: "Auto pushes for you. Manual: you tap PUSH (W / ↑) to keep the Tyre rolling.",
    options: [
      { value: true, label: "Auto" },
      { value: false, label: "Manual" },
    ] as readonly SegmentOption<boolean>[],
  },
  frameRate: {
    label: "Frame rate",
    help: "30 saves battery. Max matches your screen.",
  },
  effects: {
    label: "Effects",
    help: "Low shows fewer dust puffs.",
    options: [
      { value: false, label: "Full" },
      { value: true, label: "Low" },
    ] as readonly SegmentOption<boolean>[],
  },
  miniMap: {
    label: "Mini map",
    help: "A small map of the Track in the corner.",
    options: onOff(),
  },
  showFps: {
    label: "FPS meter",
    help: "Shows frames per second and draw calls.",
    options: onOff(),
  },
  reducedMotion: {
    label: "Reduced motion",
    help: "Calmer camera, no shake, blinking or pop effects. Follow device uses your phone setting.",
    options: [
      { value: "system", label: "Follow device" },
      { value: "on", label: "On" },
      { value: "off", label: "Off" },
    ] as readonly SegmentOption<ReducedMotionPref>[],
  },
} as const;

function onOff(): readonly SegmentOption<boolean>[] {
  return [
    { value: true, label: "On" },
    { value: false, label: "Off" },
  ];
}


/** Circuit Race presentation: texts, timings, gate look. Colours of DOM parts live in style.css. See docs/tuning.md section 7. */
export const RACE_TEXT = {
  lap: (current: number, total: number): string => `LAP ${current}/${total}`,
  lapTimeLabel: "Lap",
  bestLabel: "Best",
  noTime: "--:--.--",
  checkpoint: "Checkpoint",
  nextLap: (lap: number): string => `Lap ${lap}!`,
  finalLap: "Final lap!",
  /** Place read-out "2/4", with a small arrow when it just changed. */
  place: (place: number, total: number): string => `${place}/${total}`,
  placeUp: "▲",
  placeDown: "▼",
  stillRacing: "Racing…",
  missedGate: "Missed checkpoint: go back",
  go: "GO!",
  getReady: "Get ready",
  finishTitle: "Finished!",
  totalLabel: "Total time",
  bestLapLabel: "Best lap",
  raceAgain: "Race again",
  raceAgainHint: "or press R",
} as const;

export const RACE_UI = {
  /** Delay before the finish screen opens, so the crossing is seen first. */
  finishScreenDelayMs: 900,
  /** Time format: seconds and hundredths. */
  secondsPerMinute: 60,
  hundredthsPerSecond: 100,
  /** Missed-checkpoint toast is shown at most once per this many ms. */
  missedGateThrottleMs: 4000,
  /** How long the place read-out stays highlighted after it changes. */
  placeHighlightMs: 1200,
  /** How long "GO!" stays on screen after the race starts. */
  goFlashMs: 800,
} as const;

/** Checkpoint gates and the start/finish line in the world. Metres and hex colours. */
export const GATE_LOOK = {
  /** Posts stand this far inside the wall face (edge of the road). */
  postInset: 0.25,
  postWidth: 0.3,
  checkpointHeight: 2.6,
  beamHeight: 0.45,
  beamThickness: 0.3,
  checkpointColor: 0xffc83d,
  checkpointBeamColor: 0xffd96b,
  /** A thin line across the road under every gate. */
  groundLineWidth: 0.5,
  groundLineLift: 0.012,
  groundLineColor: 0xffc83d,
  /** Start/finish: taller, with a chequered beam and chequered road strip. */
  startHeight: 3.4,
  startColorA: 0xf4f4f0,
  startColorB: 0x1c1c1f,
  startCells: 12,
  startPostColor: 0xf4f4f0,
  /** Chequered ground strip: rows along the road. */
  startRows: 2,
} as const;

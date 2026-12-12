/**
 * The one typed stat-profile schema. Every handling number the simulation uses
 * lives here, never hard-coded per object. A profile is plain data, so it can be
 * attached to a Tyre or to a Character (decisions.md #17): the sim only ever sees
 * "the Racer's profile".
 */
export interface StatProfile {
  // Speed
  /** Max rate (m/s²) at which Push impulses are turned into speed. */
  acceleration: number;
  /** Soft top speed (m/s) without Boost. Pushes fade out as speed approaches it. */
  topSpeed: number;
  /** Rolling resistance (m/s²), constant part. */
  coastDrag: number;
  /** Rolling resistance, proportional part (1/s). */
  dragCoef: number;

  // Push
  /** Speed (m/s) added by one perfectly timed Push. */
  pushStrength: number;
  /** Ideal time (s) between Pushes. Auto-Push fires at this interval. */
  pushInterval: number;
  /** Auto-Push strength relative to a good manual Push (manual skill pays off). */
  autoPushEfficiency: number;

  // Steering
  /** Turn radius (m) at standstill: the steering curve's base. */
  turnRadius: number;
  /** Extra turn radius (m) per m/s of speed: sharp turns need anticipation. */
  turnRadiusSpeedGain: number;
  /** How fast steering input ramps to full lock (units/s). */
  steerSlew: number;

  // Grip / Wobble
  /** Lateral acceleration (m/s²) the Tyre can take before the Wobble threshold applies. */
  grip: number;
  /** Fraction of grip (0..1.5) above which cornering starts building Wobble. */
  wobbleThreshold: number;
  /** Wobble gained per second per unit of stress over the threshold. */
  wobbleBuild: number;
  /** Wobble level (0..1) at which the Racer enters the Wobble state. */
  wobbleEnterLevel: number;
  /** Wobble level below which a corrected Wobble ends. */
  wobbleExitLevel: number;
  /** Wobble gained per second while in the Wobble state if uncorrected. */
  wobbleSelfExcite: number;
  /** Natural Wobble decay per second when calm (scaled by stability). */
  wobbleDecay: number;
  /** Sideways steering disturbance (rad/s) at Wobble 1. */
  wobbleDrift: number;
  /** Wobble recovery responsiveness (0..1.5). Scales decay and correction. */
  stability: number;
  /** Wobble removed by one correction tap (scaled by stability). */
  correctStrength: number;
  /** Seconds between correction taps. */
  correctCooldown: number;

  // Collision
  /** Scales every hazard's speed loss (1 = as authored). */
  collisionPenalty: number;
  /** Seconds of Collision state (brief momentum loss, doc: 0.3-0.8 s). */
  collisionTime: number;
  /** Impact speed (m/s) that ends in a Lost Tyre instead of a Collision. */
  lostTyreImpact: number;
  /** Speed fraction lost per second while the kid scrapes a wall or stone (a drag, never a hit). */
  kidScrapeDrag: number;

  // Boost + Boost meter
  /** Top speed multiplier while boosting. */
  boostSpeedMult: number;
  /** Extra acceleration (m/s²) while boosting. */
  boostAccel: number;
  /** Wobble gained per second while boosting (calm decay is paused during Boost). */
  boostWobbleRate: number;
  /** Boost meter drained per second while boosting (meter is 0..1). */
  boostDrain: number;
  /** Meter needed to start a Boost. */
  boostMinMeter: number;
  /** Meter gained for a clean corner. */
  fillCleanCorner: number;
  /** Meter gained for a near miss. */
  fillNearMiss: number;
  /** Meter gained for a Wobble corrected without a Lost Tyre. */
  fillWobbleSaved: number;

  // Lost Tyre / Recovering
  /** Speed (m/s) the kid runs while fetching the Tyre. */
  recoverRunSpeed: number;
  /** Speed (m/s) the Tyre has when it is set rolling again. */
  restartSpeed: number;
}

export const DEFAULT_PROFILE: StatProfile = {
  acceleration: 9,
  topSpeed: 11,
  coastDrag: 0.6,
  dragCoef: 0.02,

  pushStrength: 2.4,
  pushInterval: 0.4,
  autoPushEfficiency: 0.85,

  turnRadius: 4,
  turnRadiusSpeedGain: 0.35,
  steerSlew: 6,

  grip: 14,
  wobbleThreshold: 0.85,
  wobbleBuild: 1.2,
  wobbleEnterLevel: 0.35,
  wobbleExitLevel: 0.12,
  wobbleSelfExcite: 0.3,
  wobbleDecay: 0.3,
  wobbleDrift: 0.8,
  stability: 0.6,
  correctStrength: 0.4,
  correctCooldown: 0.35,

  collisionPenalty: 1,
  collisionTime: 0.5,
  lostTyreImpact: 11,
  kidScrapeDrag: 0.3,

  boostSpeedMult: 1.4,
  boostAccel: 8,
  boostWobbleRate: 0.08,
  boostDrain: 0.35,
  boostMinMeter: 0.1,
  fillCleanCorner: 0.18,
  fillNearMiss: 0.12,
  fillWobbleSaved: 0.25,

  recoverRunSpeed: 7.5,
  restartSpeed: 2,
};

export type TunableGroup = "Speed" | "Push" | "Steering" | "Grip & Wobble" | "Collision" | "Boost" | "Recovery";

export interface TunableMeta {
  label: string;
  group: TunableGroup;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

/** Slider metadata for the developer tuning panel. Typed so no tunable can be forgotten. */
export const TUNABLES: Record<keyof StatProfile, TunableMeta> = {
  acceleration: { label: "Acceleration", group: "Speed", min: 2, max: 25, step: 0.5, unit: "m/s²" },
  topSpeed: { label: "Top speed", group: "Speed", min: 5, max: 20, step: 0.25, unit: "m/s" },
  coastDrag: { label: "Coast drag", group: "Speed", min: 0, max: 3, step: 0.05, unit: "m/s²" },
  dragCoef: { label: "Speed drag", group: "Speed", min: 0, max: 0.1, step: 0.005, unit: "1/s" },

  pushStrength: { label: "Push strength", group: "Push", min: 0.5, max: 6, step: 0.1, unit: "m/s" },
  pushInterval: { label: "Push interval", group: "Push", min: 0.15, max: 1.2, step: 0.01, unit: "s" },
  autoPushEfficiency: { label: "Auto-Push efficiency", group: "Push", min: 0.3, max: 1.2, step: 0.01 },

  turnRadius: { label: "Turn radius (base)", group: "Steering", min: 1, max: 12, step: 0.1, unit: "m" },
  turnRadiusSpeedGain: { label: "Turn radius per speed", group: "Steering", min: 0, max: 1.2, step: 0.01, unit: "m per m/s" },
  steerSlew: { label: "Steering response", group: "Steering", min: 1, max: 20, step: 0.5, unit: "/s" },

  grip: { label: "Grip", group: "Grip & Wobble", min: 4, max: 40, step: 0.5, unit: "m/s²" },
  wobbleThreshold: { label: "Wobble threshold", group: "Grip & Wobble", min: 0.3, max: 1.5, step: 0.01, unit: "× grip" },
  wobbleBuild: { label: "Wobble build rate", group: "Grip & Wobble", min: 0.1, max: 4, step: 0.05 },
  wobbleEnterLevel: { label: "Wobble state level", group: "Grip & Wobble", min: 0.1, max: 0.9, step: 0.01 },
  wobbleExitLevel: { label: "Wobble recovered level", group: "Grip & Wobble", min: 0.02, max: 0.5, step: 0.01 },
  wobbleSelfExcite: { label: "Uncorrected Wobble growth", group: "Grip & Wobble", min: 0, max: 1.5, step: 0.02, unit: "/s" },
  wobbleDecay: { label: "Wobble calm decay", group: "Grip & Wobble", min: 0, max: 1.5, step: 0.02, unit: "/s" },
  wobbleDrift: { label: "Wobble steering drift", group: "Grip & Wobble", min: 0, max: 3, step: 0.05, unit: "rad/s" },
  stability: { label: "Stability", group: "Grip & Wobble", min: 0, max: 1.5, step: 0.01 },
  correctStrength: { label: "Correction strength", group: "Grip & Wobble", min: 0.05, max: 1, step: 0.01 },
  correctCooldown: { label: "Correction cooldown", group: "Grip & Wobble", min: 0.05, max: 1.5, step: 0.01, unit: "s" },

  collisionPenalty: { label: "Collision penalty", group: "Collision", min: 0, max: 2, step: 0.05, unit: "× speed loss" },
  collisionTime: { label: "Collision recovery", group: "Collision", min: 0.1, max: 1.5, step: 0.05, unit: "s" },
  lostTyreImpact: { label: "Lost Tyre impact speed", group: "Collision", min: 4, max: 25, step: 0.25, unit: "m/s" },
  kidScrapeDrag: { label: "Kid scrape drag", group: "Collision", min: 0, max: 1.5, step: 0.05, unit: "/s" },

  boostSpeedMult: { label: "Boost top speed", group: "Boost", min: 1, max: 2, step: 0.01, unit: "× top" },
  boostAccel: { label: "Boost acceleration", group: "Boost", min: 1, max: 30, step: 0.5, unit: "m/s²" },
  boostWobbleRate: { label: "Boost Wobble risk", group: "Boost", min: 0, max: 0.6, step: 0.01, unit: "/s" },
  boostDrain: { label: "Boost meter drain", group: "Boost", min: 0.05, max: 1.5, step: 0.01, unit: "/s" },
  boostMinMeter: { label: "Boost minimum meter", group: "Boost", min: 0, max: 0.5, step: 0.01 },
  fillCleanCorner: { label: "Meter: clean corner", group: "Boost", min: 0, max: 0.6, step: 0.01 },
  fillNearMiss: { label: "Meter: near miss", group: "Boost", min: 0, max: 0.6, step: 0.01 },
  fillWobbleSaved: { label: "Meter: Wobble corrected", group: "Boost", min: 0, max: 0.8, step: 0.01 },

  recoverRunSpeed: { label: "Recovering run speed", group: "Recovery", min: 2, max: 14, step: 0.25, unit: "m/s" },
  restartSpeed: { label: "Restart speed", group: "Recovery", min: 0, max: 8, step: 0.25, unit: "m/s" },
};

/** Fixed rules of the world, not stats: same for every Racer. */
export const SIM_CONSTANTS = {
  /** Fixed simulation step (s). */
  dt: 1 / 60,
  /** Max sim steps per advance() call, to avoid a spiral of death after a tab stall. */
  maxStepsPerAdvance: 8,
  /** Longest frame (s) advance() accepts; longer frames are clamped. */
  maxFrameSeconds: 0.25,
  tyreRadius: 0.38,
  /** The kid runs beside the Tyre: this far behind it and this far to its left (about 0.7 m, a short guiding Stick). */
  kidBack: 0.55,
  kidSide: 0.45,
  /** Where the kid stands, directly behind the Tyre, when the side spot would be inside a wall. */
  kidBehindBack: 0.9,
  /** The kid's collision radius (m) against walls and solid obstacles. */
  kidRadius: 0.3,
  /** Visual tilt (rad) at Wobble 1. */
  maxTilt: 0.62,
} as const;

export const PROFILE_KEYS = Object.keys(DEFAULT_PROFILE) as (keyof StatProfile)[];

/** Overlay a partial profile on the defaults, ignoring unknown keys and non-finite values. */
export function mergeProfile(partial: Partial<Record<string, unknown>> | undefined, base: StatProfile = DEFAULT_PROFILE): StatProfile {
  const out: StatProfile = { ...base };
  if (!partial) return out;
  for (const key of PROFILE_KEYS) {
    const v = partial[key];
    if (typeof v === "number" && Number.isFinite(v)) out[key] = v;
  }
  return out;
}

/**
 * World rules that are not per-Racer stats: obstacle awareness, corner rewards,
 * Lost Tyre and Recovering timings, wall response. Tune here; see docs/tuning.md.
 */
export const SIM_RULES = {
  /** Gap (m) between Tyre edge and obstacle edge that counts as a near miss. */
  nearMissMargin: 1,
  /** Minimum speed (m/s) for a near miss to count. */
  nearMissMinSpeed: 5,
  /** Gap (m) beyond which a hit or awarded obstacle is armed again. */
  rearmGap: 3,
  /** Cornering stress (fraction of grip) at which a corner counts as hard, and where it ends. */
  cornerStartStress: 0.3,
  cornerEndStress: 0.2,
  cornerMinSpeed: 4,
  /** Seconds of hard cornering needed for a clean corner to pay out. */
  cleanCornerMinTime: 0.7,
  /** Wall impact (m/s into the wall) below this is a scrape, above it a Collision. */
  wallHitMinImpact: 2,
  /** Fraction of speed lost scraping a wall. */
  wallScrub: 0.15,
  /** While sliding along a wall the heading turns toward the wall tangent at most this fast (rad/s). */
  wallSlideTurnRate: 2.5,
  /** Speed fraction lost per second while sliding along a wall (after the first-contact scrub). */
  wallSlideScrub: 0.4,
  /** Wall Collision: speed loss fraction, and Wobble gained per m/s of impact (capped at wallWobbleMax). */
  wallSpeedLoss: 0.35,
  wallWobblePerImpact: 0.07,
  wallWobbleMax: 0.5,
  /** Wall hit hard enough for a Lost Tyre: speed loss and Wobble added. */
  wallMajorSpeedLoss: 0.5,
  wallMajorWobble: 0.4,
  /** Wobble added the moment a Boost starts. */
  boostStartWobble: 0.05,
  /** Lost Tyre: seconds to lie down, Tyre slowdown (m/s²), kid slowdown (m/s²), minimum and maximum time before Recovering. */
  lostFallTime: 0.45,
  lostTyreDrag: 3.5,
  kidBrake: 10,
  lostPause: 0.8,
  lostMaxTime: 2.5,
  /** Recovering: distance (m) at which the kid grabs the Tyre, and seconds to stand it up. */
  pickupDistance: 0.9,
  pickupTime: 0.5,
  /** How quickly the kid catches up with the Tyre (1/s). */
  kidFollow: 14,
  /** How far (m) the kid may be from its spot at steady speed; the kid carries the Tyre's speed so it keeps up. Used by tests. */
  kidFollowTolerance: 0.15,
  /** Start position as arc length (m) along the track. */
  startArc: 14,
  /**
   * Push strength multiplier earned by each timing band (see pushWindows):
   * spam = tapping far too fast, early, good, perfect = right on the interval, late = waited too long.
   */
  pushQuality: { spam: 0.35, early: 0.7, good: 1, perfect: 1.15, late: 0.8 },
  /**
   * Push timing bands as a fraction of the Push interval (time since the last
   * Push / interval), in rising order: below spamBelow is spam, up to earlyBelow
   * early, up to goodBelow good, up to perfectUpTo perfect, up to goodUpTo good
   * again, beyond that late.
   */
  pushWindows: { spamBelow: 0.5, earlyBelow: 0.8, goodBelow: 0.9, perfectUpTo: 1.1, goodUpTo: 1.4 },

  /** Calm Wobble decay is wobbleDecay x (wobbleDecayBase + stability) per second. */
  wobbleDecayBase: 0.4,
  /** One correction tap removes correctStrength x (correctionBase + stability) Wobble. */
  correctionBase: 0.5,
  /** Wobble level above which a correction tap counts as effective (the "correct" event's flag). */
  effectiveCorrectionMin: 0.05,
  /** Wobble oscillation speed (rad/s) at Wobble 0, and extra rad/s per unit of Wobble. */
  wobblePhaseBaseRate: 5,
  wobblePhaseRatePerWobble: 9,
  /** The sideways drift swings at this fraction of the visual wobble phase (slower than the tilt). */
  wobbleDriftPhaseFactor: 0.5,
  /** Above the speed cap the Tyre sheds speed at overspeedDragRate x the excess, plus overspeedDragConstant (m/s²). */
  overspeedDragRate: 2,
  overspeedDragConstant: 0.5,
  /** A Boost cannot start from a meter at or below this, even if boostMinMeter is 0. */
  boostMeterEpsilon: 1e-6,
  /** Cap on the fraction of speed one hit can remove, after the Racer's collisionPenalty. */
  maxHitSpeedLoss: 0.95,
  /** Lost Tyre: the fallen Tyre veers this fast (rad/s) toward its falling side. */
  fallenTyreTurnRate: 0.25,
  /** Lost Tyre ends (after lostPause) once the Tyre has slowed below this speed (m/s). */
  settledSpeed: 0.3,
  /** Lean angle (rad) of a Tyre lying on the ground. */
  lyingTilt: Math.PI / 2,
  /** A fallen Tyre pushed back onto the road keeps this fraction of its speed. */
  offRoadSpeedKeep: 0.6,
  /** The running kid stops this far (m) inside pickupDistance so it never overshoots the Tyre. */
  pickupOvershoot: 0.01,
} as const;

/** Circuit Race rules: Laps, how far progress may jump and still count, and the finish coast. */
export const RACE_RULES = {
  /** Laps to complete before the race is Finished (Circuit Race default, design doc 4.2). */
  lapCount: 2,
  /**
   * Largest forward move along the track (m) in one step that can pass a Checkpoint or the
   * line. A bigger jump is a shortcut or a teleport and passes nothing. Well above the
   * distance covered in one step at top speed with Boost.
   */
  maxProgressStep: 3,
  /** Seconds of 3-2-1 before Go. Racers cannot move and no timer runs until Go. Whole seconds read best; 0 starts at once. */
  countdownSeconds: 3,
  /** Finished: the Tyre slows at this rate (m/s²) until it stops. */
  finishedDrag: 4,
  /** Racers in a Circuit Race: the player plus 3 AI (decisions #28). */
  maxRacers: 4,
  /**
   * Default start grid, used by a Track that defines none. Slot i is for Racer i:
   * `back` metres behind the start line along the track, `lateral` metres left of
   * the centreline (negative = right). Slot 0 (the player) is on the line.
   */
  startGrid: [
    { back: 0, lateral: 0 },
    { back: 2.5, lateral: 1.8 },
    { back: 2.5, lateral: -1.8 },
    { back: 5, lateral: 0 },
  ],
} as const;

/** Per-kind obstacle numbers. Added to every Obstacle of that kind when a Track is built. */
export type ObstacleKind = "pothole" | "stone" | "bump";

export interface ObstacleTemplate {
  /** Collision radius (m); the obstacle is a capsule grown by this. */
  radius: number;
  /** Fraction of speed lost on contact (before the Racer's collisionPenalty). */
  speedLoss: number;
  /** Wobble added on contact. */
  wobble: number;
  /** If true, speedLoss and wobble scale with (speed / topSpeed)². */
  speedScaled: boolean;
  /** Solid obstacles can cause a Lost Tyre at high impact speed. */
  solid: boolean;
}

export const OBSTACLE_TEMPLATES: Record<ObstacleKind, ObstacleTemplate> = {
  pothole: { radius: 0.75, speedLoss: 0.4, wobble: 0.28, speedScaled: false, solid: false },
  stone: { radius: 0.5, speedLoss: 0.55, wobble: 0.45, speedScaled: false, solid: true },
  bump: { radius: 0.3, speedLoss: 0.2, wobble: 0.55, speedScaled: true, solid: false },
};

/** How a Track is built from its control points and how it is searched. */
export const TRACK_RULES = {
  /** Spline samples per metre of control-point distance while building, and the minimum per span. */
  splineStepsPerMetre: 2,
  splineMinSteps: 8,
  /** Spacing (m) of the resampled centreline points. */
  pointSpacing: 1,
  /** queryTrack searches this many centreline points either side of the hint index. */
  querySearchWindow: 24,
  /** If the windowed best match is farther than this many road half-widths, search the whole loop. */
  queryFallbackHalfWidths: 3,
  /** A speed bump spans the road: its half-length is this many road half-widths. */
  bumpHalfLengthInHalfWidths: 1,
} as const;

/**
 * Racer-vs-Racer contact (decisions #29). Tyre vs Tyre is a bump (speed shared along the contact line, a
 * Wobble nudge for a side hit); kid contact is a scrape (push apart and a slight drag).
 * Never a Lost Tyre, a Collision state or Boost meter loss by itself. See docs/tuning.md.
 */
export const CONTACT_RULES = {
  /** Closing speed (m/s) along the contact line below which Tyres only get pushed apart: no speed exchange, Wobble or event. */
  bumpMinImpact: 0.5,
  /** Share of the closing speed moved from the faster Tyre to the slower one per bump (0 = none, 0.5 = both end at the same speed). */
  bumpSpeedShare: 0.2,
  /** Seconds after a bump before the same two Racers can exchange speed or add Wobble again (they are still pushed apart). */
  bumpCooldown: 0.3,
  /** A contact is a rear hit for a Racer when the contact line is within this cosine of its heading (|cos| at or above it); otherwise a side hit. */
  rearAlignment: 0.7,
  /** Side hit: Wobble added per m/s of impact to the Racer that was hit, and the most one bump adds. A rear hit adds none. */
  sideWobblePerImpact: 0.05,
  sideWobbleMax: 0.25,
  /** Kid scrape against another kid or Tyre: speed fraction lost per second. */
  scrapeDrag: 0.5,
} as const;

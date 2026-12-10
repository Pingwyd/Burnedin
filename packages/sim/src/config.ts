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
  /** The kid runs beside the Tyre: this far behind it and this far to its left. */
  kidBack: 0.5,
  kidSide: 0.95,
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
  /** Fraction of the approach angle kept after a wall hit (lower = straighter slide). */
  wallSlideKeep: 0.35,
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
  /** Steer magnitude that starts the run from Ready. */
  readySteerStart: 0.1,
  /** How quickly the kid catches up with the Tyre (1/s). */
  kidFollow: 14,
  /** Start position as arc length (m) along the track. */
  startArc: 14,
  /** Push timing: time since last Push as a fraction of the interval, with the quality it earns. */
  pushQuality: { spam: 0.35, early: 0.7, good: 1, perfect: 1.15, late: 0.8 },
  pushWindows: { spamBelow: 0.5, earlyBelow: 0.8, goodBelow: 0.9, perfectUpTo: 1.1, goodUpTo: 1.4 },
} as const;

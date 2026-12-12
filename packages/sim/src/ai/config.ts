/** AI Racer skill levels (decisions #30). */
export type AiSkill = "easy" | "medium" | "tough";

/** How one skill level drives. Plain data: add a level by adding an entry. */
export interface AiPreset {
  /** Look-ahead point distance (m) at standstill, and extra metres per m/s of speed. */
  lookAheadBase: number;
  lookAheadPerSpeed: number;
  /** Fraction of grip the AI plans to use in corners (0..1). Below the Wobble threshold = no Wobble from cornering. */
  caution: number;
  /** Seconds between seeing a Wobble and tapping Correct. */
  reactionDelay: number;
  /** Sideways wandering (m, largest offset from the line) and seconds between new offsets. */
  wander: number;
  wanderInterval: number;
  /** 0..1: how readily it spends the Boost meter (1 = boosts as soon as the meter allows). */
  boostEagerness: number;
  /** Fraction (0..1) of the Racer's top speed the AI aims for. */
  speedFraction: number;
}

export const AI_PRESETS: Record<AiSkill, AiPreset> = {
  easy: { lookAheadBase: 3, lookAheadPerSpeed: 0.3, caution: 0.45, reactionDelay: 0.7, wander: 1.4, wanderInterval: 1.0, boostEagerness: 0.2, speedFraction: 0.62 },
  medium: { lookAheadBase: 4, lookAheadPerSpeed: 0.4, caution: 0.6, reactionDelay: 0.4, wander: 0.7, wanderInterval: 1.2, boostEagerness: 0.6, speedFraction: 0.8 },
  tough: { lookAheadBase: 5, lookAheadPerSpeed: 0.45, caution: 0.75, reactionDelay: 0.2, wander: 0.2, wanderInterval: 1.5, boostEagerness: 1, speedFraction: 1 },
};

/** The roster order of the three AI Racers (decisions #28, #30, #32): Chuka, Zara, Amara. */
export const AI_FIELD: readonly AiSkill[] = ["easy", "medium", "tough"];

/** AI numbers that are the same at every skill level. See docs/tuning.md. */
export const AI_RULES = {
  /** Curvature is measured over this many centreline points either side. */
  curvatureWindow: 3,
  /** Corner-speed check: spacing (m) of the samples and how far ahead (m) they reach. */
  speedSampleStep: 4,
  speedHorizon: 60,
  /** Slowing the AI can count on when it stops pushing (m/s²); about the Tyre's own coast drag. */
  brakeDecel: 0.8,
  /** Curvature (1/m) below which the track counts as flat when sizing a corner speed, avoiding a divide by zero. */
  minCurvature: 0.001,
  /** A speed bump ahead: aim for this fraction of top speed when crossing it. */
  bumpSpeedFraction: 0.6,
  /** Obstacles this far ahead (m) are steered around; and the gap (m) left beyond the Tyre and obstacle edges (allows for the kid). */
  obstacleLookAhead: 40,
  obstacleClearance: 0.9,
  /** Distance (m) behind the Tyre at which a passed obstacle stops mattering. */
  obstaclePassed: 1,
  /** Keep the target line this far (m) inside the wall. */
  wallMargin: 0.6,
  /** How fast the target line moves sideways (m/s) to dodge, and to wander. */
  lineRate: 3,
  wanderRate: 1,
  /** Boost only if the next `boostStraightLength` metres bend less than `straightCurvature` (1/m); stop above `boostWobbleStop`; never start above `boostWobbleStart`. */
  boostStraightLength: 40,
  straightCurvature: 0.02,
  boostWobbleStart: 0.1,
  boostWobbleStop: 0.25,
  /** Lowest meter at which a fully eager (1.0) AI starts a Boost; less eager ones wait for more. */
  boostEagerMinMeter: 0.4,
  /** Meter below which a Boost in progress is let go (it would stop by itself). */
  boostHoldMinMeter: 0.02,
  /** Wobble level the AI notices and reacts to. */
  wobbleNotice: 0.2,
  /** Catch-up (decisions #31): easing starts when the AI is this many metres ahead of the player, reaches full ease `catchUpRamp` metres later. */
  catchUpDistance: 30,
  catchUpRamp: 30,
  /** Speed limit multiplier at full ease. Never above 1: an AI never speeds up to catch up. */
  catchUpMinSpeedFactor: 0.88,
} as const;

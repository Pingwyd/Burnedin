/** AI Racer skill levels (decisions #30). */
export type AiSkill = "easy" | "medium" | "tough";

/** How one skill level drives. Plain data: add a level by adding an entry. */
export interface AiPreset {
  /** Look-ahead point distance (m) at standstill, and extra metres per m/s of speed. */
  lookAheadBase: number;
  lookAheadPerSpeed: number;
  /** Fraction of grip the AI plans to use in corners (0..1). Below the Wobble threshold = no Wobble from cornering. */
  caution: number;
  /** Seconds between seeing a Wobble and tapping Correct: drawn from this range once per Wobble. */
  reactionDelayMin: number;
  reactionDelayMax: number;
  /** Chance (0..1) that a Correct tap it meant to make is missed; it tries again after the Correct cooldown. */
  correctMissChance: number;
  /** Sideways wandering (m, largest offset from the line) and seconds between new offsets. */
  wander: number;
  wanderInterval: number;
  /** 0..1: how readily it spends the Boost meter (1 = boosts as soon as the meter allows). */
  boostEagerness: number;
  /** Fraction (0..1) of the Racer's top speed the AI aims for. */
  speedFraction: number;
  /** Taps Push by hand, as a player can (true), or leaves auto Push on (false). Hand-timed Push is a little stronger than auto. */
  manualPush: boolean;
  /** Manual Push timing: each tap comes after `pushInterval x (1 + a number in +-pushTimingJitter)`. The perfect window is +-0.1, so bigger jitter means weaker taps. */
  pushTimingJitter: number;
  /** Per bend, chance (0..1) that it goes in too hot: it plans to use `riskCaution` of grip instead of `caution`. */
  riskChance: number;
  /** Share of grip (above the Wobble threshold, so Wobble builds) it plans to use in a bend it goes in hot. */
  riskCaution: number;
  /** Per bend, chance (0..1) that it holds Boost into the bend instead of letting go on the straight. */
  boostIntoCornerChance: number;
  /** Gap (m) it leaves beyond the Tyre and obstacle edges when steering around an obstacle (allows for the kid). Smaller = a tighter line, and more near misses. */
  obstacleClearance: number;
  /** Fraction of top speed it aims for when crossing a speed bump (a bump adds Wobble in proportion to speed squared, so faster is riskier). */
  bumpSpeedFraction: number;
  /** Per bend, braking is drawn from this range as a multiple of the usual braking: above 1 it brakes later than the Tyre can slow down. */
  brakeScaleMin: number;
  brakeScaleMax: number;
  /** How far ahead (m) it looks for slower Racers to pass. */
  passLookAhead: number;
  /** Sideways gap (m, centre to centre) it leaves when passing. A tighter gap passes more boldly but scrapes more. Needs at least about 1.15 (Tyre, kid and margin). */
  passGap: number;
  /** Multiplier on how fast it moves sideways to pass (1 = the same rate as dodging an obstacle): higher passes more decisively. */
  passRate: number;
}

export const AI_PRESETS: Record<AiSkill, AiPreset> = {
  easy: {
    lookAheadBase: 3, lookAheadPerSpeed: 0.3, caution: 0.45, reactionDelayMin: 0.5, reactionDelayMax: 1.1, correctMissChance: 0.5,
    wander: 1.4, wanderInterval: 1.0, boostEagerness: 0.2, speedFraction: 0.66, manualPush: false, pushTimingJitter: 0,
    riskChance: 0.55, riskCaution: 1.3, boostIntoCornerChance: 1, obstacleClearance: 0.9, bumpSpeedFraction: 0.5, brakeScaleMin: 0.7, brakeScaleMax: 1.6,
    passLookAhead: 6, passGap: 1.7, passRate: 1,
  },
  medium: {
    lookAheadBase: 4, lookAheadPerSpeed: 0.4, caution: 0.6, reactionDelayMin: 0.25, reactionDelayMax: 1.0, correctMissChance: 0.5,
    wander: 0.7, wanderInterval: 1.2, boostEagerness: 0.6, speedFraction: 0.82, manualPush: true, pushTimingJitter: 0.2,
    riskChance: 0.5, riskCaution: 1.3, boostIntoCornerChance: 0.8, obstacleClearance: 0.6, bumpSpeedFraction: 0.8, brakeScaleMin: 0.8, brakeScaleMax: 1.8,
    passLookAhead: 8, passGap: 1.5, passRate: 1.4,
  },
  tough: {
    lookAheadBase: 4, lookAheadPerSpeed: 0.35, caution: 0.8, reactionDelayMin: 0.15, reactionDelayMax: 0.85, correctMissChance: 0.5,
    wander: 0.2, wanderInterval: 1.5, boostEagerness: 1, speedFraction: 1, manualPush: true, pushTimingJitter: 0.18,
    riskChance: 0.4, riskCaution: 1.3, boostIntoCornerChance: 0.7, obstacleClearance: 0.3, bumpSpeedFraction: 0.85, brakeScaleMin: 0.9, brakeScaleMax: 2.0,
    passLookAhead: 10, passGap: 1.3, passRate: 2,
  },
};

/** The roster order of the three AI Racers (decisions #28, #30, #32): Chuka, Zara, Amara. */
export const AI_FIELD: readonly AiSkill[] = ["easy", "medium", "tough"];

/** AI numbers that are the same at every skill level. See docs/tuning.md. */
export const AI_RULES = {
  /** A bend is a stretch of track with curvature (1/m) above this; two bends closer than `cornerMergeGap` (m) count as one. */
  cornerCurvature: 0.05,
  cornerMergeGap: 15,
  /** Curvature is measured over this many centreline points either side. */
  curvatureWindow: 3,
  /** Corner-speed check: spacing (m) of the samples and how far ahead (m) they reach. */
  speedSampleStep: 4,
  speedHorizon: 60,
  /** Slowing the AI can count on when it stops pushing (m/s²); about the Tyre's own coast drag. */
  brakeDecel: 0.8,
  /** Curvature (1/m) below which the track counts as flat when sizing a corner speed, avoiding a divide by zero. */
  minCurvature: 0.001,
  /** Obstacles this far ahead (m) are steered around. */
  obstacleLookAhead: 40,
  /** Dodging: cost of each metre a line would sink into an obstacle's clearance, against 1 per metre moved off the wander offset. */
  dodgeHitWeight: 10,
  /** Distance (m) behind the Tyre at which a passed obstacle stops mattering. */
  obstaclePassed: 1,
  /** Keep the target line this far (m) inside the wall. */
  wallMargin: 0.6,
  /** How fast the target line moves sideways (m/s) to dodge, and to wander. */
  lineRate: 3,
  wanderRate: 1,
  /** Boost only if the next `boostStraightLength` metres bend less than `straightCurvature` (1/m) and hold no speed bump; stop above `boostWobbleStop`; never start above `boostWobbleStart`. */
  boostStraightLength: 40,
  straightCurvature: 0.05,
  boostWobbleStart: 0.1,
  boostWobbleStop: 0.25,
  /** Lowest meter at which a fully eager (1.0) AI starts a Boost; less eager ones wait for more. */
  boostEagerMinMeter: 0.4,
  /** No Boost start or hold with a stone this close ahead (m), unless it is Boosting into a bend on purpose. */
  boostStoneLookAhead: 30,
  /** Boosting into a bend: start once the bend's sharpest point is within this fraction of the distance the meter would carry the Boost, and only with at least this much meter. */
  boostCarryFraction: 1,
  boostCornerMinMeter: 0.3,
  /** Meter below which a Boost in progress is let go (it would stop by itself). */
  boostHoldMinMeter: 0.02,
  /** Wobble level the AI notices and reacts to. */
  wobbleNotice: 0.2,
  /** Catch-up (decisions #31): easing starts when the AI is this many metres ahead of the player, reaches full ease `catchUpRamp` metres later. */
  catchUpDistance: 30,
  catchUpRamp: 30,
  /** Speed limit multiplier at full ease. Never above 1: an AI never speeds up to catch up. */
  catchUpMinSpeedFactor: 0.88,
  /** Other Racers: one this far behind (m) still counts as in the way, so the AI holds its line until it is clear of it. */
  passBehind: 2,
  /** A Racer ahead that is not slower than the AI by this much (m/s) and is more than `passBehind` ahead is pulling away: not in the way yet. */
  passSpeedMargin: 0,
  /** Stuck behind a Racer (its lane is still on the AI's line) closer than this (m): ease to its speed plus `followSpeedMargin` (m/s) instead of ramming it. */
  followDistance: 3.5,
  followSpeedMargin: 0.3,
  /** Once the AI is this far (m) to one side of a Racer in its way, it passes on that side and does not switch. */
  passCommitOffset: 0.4,
  /** The AI's line counts as blocked when it is within this fraction of the passing gap from the Racer ahead. */
  blockedFraction: 0.8,
} as const;

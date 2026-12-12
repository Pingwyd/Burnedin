import { SIM_CONSTANTS, type StatProfile } from "../config";
import { approach, clamp, createRng, nextSigned, wrapAngle, type Rng } from "../math";
import { sampleTrack as sampleTrackPoint } from "../track";
import type { RacePhase, RacerSim, SimInput } from "../types";
import type { Track } from "../track";
import { AI_PRESETS, AI_RULES, type AiPreset, type AiSkill } from "./config";
import { aiTrackInfo, arcAhead, curvatureAt, TYRE_RADIUS, type AiTrackInfo } from "./trackInfo";

const { dt } = SIM_CONSTANTS;
const R = AI_RULES;

/** What the AI may look at for one Racer: its own state and profile, the track, and how far ahead of the player it is. */
export interface AiView {
  track: Track;
  profile: StatProfile;
  racer: RacerSim;
  phase: RacePhase;
  /** Metres this Racer is ahead of the player along the race (negative = behind); null when there is no player to ease off for. */
  leadOverPlayer: number | null;
}

/** What the AI remembers between steps. Plain data; the seeded `rng` is its only source of chance. */
export interface AiState {
  readonly preset: AiPreset;
  readonly info: AiTrackInfo;
  rng: Rng;
  /** Sideways offset (m) the AI is currently steering its line to, after dodging obstacles. */
  line: number;
  /** Wander offset (m) now, the one it is easing toward, and seconds until it picks another. */
  wander: number;
  wanderTarget: number;
  wanderTimer: number;
  /** Seconds a Wobble has been noticed, and seconds since the last correction tap. */
  wobbleSeen: number;
  sinceCorrect: number;
  /** Holding Boost now. */
  boosting: boolean;
  /** Speed (m/s) the AI aimed for on the last step: for tests and debugging. */
  speedLimit: number;
}

export function createAiState(track: Track, skill: AiSkill, seed: number): AiState {
  const preset = AI_PRESETS[skill];
  const rng = createRng(seed);
  return {
    preset,
    info: aiTrackInfo(track),
    rng,
    line: 0,
    wander: 0,
    wanderTarget: nextSigned(rng) * preset.wander,
    wanderTimer: preset.wanderInterval,
    wobbleSeen: 0,
    sinceCorrect: Infinity,
    boosting: false,
    speedLimit: 0,
  };
}

/**
 * Speed multiplier (0..1) for easing off when `lead` metres ahead of the player.
 * 1 up to `catchUpDistance`, falling to `catchUpMinSpeedFactor` over `catchUpRamp`.
 * Never above 1: an AI behind the player gets no extra speed.
 */
export function catchUpFactor(lead: number | null): number {
  if (lead === null || lead <= R.catchUpDistance) return 1;
  const eased = clamp((lead - R.catchUpDistance) / R.catchUpRamp, 0, 1);
  return 1 - (1 - R.catchUpMinSpeedFactor) * eased;
}

/**
 * Decide one step of input for an AI Racer. Writes into `out` (no allocation)
 * and updates `ai`. Deterministic: the same view and state give the same input.
 */
export function aiDecide(view: AiView, ai: AiState, out: SimInput): SimInput {
  const r = view.racer;
  out.steer = 0;
  out.push = false;
  out.boost = false;
  out.correct = false;
  out.autoPush = true;
  ai.sinceCorrect += dt;

  const driving = r.racer === "Rolling" || r.racer === "Boost" || r.racer === "Wobble" || r.racer === "Collision";
  if (view.phase !== "Racing" || !driving) {
    ai.boosting = false;
    ai.wobbleSeen = 0;
    return out;
  }

  correctWobble(view, ai, out);
  pickLine(view, ai);
  const catchUp = catchUpFactor(view.leadOverPlayer);
  const wantBoost = decideBoost(view, ai, catchUp);
  out.boost = wantBoost;
  ai.boosting = wantBoost;
  ai.speedLimit = speedLimit(view, ai, wantBoost) * catchUp;
  out.autoPush = r.tyre.speed < ai.speedLimit;
  out.steer = steerToLine(view, ai);
  return out;
}

/** Tap Correct, after the reaction delay, while a Wobble is noticed. */
function correctWobble(view: AiView, ai: AiState, out: SimInput): void {
  const wobbling = view.racer.tyre.wobble >= R.wobbleNotice;
  ai.wobbleSeen = wobbling ? ai.wobbleSeen + dt : 0;
  if (ai.wobbleSeen >= ai.preset.reactionDelay && ai.sinceCorrect >= view.profile.correctCooldown) {
    out.correct = true;
    ai.sinceCorrect = 0;
  }
}

/** Move the wander offset and the dodge line: wander about the centre, then step around obstacles in the way. */
function pickLine(view: AiView, ai: AiState): void {
  const { track, racer } = view;
  const preset = ai.preset;

  ai.wanderTimer -= dt;
  if (ai.wanderTimer <= 0) {
    ai.wanderTarget = nextSigned(ai.rng) * preset.wander;
    ai.wanderTimer = preset.wanderInterval;
  }
  ai.wander = approach(ai.wander, ai.wanderTarget, R.wanderRate * dt);

  const limit = track.halfWidth - TYRE_RADIUS - R.wallMargin;
  let wanted = clamp(ai.wander, -limit, limit);
  for (const o of ai.info.obstacles) {
    const ahead = arcAhead(track, racer.progress.s, o.s);
    if (o.crossesRoad || ahead < -R.obstaclePassed || ahead > R.obstacleLookAhead) continue;
    const gap = o.radius + TYRE_RADIUS + R.obstacleClearance;
    if (Math.abs(wanted - o.lateral) >= gap) continue;
    const left = o.lateral + gap;
    const right = o.lateral - gap;
    const leftFits = left <= limit;
    const rightFits = right >= -limit;
    if (leftFits && rightFits) wanted = Math.abs(left - wanted) <= Math.abs(right - wanted) ? left : right;
    else if (leftFits) wanted = left;
    else if (rightFits) wanted = right;
    else wanted = clamp(Math.abs(left) < Math.abs(right) ? left : right, -limit, limit);
  }
  ai.line = approach(ai.line, wanted, R.lineRate * dt);
}

/** Pure pursuit toward a point on the chosen line, limited to the planned share of grip. */
function steerToLine(view: AiView, ai: AiState): number {
  const { track, profile: p, racer } = view;
  const t = racer.tyre;
  const lookAhead = ai.preset.lookAheadBase + ai.preset.lookAheadPerSpeed * t.speed;
  const target = sampleTrackPoint(track, racer.progress.s + lookAhead);
  // Left of travel in a y-down world is (ty, -tx).
  const tx = target.x + target.tangent.y * ai.line;
  const ty = target.y - target.tangent.x * ai.line;
  const dx = tx - t.x;
  const dy = ty - t.y;
  const dist = Math.hypot(dx, dy) || 1;
  const alpha = wrapAngle(Math.atan2(dy, dx) - t.heading);
  const radius = p.turnRadius + p.turnRadiusSpeedGain * t.speed;
  const wanted = ((2 * Math.sin(alpha)) / dist) * radius;
  // stress = |steer| x speed² / (radius x grip): keep it under the AI's caution.
  const speedSq = t.speed * t.speed;
  const maxSteer = speedSq > 0 ? (ai.preset.caution * p.grip * radius) / speedSq : 1;
  return clamp(wanted, -Math.min(1, maxSteer), Math.min(1, maxSteer));
}

/** Boost on a straight when the meter allows and nothing says to ease off. */
function decideBoost(view: AiView, ai: AiState, catchUp: number): boolean {
  const { track, racer, profile: p } = view;
  if (catchUp < 1 || (racer.racer !== "Rolling" && racer.racer !== "Boost")) return false;
  const holding = ai.boosting && racer.racer === "Boost";
  const startMeter = 1 - ai.preset.boostEagerness * (1 - R.boostEagerMinMeter);
  if (racer.boostMeter < (holding ? R.boostHoldMinMeter : Math.max(startMeter, p.boostMinMeter))) return false;
  if (racer.tyre.wobble > (holding ? R.boostWobbleStop : R.boostWobbleStart)) return false;
  const s = racer.progress.s;
  for (let d = 0; d <= R.boostStraightLength; d += R.speedSampleStep) {
    if (curvatureAt(track, ai.info, s + d) > R.straightCurvature) return false;
  }
  return true;
}

/**
 * The speed (m/s) the AI wants right now: its own cap, lowered so it can still
 * slow down in time (by coasting) for the corner or speed bump ahead.
 */
function speedLimit(view: AiView, ai: AiState, boosting: boolean): number {
  const { track, profile: p, racer } = view;
  const s = racer.progress.s;
  const cap = p.topSpeed * ai.preset.speedFraction * (boosting ? p.boostSpeedMult : 1);
  let limit = cap;
  for (let d = 0; d <= R.speedHorizon; d += R.speedSampleStep) {
    const curvature = Math.max(curvatureAt(track, ai.info, s + d), R.minCurvature);
    let allowed = Math.sqrt((ai.preset.caution * p.grip) / curvature);
    allowed = Math.min(allowed, bumpSpeed(view, ai, s + d, p));
    limit = Math.min(limit, Math.sqrt(allowed * allowed + 2 * R.brakeDecel * d));
  }
  return limit;
}

/** Speed to cross a speed bump near arc `s` (the cap when there is none there). */
function bumpSpeed(view: AiView, ai: AiState, s: number, p: StatProfile): number {
  for (const o of ai.info.obstacles) {
    if (o.crossesRoad && Math.abs(arcAhead(view.track, s, o.s)) <= R.speedSampleStep / 2) return p.topSpeed * R.bumpSpeedFraction;
  }
  return Infinity;
}

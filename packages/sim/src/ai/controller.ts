import { RACE_RULES, SIM_CONSTANTS, type StatProfile } from "../config";
import { approach, clamp, createRng, nextRandom, nextSigned, wrapAngle, type Rng } from "../math";
import { sampleTrack as sampleTrackPoint } from "../track";
import type { RacePhase, RacerSim, SimInput } from "../types";
import type { Track } from "../track";
import { AI_PRESETS, AI_RULES, type AiPreset, type AiSkill } from "./config";
import { aiTrackInfo, arcAhead, curvatureAt, TYRE_RADIUS, type AiCorner, type AiObstacle, type AiTrackInfo } from "./trackInfo";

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
  /** Every Racer in the race (this one included) and this Racer's index in it, so the AI can pass slower ones. Omit to drive alone. */
  racers?: readonly RacerSim[];
  index?: number;
}

/** Another Racer the AI may have to pass: where it is on the road and how fast it goes. Plain data, reused each step. */
export interface Blocker {
  /** Metres ahead along the track (negative = alongside or just behind), its lateral offset (m) and its speed (m/s). */
  ahead: number;
  lateral: number;
  speed: number;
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
  /** Seconds a Wobble must be noticed before the next Correct tap, drawn per Wobble. */
  reaction: number;
  /** Seconds since its last hand-timed Push, and the wait until the next one. */
  sincePush: number;
  pushGap: number;
  /** The bend it is next to reach (index into `info.corners`), the distance to its end when last checked, and what it decided for it. */
  cornerIndex: number;
  cornerEndAhead: number;
  plan: CornerPlan;
  /** Speed (m/s) the AI aimed for on the last step: for tests and debugging. */
  speedLimit: number;
  /** Racers in its way this step (the first `blockerCount` entries), refilled each step. */
  blockers: Blocker[];
  blockerCount: number;
}

/** What the AI decided, once, for the bend ahead. Drawn from the seeded rng so each race differs. */
export interface CornerPlan {
  /** Plans to use `riskCaution` of grip here instead of `caution`. */
  hot: boolean;
  /** Keeps Boost held into the bend. */
  boostThrough: boolean;
  /** Multiple of the usual braking it counts on for this bend. */
  brakeScale: number;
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
    reaction: drawRange(rng, preset.reactionDelayMin, preset.reactionDelayMax),
    sincePush: Infinity,
    pushGap: 0,
    cornerIndex: -1,
    cornerEndAhead: 0,
    plan: { hot: false, boostThrough: false, brakeScale: 1 },
    sinceCorrect: Infinity,
    boosting: false,
    speedLimit: 0,
    blockers: Array.from({ length: RACE_RULES.maxRacers }, (): Blocker => ({ ahead: 0, lateral: 0, speed: 0 })),
    blockerCount: 0,
  };
}

function drawRange(rng: Rng, min: number, max: number): number {
  return min + nextRandom(rng) * (max - min);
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

  planCorner(view, ai);
  correctWobble(view, ai, out);
  findBlockers(view, ai);
  pickLine(view, ai);
  const catchUp = catchUpFactor(view.leadOverPlayer);
  const wantBoost = decideBoost(view, ai, catchUp);
  out.boost = wantBoost;
  ai.boosting = wantBoost;
  ai.speedLimit = Math.min(speedLimit(view, ai, wantBoost) * catchUp, followLimit(view, ai));
  push(view, ai, out);
  out.steer = steerToLine(view, ai);
  return out;
}

/** Push while below the speed limit: auto Push, or hand-timed taps with a little random timing error. */
function push(view: AiView, ai: AiState, out: SimInput): void {
  const below = view.racer.tyre.speed < ai.speedLimit;
  if (!ai.preset.manualPush) {
    out.autoPush = below;
    return;
  }
  out.autoPush = false;
  ai.sincePush += dt;
  if (below && ai.sincePush >= ai.pushGap) {
    out.push = true;
    ai.sincePush = 0;
    ai.pushGap = view.profile.pushInterval * (1 + nextSigned(ai.rng) * ai.preset.pushTimingJitter);
  }
}

/** Forward distance (m) along the loop from arc `from` to arc `to`, in [0, length). */
function forward(track: Track, from: number, to: number): number {
  return (((to - from) % track.length) + track.length) % track.length;
}

function inCorner(track: Track, s: number, corner: AiCorner): boolean {
  return forward(track, corner.start, s) <= forward(track, corner.start, corner.end);
}

/** When the next bend changes (the last one is passed), decide once how this AI takes it. */
function planCorner(view: AiView, ai: AiState): void {
  const corners = ai.info.corners;
  if (corners.length === 0) return;
  const { track } = view;
  let next = 0;
  let nextAhead = Infinity;
  for (let i = 0; i < corners.length; i++) {
    const ahead = forward(track, view.racer.progress.s, corners[i]!.end);
    if (ahead < nextAhead) {
      next = i;
      nextAhead = ahead;
    }
  }
  const passedOne = nextAhead - ai.cornerEndAhead > track.length / 2;
  ai.cornerEndAhead = nextAhead;
  if (next === ai.cornerIndex && !passedOne) return;
  ai.cornerIndex = next;
  const preset = ai.preset;
  ai.plan.hot = nextRandom(ai.rng) < preset.riskChance;
  ai.plan.boostThrough = nextRandom(ai.rng) < preset.boostIntoCornerChance;
  ai.plan.brakeScale = drawRange(ai.rng, preset.brakeScaleMin, preset.brakeScaleMax);
}

/** The planned bend when `s` is inside it, else undefined. */
function plannedCornerAt(view: AiView, ai: AiState, s: number): AiCorner | undefined {
  const corner = ai.info.corners[ai.cornerIndex];
  return corner && inCorner(view.track, s, corner) ? corner : undefined;
}

/** Tap Correct, after a reaction delay drawn per Wobble, while a Wobble is noticed. A tap can be missed. */
function correctWobble(view: AiView, ai: AiState, out: SimInput): void {
  const wobbling = view.racer.tyre.wobble >= R.wobbleNotice;
  if (!wobbling) {
    ai.wobbleSeen = 0;
    return;
  }
  if (ai.wobbleSeen === 0) ai.reaction = drawRange(ai.rng, ai.preset.reactionDelayMin, ai.preset.reactionDelayMax);
  ai.wobbleSeen += dt;
  if (ai.wobbleSeen >= ai.reaction && ai.sinceCorrect >= view.profile.correctCooldown) {
    ai.sinceCorrect = 0;
    out.correct = nextRandom(ai.rng) >= ai.preset.correctMissChance;
  }
}

/** Move the wander offset and the dodge line: wander about the centre, then step around obstacles in the way. */
function pickLine(view: AiView, ai: AiState): void {
  const { track } = view;
  const preset = ai.preset;

  ai.wanderTimer -= dt;
  if (ai.wanderTimer <= 0) {
    ai.wanderTarget = nextSigned(ai.rng) * preset.wander;
    ai.wanderTimer = preset.wanderInterval;
  }
  ai.wander = approach(ai.wander, ai.wanderTarget, R.wanderRate * dt);

  const limit = track.halfWidth - TYRE_RADIUS - R.wallMargin;
  const wandered = clamp(ai.wander, -limit, limit);
  // Try the wander offset, the clear side of every obstacle ahead and both sides of every Racer in the way; keep the cheapest.
  let wanted = wandered;
  let best = lineCost(view, ai, wandered, wandered);
  let passing = false;
  const gapBase = TYRE_RADIUS + preset.obstacleClearance;
  for (const o of ai.info.obstacles) {
    if (!isDodgeable(view, o)) continue;
    for (const side of SIDES) {
      const candidate = clamp(o.lateral + side * (o.radius + gapBase), -limit, limit);
      const cost = lineCost(view, ai, candidate, wandered);
      if (cost < best) {
        best = cost;
        wanted = candidate;
        passing = false;
      }
    }
  }
  for (let i = 0; i < ai.blockerCount; i++) {
    const b = ai.blockers[i]!;
    // Once it is off to one side of a Racer it stays on that side: it never cuts across in front of it.
    const offset = view.racer.progress.lateral - b.lateral;
    const committed = Math.abs(offset) >= R.passCommitOffset ? Math.sign(offset) : 0;
    for (const side of SIDES) {
      if (committed !== 0 && side !== committed) continue;
      const candidate = clamp(b.lateral + side * preset.passGap, -limit, limit);
      const cost = lineCost(view, ai, candidate, wandered);
      if (cost < best) {
        best = cost;
        wanted = candidate;
        passing = true;
      }
    }
  }
  ai.line = approach(ai.line, wanted, R.lineRate * (passing ? preset.passRate : 1) * dt);
}

/** Fill `ai.blockers` with the Racers it may have to go around: driving Racers just behind to `passLookAhead` ahead that are not pulling away. */
function findBlockers(view: AiView, ai: AiState): void {
  ai.blockerCount = 0;
  const racers = view.racers;
  if (!racers || view.index === undefined) return;
  const self = view.racer;
  for (let i = 0; i < racers.length && ai.blockerCount < ai.blockers.length; i++) {
    const other = racers[i]!;
    if (i === view.index || !isDriving(other)) continue;
    const ahead = arcAhead(view.track, self.progress.s, other.progress.s);
    if (ahead < -R.passBehind || ahead > ai.preset.passLookAhead) continue;
    if (ahead > R.passBehind && other.tyre.speed >= self.tyre.speed + R.passSpeedMargin) continue;
    const b = ai.blockers[ai.blockerCount++]!;
    b.ahead = ahead;
    b.lateral = other.progress.lateral;
    b.speed = other.tyre.speed;
  }
}

/** A Racer with its Tyre attached and rolling: the ones that can be bumped. */
function isDriving(r: RacerSim): boolean {
  return r.racer === "Rolling" || r.racer === "Boost" || r.racer === "Wobble" || r.racer === "Collision";
}

/** Speed (m/s) to ease to when a Racer ahead is close and the chosen line still runs into it; Infinity when clear. */
function followLimit(view: AiView, ai: AiState): number {
  let limit = Infinity;
  for (let i = 0; i < ai.blockerCount; i++) {
    const b = ai.blockers[i]!;
    if (b.ahead < 0 || b.ahead > R.followDistance) continue;
    if (Math.abs(ai.line - b.lateral) >= ai.preset.passGap * R.blockedFraction) continue;
    limit = Math.min(limit, b.speed + R.followSpeedMargin);
  }
  return limit;
}

const SIDES = [-1, 1] as const;

/** An obstacle the AI steers around now: ahead within the look-ahead (or just passed) and not spanning the road. */
function isDodgeable(view: AiView, o: AiObstacle): boolean {
  const ahead = arcAhead(view.track, view.racer.progress.s, o.s);
  return !o.crossesRoad && ahead >= -R.obstaclePassed && ahead <= R.obstacleLookAhead;
}

/** Cost of steering to lateral offset `candidate`: how far from the wander offset, plus a heavy price for each obstacle it would touch (by how deep, nearer ones count more). */
function lineCost(view: AiView, ai: AiState, candidate: number, wandered: number): number {
  let cost = Math.abs(candidate - wandered);
  const gapBase = TYRE_RADIUS + ai.preset.obstacleClearance;
  for (const o of ai.info.obstacles) {
    if (!isDodgeable(view, o)) continue;
    const depth = o.radius + gapBase - Math.abs(candidate - o.lateral);
    if (depth <= 0) continue;
    // The nearest obstacle counts most, so a line that clears it wins over one that clears a farther obstacle.
    const nearness = 1 - clamp(arcAhead(view.track, view.racer.progress.s, o.s) / R.obstacleLookAhead, 0, 1);
    cost += depth * R.dodgeHitWeight * nearness;
  }
  for (let i = 0; i < ai.blockerCount; i++) {
    const b = ai.blockers[i]!;
    const depth = ai.preset.passGap - Math.abs(candidate - b.lateral);
    if (depth <= 0) continue;
    // Alongside counts fully; one farther ahead counts less, like an obstacle.
    cost += depth * R.dodgeHitWeight * (1 - clamp(Math.max(b.ahead, 0) / ai.preset.passLookAhead, 0, 1));
  }
  return cost;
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
  const hot = ai.plan.hot && plannedCornerAt(view, ai, racer.progress.s) !== undefined;
  const caution = hot ? ai.preset.riskCaution : ai.preset.caution;
  const maxSteer = speedSq > 0 ? (caution * p.grip * radius) / speedSq : 1;
  return clamp(wanted, -Math.min(1, maxSteer), Math.min(1, maxSteer));
}

/**
 * Boost on a straight when the meter allows and nothing says to ease off.
 * A bend it plans to Boost into holds the Boost back until the meter would
 * just last to the bend, then keeps it on through the bend's entry.
 */
function decideBoost(view: AiView, ai: AiState, catchUp: number): boolean {
  const { track, racer, profile: p } = view;
  if (catchUp < 1 || (racer.racer !== "Rolling" && racer.racer !== "Boost")) return false;
  const holding = ai.boosting && racer.racer === "Boost";
  const s = racer.progress.s;
  const corner = ai.info.corners[ai.cornerIndex];
  const boostInto = ai.plan.boostThrough && corner !== undefined;
  let startMeter = Math.max(1 - ai.preset.boostEagerness * (1 - R.boostEagerMinMeter), p.boostMinMeter);
  if (boostInto) {
    const carry = (racer.boostMeter / p.boostDrain) * racer.tyre.speed * R.boostCarryFraction;
    if (!inCorner(track, s, corner) && forward(track, s, corner.peak) > carry) return false;
    startMeter = Math.max(R.boostCornerMinMeter, p.boostMinMeter);
  }
  if (racer.boostMeter < (holding ? R.boostHoldMinMeter : startMeter)) return false;
  if (racer.tyre.wobble > (holding ? R.boostWobbleStop : R.boostWobbleStart)) return false;
  if (!boostInto && (bumpWithin(view, ai, R.boostStraightLength) || stoneWithin(view, ai, R.boostStoneLookAhead))) return false;
  for (let d = 0; d <= R.boostStraightLength; d += R.speedSampleStep) {
    if (boostInto && inCorner(track, s + d, corner)) continue;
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
    const planned = plannedCornerAt(view, ai, s + d) !== undefined;
    const caution = planned && ai.plan.hot ? ai.preset.riskCaution : ai.preset.caution;
    const decel = planned ? R.brakeDecel * ai.plan.brakeScale : R.brakeDecel;
    let allowed = Math.sqrt((caution * p.grip) / curvature);
    allowed = Math.min(allowed, bumpSpeed(view, ai, s + d, p));
    limit = Math.min(limit, Math.sqrt(allowed * allowed + 2 * decel * d));
  }
  return limit;
}

/** True if a stone lies within `distance` metres ahead. */
function stoneWithin(view: AiView, ai: AiState, distance: number): boolean {
  for (const o of ai.info.obstacles) {
    if (!o.solid) continue;
    const ahead = arcAhead(view.track, view.racer.progress.s, o.s);
    if (ahead >= 0 && ahead <= distance) return true;
  }
  return false;
}

/** True if a speed bump lies within `distance` metres ahead. */
function bumpWithin(view: AiView, ai: AiState, distance: number): boolean {
  for (const o of ai.info.obstacles) {
    if (!o.crossesRoad) continue;
    const ahead = arcAhead(view.track, view.racer.progress.s, o.s);
    if (ahead >= 0 && ahead <= distance) return true;
  }
  return false;
}

/** Speed to cross a speed bump near arc `s` (the cap when there is none there). */
function bumpSpeed(view: AiView, ai: AiState, s: number, p: StatProfile): number {
  for (const o of ai.info.obstacles) {
    if (o.crossesRoad && Math.abs(arcAhead(view.track, s, o.s)) <= R.speedSampleStep / 2) return p.topSpeed * ai.preset.bumpSpeedFraction;
  }
  return Infinity;
}

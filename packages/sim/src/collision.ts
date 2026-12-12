import { SIM_CONSTANTS, SIM_RULES } from "./config";
import { approach, closestOnSegment, clamp, wrapAngle } from "./math";
import { gainMeter, stopBoost } from "./boostMeter";
import { loseTyre, setRacer } from "./racerState";
import { queryTrack, type Obstacle, type Track, type TrackQuery } from "./track";
import { emit, type RacerContext } from "./context";

const { tyreRadius, kidRadius } = SIM_CONSTANTS;
const { dt } = SIM_CONSTANTS;
const R = SIM_RULES;

/** Values of SimState.obstacleStatus (see ObstacleStatus in types.ts). */
const IDLE = 0;
const NEAR = 1;
const HIT_COOLING = 2;
const NEAR_MISS_PAID = 3;

/** Move a body back inside the road edge by `over` metres, toward the centreline. */
function pushBackFromWall(body: { x: number; y: number }, q: TrackQuery, over: number): void {
  const side = Math.sign(q.lateral); // + left wall, - right wall
  // Left normal is (ty, -tx).
  body.x -= side * q.tangent.y * over;
  body.y -= side * -q.tangent.x * over;
}

/** How far (m) a body of `radius` at lateral offset `lateral` is past the road edge; <= 0 when inside. */
function wallOvershoot(ctx: RacerContext, lateral: number, radius: number): number {
  return Math.abs(lateral) - (ctx.track.halfWidth - radius);
}

/**
 * Keep the kid inside the road walls and out of solid obstacles (stones). Potholes
 * and speed bumps are stepped over. Returns what it touched, or null. Never a hit:
 * the caller turns contact into a scrape.
 */
export function collideKid(ctx: RacerContext): "wall" | "stone" | null {
  const { state: s, track } = ctx;
  const k = s.kid;
  let touched: "wall" | "stone" | null = null;
  for (const o of track.obstacles) {
    if (!o.solid) continue;
    const contact = closestOnSegment(k.x, k.y, o.a.x, o.a.y, o.b.x, o.b.y);
    const gap = contact.dist - o.radius - kidRadius;
    if (gap >= 0) continue;
    touched = "stone";
    if (contact.dist > 0) {
      // Push straight out of the stone.
      k.x -= ((k.x - contact.x) / contact.dist) * gap;
      k.y -= ((k.y - contact.y) / contact.dist) * gap;
    } else {
      k.x += o.radius + kidRadius;
    }
  }
  const q = queryTrack(track, k.x, k.y, s.trackIndex);
  const over = wallOvershoot(ctx, q.lateral, kidRadius);
  if (over > 0) {
    pushBackFromWall(k, q, over);
    touched = "wall";
  }
  return touched;
}

/** True if the kid would be inside a wall standing at (x, y). */
export function spotBlockedByWall(ctx: RacerContext, x: number, y: number): boolean {
  const q = queryTrack(ctx.track, x, y, ctx.state.trackIndex);
  return wallOvershoot(ctx, q.lateral, kidRadius) > 0;
}

/**
 * Wall contact while rolling. The Tyre is pushed back inside the road edge and
 * its heading eases toward the wall tangent at a capped rate, so a hit never
 * snaps the heading. The scrape or Collision is charged once, when contact
 * starts; while `wallSliding` stays set the Tyre only pays a small drag.
 */
export function collideWalls(ctx: RacerContext): void {
  const { state: s, profile: p, track } = ctx;
  const t = s.tyre;
  const q = queryTrack(track, t.x, t.y, s.trackIndex);
  s.trackIndex = q.index;
  const limit = track.halfWidth - tyreRadius;
  if (Math.abs(q.lateral) <= limit) {
    s.wallSliding = false;
    return;
  }

  const side = Math.sign(q.lateral);
  pushBackFromWall(t, q, Math.abs(q.lateral) - limit);

  // Angle of travel relative to the track tangent (assumes the Racer travels forward).
  const tangentAngle = Math.atan2(q.tangent.y, q.tangent.x);
  const diff = wrapAngle(t.heading - tangentAngle);
  // Moving outward means turning toward the wall: left wall (+) is outward when diff < 0.
  const intoWall = -side * Math.sin(diff) * t.speed;
  if (intoWall <= 0) {
    s.wallSliding = false;
    return;
  }
  s.cornerDirty = true;
  t.heading = wrapAngle(tangentAngle + approach(diff, 0, R.wallSlideTurnRate * dt));
  if (s.wallSliding) {
    t.speed *= 1 - R.wallSlideScrub * dt;
    return;
  }
  s.wallSliding = true;
  t.speed *= 1 - R.wallScrub;
  if (intoWall >= p.lostTyreImpact) {
    hit(ctx, "wall", R.wallMajorSpeedLoss, R.wallMajorWobble, true, true);
  } else if (intoWall >= R.wallHitMinImpact) {
    hit(ctx, "wall", R.wallSpeedLoss, Math.min(R.wallWobbleMax, intoWall * R.wallWobblePerImpact), false, true);
  }
}

/** A fallen Tyre cannot leave the road: push it back and slow it. */
export function keepTyreOnRoad(ctx: RacerContext): void {
  const { state: s, track } = ctx;
  const t = s.tyre;
  const q = queryTrack(track, t.x, t.y, s.trackIndex);
  const limit = track.halfWidth - tyreRadius;
  if (Math.abs(q.lateral) > limit) {
    pushBackFromWall(t, q, Math.abs(q.lateral) - limit);
    t.speed *= R.offRoadSpeedKeep;
  }
}

/**
 * Move a body of `radius` back inside the road edge if something else pushed it out (no speed or state
 * effect: the wall rules handle real wall contact on the Racer's next step). Returns the centreline index it ended nearest.
 */
export function pullInsideRoad(track: Track, body: { x: number; y: number }, radius: number, hint: number): number {
  const q = queryTrack(track, body.x, body.y, hint);
  const over = Math.abs(q.lateral) - (track.halfWidth - radius);
  if (over > 0) pushBackFromWall(body, q, over);
  return q.index;
}

/** Obstacle contact, near-miss detection and re-arming. */
export function collideObstacles(ctx: RacerContext): void {
  const { state: s, profile: p } = ctx;
  const t = s.tyre;
  const obstacles = ctx.track.obstacles;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i]!;
    const contact = closestOnSegment(t.x, t.y, o.a.x, o.a.y, o.b.x, o.b.y);
    const gap = contact.dist - o.radius - tyreRadius;
    const status = s.obstacleStatus[i]!;
    if (status >= HIT_COOLING) {
      if (gap > R.rearmGap) s.obstacleStatus[i] = IDLE;
      continue;
    }
    if (gap < 0) {
      s.obstacleStatus[i] = HIT_COOLING;
      const scale = o.speedScaled ? Math.pow(t.speed / p.topSpeed, 2) : 1;
      const major = o.solid && t.speed >= p.lostTyreImpact;
      hit(ctx, o.kind, o.speedLoss * scale, o.wobble * scale, major, false);
      continue;
    }
    if (gap < R.nearMissMargin && t.speed >= R.nearMissMinSpeed && o.kind !== "bump") {
      s.obstacleStatus[i] = NEAR;
    } else if (status === NEAR) {
      // Left the near band without touching: a near miss, if still driving cleanly.
      s.obstacleStatus[i] = NEAR_MISS_PAID;
      if (s.racer === "Rolling" || s.racer === "Boost") {
        s.stats.nearMisses++;
        gainMeter(ctx, "nearMiss", p.fillNearMiss);
      }
    }
  }
}

/** Effects of a hit: speed loss, Wobble, then a Collision or (if major) a Lost Tyre. */
function hit(ctx: RacerContext, source: "wall" | Obstacle["kind"], speedLoss: number, wobble: number, major: boolean, wall: boolean): void {
  const { state: s, profile: p } = ctx;
  const t = s.tyre;
  s.stats.collisions++;
  s.cornerDirty = true;
  s.pendingSpeed = 0;
  t.speed *= 1 - clamp(speedLoss * p.collisionPenalty, 0, R.maxHitSpeedLoss);
  t.wobble = clamp(t.wobble + wobble, 0, 1);
  emit(ctx, { type: "collision", source, major });
  if (major) {
    loseTyre(ctx);
    return;
  }
  stopBoost(ctx);
  if (!wall || s.racer !== "Collision") setRacer(ctx, "Collision");
  else s.stateTime = 0;
}

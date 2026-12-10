import { DEFAULT_PROFILE, SIM_CONSTANTS, type StatProfile } from "./config";
import { approach, clamp, closestOnSegment, TAU, wrapAngle } from "./math";
import { queryTrack, sampleTrack, type Obstacle, type Track } from "./track";
import type { ObstacleStatus, RacerState, SimEvent, SimInput, SimState } from "./types";

const { dt, tyreRadius, kidBack, kidSide, maxTilt } = SIM_CONSTANTS;

/** Where the kid runs relative to a Tyre at (x, y) with this heading: behind and to its left. */
function kidSpot(x: number, y: number, heading: number): { x: number; y: number } {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  // Left of travel in a y-down world is (sin, -cos).
  return { x: x - c * kidBack + s * kidSide, y: y - s * kidBack - c * kidSide };
}

/** Gap (m) between Tyre edge and obstacle edge that counts as a near miss. */
const NEAR_MISS_MARGIN = 1.0;
const NEAR_MISS_MIN_SPEED = 5;
/** Gap (m) beyond which a hit / awarded obstacle is armed again. */
const REARM_GAP = 3;
/** Cornering stress (fraction of grip) that counts as pushing hard, and when a corner ends. */
const CORNER_START_STRESS = 0.3;
const CORNER_END_STRESS = 0.2;
const CORNER_MIN_SPEED = 4;
const CLEAN_CORNER_MIN_TIME = 0.7;
/** Wall impact (m/s into the wall) below this is a scrape, above it a Collision. */
const WALL_HIT_MIN_IMPACT = 2;
const WALL_SCRUB = 0.15;
/** Lost Tyre timings. */
const LOST_FALL_TIME = 0.45;
const LOST_TYRE_DRAG = 3.5;
const KID_BRAKE = 10;
const LOST_PAUSE = 0.8;
const LOST_MAX_TIME = 2.5;
const PICKUP_DISTANCE = 0.9;
const PICKUP_TIME = 0.5;
/** Steer magnitude that starts the run from Ready. */
const READY_STEER_START = 0.1;
/** How quickly the kid catches up with the Tyre while attached (1/s). */
const KID_FOLLOW = 14;
/** Arc length of the start position: on the straight, after the first bend's lead-in. */
const START_S = 14;

export interface SimOptions {
  track: Track;
  profile?: StatProfile;
}

export class Sim {
  readonly track: Track;
  /** The Racer's stat profile. Mutable so the tuning panel can change it live. */
  profile: StatProfile;
  state: SimState;
  /** Pose at the previous tick, for render interpolation. */
  prev: { kidX: number; kidY: number; kidHeading: number; tyreX: number; tyreY: number; tyreHeading: number; tilt: number };
  /** Render interpolation factor 0..1 after advance(). */
  alpha = 0;
  private accumulator = 0;
  private events: SimEvent[] = [];

  constructor(opts: SimOptions) {
    this.track = opts.track;
    this.profile = opts.profile ?? { ...DEFAULT_PROFILE };
    this.state = this.initialState();
    this.prev = this.capturePrev();
  }

  reset(): void {
    this.state = this.initialState();
    this.prev = this.capturePrev();
    this.accumulator = 0;
    this.alpha = 0;
    this.events = [];
  }

  drainEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /**
   * Feed a frame's worth of time and the current input. Runs as many fixed steps
   * as fit. Deterministic in the input sequence per step; the frame split only
   * decides how many steps run.
   */
  advance(frameSeconds: number, input: SimInput): number {
    this.accumulator += clamp(frameSeconds, 0, 0.25);
    let steps = 0;
    while (this.accumulator >= dt && steps < SIM_CONSTANTS.maxStepsPerAdvance) {
      this.step(input);
      this.accumulator -= dt;
      steps++;
    }
    if (steps === SIM_CONSTANTS.maxStepsPerAdvance) this.accumulator = 0;
    this.alpha = this.accumulator / dt;
    return steps;
  }

  private initialState(): SimState {
    const start = sampleTrack(this.track, START_S);
    const heading = Math.atan2(start.tangent.y, start.tangent.x);
    return {
      tick: 0,
      time: 0,
      racer: "Ready",
      stateTime: 0,
      kid: { ...kidSpot(start.x, start.y, heading), heading, speed: 0 },
      tyre: { x: start.x, y: start.y, heading, speed: 0, wobble: 0, wobblePhase: 0, tilt: 0, fall: 0, fallSide: 1 },
      boostMeter: 0,
      steer: 0,
      stress: 0,
      pendingSpeed: 0,
      pushTimer: 0,
      correctCooldown: 0,
      prevPushHeld: false,
      prevCorrectHeld: false,
      boosting: false,
      cornerTime: 0,
      cornerDirty: false,
      grabbed: false,
      obstacleStatus: this.track.obstacles.map((): ObstacleStatus => 0),
      progress: { s: START_S, lateral: 0 },
      trackIndex: START_S,
      stats: { distance: 0, cleanCorners: 0, nearMisses: 0, wobblesSaved: 0, collisions: 0, lostTyres: 0, pushes: 0 },
    };
  }

  private capturePrev() {
    const { kid, tyre } = this.state;
    return { kidX: kid.x, kidY: kid.y, kidHeading: kid.heading, tyreX: tyre.x, tyreY: tyre.y, tyreHeading: tyre.heading, tilt: tyre.tilt };
  }

  private setRacer(to: RacerState): void {
    const s = this.state;
    if (s.racer === to) return;
    this.events.push({ type: "stateChange", from: s.racer, to });
    s.racer = to;
    s.stateTime = 0;
  }

  /** One fixed step. */
  step(rawInput: SimInput): void {
    const s = this.state;
    const input: SimInput = {
      steer: clamp(Number.isFinite(rawInput.steer) ? rawInput.steer : 0, -1, 1),
      push: rawInput.push,
      boost: rawInput.boost,
      correct: rawInput.correct,
      autoPush: rawInput.autoPush,
    };
    this.prev = this.capturePrev();
    s.tick++;
    s.time += dt;
    s.stateTime += dt;

    const pushPressed = input.push && !s.prevPushHeld;
    const correctPressed = input.correct && !s.prevCorrectHeld;
    s.prevPushHeld = input.push;
    s.prevCorrectHeld = input.correct;

    if (s.racer === "Ready") {
      if (pushPressed || input.boost || Math.abs(input.steer) > READY_STEER_START) {
        this.setRacer("Rolling");
      } else {
        return;
      }
    }

    if (s.racer === "LostTyre") this.updateLostTyre();
    else if (s.racer === "Recovering") this.updateRecovering();
    else this.updateAttached(input, pushPressed, correctPressed);

    this.updateProgress();
  }

  // ---------------------------------------------------------------- attached (Rolling/Wobble/Boost/Collision)

  private updateAttached(input: SimInput, pushPressed: boolean, correctPressed: boolean): void {
    const s = this.state;
    const p = this.profile;
    const t = s.tyre;

    // Steering input slews toward the target.
    s.steer = approach(s.steer, input.steer, p.steerSlew * dt);

    // Boost: held, with meter, and not while wobbling or recovering from a hit.
    const canBoost = s.racer === "Rolling" || s.racer === "Boost";
    const wasBoosting = s.boosting;
    const wantsBoost = input.boost && canBoost && s.boostMeter > (wasBoosting ? 0 : Math.max(p.boostMinMeter, 1e-6));
    s.boosting = wantsBoost;
    if (s.boosting && !wasBoosting) {
      this.events.push({ type: "boostStart" });
      t.wobble = clamp(t.wobble + 0.05, 0, 1);
    }
    if (!s.boosting && wasBoosting) this.events.push({ type: "boostEnd" });
    if (s.boosting) s.boostMeter = Math.max(0, s.boostMeter - p.boostDrain * dt);

    const cap = p.topSpeed * (s.boosting ? p.boostSpeedMult : 1);

    // Push: manual press with timing quality, or auto at the interval. Not during Collision.
    s.pushTimer += dt;
    if (s.racer !== "Collision") {
      if (input.autoPush) {
        if (s.pushTimer >= p.pushInterval) this.applyPush(p.autoPushEfficiency, true, cap);
      } else if (pushPressed) {
        this.applyPush(pushQuality(s.pushTimer, p.pushInterval), false, cap);
      }
    }

    // Speed.
    const gain = Math.min(s.pendingSpeed, p.acceleration * dt);
    s.pendingSpeed -= gain;
    t.speed += gain;
    if (s.boosting) t.speed = Math.min(cap, t.speed + p.boostAccel * dt);
    t.speed -= (p.coastDrag + p.dragCoef * t.speed) * dt;
    if (t.speed > cap) t.speed = Math.max(cap, t.speed - 2 * (t.speed - cap) * dt - 0.5 * dt);
    t.speed = Math.max(0, t.speed);

    // Steering: radius grows with speed, so turn rate = v / R.
    const radius = p.turnRadius + p.turnRadiusSpeedGain * t.speed;
    const steerRate = (s.steer * t.speed) / radius;
    s.stress = Math.abs(steerRate) * t.speed / p.grip;

    // Wobble.
    const excess = s.stress - p.wobbleThreshold;
    if (excess > 0) t.wobble += excess * p.wobbleBuild * dt;
    else if (s.racer !== "Wobble" && !s.boosting) t.wobble -= p.wobbleDecay * (0.4 + p.stability) * dt;
    if (s.boosting) t.wobble += p.boostWobbleRate * dt;
    if (s.racer === "Wobble") t.wobble += p.wobbleSelfExcite * dt;

    s.correctCooldown = Math.max(0, s.correctCooldown - dt);
    if (correctPressed && s.correctCooldown <= 0) {
      const effective = t.wobble > 0.05;
      t.wobble -= p.correctStrength * (0.5 + p.stability);
      s.correctCooldown = p.correctCooldown;
      this.events.push({ type: "correct", effective });
    }
    t.wobble = clamp(t.wobble, 0, 1);
    t.wobblePhase = (t.wobblePhase + (5 + 9 * t.wobble) * dt) % TAU;
    t.tilt = Math.sin(t.wobblePhase) * t.wobble * maxTilt;

    // Move the Tyre. Wobble nudges its heading sideways.
    const drift = Math.sin(t.wobblePhase * 0.5) * t.wobble * p.wobbleDrift;
    t.heading = wrapAngle(t.heading + (steerRate + drift) * dt);
    t.x += Math.cos(t.heading) * t.speed * dt;
    t.y += Math.sin(t.heading) * t.speed * dt;

    this.collideWalls();
    this.collideObstacles();
    this.followWithKid();
    this.updateCorners();

    this.transitionAttached();
  }

  private applyPush(quality: number, auto: boolean, cap: number): void {
    const s = this.state;
    const p = this.profile;
    const room = Math.max(0, 1 - s.tyre.speed / cap);
    s.pendingSpeed += p.pushStrength * quality * room;
    s.pushTimer = 0;
    s.stats.pushes++;
    this.events.push({ type: "push", quality, auto });
  }

  private transitionAttached(): void {
    const s = this.state;
    const p = this.profile;
    const w = s.tyre.wobble;
    if (s.racer === "LostTyre") return; // set by a major collision this tick
    if (w >= 1) {
      this.loseTyre();
      return;
    }
    switch (s.racer) {
      case "Collision":
        if (s.stateTime >= p.collisionTime) this.setRacer(w >= p.wobbleEnterLevel ? "Wobble" : "Rolling");
        break;
      case "Wobble":
        if (w < p.wobbleExitLevel) {
          s.stats.wobblesSaved++;
          this.gainMeter("wobbleSaved", p.fillWobbleSaved);
          this.setRacer("Rolling");
        }
        break;
      case "Boost":
        if (w >= p.wobbleEnterLevel) {
          s.boosting = false;
          this.events.push({ type: "boostEnd" });
          this.setRacer("Wobble");
        } else if (!s.boosting) this.setRacer("Rolling");
        break;
      case "Rolling":
        if (w >= p.wobbleEnterLevel) this.setRacer("Wobble");
        else if (s.boosting) this.setRacer("Boost");
        break;
      default:
        break;
    }
    if (s.racer === "Wobble" || s.racer === "Collision") {
      if (s.boosting) {
        s.boosting = false;
        this.events.push({ type: "boostEnd" });
      }
    }
    if (s.racer === "Wobble") s.cornerDirty = true;
  }

  private loseTyre(): void {
    const s = this.state;
    if (s.boosting) {
      s.boosting = false;
      this.events.push({ type: "boostEnd" });
    }
    s.stats.lostTyres++;
    s.tyre.fallSide = Math.sin(s.tyre.wobblePhase) >= 0 ? 1 : -1;
    s.kid.speed = s.tyre.speed;
    s.kid.heading = s.tyre.heading;
    s.pendingSpeed = 0;
    s.grabbed = false;
    s.cornerDirty = true;
    this.events.push({ type: "lostTyre" });
    this.setRacer("LostTyre");
  }

  private gainMeter(reason: "cleanCorner" | "nearMiss" | "wobbleSaved", amount: number): void {
    const s = this.state;
    const before = s.boostMeter;
    s.boostMeter = clamp(before + amount, 0, 1);
    if (s.boostMeter > before) this.events.push({ type: "meterGain", reason, amount: s.boostMeter - before });
  }

  private followWithKid(): void {
    const s = this.state;
    const t = s.tyre;
    const k = s.kid;
    const { x: tx, y: ty } = kidSpot(t.x, t.y, t.heading);
    const f = Math.min(1, KID_FOLLOW * dt);
    k.x += (tx - k.x) * f;
    k.y += (ty - k.y) * f;
    k.heading = wrapAngle(k.heading + wrapAngle(t.heading - k.heading) * f);
    k.speed = t.speed;
  }

  // ---------------------------------------------------------------- collisions

  private collideWalls(): void {
    const s = this.state;
    const p = this.profile;
    const t = s.tyre;
    const q = queryTrack(this.track, t.x, t.y, this.state.trackIndex);
    this.state.trackIndex = q.index;
    const limit = this.track.halfWidth - tyreRadius;
    if (Math.abs(q.lateral) <= limit) return;

    const side = Math.sign(q.lateral); // + left wall, - right wall
    const over = Math.abs(q.lateral) - limit;
    // Left normal is (ty, -tx); push back toward the centre.
    t.x -= side * q.tangent.y * over;
    t.y -= side * -q.tangent.x * over;

    // Angle of travel relative to the track tangent (assumes the Racer travels forward).
    const tangentAngle = Math.atan2(q.tangent.y, q.tangent.x);
    const diff = wrapAngle(t.heading - tangentAngle);
    // Moving outward means turning toward the wall: left wall (+) is outward when diff < 0.
    const intoWall = -side * Math.sin(diff) * t.speed;
    if (intoWall <= 0) return;
    s.cornerDirty = true;
    // Slide along the wall: keep part of the angle.
    t.heading = wrapAngle(tangentAngle + diff * 0.35);
    t.speed *= 1 - WALL_SCRUB;
    if (intoWall >= p.lostTyreImpact) {
      this.hit("wall", 0.5, 0.4, true, true);
    } else if (intoWall >= WALL_HIT_MIN_IMPACT) {
      this.hit("wall", 0.35, Math.min(0.5, intoWall * 0.07), false, true);
    }
  }

  private collideObstacles(): void {
    const s = this.state;
    const p = this.profile;
    const t = s.tyre;
    const obstacles = this.track.obstacles;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i]!;
      const hit = closestOnSegment(t.x, t.y, o.a.x, o.a.y, o.b.x, o.b.y);
      const gap = hit.dist - o.radius - tyreRadius;
      const status = s.obstacleStatus[i]!;
      if (status >= 2) {
        if (gap > REARM_GAP) s.obstacleStatus[i] = 0;
        continue;
      }
      if (gap < 0) {
        s.obstacleStatus[i] = 2;
        const scale = o.speedScaled ? Math.pow(t.speed / p.topSpeed, 2) : 1;
        const major = o.solid && t.speed >= p.lostTyreImpact;
        this.hit(o.kind, o.speedLoss * scale, o.wobble * scale, major, false);
        continue;
      }
      if (gap < NEAR_MISS_MARGIN && t.speed >= NEAR_MISS_MIN_SPEED && o.kind !== "bump") {
        s.obstacleStatus[i] = 1;
      } else if (status === 1) {
        // Left the near band without touching: a near miss, if still driving cleanly.
        s.obstacleStatus[i] = 3;
        if (s.racer === "Rolling" || s.racer === "Boost") {
          s.stats.nearMisses++;
          this.gainMeter("nearMiss", p.fillNearMiss);
        }
      }
    }
  }

  private hit(source: "wall" | Obstacle["kind"], speedLoss: number, wobble: number, major: boolean, wall: boolean): void {
    const s = this.state;
    const p = this.profile;
    const t = s.tyre;
    s.stats.collisions++;
    s.cornerDirty = true;
    s.pendingSpeed = 0;
    t.speed *= 1 - clamp(speedLoss * p.collisionPenalty, 0, 0.95);
    t.wobble = clamp(t.wobble + wobble, 0, 1);
    this.events.push({ type: "collision", source, major });
    if (major) {
      this.loseTyre();
      return;
    }
    if (s.boosting) {
      s.boosting = false;
      this.events.push({ type: "boostEnd" });
    }
    if (!wall || s.racer !== "Collision") this.setRacer("Collision");
    else s.stateTime = 0;
  }

  // ---------------------------------------------------------------- Boost meter: clean corners

  private updateCorners(): void {
    const s = this.state;
    const p = this.profile;
    const driving = s.racer === "Rolling" || s.racer === "Boost";
    const hard = s.stress >= CORNER_START_STRESS && s.tyre.speed >= CORNER_MIN_SPEED;
    if (hard && driving) {
      s.cornerTime += dt;
      return;
    }
    if (s.cornerTime > 0 && (s.stress < CORNER_END_STRESS || !driving || s.tyre.speed < CORNER_MIN_SPEED)) {
      if (driving && !s.cornerDirty && s.cornerTime >= CLEAN_CORNER_MIN_TIME) {
        s.stats.cleanCorners++;
        this.gainMeter("cleanCorner", p.fillCleanCorner);
      }
      s.cornerTime = 0;
      s.cornerDirty = false;
    } else if (!driving && s.cornerTime === 0) {
      s.cornerDirty = false;
    }
  }

  // ---------------------------------------------------------------- Lost Tyre / Recovering

  private updateLostTyre(): void {
    const s = this.state;
    const t = s.tyre;
    const k = s.kid;

    t.fall = Math.min(1, t.fall + dt / LOST_FALL_TIME);
    t.tilt = t.fallSide * (Math.PI / 2) * (1 - (1 - t.fall) * (1 - t.fall));
    t.speed = Math.max(0, t.speed - LOST_TYRE_DRAG * dt);
    t.heading = wrapAngle(t.heading + t.fallSide * 0.25 * dt);
    t.x += Math.cos(t.heading) * t.speed * dt;
    t.y += Math.sin(t.heading) * t.speed * dt;
    this.keepTyreOnRoad();

    // The kid stays on their feet and runs out of momentum.
    k.speed = Math.max(0, k.speed - KID_BRAKE * dt);
    k.x += Math.cos(k.heading) * k.speed * dt;
    k.y += Math.sin(k.heading) * k.speed * dt;

    if (s.stateTime >= LOST_PAUSE && (t.speed < 0.3 || s.stateTime >= LOST_MAX_TIME)) {
      t.speed = 0;
      this.setRacer("Recovering");
    }
  }

  private updateRecovering(): void {
    const s = this.state;
    const p = this.profile;
    const t = s.tyre;
    const k = s.kid;

    // Tyre keeps settling if it is still moving.
    if (t.speed > 0) {
      t.speed = Math.max(0, t.speed - LOST_TYRE_DRAG * dt);
      t.x += Math.cos(t.heading) * t.speed * dt;
      t.y += Math.sin(t.heading) * t.speed * dt;
      this.keepTyreOnRoad();
    }

    if (!s.grabbed) {
      const dx = t.x - k.x;
      const dy = t.y - k.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= PICKUP_DISTANCE) {
        s.grabbed = true;
        s.stateTime = 0;
        k.speed = 0;
        t.speed = 0;
      } else {
        k.heading = Math.atan2(dy, dx);
        k.speed = p.recoverRunSpeed;
        const step = Math.min(dist - PICKUP_DISTANCE + 0.01, k.speed * dt);
        k.x += (dx / dist) * step;
        k.y += (dy / dist) * step;
      }
      return;
    }

    // Grabbed: stand the Tyre back up, then set it rolling along the road.
    const u = clamp(s.stateTime / PICKUP_TIME, 0, 1);
    t.fall = 1 - u;
    t.tilt = t.fallSide * (Math.PI / 2) * t.fall;
    if (u >= 1) {
      const q = queryTrack(this.track, t.x, t.y, s.trackIndex);
      t.heading = Math.atan2(q.tangent.y, q.tangent.x);
      t.speed = p.restartSpeed;
      t.wobble = 0;
      t.tilt = 0;
      t.fall = 0;
      k.heading = t.heading;
      k.speed = t.speed;
      const spot = kidSpot(t.x, t.y, t.heading);
      k.x = spot.x;
      k.y = spot.y;
      s.pendingSpeed = 0;
      s.pushTimer = 0;
      s.steer = 0;
      s.cornerTime = 0;
      s.cornerDirty = false;
      s.grabbed = false;
      this.events.push({ type: "recovered" });
      this.setRacer("Rolling");
    }
  }

  private keepTyreOnRoad(): void {
    const t = this.state.tyre;
    const q = queryTrack(this.track, t.x, t.y, this.state.trackIndex);
    const limit = this.track.halfWidth - tyreRadius;
    if (Math.abs(q.lateral) > limit) {
      const side = Math.sign(q.lateral);
      const over = Math.abs(q.lateral) - limit;
      t.x -= side * q.tangent.y * over;
      t.y -= side * -q.tangent.x * over;
      t.speed *= 0.6;
    }
  }

  private updateProgress(): void {
    const s = this.state;
    const q = queryTrack(this.track, s.tyre.x, s.tyre.y, s.trackIndex);
    s.trackIndex = q.index;
    let ds = q.s - s.progress.s;
    if (ds > this.track.length / 2) ds -= this.track.length;
    else if (ds < -this.track.length / 2) ds += this.track.length;
    if (ds > 0) s.stats.distance += ds;
    s.progress.s = q.s;
    s.progress.lateral = q.lateral;
  }
}

/**
 * Timing quality of a manual Push, from the time since the last one.
 * Spamming is weak, the interval is best, waiting too long loses a little.
 */
export function pushQuality(sinceLast: number, interval: number): number {
  const r = sinceLast / interval;
  if (r < 0.5) return 0.35;
  if (r < 0.8) return 0.7;
  if (r < 0.9) return 1;
  if (r <= 1.1) return 1.15;
  if (r <= 1.4) return 1;
  return 0.8;
}

import { DEFAULT_PROFILE, RACE_RULES, SIM_CONSTANTS, SIM_RULES, type StatProfile } from "./config";
import { clamp } from "./math";
import { sampleTrack, type Track } from "./track";
import type { ObstacleStatus, SimEvent, SimInput, SimState } from "./types";
import type { SimContext } from "./context";
import { updateBoost, updateCorners } from "./boostMeter";
import { collideObstacles, collideWalls } from "./collision";
import { updateFinished } from "./finish";
import { followWithKid, kidSpot } from "./kid";
import { updateLaps } from "./laps";
import { updateProgress } from "./progress";
import { updatePush, updateSpeed } from "./push";
import { setRacer, transitionAttached } from "./racerState";
import { updateLostTyre, updateRecovering } from "./recovery";
import { moveTyre, slewSteer, turnRate } from "./steering";
import { updateWobble } from "./wobble";

const { dt } = SIM_CONSTANTS;
const R = SIM_RULES;

export interface SimOptions {
  track: Track;
  profile?: StatProfile;
  /** Laps before the race is Finished. Defaults to RACE_RULES.lapCount. */
  lapCount?: number;
}

/** Pose at the previous tick, for render interpolation. */
export interface PrevPose {
  kidX: number;
  kidY: number;
  kidHeading: number;
  tyreX: number;
  tyreY: number;
  tyreHeading: number;
  tilt: number;
}

/**
 * The fixed-step simulation. This class only decides the order of a step, keeps
 * the time accumulator and the event queue; every rule lives in its own module.
 */
export class Sim {
  readonly track: Track;
  /** Pose at the previous tick, for render interpolation. */
  prev: PrevPose;
  /** Render interpolation factor 0..1 after advance(). */
  alpha = 0;
  private readonly ctx: SimContext;
  private accumulator = 0;

  constructor(opts: SimOptions) {
    this.track = opts.track;
    this.ctx = { track: opts.track, lapCount: opts.lapCount ?? RACE_RULES.lapCount, profile: opts.profile ?? { ...DEFAULT_PROFILE }, state: initialState(opts.track), events: [] };
    this.prev = this.capturePrev();
  }

  /** The Racer's stat profile. Replaceable so the tuning panel can change it live. */
  get profile(): StatProfile {
    return this.ctx.profile;
  }
  set profile(p: StatProfile) {
    this.ctx.profile = p;
  }

  get state(): SimState {
    return this.ctx.state;
  }
  set state(s: SimState) {
    this.ctx.state = s;
  }

  reset(): void {
    this.ctx.state = initialState(this.track);
    this.prev = this.capturePrev();
    this.accumulator = 0;
    this.alpha = 0;
    this.ctx.events = [];
  }

  drainEvents(): SimEvent[] {
    const e = this.ctx.events;
    this.ctx.events = [];
    return e;
  }

  /**
   * Like drainEvents, but copies the pending events into the caller's array
   * (from index 0) and returns how many, so a render loop can reuse one array
   * and allocate nothing. Entries past the returned count are stale: ignore them.
   */
  drainEventsInto(out: SimEvent[]): number {
    const events = this.ctx.events;
    const n = events.length;
    for (let i = 0; i < n; i++) out[i] = events[i]!;
    events.length = 0;
    return n;
  }

  /**
   * Feed a frame's worth of time and the current input. Runs as many fixed steps
   * as fit. Deterministic in the input sequence per step; the frame split only
   * decides how many steps run.
   */
  advance(frameSeconds: number, input: SimInput): number {
    this.accumulator += clamp(frameSeconds, 0, SIM_CONSTANTS.maxFrameSeconds);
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

  private capturePrev(): PrevPose {
    const { kid, tyre } = this.ctx.state;
    return { kidX: kid.x, kidY: kid.y, kidHeading: kid.heading, tyreX: tyre.x, tyreY: tyre.y, tyreHeading: tyre.heading, tilt: tyre.tilt };
  }

  /** One fixed step. */
  step(rawInput: SimInput): void {
    const ctx = this.ctx;
    const s = ctx.state;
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
      if (pushPressed || input.boost || Math.abs(input.steer) > R.readySteerStart) {
        setRacer(ctx, "Rolling");
        s.race.lapStartTime = s.time;
      } else return;
    }

    if (s.racer === "Finished") updateFinished(ctx);
    else if (s.racer === "LostTyre") updateLostTyre(ctx);
    else if (s.racer === "Recovering") updateRecovering(ctx);
    else this.stepAttached(input, pushPressed, correctPressed);

    updateProgress(ctx);
    updateLaps(ctx);
  }

  /** Rolling, Wobble, Boost or Collision: the Tyre is attached and the player is driving. */
  private stepAttached(input: SimInput, pushPressed: boolean, correctPressed: boolean): void {
    const ctx = this.ctx;
    const { state: s, profile: p } = ctx;

    slewSteer(ctx, input.steer);
    updateBoost(ctx, input.boost);
    const cap = p.topSpeed * (s.boosting ? p.boostSpeedMult : 1);
    updatePush(ctx, input, pushPressed, cap);
    updateSpeed(ctx, cap);
    const rate = turnRate(ctx);
    const drift = updateWobble(ctx, correctPressed);
    moveTyre(ctx, rate + drift);

    collideWalls(ctx);
    collideObstacles(ctx);
    followWithKid(ctx);
    updateCorners(ctx);
    transitionAttached(ctx);
  }
}

function initialState(track: Track): SimState {
  const start = sampleTrack(track, track.startArc);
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
    wallSliding: false,
    kidScraping: false,
    obstacleStatus: track.obstacles.map((): ObstacleStatus => 0),
    progress: { s: track.startArc, lateral: 0 },
    trackIndex: track.startArc,
    stats: { distance: 0, cleanCorners: 0, nearMisses: 0, wobblesSaved: 0, collisions: 0, lostTyres: 0, pushes: 0 },
    race: { lap: 0, nextCheckpoint: 0, lastArc: track.startArc, lapStartTime: 0, progress: 0, finishTime: null },
  };
}

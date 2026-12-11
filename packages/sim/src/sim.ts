import { DEFAULT_PROFILE, RACE_RULES, SIM_CONSTANTS, type StatProfile } from "./config";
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

export interface SimOptions {
  track: Track;
  profile?: StatProfile;
  /** Laps before the race is Finished. Defaults to RACE_RULES.lapCount. */
  lapCount?: number;
  /** Seconds of 3-2-1 before Go. Defaults to RACE_RULES.countdownSeconds; 0 starts at once. */
  countdown?: number;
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
    this.ctx = { track: opts.track, lapCount: opts.lapCount ?? RACE_RULES.lapCount, countdownSeconds: opts.countdown ?? RACE_RULES.countdownSeconds, profile: opts.profile ?? { ...DEFAULT_PROFILE }, state: undefined as unknown as SimState, events: [] };
    this.ctx.state = initialState(opts.track, this.ctx.countdownSeconds);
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
    this.ctx.state = initialState(this.track, this.ctx.countdownSeconds);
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
    // Keeping the held flags current means a button held through the countdown is not a press at Go.
    const pushPressed = input.push && !s.prevPushHeld;
    const correctPressed = input.correct && !s.prevCorrectHeld;
    s.prevPushHeld = input.push;
    s.prevCorrectHeld = input.correct;

    if (s.phase === "Countdown") {
      this.stepCountdown();
      return;
    }
    s.time += dt;
    s.stateTime += dt;
    if (s.racer === "Ready") this.startRace(); // only with no countdown: Go on the first step

    if (s.racer === "Finished") updateFinished(ctx);
    else if (s.racer === "LostTyre") updateLostTyre(ctx);
    else if (s.racer === "Recovering") updateRecovering(ctx);
    else this.stepAttached(input, pushPressed, correctPressed);

    updateProgress(ctx);
    updateLaps(ctx);
  }

  /** One countdown step: tick events on whole seconds, then Go. Time stays 0 so the timers start at Go. */
  private stepCountdown(): void {
    const ctx = this.ctx;
    const s = ctx.state;
    const goTick = countdownSteps(ctx.countdownSeconds);
    const stepsLeftBefore = goTick - (s.tick - 1);
    if (stepsLeftBefore % stepsPerSecond() === 0) ctx.events.push({ type: "countdownTick", count: stepsLeftBefore / stepsPerSecond() });
    s.countdownRemaining = Math.max(0, (goTick - s.tick) * dt);
    if (s.tick >= goTick) this.startRace();
  }

  /** Go: every Racer leaves Ready from the same baseline and the timers start. */
  private startRace(): void {
    const ctx = this.ctx;
    ctx.state.phase = "Racing";
    ctx.state.countdownRemaining = 0;
    ctx.state.race.lapStartTime = ctx.state.time;
    ctx.events.push({ type: "raceStarted" });
    setRacer(ctx, "Rolling");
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

const stepsPerSecond = (): number => Math.round(1 / dt);
const countdownSteps = (seconds: number): number => Math.round(seconds * stepsPerSecond());

function initialState(track: Track, countdownSeconds: number): SimState {
  const start = sampleTrack(track, track.startArc);
  const heading = Math.atan2(start.tangent.y, start.tangent.x);
  return {
    tick: 0,
    phase: countdownSteps(countdownSeconds) > 0 ? "Countdown" : "Racing",
    countdownRemaining: countdownSteps(countdownSeconds) * dt,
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

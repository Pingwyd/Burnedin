import { DEFAULT_PROFILE, RACE_RULES, SIM_CONSTANTS, type StatProfile } from "./config";
import { clamp, deriveSeed } from "./math";
import { sampleTrack, type GridSlot, type Track } from "./track";
import type { ObstacleStatus, RacerSim, SimEvent, SimInput, SimState } from "./types";
import { NEUTRAL_INPUT } from "./types";
import type { RacerContext } from "./context";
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
import { rankRacers } from "./ranking";
import { createContactState, resolveRacerContacts, type ContactState } from "./racerContact";
import { aiDecide, createAiState, type AiState, type AiView } from "./ai/controller";
import type { AiSkill } from "./ai/config";

const { dt } = SIM_CONSTANTS;

export interface SimOptions {
  track: Track;
  /** Profile of Racer 0 (and of every Racer when `profiles` is not given). Defaults to DEFAULT_PROFILE. */
  profile?: StatProfile;
  /** One profile per Racer; its length is the number of Racers. Index 0 is the player. */
  profiles?: StatProfile[];
  /** Laps before the race is Finished. Defaults to RACE_RULES.lapCount. */
  lapCount?: number;
  /** Seconds of 3-2-1 before Go. Defaults to RACE_RULES.countdownSeconds; 0 starts at once. */
  countdown?: number;
  /**
   * AI skill per Racer index; null or missing means a human-driven Racer (its input comes from `step`).
   * An AI Racer's input comes from the AI controller and the matching entry given to `step` is ignored.
   */
  ai?: readonly (AiSkill | null | undefined)[];
  /** Seed for the AI Racers' randomness; the same seed and inputs replay the same race. Default 0. */
  seed?: number;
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
 * It runs one or more Racers; index 0 is the player.
 */
export class Sim {
  readonly track: Track;
  /** Pose of every Racer at the previous tick, for render interpolation. */
  readonly prevPoses: PrevPose[];
  /** Render interpolation factor 0..1 after advance(). */
  alpha = 0;
  private state_: SimState;
  private readonly contexts: RacerContext[];
  private readonly events: SimEvent[] = [];
  private readonly aiSkills: readonly (AiSkill | null | undefined)[];
  private readonly seed: number;
  private aiStates: (AiState | null)[] = [];
  /** Index of the first human Racer: the one AI Racers ease off for. -1 if every Racer is AI. */
  private readonly playerIndex: number;
  private readonly aiView: AiView;
  private readonly rankOrder: number[] = [];
  private readonly places: number[] = [];
  private readonly lapCount: number;
  private readonly countdownSeconds: number;
  private contact: ContactState;
  private accumulator = 0;
  /** Sanitised inputs, one per Racer, reused every step. */
  private readonly inputs: SimInput[];

  constructor(opts: SimOptions) {
    this.track = opts.track;
    this.lapCount = opts.lapCount ?? RACE_RULES.lapCount;
    this.countdownSeconds = opts.countdown ?? RACE_RULES.countdownSeconds;
    const profiles = opts.profiles ?? [opts.profile ?? { ...DEFAULT_PROFILE }];
    if (profiles.length === 0) throw new Error("A Sim needs at least one Racer");
    if (profiles.length > opts.track.startGrid.length) throw new Error(`The start grid has ${opts.track.startGrid.length} slots for ${profiles.length} Racers`);
    this.aiSkills = opts.ai ?? [];
    this.seed = opts.seed ?? 0;
    this.playerIndex = profiles.findIndex((_, i) => !this.aiSkills[i]);
    this.state_ = initialState(opts.track, profiles.length, this.countdownSeconds);
    this.aiStates = this.makeAiStates();
    this.contact = createContactState(profiles.length);
    this.aiView = { track: opts.track, profile: profiles[0]!, racer: this.state_.racers[0]!, phase: this.state_.phase, leadOverPlayer: null };
    this.contexts = profiles.map((profile, index) => ({
      track: opts.track,
      lapCount: this.lapCount,
      index,
      profile,
      state: this.state_.racers[index]!,
      clock: this.state_,
      events: this.events,
    }));
    this.prevPoses = profiles.map(() => emptyPose());
    this.inputs = profiles.map(() => ({ ...NEUTRAL_INPUT }));
    for (let i = 0; i < profiles.length; i++) this.aiInputs.push({ ...NEUTRAL_INPUT });
    this.capturePrev();
  }

  private makeAiStates(): (AiState | null)[] {
    return this.state_.racers.map((_, i) => {
      const skill = this.aiSkills[i];
      return skill ? createAiState(this.track, skill, deriveSeed(this.seed, i)) : null;
    });
  }

  /** True if Racer `index` is driven by the AI controller. */
  isAi(index: number): boolean {
    return this.aiStates[index] !== null && this.aiStates[index] !== undefined;
  }

  /** Number of Racers. */
  get racerCount(): number {
    return this.contexts.length;
  }

  /** The player's Racer state (index 0). */
  get player(): RacerSim {
    return this.state_.racers[0]!;
  }

  /** The player's stat profile. Replaceable so the tuning panel can change it live. */
  get profile(): StatProfile {
    return this.contexts[0]!.profile;
  }
  set profile(p: StatProfile) {
    this.contexts[0]!.profile = p;
  }

  /** Stat profile of Racer `index`. */
  profileOf(index: number): StatProfile {
    return this.contexts[index]!.profile;
  }

  /** Racer indices from first place to last (Finished Racers by finish time, the rest by race progress). Reused array: read, do not keep. */
  order(): readonly number[] {
    return rankRacers(this.state_.racers, this.rankOrder);
  }

  /** Each Racer's place, 1 = first: `positions()[i]` is Racer i's place. Reused array: read, do not keep. */
  positions(): readonly number[] {
    const order = this.order();
    for (let place = 0; place < order.length; place++) this.places[order[place]!] = place + 1;
    return this.places;
  }

  get state(): SimState {
    return this.state_;
  }

  /** Pose of the player at the previous tick. */
  get prev(): PrevPose {
    return this.prevPoses[0]!;
  }

  reset(): void {
    this.state_ = initialState(this.track, this.contexts.length, this.countdownSeconds);
    this.contexts.forEach((ctx, i) => {
      ctx.state = this.state_.racers[i]!;
      ctx.clock = this.state_;
    });
    this.aiStates = this.makeAiStates();
    this.contact = createContactState(this.contexts.length);
    this.capturePrev();
    this.accumulator = 0;
    this.alpha = 0;
    this.events.length = 0;
  }

  drainEvents(): SimEvent[] {
    const out = this.events.slice();
    this.events.length = 0;
    return out;
  }

  /**
   * Like drainEvents, but copies the pending events into the caller's array
   * (from index 0) and returns how many, so a render loop can reuse one array
   * and allocate nothing. Entries past the returned count are stale: ignore them.
   */
  drainEventsInto(out: SimEvent[]): number {
    const events = this.events;
    const n = events.length;
    for (let i = 0; i < n; i++) out[i] = events[i]!;
    events.length = 0;
    return n;
  }

  /**
   * Feed a frame's worth of time and the current input. Runs as many fixed steps
   * as fit. Deterministic in the input sequence per step; the frame split only
   * decides how many steps run. One input is for the player; an array is one per Racer.
   */
  advance(frameSeconds: number, input: SimInput | readonly SimInput[]): number {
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

  private capturePrev(): void {
    const racers = this.state_.racers;
    for (let i = 0; i < racers.length; i++) {
      const { kid, tyre } = racers[i]!;
      const p = this.prevPoses[i];
      if (!p) continue;
      p.kidX = kid.x;
      p.kidY = kid.y;
      p.kidHeading = kid.heading;
      p.tyreX = tyre.x;
      p.tyreY = tyre.y;
      p.tyreHeading = tyre.heading;
      p.tilt = tyre.tilt;
    }
  }

  /**
   * One fixed step. Pass one input for a single Racer, or one per Racer (a
   * missing entry is neutral).
   */
  step(rawInputs: SimInput | readonly SimInput[]): void {
    const s = this.state_;
    const given = Array.isArray(rawInputs) ? (rawInputs as readonly SimInput[]) : [rawInputs as SimInput];
    this.capturePrev();
    s.tick++;
    // Keeping the held flags current means a button held through the countdown is not a press at Go.
    const pushPressed: boolean[] = this.pressed.push;
    const correctPressed: boolean[] = this.pressed.correct;
    for (let i = 0; i < this.contexts.length; i++) {
      const raw = this.aiInput(i) ?? given[i] ?? NEUTRAL_INPUT;
      const input = this.inputs[i]!;
      input.steer = clamp(Number.isFinite(raw.steer) ? raw.steer : 0, -1, 1);
      input.push = raw.push;
      input.boost = raw.boost;
      input.correct = raw.correct;
      input.autoPush = raw.autoPush;
      const r = s.racers[i]!;
      pushPressed[i] = input.push && !r.prevPushHeld;
      correctPressed[i] = input.correct && !r.prevCorrectHeld;
      r.prevPushHeld = input.push;
      r.prevCorrectHeld = input.correct;
    }

    if (s.phase === "Countdown") {
      this.stepCountdown();
      return;
    }
    s.time += dt;
    for (const r of s.racers) r.stateTime += dt;
    if (s.racers[0]!.racer === "Ready") this.startRace(); // only with no countdown: Go on the first step

    for (let i = 0; i < this.contexts.length; i++) {
      const ctx = this.contexts[i]!;
      const r = ctx.state;
      if (r.racer === "Finished") updateFinished(ctx);
      else if (r.racer === "LostTyre") updateLostTyre(ctx);
      else if (r.racer === "Recovering") updateRecovering(ctx);
      else stepAttached(ctx, this.inputs[i]!, pushPressed[i]!, correctPressed[i]!);
    }
    // The one rule that sees several Racers: after everyone has moved, before progress is measured.
    resolveRacerContacts(s, this.track, this.contact, this.events);
    for (const ctx of this.contexts) {
      updateProgress(ctx);
      updateLaps(ctx);
    }
  }

  /** The AI's input for Racer `i` this step, or null if a human drives it. */
  private aiInput(i: number): SimInput | null {
    const ai = this.aiStates[i];
    if (!ai) return null;
    const v = this.aiView;
    const s = this.state_;
    v.profile = this.contexts[i]!.profile;
    v.racer = s.racers[i]!;
    v.racers = s.racers;
    v.index = i;
    v.phase = s.phase;
    v.leadOverPlayer = this.playerIndex < 0 ? null : (v.racer.race.progress - s.racers[this.playerIndex]!.race.progress) * this.track.length;
    return aiDecide(v, ai, this.aiInputs[i]!);
  }

  private readonly aiInputs: SimInput[] = [];
  private readonly pressed = { push: [] as boolean[], correct: [] as boolean[] };

  /** One countdown step: tick events on whole seconds, then Go. Time stays 0 so the timers start at Go. */
  private stepCountdown(): void {
    const s = this.state_;
    const goTick = countdownSteps(this.countdownSeconds);
    const stepsLeftBefore = goTick - (s.tick - 1);
    if (stepsLeftBefore % stepsPerSecond() === 0) this.events.push({ type: "countdownTick", count: stepsLeftBefore / stepsPerSecond() });
    s.countdownRemaining = Math.max(0, (goTick - s.tick) * dt);
    if (s.tick >= goTick) this.startRace();
  }

  /** Go: every Racer leaves Ready from the same baseline and the timers start. */
  private startRace(): void {
    const s = this.state_;
    s.phase = "Racing";
    s.countdownRemaining = 0;
    this.events.push({ type: "raceStarted" });
    for (const ctx of this.contexts) {
      ctx.state.race.lapStartTime = s.time;
      setRacer(ctx, "Rolling");
    }
  }
}

/** Rolling, Wobble, Boost or Collision: the Tyre is attached and the Racer is driving. */
function stepAttached(ctx: RacerContext, input: SimInput, pushPressed: boolean, correctPressed: boolean): void {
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

const stepsPerSecond = (): number => Math.round(1 / dt);
const countdownSteps = (seconds: number): number => Math.round(seconds * stepsPerSecond());

function emptyPose(): PrevPose {
  return { kidX: 0, kidY: 0, kidHeading: 0, tyreX: 0, tyreY: 0, tyreHeading: 0, tilt: 0 };
}

function initialState(track: Track, racerCount: number, countdownSeconds: number): SimState {
  const racers: RacerSim[] = [];
  for (let i = 0; i < racerCount; i++) racers.push(initialRacer(track, track.startGrid[i]!));
  return {
    tick: 0,
    phase: countdownSteps(countdownSeconds) > 0 ? "Countdown" : "Racing",
    countdownRemaining: countdownSteps(countdownSeconds) * dt,
    time: 0,
    racers,
  };
}

function initialRacer(track: Track, slot: GridSlot): RacerSim {
  const arc = track.startArc - slot.back;
  const at = sampleTrack(track, arc);
  const heading = Math.atan2(at.tangent.y, at.tangent.x);
  // Left of travel in a y-down world is (ty, -tx).
  const start = { x: at.x + at.tangent.y * slot.lateral, y: at.y - at.tangent.x * slot.lateral };
  return {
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
    progress: { s: arc, lateral: slot.lateral },
    trackIndex: Math.round(arc),
    stats: { distance: 0, cleanCorners: 0, nearMisses: 0, wobblesSaved: 0, collisions: 0, lostTyres: 0, pushes: 0 },
    race: { lap: 0, nextCheckpoint: 0, lastArc: arc, lapStartTime: 0, progress: 0, finishTime: null },
  };
}

import { RACE_RULES } from "./config";
import { stopBoost } from "./boostMeter";
import { setRacer } from "./racerState";
import { emit, type RacerContext } from "./context";

/** Signed difference a - b on a loop of `length`, in [-length/2, length/2). */
function wrapDelta(d: number, length: number): number {
  const m = ((d % length) + length) % length;
  return m >= length / 2 ? m - length : m;
}

/** True if a forward move of `ds` metres from arc `from` passed the gate at arc `gate`. */
function crossedForward(from: number, ds: number, gate: number, length: number): boolean {
  const ahead = (((gate - from) % length) + length) % length;
  return ahead > 0 && ahead <= ds;
}

/** Arc length of the gate after `index` Checkpoints have been passed (the line is gate `count`). */
function gateArc(ctx: RacerContext, index: number): number {
  const { checkpoints, startArc } = ctx.track;
  return index < checkpoints.length ? checkpoints[index]! : startArc;
}

/** Distance (m) along the Lap, from the start line, of gate `index`. */
function gateLapDistance(ctx: RacerContext, index: number): number {
  const { track } = ctx;
  if (index >= track.checkpoints.length) return track.length;
  return (((track.checkpoints[index]! - track.startArc) % track.length) + track.length) % track.length;
}

/**
 * Circuit Race rules for one step: pass the next gate if the Tyre crossed it
 * forwards, count a Lap when the line follows every Checkpoint, finish after
 * `lapCount` Laps, and update the validated race progress. Does nothing on a
 * Track without Checkpoints.
 */
export function updateLaps(ctx: RacerContext): void {
  const { state: s, track } = ctx;
  const r = s.race;
  if (track.checkpoints.length === 0 || s.racer === "Finished") return;

  const arc = s.progress.s;
  const ds = wrapDelta(arc - r.lastArc, track.length);
  if (ds > 0 && ds <= RACE_RULES.maxProgressStep && crossedForward(r.lastArc, ds, gateArc(ctx, r.nextCheckpoint), track.length)) {
    passGate(ctx);
  } else if (ds > 0 && ds <= RACE_RULES.maxProgressStep) {
    reportMissed(ctx, ds);
  }
  r.lastArc = arc;
  if (r.finishTime === null) r.progress = raceProgress(ctx);
}

/**
 * A forward step that crossed a gate beyond the owed one skipped it: emit
 * `checkpointMissed` with the owed index. Gates already passed this Lap, and the
 * line while nothing is owed (next is Checkpoint 0), are plain re-crossings.
 */
function reportMissed(ctx: RacerContext, ds: number): void {
  const { state: s, track } = ctx;
  const r = s.race;
  const gates = track.checkpoints.length;
  // The line is gate `gates`; it only skips something when a Checkpoint beyond 0 is owed.
  const first = r.nextCheckpoint + 1;
  for (let g = first; g <= gates; g++) {
    if (g === gates && r.nextCheckpoint === 0) continue;
    if (crossedForward(r.lastArc, ds, gateArc(ctx, g), track.length)) {
      emit(ctx, { type: "checkpointMissed", index: r.nextCheckpoint, lap: r.lap });
      return;
    }
  }
}

function passGate(ctx: RacerContext): void {
  const { state: s, track } = ctx;
  const r = s.race;
  if (r.nextCheckpoint < track.checkpoints.length) {
    emit(ctx, { type: "checkpointPassed", index: r.nextCheckpoint, lap: r.lap });
    r.nextCheckpoint++;
    return;
  }
  r.lap++;
  r.nextCheckpoint = 0;
  emit(ctx, { type: "lapCompleted", lap: r.lap, lapTime: ctx.clock.time - r.lapStartTime });
  r.lapStartTime = ctx.clock.time;
  if (r.lap >= ctx.lapCount) finishRace(ctx);
}

function finishRace(ctx: RacerContext): void {
  const { state: s } = ctx;
  s.race.finishTime = ctx.clock.time;
  s.race.progress = ctx.lapCount;
  emit(ctx, { type: "raceFinished", time: ctx.clock.time });
  stopBoost(ctx);
  s.tyre.wobble = 0;
  s.tyre.tilt = 0;
  s.stress = 0;
  s.pendingSpeed = 0;
  setRacer(ctx, "Finished");
}

/**
 * Completed Laps plus the fraction of the current Lap, measured from the last
 * gate passed and capped at the next one, so a shortcut that skips a Checkpoint
 * gains nothing until that Checkpoint is passed.
 */
function raceProgress(ctx: RacerContext): number {
  const { state: s, track } = ctx;
  const r = s.race;
  const base = r.nextCheckpoint === 0 ? 0 : gateLapDistance(ctx, r.nextCheckpoint - 1);
  const cap = gateLapDistance(ctx, r.nextCheckpoint);
  const baseArc = track.startArc + base;
  const offset = wrapDelta(s.progress.s - baseArc, track.length);
  const lapDistance = base + Math.min(offset, cap - base);
  return Math.max(0, r.lap + lapDistance / track.length);
}

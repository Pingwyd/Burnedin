# Core lane handoff

Last updated after the kid follow fix, `checkpointMissed` and the 3-2-1 countdown. Read `CLAUDE.md`, `docs/decisions.md` and `docs/tuning.md` first.

## Current state
Playable greybox: one Racer (kid beside a separate upright Tyre, joined by a Stick) on a closed test loop with potholes, stones and speed bumps. Racer states: Ready, Rolling, Wobble, Boost, Collision, Lost Tyre, Recovering, Finished (after the last Lap). Camera 3/4 vs Chase and Push auto vs manual are in-game toggles. Dev tuning panel (key T). `pnpm lint`, `typecheck`, `test` pass; 80 sim tests (incl. the golden replay).

## Module map
`packages/sim/src` (pure, no DOM/Phaser; ESLint and `scripts/check-sim-purity.mjs` enforce it):
- `config.ts`: `StatProfile` (per-Racer tunables) + `DEFAULT_PROFILE` + `TUNABLES` slider metadata; `SIM_RULES` (world rules); `SIM_CONSTANTS`; `OBSTACLE_TEMPLATES`; `TRACK_RULES` (track build and search numbers).
- `types.ts`: `SimInput`, `SimState`, `RacerState`, `SimEvent`.
- `sim.ts`: the `Sim` class only: step order, time accumulator, event queue, reset, `prev` pose for interpolation. `profile` and `state` are accessors onto the shared context.
- `context.ts`: `SimContext` (track, profile, state, events), the one argument every rule function takes.
- Rule modules, plain functions over `SimContext`:
  - `racerState.ts`: `setRacer`, `loseTyre` (entry rule), `transitionAttached` (Rolling / Wobble / Boost / Collision transitions).
  - `steering.ts`: steer slew, turn rate and stress, `moveTyre`.
  - `push.ts`: Push timing quality, manual/auto Push, queued speed to real speed, drag and speed cap.
  - `wobble.ts`: Wobble build/decay, correction taps, tilt, drift.
  - `boostMeter.ts`: Boost start/hold/drain, meter gain, clean-corner awards.
  - `collision.ts`: wall contact, `keepTyreOnRoad`, obstacle contact and near misses, hit effects.
  - `recovery.ts`: Lost Tyre fall, Recovering (kid runs, grabs, stands the Tyre up), restart.
  - `kid.ts`: `kidSpot`, `followWithKid` (picks the side spot, or directly behind the Tyre when the side spot would be inside a wall), `keepKidInWorld` (kid collision + `kidScrape` event; used in every Racer state).
  - `progress.ts`: track progress and distance.
  - `laps.ts`: Circuit Race rules. Passes the next gate (Checkpoint or start line) when progress crosses it forwards in one step of at most `RACE_RULES.maxProgressStep`; a Lap counts only after every Checkpoint in order; finishes after `lapCount` Laps. Keeps `state.race` (lap, nextCheckpoint, lastArc, lapStartTime, finishTime, `progress`). `race.progress` = Laps + fraction of the Lap, measured from the last gate passed and capped at the next one, so a shortcut gains nothing: rank on it. Does nothing on a Track with no Checkpoints.
  - Race start lives in `sim.ts` (`stepCountdown`, `startRace`): see Gotchas.
  - `finish.ts`: Finished: the Tyre coasts to a stop on the road, input ignored.
- `track.ts`: loop built from a Catmull-Rom spline, `queryTrack` (windowed nearest centreline), the greybox track data.
- `math.ts`: vector/angle/easing helpers.
- `wallSlide.test.ts`, `laps.test.ts`, `events.test.ts`, `kidCollision.test.ts`: wall slide, Laps/Checkpoints, `drainEventsInto`.
- `sim.test.ts`: steering, Push, Boost meter, state transitions, determinism, wall-hit pose bound.
- `golden.test.ts` + `golden-state.json`: scripted ~1900-step replay (Push, Boost, a corrected Wobble, a Wobble ending in Lost Tyre (seeded by hand, like the corrected one) -> Recovering -> Rolling, wall and bump hits, near misses). Its final `SimState` and event list must not change in a refactor; regenerate with `vitest -u` only for an intentional behaviour change, and say why in the commit. The corrected Wobble is set up by hand (`setup` sets `tyre.wobble`), because cornering rarely reaches Wobble on the greybox track.

`apps/web/src` (reads input, feeds the sim, draws it):
- `main.ts`: Phaser boot; Phaser only provides canvas and loop (its input is off).
- `game.ts`: glue: input -> `sim.advance` -> camera -> draw -> HUD.
- `input.ts`: keyboard + touch -> one `SimInput` per frame, with latched presses.
- `view.ts`: camera and projection (`project(wx, wy, wz)`).
- `render.ts`: draws road, obstacles, Tyre, kid, Stick with Phaser Graphics.
- `ui.ts` + `style.css`: DOM HUD, toggles, touch pad and buttons, tuning panel, help.
- `settings.ts`: camera, Push mode and slider values in localStorage (dropped when the tunable set changes).

## Gotchas and design choices
- **Wall hits ease the heading.** `collideWalls` pushes the Tyre back inside the edge and turns the heading toward the wall tangent by at most `wallSlideTurnRate` x dt per step (0.04 rad at 2.5 rad/s). `state.wallSliding` is true while contact continues: the scrape or Collision is charged once on first contact, then only `wallSlideScrub` drag. A hard hit (Lost Tyre) still triggers on first contact. A wall hit no longer starts a Wobble by itself in the golden route, so the golden's Lost Tyre segment seeds its Wobble by hand.
- **Laps.** The start/finish line is `track.startArc` (the Racer starts on it); `track.checkpoints` are arc lengths in Lap order, built from `TrackDef.checkpoints` fractions (validated rising). Gates are checked on centreline progress, not lateral position. Reversing never passes or un-passes a gate; a jump bigger than `maxProgressStep` passes nothing. Gates are one per step. `Sim` takes `lapCount` (default `RACE_RULES.lapCount` = 2).
- **Events:** `checkpointPassed {index, lap}`, `lapCompleted {lap, lapTime}` (lap = Laps completed, 1-based), `raceFinished {time}`; on the finishing step the order is lapCompleted, raceFinished, then `stateChange` to Finished. Use `sim.drainEventsInto(out)` (copies into the caller's array from index 0, returns the count, entries past it are stale) instead of `drainEvents()` in the frame loop.
- **Countdown (race start).** `state.phase` is `"Countdown" | "Racing"`, a race-wide field, not a `RacerState`: it is the same for every Racer, an AI Racer shares it, and Racer states keep meaning "what this Racer's Tyre is doing". `state.countdownRemaining` is the seconds to Go (0 once Racing). During Countdown a step only counts ticks: nothing moves, input is ignored (held flags still update, so a button held through the countdown is not a press at Go), `state.time` stays 0. At Go (`RACE_RULES.countdownSeconds` = 3 s, or `new Sim({ countdown })`) the phase becomes Racing, the Racer goes Ready -> Rolling, `lapStartTime = time = 0`, so Lap and total timers start at Go. Events: `countdownTick {count}` at 3, 2, 1 (first step of each second), then `raceStarted`. `Ready` now only exists during the countdown; the old "Ready until input" rule is gone (a Racer is Rolling at Go, auto Push starts it, manual Push needs a tap). `countdown: 0` = Go on the first step (the unit tests use this). `reset()` re-runs the countdown.
- **Kid keeps up at speed.** `followWithKid` first moves the kid by the Tyre's velocity (speed x heading x dt), then eases the remaining offset toward the spot at `kidFollow`, so the lag is gone at any speed (test tolerance `kidFollowTolerance` 0.15 m). Standstill, Lost Tyre and Recovering are unchanged (Recovering uses its own kid code).
- **`checkpointMissed {index, lap}`** fires once per forward crossing (one step, at most `maxProgressStep`) of a gate beyond the owed Checkpoint `index`; the start line counts only when a Checkpoint other than 0 is owed. No event on legal passes, reversing, or re-crossing gates already passed this Lap or the line at the Lap's start. A jump over `maxProgressStep` is a teleport and passes/flags nothing.
- **Fixed step:** `Sim.advance(frameSeconds, input)` accumulates time, runs 1/60 s steps (max 8 per frame, then drops the backlog). The same input goes to every step of a frame. `sim.alpha` plus `sim.prev` (pose at the previous step) let `render.ts` interpolate; `sim.state` is the latest step.
- **Input is the whole run:** `autoPush` travels inside `SimInput`, so a recorded input list replays exactly. Push and Correct are edge-triggered in the sim (held state in, press detected there); `input.ts` latches taps shorter than a frame.
- **Kid collision.** `collideKid` (collision.ts, shares the wall-overshoot and push-back code with the Tyre) keeps the kid inside `halfWidth - kidRadius` and out of solid obstacles (stones); potholes and bumps are stepped over. Contact is a scrape, never a hit: the Tyre's speed loses `kidScrapeDrag` per second while attached (a profile tunable on the panel), with no Wobble, Collision state, Lost Tyre or Boost meter loss. `state.kidScraping` + event `kidScrape {source}` on contact start (Web: dust/sound). Applies in Lost Tyre and Recovering too (no drag there). Kid spacing is now `kidBack` 0.55, `kidSide` 0.45 (was 0.5 / 0.95). The golden was regenerated a third time for this (spacing, behind-spot and the new field change the kid's path).
- **Kid and Tyre are separate bodies.** While attached the Tyre is moved by the sim and the kid just eases toward a spot behind-left of it (`kidSpot`). Wall and obstacle collision uses the Tyre only. In Lost Tyre the kid keeps momentum and brakes; in Recovering the kid runs to the Tyre, grabs it, stands it up, then sets it rolling along the track tangent.
- **Steering:** turn rate = steer x speed / (turnRadius + gain x speed); steer input slews. Stress = lateral acceleration / grip.
- **Wobble:** a 0..1 level. Stress over `wobbleThreshold` builds it; calm decays it (not in Wobble state, not while boosting); in Wobble it grows by itself until corrected. At 1 it is a Lost Tyre. Visual tilt = sin(phase) x wobble x max tilt. Correct taps subtract `correctStrength` x (0.5 + stability) with a cooldown.
- **Boost meter** fills on a clean corner (hard cornering for a minimum time with no Wobble, hit or wall touch), a near miss (obstacle edge within margin, not touched) and a corrected Wobble. There is no stamina.
- **Projection:** world is y-down metres with `wz` height. 3/4 = north-up, ground squashed by `tilt`, height scaled 0.85. Chase = camera behind the Tyre's smoothed heading with a perspective divide; points behind the near plane return false and the caller skips that polygon. Upright things (Tyre as a 3D ring, kid as a billboard) go through the same `project`, so both cameras share one draw path.
- **Track query** uses `state.trackIndex` as a search hint; it is a perf aid, not gameplay state. Road strips are drawn from `trackIndex` outward.
- **Determinism caveat:** `Math.sin/cos` may differ across engines; a server-authoritative mode will need a fixed approximation.
- Dev: in `pnpm dev` the page exposes `window.burnedin` (game, phaser). A hidden browser pane throttles `requestAnimationFrame`; drive frames by hand with `game.frame(1/60, gfx)`.

## Known problems from playtest
1. **Camera / track rubber banding** (view lags, then jumps ahead at the outer bounds). Diagnosis from reading the code; not reproduced or fixed. Ranked suspects:
   - `View.update` adds a look-ahead of 2.5 m along the *raw* Tyre heading, then smooths the focus point at a fixed rate. At speed the follow lag is about speed / rate, so the view trails. (Heading is now eased over several steps on wall hits, see gotchas, so this swing should be much smaller; recheck.)
   - ~~Wall push-back snaps the Tyre~~ Checked and ruled out for position: `prev` is the pose after the previous step's push-back, and the push-back only removes part of that step's forward move, so the Tyre never moves more than its pre-hit speed x dt per step (test: "wall hits and the interpolated pose"). The heading used to jump on a wall hit; that is now eased (see gotchas), the speed scrub is still one step.
   - `drawRoad` anchors on `state.trackIndex` (integer, not interpolated, updated in the last step), so road strips pop in and out at the draw-range edge while the camera moves smoothly; this reads as the track jumping.
   - Chase yaw is smoothed at a fixed rate, so it lags in bends and snaps when heading changes sharply.
   Cheapest check: log camera focus vs Tyre position per frame while sliding along a wall.
2. **Magic numbers still inline** (outside `packages/sim`, which is done; move into typed config and list in `docs/tuning.md`):
   - `view.ts`: all camera numbers (14 m view, tilt, 0.6 screen anchor, 0.85 height scale, lead, follow and yaw rates, NEAR 0.6, chase back/height/focal/horizon, boost terms, draw ranges).
   - `render.ts`: every colour, road stride 2, kerb width, wall height, stripe length 4, ring sides 16, Tyre thickness 0.11 and hub 0.5, kid proportions and run animation, Stick end heights, line widths, shadow sizes, wobble-to-colour gain 1.6.
   - `ui.ts` / `style.css` / `input.ts`: steer pad dead zone and travel, toast timings and counts, HUD sizes, key bindings.

## What Web needs to do (after this change)
`apps/web` typecheck and tests still pass unchanged (checked); nothing breaks, but these are now wrong or redundant:
1. **Delete `apps/web/src/race/missedGate.ts`** and use `checkpointMissed {index, lap}` instead (toast "Missed checkpoint N+1").
2. **Countdown overlay:** while `state.phase === "Countdown"` draw `Math.ceil(state.countdownRemaining)` big in the middle (3, 2, 1), play a tick on `countdownTick`, and "Go!" for about a second on `raceStarted`. Don't rely on colour alone. Disable the Push/Boost buttons' feedback during Countdown (the sim ignores them).
3. **Lap clock:** `state.time - state.race.lapStartTime` is now correct from Go (no more wait in Ready). Total time = `state.time`.
4. **Ready text:** `hud.ts` shows "Ready: steer or tap PUSH to go" for `racer === "Ready"`; Ready now only appears during the countdown, so show the countdown instead. Remove the "press to go" hint.
5. The sim ignores input in Countdown, but `input.ts` should still clear latches normally.
6. Rematch: `sim.reset()` re-runs the countdown.

## Suggested next Core task: AI Racers on the same sim
Goal (doc 4.2): 3 to 4 Racers, the rest AI. The sim has one Racer; `SimState` mixes Racer data with race data.
**Split the state:** `SimState` becomes `{ tick, time, phase, countdownRemaining, racers: RacerSim[] }` where `RacerSim` is today's per-Racer fields (racer, kid, tyre, boostMeter, steer, stress, pendingSpeed, pushTimer, correctCooldown, prev*Held, boosting, corner*, grabbed, wallSliding, kidScraping, obstacleStatus, progress, trackIndex, stats, race). `phase`, `countdownRemaining`, `time` and `tick` stay race-wide. This is why the countdown is a race-phase field.
**Context:** `SimContext` gets `racers` and each rule function takes a per-Racer context (`ctx` plus `racer: RacerSim`, or build a lightweight `RacerContext { track, profile, state: RacerSim, events, index }`). Rule modules already read only `ctx.state`/`ctx.profile`, so the change is mechanical: pass `RacerContext` where they take `SimContext`. Each Racer has its own `StatProfile` (AI difficulty = a profile), its own `obstacleStatus`, and events gain a `racer: number` index (add it to every event; Web filters on the player's index).
**Input:** `Sim.step(inputs: SimInput[])` (one per Racer, index 0 = the player); keep `step(input)` as a one-Racer wrapper for compatibility. Events carry `racer`.
**AI controller:** a pure function `(view: AiView, ai: AiState) => SimInput` in a new `packages/sim/src/ai/` module, run by the caller (Web or tests) or by `Sim` itself for AI-flagged Racers; either way it only produces `SimInput`, so recordings still replay. Inputs: its own `progress` (arc `s`, lateral), upcoming centreline curvature from the track, nearby obstacles, its own wobble/boost meter. Output: `steer` toward a look-ahead target point on a chosen lateral line (avoiding obstacles, easing into corners to keep stress below a per-AI "caution" fraction of grip), `autoPush: true`, `boost` on straights when the meter is full, `correct` on Wobble with a human-like reaction delay. Difficulty = look-ahead distance, caution, reaction delay and noise from a seeded RNG (needs a seeded PRNG in `math.ts` so it stays deterministic). Rubber-banding, if wanted, is a profile multiplier computed from `race.progress` differences, not hidden state.
**Racer-vs-Racer:** start with no collision between Racers (they pass through each other, Mario-Kart-style ghosts is not needed; just offset start slots laterally along the line). Add contact later as its own task. Start grid: slot i at lateral offset around the line, all `Ready` on one baseline (the countdown already does this).
**Ranking:** sort by `race.progress` (already shortcut-proof); `Finished` Racers sort by `finishTime`.
**Order of work:** (1) state split behind the existing API with the golden unchanged, (2) multi-Racer `step` + start grid + events index, (3) seeded RNG + AI controller + tests (an AI laps the greybox track without Lost Tyre, deterministic).

## Earlier camera task (unchanged)
Camera rubber banding is a view problem (reproduce first with a per-frame log).

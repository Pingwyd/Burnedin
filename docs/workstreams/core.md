# Core lane handoff

Last updated after the greybox handling spike. Read `CLAUDE.md`, `docs/decisions.md` and `docs/tuning.md` first.

## Current state
Playable greybox: one Racer (kid beside a separate upright Tyre, joined by a Stick) on a closed test loop with potholes, stones and speed bumps. Racer states: Ready, Rolling, Wobble, Boost, Collision, Lost Tyre, Recovering (no Finished). Camera 3/4 vs Chase and Push auto vs manual are in-game toggles. Dev tuning panel (key T). `pnpm lint`, `typecheck`, `test`, `build` all pass; 30 sim tests.

## Module map
`packages/sim/src` (pure, no DOM/Phaser; ESLint and `scripts/check-sim-purity.mjs` enforce it):
- `config.ts`: `StatProfile` (per-Racer tunables) + `DEFAULT_PROFILE` + `TUNABLES` slider metadata; `SIM_RULES` (world rules); `SIM_CONSTANTS`.
- `types.ts`: `SimInput`, `SimState`, `RacerState`, `SimEvent`.
- `sim.ts`: the `Sim` class: fixed-step loop, state machine, steering, Push, Boost, Wobble, collisions, Lost Tyre, Recovering, Boost meter. Too big (see split below).
- `track.ts`: loop built from a Catmull-Rom spline at ~1 m spacing, obstacle templates, `queryTrack` (nearest centreline, windowed by a hint index), the greybox track data.
- `math.ts`: small vector/angle helpers.
- `sim.test.ts`: steering, Push, Boost meter, state transitions, determinism.

`apps/web/src` (reads input, feeds the sim, draws it):
- `main.ts`: Phaser boot; Phaser only provides canvas and loop (its input is off).
- `game.ts`: glue: input -> `sim.advance` -> camera -> draw -> HUD.
- `input.ts`: keyboard + touch -> one `SimInput` per frame, with latched presses.
- `view.ts`: camera and projection (`project(wx, wy, wz)`).
- `render.ts`: draws road, obstacles, Tyre, kid, Stick with Phaser Graphics.
- `ui.ts` + `style.css`: DOM HUD, toggles, touch pad and buttons, tuning panel, help.
- `settings.ts`: camera, Push mode and slider values in localStorage (dropped when the tunable set changes).

## Gotchas and design choices
- **Fixed step:** `Sim.advance(frameSeconds, input)` accumulates time, runs 1/60 s steps (max 8 per frame, then drops the backlog). The same input goes to every step of a frame. `sim.alpha` plus `sim.prev` (pose at the previous step) let `render.ts` interpolate; `sim.state` is the latest step.
- **Input is the whole run:** `autoPush` travels inside `SimInput`, so a recorded input list replays exactly. Push and Correct are edge-triggered in the sim (held state in, press detected there); `input.ts` latches taps shorter than a frame.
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
   - `View.update` adds a look-ahead of 2.5 m along the *raw* Tyre heading, then smooths the focus point at a fixed rate. At speed the follow lag is about speed / rate, so the view trails. A wall hit rotates heading abruptly (`collideWalls`, `wallSlideKeep`), so the look-ahead vector swings and the camera chases it, then catches up in a jump.
   - `collideWalls` and `keepTyreOnRoad` teleport the Tyre back by the overshoot in one step. `prev` holds the pre-clamp pose, so the interpolated pose and the kid's eased follow both snap; the camera follows the midpoint of the two.
   - `drawRoad` anchors on `state.trackIndex` (integer, not interpolated, updated in the last step), so road strips pop in and out at the draw-range edge while the camera moves smoothly; this reads as the track jumping.
   - Chase yaw is smoothed at a fixed rate, so it lags in bends and snaps when heading changes sharply.
   Cheapest check: log camera focus vs Tyre position per frame while sliding along a wall.
2. **Magic numbers still inline** (move into typed config; list them in `docs/tuning.md`):
   - `sim.ts`: wobble decay base 0.4 and correction base 0.5 (both added to stability); wobble phase 5 + 9 x wobble; wobble drift phase factor 0.5; "effective correction" threshold 0.05; overspeed drag 2 and 0.5; Boost start epsilon 1e-6; fallen Tyre heading drift 0.25; settled speed 0.3; wall pickup margin 0.01; speed-loss cap 0.95; fall ease curve (squared); `advance` frame clamp 0.25.
   - `track.ts`: spline step density (x2, min 8), query window 24, far-fallback 3 x halfWidth, `OBSTACLE_TEMPLATES` numbers, bump half-length = road half-width.
   - `view.ts`: all camera numbers (14 m view, tilt, 0.6 screen anchor, 0.85 height scale, lead, follow and yaw rates, NEAR 0.6, chase back/height/focal/horizon, boost terms, draw ranges).
   - `render.ts`: every colour, road stride 2, kerb width, wall height, stripe length 4, ring sides 16, Tyre thickness 0.11 and hub 0.5, kid proportions and run animation, Stick end heights, line widths, shadow sizes, wobble-to-colour gain 1.6.
   - `ui.ts` / `style.css` / `input.ts`: steer pad dead zone and travel, toast timings and counts, HUD sizes, key bindings.
   - `config.ts`: the Push-quality values and windows are named but unlabelled.

## Suggested split of `sim.ts` (by responsibility)
- `sim.ts`: `Sim` class only: step order, accumulator, events, reset.
- `racerState.ts`: state transitions and entry/exit rules.
- `steering.ts`: steering curve and stress.
- `push.ts`: Push timing quality, auto-Push, queued speed.
- `wobble.ts`: Wobble build/decay, correction, tilt.
- `boostMeter.ts`: Boost start/spend and meter awards (clean corner, near miss, saved Wobble).
- `collision.ts`: wall and obstacle contact, near-miss detection, hit effects.
- `recovery.ts`: Lost Tyre fall, kid run, pickup, restart.
- `kid.ts`: kid follow spot.
- `progress.ts`: track progress and distance.

## Suggested next Core task
Fix the camera rubber banding (reproduce first, with a per-frame log), then move the listed magic numbers into config, then split `sim.ts`. After that: checkpoints and Laps, then an AI Racer on the same sim.

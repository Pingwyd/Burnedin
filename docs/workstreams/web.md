# Web lane handoff

Last updated after the AI Racers (4-Racer race, name tags, place HUD, results table). Before that: 3-2-1-GO countdown overlay. Before that: Circuit Race HUD (Laps, finish screen, gates). Earlier: Three.js rebuild of `apps/web` (decisions #19, #20; ADR 0002). Read `CLAUDE.md`, `docs/decisions.md` and `docs/tuning.md` first. This lane owns `apps/web`; it never edits `packages/sim`.

## Current state
Greybox on Three.js with Circuit Race HUD: chase camera, static low-poly road, obstacle meshes, Tyre torus, camera-facing kid sprite (placeholder canvas silhouette), Stick, blob shadows, DOM HUD, touch controls, tuning panel (camera + handling sliders), dev FPS readout. `pnpm lint`, `typecheck`, `test`, `build` pass (27 tests in `apps/web`, 64 sim tests). About 8 draw calls and 8.7k triangles per frame.

## Module map (`apps/web/src`)
- `main.ts`: boots `Game`, starts the frame loop (frame capped at 0.1 s; cap read live from `settings.frameRate`), dev hook `window.burnedin.game`.
- `game.ts`: glue only. Per frame: `input.read` -> `sim.advance` -> `interpolatePose` -> `stepChaseCamera` -> `RacerView.update` -> render -> `ui.update`.
- `input.ts`, `settings.ts`: keyboard/touch to one `SimInput`; saved Push mode, handling and camera values (localStorage `burnedin.web.v1`).
- `config/`: `scene.ts`, `world.ts`, `racer.ts`, `ui.ts`: every colour, size and timing (no magic numbers). Listed in `docs/tuning.md`.
- `camera/`: `cameraTuning.ts` (settings, defaults, slider metadata), `chaseCamera.ts` (pure math, no Three.js), `chaseCamera.test.ts`.
- `engine/`: `createScene.ts` (scene, fog, lights, camera), `gameRenderer.ts` (canvas, resize, pixel-ratio cap), `frameLoop.ts` (rAF only, skips callbacks per the cap), `framePacer.ts` (pure pacing: schedule anchored in whole intervals so jitter does not drift the rate; frame length = real time since last drawn frame; tests in `framePacer.test.ts`).
- `world/`: `meshBuilder.ts` (merges flat-coloured triangles into one geometry), `roadGeometry.ts`, `obstacleGeometry.ts`, `trackWorld.ts` (road + obstacles in one mesh, plus ground; built once).
- `racer/`: `pose.ts` (interpolation without allocation), `tyreView.ts`, `kidView.ts`, `characterSprite.ts` (the sprite seam), `stickView.ts`, `blobShadow.ts`, `racerView.ts` (composes them).
- `ui/`: `ui.ts` composes `hud`, `toolbar`, `steerPad`, `actionButtons`, `toasts` + `feedback`, `tuningPanel` (+ `sliderList`), `helpOverlay`, `fpsMeter`, `fullscreen`, `dom`.

## Camera approach
Pure and frame-rate independent (closed-form critically damped springs). Position: the focus is carried by how far the target really moved (capped at `speed * dt` forward plus a small slack), then a spring eases the leftover error, so steady driving has zero lag and a wall push-back is absorbed smoothly. Heading: a spring from rest on the shortest angle difference, so a sharp turn is eased in, never overshoots. Camera = focus minus `distance` along the smoothed heading, at `height`, looking `lookAhead` ahead. Boost adds FOV and pull-back (zeroed for reduced motion). Tunables: see `docs/tuning.md` section 5.

## Gotchas
- **Coordinates:** sim (x, y) becomes three (x, z); heading 0 = +x; "left of travel" is (ty, -tx) in sim space and screen-left in the view. Tyre yaw is `-heading`. `Tyre.tilt` from the sim already includes the Lost Tyre fall angle.
- **Interpolation:** always draw `sim.prev` blended by `sim.alpha` (`interpolatePose`), never `sim.state` directly. The camera follows that pose. The road is a static mesh and never depends on `trackIndex`.
- **No per-frame allocation** in the draw path (reused `Pose`, vectors, camera output). Events go through `sim.drainEventsInto(this.events)`: one reused array in `Game`; only the first `eventCount` entries are fresh, so every consumer takes `(events, count)`.
- **Hidden browser pane throttles rAF.** Step frames by hand: `window.burnedin.game.frame(1/60)`, with `game.input.touchSteer`, `game.input.pressPush()` etc. To stop the loop interfering, wrap `game.frame` to a no-op and call the original yourself.
- Kid sprite faces the camera around the vertical axis only. `CharacterSprite.frameFor(animation, time, viewAngle)` is the seam for real sheets (frames as UV rectangles).
- The wall sits at the road half-width; walls are in the same merged mesh as the road. Tight bends (under about 5 m radius) could fold the outer wall geometry.
- Tuning slider values and the camera are saved together; changing the set of tunables resets saved values (signature in `settings.ts`).

## Circuit Race (laps, finish, gates)
- `Game` builds the sim with `lapCount: RACE_RULES.lapCount` (2). Per frame: `drainEventsInto` -> `RaceRecord.apply` (best Lap, total time; returns true on `raceFinished`) -> `MissedGateDetector.update` -> `ui.update(..., count, raceFinished, dt)`.
- `race/raceRecord.ts`: `formatTime` (m:ss.cc), `currentLap`, `lapClock`, `RaceRecord`. "Missed checkpoint" is the sim's `checkpointMissed` event, turned into a toast in `ui/feedback.ts` (the old web-side detector is deleted).
- `ui/raceHud.ts`: top-centre strip "LAP n/N", Lap clock (shows Total after the finish), Best. `ui/finishScreen.ts`: opens `finishScreenDelayMs` after `raceFinished`; "Race again" is 64 px tall and focused (Enter works); R also restarts (`Game.reset` -> `ui.resetRace` hides it). Toasts moved below the race strip. `ui/feedback.ts`: "Checkpoint", "Lap 2!" / "Final lap!"; the last Lap's toast is skipped (finish screen replaces it).
- `world/gateGeometry.ts`: checkpoint arches + yellow ground line; start/finish is taller with a chequered beam and chequered road strip. Merged into the same single road mesh (no extra draw call).
- Config: `config/race.ts` (strings, timings, `GATE_LOOK`); sizes in `style.css` `:root`.
- Gotchas: the Lap clock reads the sim's `state.time`, which starts at GO (the countdown holds it at 0). In a fast Lap 2 the toasts stack when frames are stepped by hand (real-time timers).

## Countdown (3-2-1-GO)
- `race/countdownText.ts` (pure, tested): phase + `countdownRemaining` + go-flash flag -> "3"/"2"/"1"/"GO!"/null. `ui/countdownOverlay.ts` drives it each frame; `raceStarted` starts a `RACE_UI.goFlashMs` real-time flash. `reset()` (R / Race again) clears it and the phase shows "3" again at once. Pop animation is CSS (`.countdown.pop`), off under reduced motion; the overlay sits at 18% from top, above the Racer.
- HUD state pill reads "Get ready" while `racer === "Ready"` (only during the countdown); the action buttons get class `idle` (dimmed) in Countdown. The old "tap PUSH to go" hint is gone.
- `race/playerRacer.ts`: `playerRacer(sim)` is the single place that picks the player's Racer (today `sim.state`); `Game` passes its result to the racer view, camera target and HUD. Race-wide fields (`phase`, `countdownRemaining`, `time`) still come from `sim.state`. Switch this one function when the sim gets several Racers.
- Not done: tick / Go sounds (no audio yet).
- Screenshot tip: dev hook only exists under `pnpm dev`; stub `window.setTimeout` to freeze real-time flashes/toasts when stepping frames by hand.

## Keyboard bindings and the "Boost fires by itself" report
Cause (reproduced in the browser): not a bug. Boost is hold-to-use on W / ArrowUp / B, and PC players hold W / ArrowUp as "go faster", so any held W/Up boosts whenever the meter has charge (the sim only boosts while `boost` is held; with no key held it never did; blur clears held keys; touchBoost is only set by the BOOST button's hold). All bindings now live in `config/keyBindings.ts` (`KEY_BINDINGS`); `input.ts` reads only that table. Test: no key is bound twice, and no non-Boost key ever reports Boost. Layout chosen by the user: Push = W / Up (tap, manual mode only; ignored in Auto), Boost = Space (hold), Correct = Shift / Down / S. Change by editing `KEY_BINDINGS` (also the help overlay text in `ui/helpOverlay.ts`, and the README controls table).

## Frame-rate setting
Player setting (not the dev tuning panel): Max (default, every rAF), 60, 30. Options in `config/frameRate.ts`, saved in `settings.ts` (`frameRate`), toolbar group next to Push. Rendering is never locked; a cap only skips rAF callbacks. Auto Push is the default; old saves without `frameRate` get Max. The FPS readout shows the drawn rate, so it reads about 30 at the 30 cap.

## Not done / ideas
- Sprite pipeline (real kid frames, Tyre sprite or model); Street kit scenery (kiosks, trees, gates).
- Speed lines or camera shake on Boost; skid marks; dust.
- Not measured on a real budget Android phone yet; FPS was only seen in the desktop browser pane.
- UI is greybox DOM; the UI lane may restyle it. `UI_CONFIG` and the CSS `:root` variables hold the numbers.

## Earlier suggested next task
Measure on a real phone over the LAN (FPS readout is on in `pnpm dev`), then plug the first real kid sprite sheet into `CharacterSprite`, then start the Street kit scenery with the Art/Content lane.

## AI Racers (4-Racer race)
- `Game` builds a new `Sim` on every race (`createSim`): `profiles: [settings.profile, ...3 default copies]`, `ai: [null, ...AI_FIELD]`, `seed: freshSeed()` (`race/raceSeed.ts`). `game.sim` is therefore not stable across resets; always read it fresh. Player input drives Racer 0 only.
- Events: `race/playerEvents.ts` `isPlayerEvent` (race-wide or `racer === 0`); used by `RaceRecord.apply` and `ui/feedback.ts`. Any new event consumer must use it.
- Drawing: one `RacerView` + one reused `Pose` per Racer (`Game.views/poses`); `interpolatePose(sim, index, out)`. AI recolours: `createPlaceholderSprite(shirt)` and `TyreView(color)`; colours/names/tag numbers in `config/aiRacers.ts`. Name tags: `racer/nameTag.ts` (camera-facing Sprite, opacity by distance, on-screen size capped up close).
- HUD: `RaceHud` shows "2/4" from `sim.positions()[0]`; on a change it highlights with an arrow and outline for `RACE_UI.placeHighlightMs` (animation off under reduced motion). Finish screen (`ui/finishScreen.ts`) has a live results table from `sim.order()`; the sim keeps stepping after the player finishes and stops (`Game.allFinished`) once all Racers have finished.
- `race/playerRacer.ts` is gone: HUD parts take `(racer: RacerSim, ...)` and `UI.update(sim, ...)`.
- Measured: ~1.3 ms per full frame (step + draw) in the desktop browser pane with 4 Racers, 22 draw calls, 9.8k triangles at the start grid; capped 60 fps. Not measured on a real phone yet.
- Gotchas: start-grid AI Racers sit beside/behind the player, so with the chase camera some are off-screen at the start. Racers pass through each other (decisions #29). Screenshot trick for the finish screen: set the player Racer to AI by copying an entry of `sim.aiStates` (private) and step `game.frame`; the finish screen opens on a real `setTimeout`.
- Sim API gaps: none blocking. Wanted: a `Sim.reseed()` (we rebuild the `Sim` per race instead) and a public way to run Racer 0 as AI (demo / attract mode).

## Suggested next task (after AI Racers)
Racer bumping visuals once Core adds `racerContact` (event filtering is already in place), then measure on a real phone, then the sprite sheet for the kid.

## Racer contact feedback (bumps and scrapes)
Added after the AI Racers round. Racer bumps and scrapes now show as dust puffs, the player's own bumps shake the camera (or flash the screen edges under reduced motion), and sound cues are stubbed.
- `config/contactFeedback.ts`: `CONTACT_FEEDBACK`, `DUST_PUFF`, `CAMERA_SHAKE`, `EDGE_FLASH` (tuning.md section 7b).
- `feedback/contactRouting.ts`: `routeFeedbackEvents(events, count, effects, sound)`: the one routing point (tested). Puffs for any Racer; shake/flash/sound only `racer === 0`. A bump arrives for both Racers, so only the lower index draws the puff. `kidScrape` (wall/stone) and `racerScrape` give a light puff and `sound.scrape()`; scrapes never shake. Also forwards `countdownTick` and `raceStarted` to the sound cues.
- `feedback/puffPool.ts` (pure, tested fixed pool of flat Float32Arrays), `dustPuffView.ts` (one `Points`, a tiny soft-disc shader, no fog, one draw call), `contactFeedback.ts` (positions: between the two Tyres for a bump, at the kid for a scrape; picks shake vs flash by reduced motion; low effects scales particle count).
- `camera/cameraShake.ts` + `chaseCamera.ts`: shake is added to the output position only after the springs (aim point and springs are untouched), decays to exactly 0. Tested.
- `audio/soundCues.ts`: `SoundCue` (`bump(impact)`, `scrape()`, `countdownTick()`, `raceStarted()`), `NO_SOUND`. `Game.sound` is the slot the Audio lane assigns.
- `ui/edgeFlash.ts` + `.edgeflash` CSS: reduced-motion stand-in. `settings.lowEffects` + toolbar "FX Full/Low" (new; there was no low-effects setting before).
- Dev only: `window.burnedin.devContact.bump(a, b, impact)` and `.scrape(a)` fire fake contacts (dev builds only).
- Gotchas: puffs use interpolated poses at the frame the events drain (fine at 60 Hz). The toolbar is one row taller now (FX); on a 390 px-high phone it still clears the HUD but is getting full, so a future settings sheet would be better. `.claude/launch.json` is local, not committed.
- Checked: desktop-size and 844x390 screenshots of a bump puff between two Racers, a scrape puff, and the reduced-motion edge flash with the camera staying still; camera y oscillates by about +-0.1 m for a full bump. Frame rate in the embedded browser pane (software GL) reads 22 to 60 fps with and without puffs, so it cannot say how a budget phone does: test on a real phone.
- Suggested next task: Audio lane implements `SoundCue`; Web adds a settings sheet for FPS/FX/Push, and tests puffs on a real Android phone.

## Mini map
- `ui/miniMap.ts` (`MiniMap`, behind `MiniMapView`): two stacked 2D canvases in a `.minimap` box. The road, start/finish bar are drawn once to the back canvas (and again on resize via ResizeObserver); each frame only the front canvas is cleared and the icons redrawn from `interpolatePose` (no allocation). Chose 2D canvas over a Three.js inset: no extra draw calls or depth buffer on budget phones; measured about 0.01 ms per `ui.update`.
- `ui/miniMapMath.ts` (pure, tested): `boundsOf`, `fitTransform` (uniform scale, padding, centred, no flip so headings keep their angle), `worldToMap`, `iconAlpha` (Lost Tyre / Recovering: gentle blink, steady dim under reduced motion). Look in `config/miniMap.ts`.
- Placement: appended to the bottom of the `.hud` column (top-left), so it can never overlap the read-outs above it; box is `--minimap-size` (21vh, 84 to 200 px). Fixed orientation, whole Track always visible. Player = outlined yellow arrow drawn last; AI = shirt-colour dot with white outline and initial; player's next Checkpoint = yellow ring.
- Setting: `Settings.miniMap` (default on), toolbar "Map On/Off" row. `UI` now takes `track` in `UIOptions` (one line in `game.ts`).
- Gotchas: at the start grid all four Racers are within a few metres, so on the map the player's arrow covers the AI dots until they spread. The toolbar is now 4 rows (about 215 px at 844x390); bottom-right action buttons still clear it.
- Suggested next: measure on a real phone; consider placing the map in the toolbar-free top-right if the HUD stats grow.
- Gotcha (planner, at merge): any new full-screen overlay under `#ui` needs `pointer-events: none !important`, because `#ui > * { pointer-events: auto }` wins otherwise. `.edgeflash` shipped without it and blocked every tap (steer pad, buttons, help, finish screen).

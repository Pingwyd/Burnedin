# Web lane handoff

Last updated after the Three.js rebuild of `apps/web` (decisions #19, #20; ADR 0002). Read `CLAUDE.md`, `docs/decisions.md` and `docs/tuning.md` first. This lane owns `apps/web`; it never edits `packages/sim`.

## Current state
Greybox on Three.js: chase camera, static low-poly road, obstacle meshes, Tyre torus, camera-facing kid sprite (placeholder canvas silhouette), Stick, blob shadows, DOM HUD, touch controls, tuning panel (camera + handling sliders), dev FPS readout. `pnpm lint`, `typecheck`, `test`, `build` pass (8 camera tests in `apps/web`, 30 sim tests). About 8 draw calls and 8.7k triangles per frame.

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
- **No per-frame allocation** in the draw path (reused `Pose`, vectors, camera output). Known exception: `sim.drainEvents()` returns a new array each frame; fix needs a sim API change (reusable buffer).
- **Hidden browser pane throttles rAF.** Step frames by hand: `window.burnedin.game.frame(1/60)`, with `game.input.touchSteer`, `game.input.pressPush()` etc. To stop the loop interfering, wrap `game.frame` to a no-op and call the original yourself.
- Kid sprite faces the camera around the vertical axis only. `CharacterSprite.frameFor(animation, time, viewAngle)` is the seam for real sheets (frames as UV rectangles).
- The wall sits at the road half-width; walls are in the same merged mesh as the road. Tight bends (under about 5 m radius) could fold the outer wall geometry.
- Tuning slider values and the camera are saved together; changing the set of tunables resets saved values (signature in `settings.ts`).

## Frame-rate setting
Player setting (not the dev tuning panel): Max (default, every rAF), 60, 30. Options in `config/frameRate.ts`, saved in `settings.ts` (`frameRate`), toolbar group next to Push. Rendering is never locked; a cap only skips rAF callbacks. Auto Push is the default; old saves without `frameRate` get Max. The FPS readout shows the drawn rate, so it reads about 30 at the 30 cap.

## Not done / ideas
- Sprite pipeline (real kid frames, Tyre sprite or model); Street kit scenery (kiosks, trees, gates).
- Speed lines or camera shake on Boost; skid marks; dust.
- Not measured on a real budget Android phone yet; FPS was only seen in the desktop browser pane.
- UI is greybox DOM; the UI lane may restyle it. `UI_CONFIG` and the CSS `:root` variables hold the numbers.

## Suggested next task
Measure on a real phone over the LAN (FPS readout is on in `pnpm dev`), then plug the first real kid sprite sheet into `CharacterSprite`, then start the Street kit scenery with the Art/Content lane.

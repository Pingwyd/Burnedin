# Where to tweak

Every tweakable value or piece of content in Burnedin, with where it lives, what it changes and a safe range. Keep this file in step with the code: update it in the same commit as any change. "Safe range" means the game stays playable; it is a starting hint, not a hard limit.

Quick way to tune handling: open the game, press **T** (or the gear button), move sliders live, then **Copy values** and paste the JSON into `DEFAULT_PROFILE`.

## 1. Handling stats (per Racer, live-tunable)

File: `packages/sim/src/config.ts`, object `DEFAULT_PROFILE` (type `StatProfile`). Slider ranges come from `TUNABLES` in the same file; the tuning panel is built from it, so a new stat only needs a field in `StatProfile`, a default, and a `TUNABLES` entry. A profile is plain data and can be attached to a Tyre or a Character (decisions #17).

| Group | Setting | Default | Safe range | Unit | What it changes |
| --- | --- | --- | --- | --- | --- |
| Speed | `acceleration` | 9 | 2 to 25 | m/s² | Max rate (m/s²) at which Push impulses are turned into speed. |
| Speed | `topSpeed` | 11 | 5 to 20 | m/s | Soft top speed (m/s) without Boost. Pushes fade out as speed approaches it. |
| Speed | `coastDrag` | 0.6 | 0 to 3 | m/s² | Rolling resistance (m/s²), constant part. |
| Speed | `dragCoef` | 0.02 | 0 to 0.1 | 1/s | Rolling resistance, proportional part (1/s). |
| Push | `pushStrength` | 2.4 | 0.5 to 6 | m/s | Speed (m/s) added by one perfectly timed Push. |
| Push | `pushInterval` | 0.4 | 0.15 to 1.2 | s | Ideal time (s) between Pushes. Auto-Push fires at this interval. |
| Push | `autoPushEfficiency` | 0.85 | 0.3 to 1.2 |  | Auto-Push strength relative to a good manual Push (manual skill pays off). |
| Steering | `turnRadius` | 4 | 1 to 12 | m | Turn radius (m) at standstill: the steering curve's base. |
| Steering | `turnRadiusSpeedGain` | 0.35 | 0 to 1.2 | m per m/s | Extra turn radius (m) per m/s of speed: sharp turns need anticipation. |
| Steering | `steerSlew` | 6 | 1 to 20 | /s | How fast steering input ramps to full lock (units/s). |
| Grip & Wobble | `grip` | 14 | 4 to 40 | m/s² | Lateral acceleration (m/s²) the Tyre can take before the Wobble threshold applies. |
| Grip & Wobble | `wobbleThreshold` | 0.85 | 0.3 to 1.5 | × grip | Fraction of grip (0..1.5) above which cornering starts building Wobble. |
| Grip & Wobble | `wobbleBuild` | 1.2 | 0.1 to 4 |  | Wobble gained per second per unit of stress over the threshold. |
| Grip & Wobble | `wobbleEnterLevel` | 0.35 | 0.1 to 0.9 |  | Wobble level (0..1) at which the Racer enters the Wobble state. |
| Grip & Wobble | `wobbleExitLevel` | 0.12 | 0.02 to 0.5 |  | Wobble level below which a corrected Wobble ends. |
| Grip & Wobble | `wobbleSelfExcite` | 0.3 | 0 to 1.5 | /s | Wobble gained per second while in the Wobble state if uncorrected. |
| Grip & Wobble | `wobbleDecay` | 0.3 | 0 to 1.5 | /s | Natural Wobble decay per second when calm (scaled by stability). |
| Grip & Wobble | `wobbleDrift` | 0.8 | 0 to 3 | rad/s | Sideways steering disturbance (rad/s) at Wobble 1. |
| Grip & Wobble | `stability` | 0.6 | 0 to 1.5 |  | Wobble recovery responsiveness (0..1.5). Scales decay and correction. |
| Grip & Wobble | `correctStrength` | 0.4 | 0.05 to 1 |  | Wobble removed by one correction tap (scaled by stability). |
| Grip & Wobble | `correctCooldown` | 0.35 | 0.05 to 1.5 | s | Seconds between correction taps. |
| Collision | `collisionPenalty` | 1 | 0 to 2 | × speed loss | Scales every hazard's speed loss (1 = as authored). |
| Collision | `collisionTime` | 0.5 | 0.1 to 1.5 | s | Seconds of Collision state (brief momentum loss, doc: 0.3-0.8 s). |
| Collision | `lostTyreImpact` | 11 | 4 to 25 | m/s | Impact speed (m/s) that ends in a Lost Tyre instead of a Collision. |
| Boost | `boostSpeedMult` | 1.4 | 1 to 2 | × top | Top speed multiplier while boosting. |
| Boost | `boostAccel` | 8 | 1 to 30 | m/s² | Extra acceleration (m/s²) while boosting. |
| Boost | `boostWobbleRate` | 0.08 | 0 to 0.6 | /s | Wobble gained per second while boosting (calm decay is paused during Boost). |
| Boost | `boostDrain` | 0.35 | 0.05 to 1.5 | /s | Boost meter drained per second while boosting (meter is 0..1). |
| Boost | `boostMinMeter` | 0.1 | 0 to 0.5 |  | Meter needed to start a Boost. |
| Boost | `fillCleanCorner` | 0.18 | 0 to 0.6 |  | Meter gained for a clean corner. |
| Boost | `fillNearMiss` | 0.12 | 0 to 0.6 |  | Meter gained for a near miss. |
| Boost | `fillWobbleSaved` | 0.25 | 0 to 0.8 |  | Meter gained for a Wobble corrected without a Lost Tyre. |
| Recovery | `recoverRunSpeed` | 7.5 | 2 to 14 | m/s | Speed (m/s) the kid runs while fetching the Tyre. |
| Recovery | `restartSpeed` | 2 | 0 to 8 | m/s | Speed (m/s) the Tyre has when it is set rolling again. |

## 2. World rules (not per-Racer)

File: `packages/sim/src/config.ts`, object `SIM_RULES`. Not on the tuning panel; edit the file.

| Setting | Default | Safe range | What it changes |
| --- | --- | --- | --- |
| `nearMissMargin` | 1 m | 0.4 to 2 | Gap to an obstacle that counts as a near miss |
| `nearMissMinSpeed` | 5 m/s | 2 to 9 | Speed needed for a near miss to pay Boost meter |
| `rearmGap` | 3 m | 1.5 to 6 | Distance after which an obstacle can hit or pay again |
| `cornerStartStress` / `cornerEndStress` | 0.3 / 0.2 | 0.15 to 0.8 (end below start) | Cornering load (fraction of grip) where a corner counts as hard, and where it ends |
| `cornerMinSpeed` | 4 m/s | 2 to 8 | Minimum speed for a hard corner |
| `cleanCornerMinTime` | 0.7 s | 0.3 to 1.5 | Hard-cornering time a clean corner needs to pay |
| `wallHitMinImpact` | 2 m/s | 0.5 to 5 | Below this a wall touch is a scrape, above it a Collision |
| `wallScrub` | 0.15 | 0 to 0.4 | Speed fraction lost scraping a wall |
| `wallSlideKeep` | 0.35 | 0 to 0.8 | Share of the approach angle kept after a wall hit |
| `wallSpeedLoss`, `wallWobblePerImpact`, `wallWobbleMax` | 0.35, 0.07, 0.5 | 0 to 0.8 each | Wall Collision penalty |
| `wallMajorSpeedLoss`, `wallMajorWobble` | 0.5, 0.4 | 0 to 0.9 | Penalty for a wall hit that causes a Lost Tyre |
| `boostStartWobble` | 0.05 | 0 to 0.2 | Wobble kick when a Boost starts |
| `lostFallTime` | 0.45 s | 0.2 to 1 | How long the Tyre takes to lie down |
| `lostTyreDrag` | 3.5 m/s2 | 1.5 to 8 | How fast a fallen Tyre stops rolling |
| `kidBrake` | 10 m/s2 | 4 to 20 | How fast the kid stops after a Lost Tyre |
| `lostPause` | 0.8 s | 0.3 to 2 | Minimum time before Recovering starts |
| `lostMaxTime` | 2.5 s | 1 to 5 | Longest time before Recovering starts |
| `pickupDistance` | 0.9 m | 0.5 to 1.5 | Distance at which the kid grabs the Tyre |
| `pickupTime` | 0.5 s | 0.2 to 1.2 | Time to stand the Tyre up and set it going |
| `readySteerStart` | 0.1 | 0.05 to 0.5 | Steer amount that starts a run from Ready |
| `kidFollow` | 14 /s | 6 to 30 | How tightly the kid tracks the Tyre |
| `startArc` | 14 m | 5 to track length | Start position along the track |
| `pushQuality`, `pushWindows` | see file | qualities 0.2 to 1.4; windows are fractions of the Push interval, in rising order | How much each Push timing earns (spam, early, good, perfect, late) |
| `wobbleDecayBase` | 0.4 | 0.1 to 1 | Calm Wobble decay is `wobbleDecay x (this + stability)`; higher = calms faster |
| `correctionBase` | 0.5 | 0.2 to 1 | A correction tap removes `correctStrength x (this + stability)` Wobble |
| `effectiveCorrectionMin` | 0.05 | 0 to 0.2 | Wobble needed for a tap to count as an effective correction (feedback only) |
| `wobblePhaseBaseRate`, `wobblePhaseRatePerWobble` | 5, 9 rad/s | 2 to 10, 3 to 20 | How fast the Tyre wobbles (tilt and sway); faster as Wobble grows |
| `wobbleDriftPhaseFactor` | 0.5 | 0.25 to 1 | How slowly the sideways drift swings compared with the tilt |
| `overspeedDragRate`, `overspeedDragConstant` | 2, 0.5 m/s2 | 0.5 to 6, 0 to 2 | How fast speed above the cap (after Boost ends) bleeds away |
| `boostMeterEpsilon` | 1e-6 | leave | Meter floor so a Boost never starts from an empty meter |
| `maxHitSpeedLoss` | 0.95 | 0.5 to 1 | Most speed one hit can remove, whatever the penalty |
| `fallenTyreTurnRate` | 0.25 rad/s | 0 to 1 | How much a fallen Tyre veers toward the side it fell |
| `settledSpeed` | 0.3 m/s | 0.1 to 1 | Fallen Tyre counts as stopped below this speed |
| `lyingTilt` | PI/2 rad | leave | Lean of a Tyre lying on the ground (visual) |
| `offRoadSpeedKeep` | 0.6 | 0.2 to 0.9 | Speed a fallen Tyre keeps when pushed back onto the road |
| `pickupOvershoot` | 0.01 m | leave | Gap so the running kid stops just inside pickup distance |

## 3. Fixed simulation constants

File: `packages/sim/src/config.ts`, object `SIM_CONSTANTS`.

| Setting | Default | Safe range | What it changes |
| --- | --- | --- | --- |
| `dt` | 1/60 s | 1/120 to 1/30 | Fixed step. Changing it changes handling feel and breaks replay comparisons |
| `maxStepsPerAdvance` | 8 | 3 to 15 | Catch-up steps per frame after a stall |
| `maxFrameSeconds` | 0.25 s | 0.1 to 0.5 | Longest frame `advance()` accepts (longer is clamped) |
| `tyreRadius` | 0.38 m | 0.3 to 0.5 | Tyre size for collisions and drawing |
| `kidBack`, `kidSide` | 0.5, 0.95 m | 0.2 to 1.2 | Where the kid runs relative to the Tyre (behind, left) |
| `maxTilt` | 0.62 rad | 0.3 to 1.0 | Visual lean at full Wobble |

## 4. Track and obstacles

File: `packages/sim/src/track.ts`.

| Setting | What it changes | Safe range |
| --- | --- | --- |
| `GREYBOX_TRACK_DEF.halfWidth` | Road half-width (default 4.5 m) | 3.5 to 7 |
| `GREYBOX_TRACK_DEF.control` | Closed loop of control points (metres). Keep bends no tighter than about 5 m radius or the inside edge folds | any closed loop |
| `GREYBOX_TRACK_DEF.obstacles` | Obstacle list: `kind` (pothole, stone, bump), `at` (0 to 1 along the loop), `offset` (m from centre, + is left) | offset within halfWidth minus 1 |
| `OBSTACLE_TEMPLATES` (in `config.ts`) | Per kind: `radius`, `speedLoss`, `wobble`, `speedScaled`, `solid` (pothole 0.75, 0.4, 0.28; stone 0.5, 0.55, 0.45, solid; bump 0.3, 0.2, 0.55, speed-scaled) | speedLoss 0 to 0.9, wobble 0 to 0.8 |

### Track building and search (`TRACK_RULES` in `config.ts`)

| Setting | Default | Safe range | What it changes |
| --- | --- | --- | --- |
| `splineStepsPerMetre`, `splineMinSteps` | 2, 8 | 1 to 4, 4 to 16 | Smoothness of the curve built from control points |
| `pointSpacing` | 1 m | 0.5 to 2 | Spacing of centreline points; also the precision of track progress |
| `querySearchWindow` | 24 points | 8 to 60 | How far around the last position the nearest-road search looks (speed vs. safety at high speed) |
| `queryFallbackHalfWidths` | 3 | 2 to 6 | Distance (road half-widths) beyond which the search covers the whole loop |
| `bumpHalfLengthInHalfWidths` | 1 | 0.5 to 1 | Speed bump length across the road |

## 5. Camera

File: `apps/web/src/view.ts`, class `View`.

| Setting | Default | What it changes | Safe range |
| --- | --- | --- | --- |
| `scale = height / 14` (3/4) | 14 m visible vertically | Zoom of the 3/4 camera | 10 to 20 |
| `tilt` (3/4) | 0.62 | Ground squash; lower looks flatter | 0.4 to 0.9 |
| `lead` in `update` | 2.5 m (3/4), 0 (chase) | How far the camera looks ahead | 0 to 5 |
| follow rate in `update` | 4.5 (3/4), 7 (chase) | Camera smoothing; higher is tighter | 2 to 12 |
| yaw rate in `update` | 3.5 | How fast chase turns with the Tyre | 1.5 to 8 |
| `back`, `camHeight`, `focal`, `horizon` in `derive` | 7.2 m, 4.4 m, 0.85 x height, 0.22 x height | Chase camera distance, height, field of view and horizon line | back 5 to 10, height 3 to 6 |
| boost terms in `derive` | +1.6 m back, +0.3 m high, -0.08 focal | Chase camera pull-back during Boost. Off when the player prefers reduced motion | 0 to 3 |
| `drawAhead` / `drawBehind` | 34 / 22 m (3/4), 80 / 4 m (chase) | How much road is drawn. Larger costs frame time on phones | ahead 25 to 120 |

## 6. Drawing (colours and shapes)

File: `apps/web/src/render.ts`: `COLORS` (road, kerb, wall, sky), obstacle colours inside `drawObstacle`, Tyre colours in `drawTyre` (the Tyre shifts toward orange as Wobble rises), kid colours in `drawKid`. `RING` is the Tyre polygon sides (16; 10 to 24). Any colour is safe. Keep the Racer and track readable above decoration.

## 7. Input and UI

| File | Setting | What it changes | Safe range |
| --- | --- | --- | --- |
| `apps/web/src/ui.ts` `bindSteerPad` | dead zone 0.08, travel 0.8 of half-width | Touch steer sensitivity | dead zone 0 to 0.2, travel 0.5 to 1 |
| `apps/web/src/ui.ts` `toast` | 600 ms (events), 250 ms (Push) throttle, 1400 ms life, max 4 | Feedback message pacing | any |
| `apps/web/src/input.ts` | key bindings in `keyDown` and `read` | Keyboard controls | any free keys |
| `apps/web/src/style.css` | `.steerpad` (96 px tall), `button.push` (104 px), `button.boost` (80 px), `button.fix` (72 px), `button.icon` (48 px) | Touch target sizes. Keep every target 48 px or larger | 48 px and up |
| `apps/web/src/style.css` | `:root` colour variables | HUD colours (never the only signal: states also have text) | any |
| `apps/web/src/settings.ts` | `KEY`, signature | Saved camera, Push mode and slider values in the browser. Saved sliders reset automatically when the set of stats changes | n/a |

## 8. Build and dev

| File | Setting | What it changes |
| --- | --- | --- |
| `apps/web/vite.config.ts` | `server.port` (5173), `preview.port` (4173) | Dev and preview ports |
| `apps/web/vite.config.ts` | `manualChunks`, `chunkSizeWarningLimit` | Phaser split into its own file; warning threshold |
| `apps/web/src/main.ts` | Phaser `fps.target` (60), `scale` mode | Frame target and canvas sizing |

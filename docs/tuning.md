# Where to tweak

Every tweakable value or piece of content in Burnedin, with where it lives, what it changes and a safe range. Keep this file in step with the code: update it in the same commit as any change. "Safe range" means the game stays playable; it is a starting hint, not a hard limit.

Quick way to tune: open the game, press **T** (or the gear button), move sliders live, then **Copy values**. The JSON has two parts: `profile` goes into `DEFAULT_PROFILE`, `camera` into `DEFAULT_CAMERA_TUNING`.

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
| Collision | `kidScrapeDrag` | 0.3 | 0 to 1.5 | /s | Speed fraction lost per second while the kid scrapes a wall or stone. A drag only: never Wobble, Collision, Lost Tyre or Boost meter loss |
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
| `wallSlideTurnRate` | 2.5 rad/s | 1 to 6 | Fastest the heading turns toward the wall tangent while sliding along a wall (a hit no longer snaps it; 2.5 = 0.04 rad per step). Lower is a longer, gentler slide |
| `wallSlideScrub` | 0.4 /s | 0 to 1.5 | Speed fraction lost per second while in continuous wall contact (the first-contact `wallScrub` and hit penalty are charged once) |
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
| `kidFollow` | 14 /s | 6 to 30 | How tightly the kid corrects toward its spot (the kid also carries the Tyre's velocity, so it keeps up at any speed) |
| `kidFollowTolerance` | 0.15 m | 0.05 to 0.4 | Allowed kid-to-spot error at steady speed; only the kid-follow tests read it |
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
| `tyreRadius` | 0.38 m | 0.3 to 0.5 | Tyre size for collisions (walls, obstacles, Racer contact) and drawing |
| `kidBack`, `kidSide` | 0.55, 0.45 m | 0.2 to 1.2 | Where the kid runs relative to the Tyre (behind, left): about 0.7 m, so the Stick reads short |
| `kidBehindBack` | 0.9 m | 0.6 to 1.5 | Where the kid stands directly behind the Tyre when a wall blocks the side spot |
| `kidRadius` | 0.3 m | 0.2 to 0.45 | Kid collision radius against walls and stones and Racer contact (not potholes or bumps) |
| `maxTilt` | 0.62 rad | 0.3 to 1.0 | Visual lean at full Wobble |

## 4. Track and obstacles

File: `packages/sim/src/track.ts`.

| Setting | What it changes | Safe range |
| --- | --- | --- |
| `GREYBOX_TRACK_DEF.halfWidth` | Road half-width (default 4.5 m) | 3.5 to 7 |
| `GREYBOX_TRACK_DEF.control` | Closed loop of control points (metres). Keep bends no tighter than about 5 m radius or the inside edge folds | any closed loop |
| `GREYBOX_TRACK_DEF.checkpoints` | Checkpoints as fractions of the Lap from the start line (default 0.25, 0.5, 0.75). Strictly rising, between 0 and 1; `buildTrack` throws otherwise. Empty = no Lap rules on that Track. Put one in every long section so a shortcut must skip one | 3 to 8 gates, each at least a few road widths apart |
| `GREYBOX_TRACK_DEF.startArc` | Optional. Arc length (m) of the start/finish line, where the Racer starts. Defaults to `SIM_RULES.startArc` | 0 to track length |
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

### Circuit Race (`RACE_RULES` in `config.ts`)

| Setting | Default | Safe range | What it changes |
| --- | --- | --- | --- |
| `countdownSeconds` | 3 s | 0 to 5 | 3-2-1 before Go (whole seconds read best). Racers are held still and no timer runs until Go; 0 starts on the first step. Also `new Sim({ countdown })` per race |
| `lapCount` | 2 | 1 to 5 | Laps before the race is Finished. Also `new Sim({ lapCount })` per race |
| `maxProgressStep` | 3 m | 1 to 10 | Biggest forward move in one step that can still pass a Checkpoint or the line; bigger is a shortcut/teleport and passes nothing. Keep well above top speed x dt (about 0.4 m) |
| `finishedDrag` | 4 m/s² | 1 to 10 | How fast a Finished Racer coasts to a stop |
| `maxRacers` | 4 | 1 to 4 | Racers in a Circuit Race (player + 3 AI, decisions #28). A `Sim` refuses more Racers than the Track has start slots |
| `startGrid` | 4 slots | see below | Default start slots (`back` m behind the line, `lateral` m left of the centreline, negative = right). Slot i is Racer i. A `TrackDef.startGrid` overrides it. Keep slot 0 at `{0, 0}` (the single-Racer start and the golden replay), rows at least 2 m apart, and `abs(lateral)` under halfWidth - 1.5 |

### Racer contact (`CONTACT_RULES` in `config.ts`)

Racer-vs-Racer contact (decisions #29), run once per step after every Racer has moved (`racerContact.ts`). Tyre vs Tyre is a bump; a kid against another kid or Tyre is a scrape. Never a Lost Tyre, Collision state or Boost meter loss by itself. Finished, Lost Tyre, Recovering and the Countdown have no contact. Tyre and kid sizes are `tyreRadius` and `kidRadius` in `SIM_CONSTANTS` (section 3).

| Setting | Default | Safe range | What it changes |
| --- | --- | --- | --- |
| `bumpMinImpact` | 0.5 m/s | 0.1 to 2 | Closing speed along the contact line below which Tyres are only pushed apart: no speed exchange, Wobble or `racerBump` event. Side by side at the same speed never bumps |
| `bumpSpeedShare` | 0.2 | 0 to 0.5 | Share of the closing speed moved from the faster Tyre to the slower per bump (0 = none, 0.5 = both end at the same speed). A rear hit slows the rear Racer and nudges the front one; a side hit hardly changes speed |
| `bumpCooldown` | 0.3 s | 0.1 to 1 | Seconds before the same two Racers can exchange speed or add Wobble again (they are still pushed apart every step) |
| `rearAlignment` | 0.7 | 0.5 to 0.95 | A bump is a rear hit for a Racer when the contact line is within this cosine of its heading, otherwise a side hit (the `kind` in the event). Rear hits add no Wobble |
| `sideWobblePerImpact`, `sideWobbleMax` | 0.05 per m/s, 0.25 | 0 to 0.15, 0 to 0.34 | Wobble added to the Racer that was hit side-on, per m/s of impact, and the most one bump adds. Keep the max under `wobbleEnterLevel` (0.35) so one bump from calm never starts a Wobble; a bump during a Wobble can still tip it over |
| `scrapeDrag` | 0.5 /s | 0 to 1.5 | Speed fraction lost per second while a kid scrapes another kid or Tyre. Drag only: no Wobble |

### AI Racers (`packages/sim/src/ai/config.ts`)

Skill presets, `AI_PRESETS`. One entry per skill, passed to `new Sim({ ai: ["easy", ...], seed })`; `AI_FIELD` is the roster order (Chuka easy, Zara medium, Amara tough).

Mistakes and risk are decisions only (decisions #33): the AI draws its choices from its seeded `rng`, then the normal Wobble and Lost Tyre rules play out. After a Lost Tyre it goes through Recovering like the player. Measured on the default test Track, 2 Laps, with Racer contact on, 160 samples per skill (see `docs/workstreams/core.md`): tough about 1:19 (1:18.5 in a mixed field) and 1 race in 8 with a Lost Tyre, medium about 1:23 and 1 in 3.5, easy about 1:38 and 1 in 2.

| Setting (per preset) | easy / medium / tough | Safe range | What it changes |
| --- | --- | --- | --- |
| `lookAheadBase`, `lookAheadPerSpeed` | 3, 4, 4 m / 0.3, 0.4, 0.35 s | 2 to 8 m / 0.2 to 0.8 | Distance to the steering target point: base + this x speed. Short = quick to change line (and twitchy), long = slow to follow a dodge |
| `caution` | 0.45 / 0.6 / 0.8 | 0.3 to 0.85 | Fraction of grip it plans to corner at. Keep under the Wobble threshold (0.85) so ordinary cornering never builds Wobble |
| `reactionDelayMin`, `reactionDelayMax` | 0.5, 1.1 / 0.25, 1.0 / 0.15, 0.85 s | 0.05 to 1.5 | A reaction delay is drawn from this range for each Wobble: seconds between noticing it and the first Correct tap. Wider and later = more Lost Tyres |
| `correctMissChance` | 0.5 / 0.5 / 0.5 | 0 to 0.8 | Chance each intended Correct tap is missed (it tries again after the Correct cooldown). The main knob for how often a Wobble turns into a Lost Tyre |
| `wander`, `wanderInterval` | 1.4, 0.7, 0.2 m / 1.0, 1.2, 1.5 s | 0 to 2 m / 0.5 to 3 | Sideways weaving about the line: largest offset and how often a new one is picked |
| `boostEagerness` | 0.2 / 0.6 / 1 | 0 to 1 | How full the meter must be before it Boosts on a straight (1 = at `boostEagerMinMeter`, 0 = full meter) |
| `speedFraction` | 0.66 / 0.82 / 1 | 0.5 to 1 | Share of top speed it aims for. With hand-timed Push the Tyre levels off near 9.7 m/s, auto Push near 9.3, so fractions above about 0.88 change nothing without Boost. Never above 1 |
| `manualPush` | false / true / true | | Taps Push by hand like a player (a perfectly timed tap is 15% stronger than auto Push) instead of auto Push. Needed to reach about 1:18 |
| `pushTimingJitter` | 0 / 0.2 / 0.18 | 0 to 0.5 | Manual Push only: each tap is `pushInterval x (1 +- this)`. Perfect is within 0.1; more jitter = weaker taps, so slower |
| `riskChance` | 0.55 / 0.5 / 0.4 | 0 to 1 | Per bend, chance it goes in hot and plans `riskCaution` of grip instead of `caution` |
| `riskCaution` | 1.3 / 1.3 / 1.3 | 0.9 to 1.6 | Grip share planned in a hot bend. Above the Wobble threshold (0.85) so Wobble builds when speed is high enough |
| `boostIntoCornerChance` | 1 / 0.8 / 0.7 | 0 to 1 | Per bend, chance it saves its Boost and holds it into the bend (even past a bump). Boost speed in a tight bend is what builds Wobble; lowering this is the quickest way to cut Lost Tyres |
| `obstacleClearance` | 0.9 / 0.6 / 0.3 m | 0.1 to 1.5 | Gap it leaves beyond Tyre and obstacle edges when dodging (covers the kid). Smaller = tighter line, more near misses and Boost meter, more hits |
| `bumpSpeedFraction` | 0.5 / 0.8 / 0.85 | 0.3 to 1 | Share of top speed to cross a speed bump at (a bump cannot be steered around; bump Wobble grows with speed squared) |
| `brakeScaleMin`, `brakeScaleMax` | 0.7, 1.6 / 0.8, 1.8 / 0.9, 2.0 | 0.5 to 3 | Per bend, braking is drawn from this range as a multiple of `brakeDecel`; above 1 it brakes later than the Tyre can slow, so it arrives fast |
| `passLookAhead` | 6 / 8 / 10 m | 0 to 20 | How far ahead it looks for a Racer to go around (0 = it drives as if alone). Further = starts pulling out earlier |
| `passGap` | 1.7 / 1.5 / 1.3 m | 1.15 to 2.5 | Sideways gap (centre to centre) it leaves when passing. Below about 1.15 the kid or Tyre scrapes; a tighter gap passes more boldly |
| `passRate` | 1 / 1.4 / 2 | 0.5 to 3 | Multiplier on `lineRate` while it is moving out to pass. Higher = a more decisive pass |

Re-measure after changing any preset: `pnpm --filter @burnedin/sim calibrate` prints mean/min/max finish and Lost Tyre % per skill (40 seeds x 4 Racers, ~50 s). Its constants `CALIBRATION_SEEDS` (40, use 40+) and `PACK_SIZE` (4) are in `packages/sim/test/calibrate.ts`; the test seed batches `STAT_SEED_COUNT` (20, do not go below) and `SEED_BASE` are in `packages/sim/test/raceSupport.ts` / `src/ai/aiField.test.ts`.

Shared AI rules, `AI_RULES` (same file):

| Setting | Default | Safe range | What it changes |
| --- | --- | --- | --- |
| `catchUpDistance` | 30 m | 10 to 100 | An AI Racer further ahead of the player than this eases off (decisions #31) |
| `catchUpRamp` | 30 m | 5 to 100 | Metres past `catchUpDistance` over which the easing reaches full strength |
| `catchUpMinSpeedFactor` | 0.88 | 0.7 to 1 | Speed-limit multiplier at full ease. Must stay at or under 1: an AI never speeds up to catch up |
| `cornerCurvature`, `cornerMergeGap` | 0.05 1/m, 15 m | 0.03 to 0.1, 5 to 40 | A bend is track bending more than this (radius under 20 m); bends closer than the gap merge. The default Track has two. Per-bend choices (hot, Boost into, braking) are drawn once for each |
| `curvatureWindow` | 3 points | 2 to 6 | Smoothing of the track curvature the AI reads |
| `speedSampleStep`, `speedHorizon` | 4 m, 60 m | 2 to 8, 30 to 100 | Spacing and reach of the look-ahead for corners and bumps |
| `brakeDecel` | 0.8 m/s² | 0.4 to 1.5 | How hard the AI assumes it can slow by coasting; higher = brakes later |
| `minCurvature` | 0.001 1/m | 0.0005 to 0.01 | Stops the corner-speed formula dividing by zero on straights |
| `obstacleLookAhead`, `obstaclePassed` | 40 m, 1 m | 20 to 60, 0 to 3 | How early it dodges, and when a passed obstacle stops counting |
| `dodgeHitWeight` | 10 | 2 to 30 | Dodging picks the cheapest line: 1 per metre off the wander offset, this per metre sunk into an obstacle's clearance (nearer obstacles count more). Higher = it swerves more to avoid hits |
| `wallMargin` | 0.6 m | 0.2 to 1.5 | How far inside the wall its line stays |
| `lineRate`, `wanderRate` | 3, 1 m/s | 1 to 6, 0.3 to 3 | How fast the line moves sideways to dodge, and to wander |
| `boostStraightLength`, `straightCurvature` | 40 m, 0.05 1/m | 20 to 80, 0.02 to 0.08 | It Boosts only if the next stretch bends less than this and holds no speed bump (0.05 = nearly everywhere on the test Track; 0.02 left it almost no Boost) |
| `boostStoneLookAhead` | 30 m | 0 to 60 | No Boost start or hold with a stone this close ahead (a stone at Boost speed is a Lost Tyre), unless it is deliberately Boosting into a bend |
| `boostCarryFraction`, `boostCornerMinMeter` | 1, 0.3 | 0.5 to 1.5, 0.1 to 0.6 | Boosting into a bend: starts when the bend's sharpest point is within this share of the distance the meter would carry the Boost; needs at least this much meter |
| `boostWobbleStart`, `boostWobbleStop`, `boostEagerMinMeter`, `boostHoldMinMeter` | 0.1, 0.25, 0.4, 0.02 | 0 to 0.5 | Wobble limits for starting and holding a Boost; meter for an eager AI to start; meter below which it lets go |
| `wobbleNotice` | 0.2 | 0.05 to 0.35 | Wobble level the AI reacts to |
| `passBehind` | 2 m | 0.5 to 4 | A Racer this far behind (or less) still counts as in the way, so it holds its line until it is clear |
| `passSpeedMargin` | 0 m/s | -1 to 3 | A Racer ahead beyond `passBehind` that is at least this much faster than the AI is pulling away and is ignored |
| `passCommitOffset` | 0.4 m | 0.1 to 1 | Once the AI is this far to one side of a Racer it passes on that side and never cuts across in front (stops side-by-side shoving) |
| `followDistance`, `followSpeedMargin` | 3.5 m, 0.3 m/s | 0 to 6, 0 to 2 | Stuck behind a Racer (its line still runs into it) closer than this: ease to its speed plus the margin instead of ramming. 0 disables |
| `blockedFraction` | 0.8 | 0.5 to 1 | The AI's line counts as blocked when it is within this fraction of `passGap` of the Racer ahead |

## 5. Chase camera (live-tunable)

File: `apps/web/src/camera/cameraTuning.ts`, object `DEFAULT_CAMERA_TUNING` (type `CameraTuning`); slider ranges come from `CAMERA_TUNABLES`. The tuning panel (key T) has a Camera section at the top; changes are live and remembered in the browser. The math lives in `camera/chaseCamera.ts` (pure, unit-tested). To add a setting: a field in `CameraTuning`, a default and a `CAMERA_TUNABLES` entry.

| Setting | Default | Safe range | What it changes |
| --- | --- | --- | --- |
| `distance` | 5.5 m | 3 to 10 | How far behind the Racer the camera sits |
| `height` | 2.6 m | 1 to 6 | Camera height above the road. Lower feels faster, higher shows more road |
| `fov` | 58 deg | 40 to 90 | Vertical field of view |
| `lookAhead` | 4 m | 0 to 10 | How far ahead of the Racer the camera aims; more tilts the view up the road |
| `lookHeight` | 0.6 m | 0 to 2 | Height of the aim point |
| `positionStiffness` | 12 /s | 2 to 30 | How fast a sudden shift of the Racer (a wall push-back) is absorbed. Steady driving has no lag at any value |
| `yawStiffness` | 5 /s | 1 to 20 | How fast the camera swings round behind a new heading. Lower is smoother on wall hits but trails more in bends (about 3.5 deg at 5) |
| `boostFov` | 10 deg | 0 to 25 | Extra field of view at full Boost. Zeroed when the player prefers reduced motion |
| `boostPullBack` | 1.2 m | 0 to 4 | Extra distance at full Boost. Zeroed when the player prefers reduced motion |
| `boostEase` | 4 /s | 1 to 12 | How fast the Boost effect blends in and out |

Internal constants in `chaseCamera.ts`: `MAX_FRAME_SECONDS` (0.1 s, longest frame the camera simulates) and `TELEPORT_SLACK` (0.05 m: how far a one-frame Racer move beyond its speed is followed 1:1 before the spring eases the rest). Safe to leave alone.

## 6. Scene, world and Racer look

Colours are hex numbers; any value is safe. Keep the Racer and the track readable above decoration.

| File | Setting | What it changes | Safe range |
| --- | --- | --- | --- |
| `apps/web/src/config/scene.ts` `SCENE_CONFIG` | `skyColor`, `groundColor` | Sky and grass colours | any |
| same | `fogNear`, `fogFar` | Distance fog (m); also hides the ground edge | near 40 to 120, far 150 to 250 (keep far below `cameraFar`) |
| same | `cameraNear`, `cameraFar` | Camera clip planes (m) | near 0.1 to 0.5, far 200 to 400 |
| same | `maxPixelRatio` | Render resolution cap, in CSS pixels. Lower is faster on budget phones | 1 to 2 |
| same | `antialiasMaxPixelRatio` | Antialiasing only at or below this pixel ratio | 1 to 2 |
| same | light colours and intensities, `sunDirection` | Lighting (no shadow maps) | intensity 0.5 to 3 |
| same | `groundMargin`, `groundDrop` | Ground size beyond the track (m) and its drop below the road | margin at least `fogFar` plus 50 |
| `apps/web/src/config/world.ts` `ROAD_LOOK` | road colours, `stripeLength`, centre line, kerb width/height/colours, wall height/thickness/colours | Static road mesh (built once from the Track) | kerb width 0.3 to 0.8, wall height 0.3 to 1.2 |
| same `OBSTACLE_LOOK` | pothole/stone/bump colours and shapes | Obstacle meshes. Their size comes from the sim (`OBSTACLE_TEMPLATES`) | any |
| `apps/web/src/config/racer.ts` `TYRE_LOOK` | `tubeRadius`, segment counts, colours, `wobbleColorGain`, spoke | Tyre torus (outer radius is `SIM_CONSTANTS.tyreRadius`). Tyre shifts toward orange as Wobble rises | tube 0.06 to 0.16, tubular 10 to 24 |
| same `KID_LOOK` | `height`, `width`, placeholder colours, `bobHeight`, `bobStride`, `alphaCutoff` | Kid sprite size and the placeholder silhouette | height 1 to 1.6 |
| same `STICK_LOOK` | `radius`, `color`, `handHeight`, `handReach` | Stick thickness and where the kid holds it | any |
| same `SHADOW_LOOK` | `opacity`, `kidRadius`, `tyreRadius`, `tyreFallGrow`, `lift` | Blob shadows | opacity 0.15 to 0.6 |
| `apps/web/src/config/aiRacers.ts` `AI_RACER_LOOKS` | `shirtColor` (CSS string), `tyreColor` (hex) per name | Shirt and Tyre colour of Chuka, Zara and Amara. Keep them clearly different from each other and from the player's orange shirt and black Tyre | any, but stay distinct and readable on the grey road |
| same `AI_ROSTER` | names in sim `AI_FIELD` order | Display names (Chuka = easy, Zara = medium, Amara = tough); also used in the results table | one name per `AI_FIELD` entry (a test checks) |
| same `PLAYER_NAME` | "You" | The player's name in the results table | text |
| same `NAME_TAG` | `worldHeight`, `gapAboveKid` | Tag size (m) and gap above the kid's head | height 0.3 to 0.6, gap 0.05 to 0.3 |
| same | `fullSizeDistance` | Closer than this (m) the tag stops growing on screen (capped size) | 6 to 14 |
| same | `fadeStartDistance`, `hideDistance` | Tag fully visible up to the first, fades to hidden at the second (m) | fade 8 to 20, hide 20 to 40 (hide above fade) |
| same | `minDistance`, `nearFullDistance` | Tag hidden closer than the first (m), fully visible from the second | min 1 to 2.5, near-full 2.5 to 5 |
| same | `fontPx`, `fontFamily`, `paddingX/Y`, `dotRadius`, `dotGap`, colours, `renderOrder` | Tag texture (px) and look; the dot repeats the shirt colour | fontPx 28 to 56 |

## 7. Input and UI

| File | Setting | What it changes | Safe range |
| --- | --- | --- | --- |
| `apps/web/src/config/ui.ts` `UI_CONFIG` | `steerDeadZone`, `steerTravel` | Touch steer sensitivity (dead zone 0 to 0.2; travel 0.5 to 1) | as listed |
| same | `toastThrottleMs`, `toastPushThrottleMs`, `toastLifeMs`, `toastMax` | Feedback message pacing | any |
| same | `pushPerfect`, `pushGood`, `pushTooFast` | Push quality thresholds for the feedback text | match `pushQuality` in the sim |
| same | `fpsRepaintMs`, `fpsSmoothing` | Dev FPS readout (shown in `pnpm dev` only) | any |
| `apps/web/src/style.css` `:root` | `--touch-min` (48), `--steer-pad-height` (96), `--steer-pad-width`, `--push-size` (104), `--push-auto-size` (84), `--boost-size` (80), `--fix-size` (72), `--hud-width` (270) | Touch target and HUD sizes. Keep every tappable target at 48 px or more | 48 px and up |
| same | other `:root` colour variables | HUD colours (state is never colour only: it also has text) | any |
| `apps/web/src/config/keyBindings.ts` | `KEY_BINDINGS`, `PREVENT_DEFAULT_KEYS` | All keyboard bindings in one table (`KeyboardEvent.code`). Test checks no key is bound twice. Push = W / Up (manual mode only), Boost = Space (hold), Pause = `togglePause`: Esc or P (one action, so a gamepad Start can join later; Push mode moved to the settings screen, so P is free) | any free keys; keep Boost off keys held to "go faster" |
| `apps/web/src/config/frameRate.ts` | `FRAME_RATE_OPTIONS` (value, label, fps), `DEFAULT_FRAME_RATE` | Player frame-rate cap choices in the settings screen (Max / 60 / 30). `fps: 0` means draw every display refresh. Add an entry to offer another cap | fps 0, or 20 to 120; default `"max"` |
| same | `FRAME_PACING.earlyToleranceMs`, `stallIntervals` | Pacing: how early a rAF callback may arrive and still draw (jitter); after a gap of this many cap intervals the schedule restarts | 0.5 to 3 ms; 2 to 10 |
| `apps/web/src/config/race.ts` `RACE_TEXT` | every Circuit Race string (Lap label, toasts "Checkpoint", "Lap 2!", "Final lap!", "Missed checkpoint: go back", finish screen, "Race again") | Wording. Keep it short: toasts sit over the track | short phrases |
| same | `RACE_UI.goFlashMs`, `RACE_TEXT.go`, `RACE_TEXT.getReady` | How long "GO!" stays up after the race starts; the "GO!" text; the HUD state label shown during the countdown | 400 to 1500 ms |
| `apps/web/src/style.css` `:root` | `--countdown-size` (120 px), `--countdown-top` (18%) | Size and height of the big 3-2-1-GO overlay. Keep it above the Racer (about 55% down) | 80 to 160 px; top 10% to 25% |
| same | `.countdown.pop` / `@keyframes countpop` | Per-number scale-in (0.9 s). Off under reduced motion | any |
| same | `RACE_UI.finishScreenDelayMs` | Pause between crossing the line and the finish screen opening | 0 to 2000 ms |
| same | `RACE_UI.placeHighlightMs`, `RACE_TEXT.place/placeUp/placeDown` | How long the "2/4" place read-out stays highlighted (with a ▲/▼ arrow, dashed outline for a lost place; pop animation off under reduced motion) after it changes; its text | 600 to 2500 ms |
| same | `RACE_TEXT.stillRacing` | Results-table cell for a Racer that has not finished | text |
| `apps/web/src/style.css` `.racepos`, `.resultrow`, `.results` | padding, font size, grid columns, min-width | Place read-out and results table sizes | keep rows 24 px or taller; card must fit a 390 px-high landscape phone |
| same | `RACE_UI.missedGateThrottleMs` | Minimum gap between "Missed checkpoint" toasts | 2000 to 10000 ms |
| same | `RACE_UI.secondsPerMinute`, `hundredthsPerSecond` | Time format (m:ss.cc) | do not change |
| same | `GATE_LOOK` (`postInset`, `postWidth`, `checkpointHeight`, `beamHeight`, `beamThickness`, colours, `groundLineWidth`) | Checkpoint gates: an arch plus a yellow ground line across the road | height 2 to 4 m, width 0.2 to 0.6 m |
| same | `GATE_LOOK` (`startHeight`, `startCells`, `startRows`, `startColorA/B`, `startPostColor`) | Start/finish line: taller arch with chequered beam and chequered road strip (different shape from Checkpoints, so not colour only) | `startCells` 6 to 20 (even); `startHeight` above `checkpointHeight` |
| `apps/web/src/style.css` `:root` | `--racehud-height` (34), `--finish-button-height` (64), `--finish-button-width` (220) | Race strip height (toasts sit below it); "Race again" button size | button at least 48 px |
| `apps/web/src/style.css` `:root` | `--minimap-size` (`clamp(84px, 21vh, 200px)`) | Mini map box (square, under the HUD read-outs, top-left). About 21% of screen height; keep it clear of the steer pad (bottom-left) | 72 to 220 px; at 390 px tall it must end above the steer pad |
| `apps/web/src/config/miniMap.ts` `MINI_MAP` | `padding`, `maxPixelRatio` | Gap between the track and the map edge; backing-store pixel ratio cap | 4 to 16 px; 1 to 3 |
| same | `roadWidthBoost`, `roadMinWidth`, `roadColor`, `roadEdgeColor`, `roadEdgeExtra` | Road line on the map: real road width times the boost (the true width is too thin to see), minimum width, colours | boost 1 to 4; min 3 to 8 px |
| same | `startLineColor`, `startLineLength`, `startLineWidth`, `startLineOutlineColor` | Start/finish bar across the road | length 8 to 20 px |
| same | `checkpointRadius`, `checkpointWidth`, `checkpointColor` | Ring on the player's next Checkpoint | radius 3 to 8 px |
| same | `aiRadius`, `aiOutlineColor`, `aiOutlineWidth`, `aiLetterColor`, `aiFont` | AI Racer dots (shirt colour from `config/aiRacers.ts`, plus their initial and a white outline so colour is not the only cue) | radius 4 to 8 px |
| same | `playerLength`, `playerHalfWidth`, `playerFill`, outline settings, `playerNotch` | Player arrow (larger than AI dots, outlined, points along the heading) | length 12 to 22 px; keep larger than `2 * aiRadius` |
| same | `fade.dimAlpha`, `fade.blinkAlpha`, `fade.blinkHz` | Icon while Lost Tyre / Recovering: steady `dimAlpha` under reduced motion, otherwise a gentle blink between `blinkAlpha` and `dimAlpha` | alpha 0.2 to 0.7; 0.5 to 2 Hz |
| `apps/web/src/settings.ts` `Settings.miniMap` | default `true` | Mini map on/off (settings screen, saved with the other settings) | true / false |
| `apps/web/src/settings.ts` | `KEY`, signature | Saved Push mode, frame-rate cap, low-effects switch, mini map switch, FPS meter switch, reduced-motion choice, handling and camera values in the browser. New keys have defaults, so old saves still load. Saved sliders reset automatically when the set of tunables changes | n/a |

## 7c. Pause menu and settings screen

| File | Setting | What it changes | Safe range |
| --- | --- | --- | --- |
| `apps/web/src/config/pauseUi.ts` `PAUSE_CONFIG` | `resumeCountSteps`, `resumeStepMs` | Resume behaviour. `0` (default) resumes straight away; `3` shows a 3-2-1 count first (game still frozen), `resumeStepMs` per number | steps 0 to 5; 500 to 1000 ms |
| same | `PAUSE_TEXT` | Pause menu wording (uppercase labels), banner Track name (`trackName`, "COMPOUND RUN"), restart confirm text, toolbar accessible names |
| `apps/web/src/config/soundSettingsUi.ts` `SOUND_UI` | `volumeStep` (0.1), `previewThrottleMs` (150), `previewCue` ("checkpoint") | Settings-screen Sound group: step of the sliders and -/+ buttons; gap between preview blips while dragging; the `SoundCue` played after a volume change | step 0.05 to 0.25; 100 to 400 ms; any `SoundCue` method with no arguments |
| `apps/web/src/style.css` `:root` | `--slider-height` (48), `--slider-width` (220), `--slider-thumb` (32), `--volume-value-width` (52) | Volume slider size; keep the height at 48 px or more | height 48 to 64 px; width 160 to 280 px |
| same | `PAUSE_CONFIG.restartConfirmMs` | How long RESTART RACE stays armed after the first tap (second tap restarts) | 2000 to 5000 ms | short phrases |
| same | `SETTINGS_TEXT` | Settings screen title, group names, row labels, one-line help and option labels. Add an option by adding an entry to a row's `options` | short phrases |
| `apps/web/src/config/accessibility.ts` | `DEFAULT_REDUCED_MOTION`, `REDUCED_MOTION_CLASS` | Reduced motion default ("system" follows the device; "on"; "off") and the class on `<html>` that `style.css` keys off | n/a |
| `apps/web/src/settings.ts` | `showFps` default | FPS meter default: on in dev builds, off in production builds | true / false |
| `apps/web/src/game.ts` | `MAX_FRAME_SECONDS` (0.1) | Longest frame the sim is shown (a stall is shortened) | 0.05 to 0.25 s |
| `apps/web/src/style.css` `:root` | `--pause-button-size` (56), `--pause-button-height` (56), `--pause-resume-height` (76), `--pause-panel-width` (`clamp(260px, 33vw, 380px)`), `--pause-gap-min/max` (14 / 60), `--settings-card-width` (760), `--setting-button-min-width` (72) | Corner Pause button; pause-menu button heights (keep 56 px or more at 844 x 390); right-side panel width; the gap that sets RESTART RACE apart from the rest; settings card; width of each setting choice | panel 25% to 40% of the width; the whole stack must fit 390 px |
| same | `--pause-dim` (0.35 black), `--pause-blur` (3 px), `--pause-panel-bg` | Dim and blur over the frozen race; panel colour. The backdrop swallows taps (no tap-to-resume) | dim 0.2 to 0.6; blur 0 to 6 px |
| same | `--banner-slant` (22), `--chunky-*` (`bg`, `text`, `outline`, `outline-width` 3, `radius` 14, `shadow` 5, `press` 3) | Top-left slanted Track banner (accent colour); chunky button look shared by the pause menu and settings; press-down depth (off under reduced motion) | outline 2 to 4 px; radius 8 to 20 px |

## 7b. Racer contact feedback (bumps and scrapes)

File: `apps/web/src/config/contactFeedback.ts`. Routing is in `feedback/contactRouting.ts` (puffs for every Racer; shake, flash and sound cues for the player only). Sound is a no-op until the Audio lane fills in `SoundCue` (`audio/soundCues.ts`).

| Setting | What it changes | Safe range |
| --- | --- | --- |
| `CONTACT_FEEDBACK.impactForFull` | Bump closing speed (m/s) that gives full-strength feedback; weaker bumps scale down linearly | 3 to 10 (sim `bumpMinImpact` is 0.5) |
| `CONTACT_FEEDBACK.minStrength` | Weakest strength (0..1) a reported bump gets | 0.1 to 0.5 |
| `CONTACT_FEEDBACK.scrapeStrength` | Strength of a scrape (kid vs Racer or wall). Keep below `minStrength` so a scrape is always lighter | 0.1 to 0.3 |
| `DUST_PUFF.maxParticles` | Size of the fixed particle pool (one draw call). A full pool reuses its oldest particle. Raise only if puffs get cut short | 32 to 128 |
| `DUST_PUFF.bumpCount`, `minCountShare` | Particles in a full-strength bump, and the share a weakest bump gets | count 6 to 24; share 0.2 to 0.6 |
| `DUST_PUFF.scrapeCountShare` | Scrapes spawn this share of `bumpCount` (lighter puff) | 0.2 to 0.6 |
| `DUST_PUFF.lowEffectsShare` | Low-effects setting (settings screen "Effects: Low", saved in the browser): share of particles still spawned. 0 = no puffs | 0 to 0.5 |
| `DUST_PUFF.size`, `minSizeShare`, `growth`, `sizeJitter` | Particle size (m, world), the share a weakest bump gets, growth over its life, random variation. Keep small: a puff must never hide the Racers or the road | size 0.2 to 0.5; growth 1 to 3 |
| `DUST_PUFF.life`, `lifeJitter` | Seconds a particle lives, and its random variation | life 0.3 to 0.9 |
| `DUST_PUFF.spread`, `minSpeedShare`, `rise`, `minRiseShare`, `drag`, `startHeight` | How fast the dust leaves the contact point (m/s), its upward drift, speed lost per second, start height (m) | spread 0.8 to 3; drag 1 to 6 |
| `DUST_PUFF.alpha`, `color`, `fadeInShare`, `renderOrder` | Peak opacity (keep at or below 0.6 so the track stays readable), colour, fade-in share of life, draw order | alpha 0.3 to 0.6 |
| `CAMERA_SHAKE.amplitude`, `maxAmplitude` | Shake size (m) of a full bump, and the cap when bumps pile up. Applied after the camera springs; off under reduced motion | 0.05 to 0.25; max 0.1 to 0.4 |
| `CAMERA_SHAKE.frequencyX`, `frequencyY`, `verticalShare` | Shake rate (Hz) sideways and up, and the vertical share of the amplitude | 10 to 30 Hz; 0.3 to 1 |
| `CAMERA_SHAKE.decayTime`, `cutoff` | Seconds for the shake to fall to 1/e (shorter = snappier); below this share of the cap it stops | 0.06 to 0.3; 0.005 to 0.05 |
| `EDGE_FLASH.durationMs`, `maxOpacity`, `minOpacity` | Reduced-motion stand-in for shake: a quick edge tint for the player's own bumps | 120 to 400 ms; opacity 0.1 to 0.6 |
| `apps/web/src/style.css` `:root` `--edgeflash-color`, `.edgeflash` | Edge flash colour and the blur/spread of the tint (never covers the middle of the screen) | any colour |

## 7c. Audio

Sounds are made in code with Web Audio (no files). Files: `apps/web/src/config/audio.ts` and `config/audioSettings.ts`. Sounds play for the player only. Nothing is shown only by sound: every cue has an existing visual one.

| File | Setting | What it changes | Safe range |
| --- | --- | --- | --- |
| `config/audio.ts` `SFX_RECIPES.<cue>` | `gain`, `minGap`, `layers` | One recipe per one-shot: `countdownTick`, `go`, `bump`, `scrape`, `push`, `boostStart`, `wobbleStart`, `wobbleSaved`, `lostTyre`, `recovered`, `checkpoint`, `lapCompleted`, `checkpointMissed`, `finished`. `gain` = overall level; `minGap` = shortest seconds between plays (repeats are dropped) | gain 0.1 to 0.8; minGap 0 to 1 s |
| each layer | `wave` / `filter`, `freq`, `freqEnd`, `q` | Tone: oscillator shape and the pitch glide (Hz). Noise: filter type, centre Hz at start and end, resonance | tones 50 to 3000 Hz; noise 200 to 3000 Hz; q 0.5 to 6 |
| each layer | `delay`, `attack`, `decay`, `gain` | Start offset, fade-in, fade-out (s) and peak level of the layer. Notes in a fanfare are layers with growing `delay` | attack 0.001 to 0.05; decay 0.03 to 1; gain 0.05 to 1 |
| `AUDIO.maxVoices` | Most one-shots at once; the quietest is dropped | 6 to 16 |
| `AUDIO.autoPushGainShare` | Auto Push tap level as a share of a manual tap | 0.2 to 1 |
| `AUDIO.bump` | `impactForFull` (m/s of a full-loudness bump), `minGainShare` (loudness of the lightest bump), `pitchLight` / `pitchHard` (pitch factor for light and hard bumps; harder = lower) | impact 3 to 10; share 0.2 to 0.6; pitch 0.6 to 1.6 |
| `AUDIO.compressor` | Output limiter that stops stacked sounds from clipping | keep threshold -20 to -8 dB |
| `AUDIO.volumeSmoothing`, `silenceGain`, `stopPadding`, `evictFade`, `noiseSeconds` | Glide time for volume changes; envelope floor; tail padding; fade for a dropped voice; length of the shared noise buffer | leave unless there are clicks |
| `ROLLING_LOOP.speedForFull`, `minSpeed` | Speed (m/s) of the loudest, highest rumble; below `minSpeed` it is silent | 10 to 18; 0.1 to 1 |
| `ROLLING_LOOP.minGain`, `maxGain` | Rumble level at slowest and fastest | max 0.1 to 0.5 |
| `ROLLING_LOOP.rumbleHzMin/Max`, `noiseHzMin/Max`, `noiseQ`, `rumbleShare`, `rumbleWave` | Rumble pitch (Hz), noise filter range, mix of rumble vs noise | rumble 30 to 120 Hz; noise 150 to 2500 Hz |
| `ROLLING_LOOP.smoothing`, `fadeOut`, `updateInterval` | Glide time of pitch and level; fade when the Tyre is lost; how often (s) the loop is updated (higher = cheaper, steppier) | 0.03 to 0.2; 0.05 to 0.4; 0.03 to 0.1 |
| `BOOST_LOOP.noiseHz`, `noiseQ`, `gain`, `fadeIn`, `fadeOut` | The rush while Boost is held | gain 0.1 to 0.5 |
| `config/audioSettings.ts` `DEFAULT_AUDIO_SETTINGS` | Default `masterVolume`, `sfxVolume` (0..1) and `muted` | 0 to 1 |
| `apps/web/src/settings.ts` | `masterVolume`, `sfxVolume`, `muted` (saved in the browser; old saves load with the defaults). No settings-screen rows yet | 0 to 1 |
| `config/keyBindings.ts` `mute` | Dev key (M) that toggles mute | any free key |

## 8. Build and dev

| File | Setting | What it changes |
| --- | --- | --- |
| `apps/web/vite.config.ts` | `server.port` (5173), `preview.port` (4173) | Dev and preview ports |
| `apps/web/vite.config.ts` | `manualChunks`, `chunkSizeWarningLimit` | Three.js split into its own file; warning threshold |
| `apps/web/src/main.ts` | `MAX_FRAME_SECONDS` (0.1) | Longest frame handed to the game after a stall |

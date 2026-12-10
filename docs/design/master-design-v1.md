GAME DESIGN DOCUMENT  /  MASTER PRODUCT SPECIFICATION

# ROLLING TYRE

A Nigerian childhood racing game built for real competition

Pixx Labs  •  Version 1.0  •  8 December 2026

Status: PROPOSED FOUNDATIONAL SPECIFICATION — decisions are marked as confirmed, proposed, or deferred. This document defines what to build; it does not claim that the gameplay or systems have already been implemented.

> NORTH STAR  A funny, skill-driven racing game where kids push and steer customised tyres through recognisable Nigerian neighbourhoods. The first thirty seconds should be understandable without a tutorial; the next thirty matches should reward mastery.

## Document control

| Item | Definition |
|---|---|
| Owner | Pixx Labs — product / game design; engineering and art owner(s) to be assigned |
| Product name | Rolling Tyre — working title; public brand not yet approved |
| Primary platform | Browser-first, installable PWA with offline solo gameplay |
| Audience | Nigerian and diaspora players; mobile-first social competition |
| Modes | Street Run, Circuit Race, Race Your Guys |
| Target | Earlier team aspiration: public by 1 January 2027; this is a high-risk date, not an approved delivery commitment |
| Design status | Core direction agreed in team discussion; detailed controls, statistics and numbers below are initial hypotheses |

Reading guide: CONFIRMED = explicitly requested in Pixx Labs discussions; PROPOSED = recommended implementation or tuning target; DEFERRED = outside the first release until validated.

## Executive decisions needed before production

- Approve the 2.5D camera strategy by testing a short interactive vertical slice, not choosing from art boards alone.
- Choose whether 1 January 2027 means public prototype or polished launch; with the remaining time, it should mean public prototype.
- Approve a maximum of one playable environment and one core character for initial prototype.
- Confirm whether networked live racing is a launch gate or a limited test feature; current recommendation: limited private-room beta.
- Approve a first-release no-real-money, no-pay-to-win policy and keep brand rewards out of launch-critical scope.

## Contents / navigation

01   Product identity and opportunity

02   Design pillars and player experience

03   Reference-game decomposition

04   Three playable modes

05   Fundamental tyre controls and physics

06   Tracks, environments and Nigerian identity

07   Characters, equipment and art bible

08   Progression, economy and retention

09   Power-ups, combat and competitive balance

10   Multiplayer, networking and spectator design

11   Player experience and interface

12   Technical architecture and offline PWA

13   Performance and accessibility

14   Data, safety, monetisation and partnerships

15   Quality assurance and acceptance criteria

16   Release plan, risks and dependency gates

17   Analytics, research and post-launch roadmap

18   Decisions register and implementation handoff

19   References and provenance

> CORE CONSTRAINT  Beach Buggy Racing 2 has asynchronous online competitions; Pixx Labs wants live racing with visible opponents. Do not treat these as identical multiplayer implementations.

## 01  Product identity and opportunity

### 1.1 The promise

Rolling Tyre turns the familiar Nigerian childhood practice of running beside an upright tyre and guiding it with a stick into an expressive, competitive arcade racer. It must retain that physical interaction as the foundation: characters run on foot, tyres need steering and balance, and losing contact has consequences. It is not a kart racer wearing Nigerian-themed skins.

### 1.2 Jobs to be done

- I want a fast, funny game to challenge a friend without downloading a large app.
- I want to recognise places, sounds, childhood objects and situations that feel authentic, without caricature.
- I want visible proof of getting better: faster clean laps, tighter control, smarter recoveries.
- I want short sessions that are enjoyable on inconsistent networks and modest phones.
- I want to customise a tyre and a character in ways that feel inventive rather than futuristic.

### 1.3 Audience and fit

| Audience | Context | Design implication |
|---|---|---|
| Friends at university | Shareable links; rivalry; quick matches | Private lobbies, rematches, spectator entry later |
| School-era nostalgia audience | Recognise tyre, stick, streets | Detail-rich scenes, familiar outfits, authentic dialogue |
| Casual mobile gamers | Short breaks, variable connectivity | One-thumb alternatives, 2-minute arcade loop, offline |
| Competitive players | Mastery and fairness | Consistent physics, leaderboards, authoritative results |
| Diaspora players | Connection to lived memories | Respectful cultural design, optional contextual humour |

### 1.4 Success definition

Launch success means players understand steering and tyre contact without lengthy instruction, voluntarily replay after a loss, and can invite friends successfully. Follower counts and social impressions alone are not product-market fit.

## 02  Design pillars and player experience

| Pillar | Must feel like | Reject when |
|---|---|---|
| Authentic | A lived Nigerian neighbourhood, not a collection of clichés | Only danfos, slangs, dusty roads and random signboards |
| Easy to start, hard to master | Two controls learned quickly; advanced turns and recovery matter | Random attacks determine most winners |
| Funny but legible | Expressive reactions without hiding the track | Every collision triggers excessive screen shake |
| Social by default | Shareable rooms and rematches | Joining requires lengthy account creation |
| Mobile performance | Readable and responsive on budget hardware | Cosmetics overwhelm frame budgets |
| Expandable game hub | Reusable identity and backend for later biro soccer | Launch architecture requires full game hub first |

### 2.1 Minute-one experience

- Open link; lightweight intro shows a child holding a stick beside a real tyre.
- Choose Quick Run (no login); three-second motion demonstration.
- Push tyre; steer around first easy object.
- Experience a near miss, one satisfying speed boost and one funny recovery.
- See score, personal best, retry and Invite a Friend.

### 2.2 Repeat experience

A repeat session should offer one clear reason to return: beat a friend, improve a clean lap, complete a daily challenge or unlock a cosmetic. Do not rely on forced streak anxiety or excessive notifications.

## 03  Reference-game decomposition

The following describes verifiable reference mechanics and their proposed translations. This is not permission to copy trade dress, character designs, assets, tracks or names.

| Reference | Observed system | Transfer to Rolling Tyre | Risk / difference |
|---|---|---|---|
| Beach Buggy Racing (Vector Unit) | Vehicles, upgrades, 25+ power-ups, split-screen on supported platforms | Readable item pickup loop; unlocks; lap races | Its motorised kart handling cannot be transplanted to stick-guided tyre |
| Beach Buggy Racing 2 | 45+ upgradeable power-ups, custom power-up decks, tournaments; asynchronous competition | Eventually curated loadouts, limited tournaments, cosmetics | Not evidence of real-time internet friend racing |
| Subway Surfers | Endless survival, obstacle anticipation, high-score chase | Street Run pace and escalating challenge | Three-lane runner limits nuanced steering |
| Mario Kart / Beach Buggy genre | Item decisions, drafting, placement feedback, tracks and shortcuts | Competitive event pacing and track readability | Too much item variance reduces skill |
| Crossy Road / compact web games | Simplified presentation, repeatable short play | Small downloads, bold silhouettes, simple controls | Low fidelity must not become visually generic |
| Brawl Stars / Brawlhalla | Readable silhouettes, expressions, modular animation | Character design and 2D rig practicality | Do not reproduce identifiable character looks |

### 3.1 What Beach Buggy complexity really includes

- Race control: acceleration, braking, handling, traction, collisions, recovery, shortcuts and positional feedback.
- Competition: opponent AI, varying skill, overtaking decisions, lap ordering, finish logic and racer abilities.
- Combat: item spawn economy, inventory, aiming, shields, status effects, cooldowns, anti-chain-stun rules and counters.
- Content: tracks, route hazards, themed environments, race types, character classes, equipment selection, unlocks and rewards.
- Presentation: dynamic camera, mini-map, countdown, lap HUD, split times, leaderboards, highlights, audio feedback and celebration.
- Online operations: matchmaking or invite rooms, reconciliation, reconnect, anti-cheat, moderation, lag handling and telemetry.

> EXPLICIT DIFFERENCE  Official BBR2 Android listing describes asynchronous multiplayer, not the real-time rooms in this product. Design real-time racing as a separate network-intensive feature, not an inherited Beach Buggy capability.

## 04  Three playable modes

| Mode | Session / objective | Opponents | Connectivity | First launch |
|---|---|---|---|---|
| Street Run | Endless distance, survival score, near misses | None; leaderboard ghosts later | Fully offline; sync records later | YES |
| Circuit Race | 2–3 laps, finish placing, AI opponents | Locally controlled AI | Offline | YES, one track |
| Race Your Guys | Private live room on same race rules | Human players; spectators later | Online only | LIMITED BETA |

### 4.1 Street Run: rules

The track scrolls continuously while speed escalates in phases. Generate short authored obstacle segments from safe templates rather than arbitrary random arrangements. Difficulty must not create impossible patterns. Score = distance contribution + skill bonuses + challenge modifiers, with all coefficients configurable. Preserve a separate clean-run distance record to avoid score inflation by farming tricks.

- Early game: learn tyre alignment and one obstacle type; no immediate fail.
- Middle game: varied hazards, optional speed pickups, increasingly narrow route windows.
- Late game: complex patterns with clear telegraphs and guaranteed escape options.
- Fail condition: repeated uncontrolled tyre loss, collision health exhausted or falling into unrecoverable boundary.
- Retry: instant restart; previous personal best appears as a subtle target.

### 4.2 Circuit Race: rules

A fixed closed-loop course supports 2 laps initially (proposal), 3–4 racers including AI (proposal), a 3-2-1 countdown, checkpoint-validated laps and ranking by completed laps plus progress along the current lap. Illegal shortcutting is prevented by sequential checkpoints. The character physically guides an upright tyre throughout.

- Race start: everyone begins with identical speed baseline; no item during initial seconds.
- Race midsection: risk/reward shortcuts, cornering, physical hazards and limited items.
- Last lap: clearer urgency through music, position HUD and rival proximity indicators, not unfair catch-up.
- Finish: time, position, best lap, clean-tyre percentage and an immediate rematch CTA.

### 4.3 Race Your Guys: rules

Private-room codes or links, one host, 2–4 racers after technical validation, same circuit rules and server adjudication. Lobby validates version, device readiness and connectivity. Host disconnect should not destroy a running match. Spectators join read-only if supported; otherwise marked deferred.

### 4.4 Modes share systems

| Shared system | Street Run | Circuit Race | Online race |
|---|---|---|---|
| Movement / tyre contact | Same | Same | Same server-authoritative model |
| Track objects | Segment generator | Fixed tilemap | Fixed tilemap |
| Cosmetics | Local | Local | Replicated selection |
| Scoring | Distance + tricks | Time + position | Server verified placement |
| Opponent AI | None | AI | Optional replacement AI later |
| Items | Limited speed / repair | Balanced item set | Server-validated item set |

## 05  Fundamental tyre controls and physics

### 5.1 Design problem

A tyre guided with a stick is inherently different from driving a car. Players control the child’s running trajectory and exert short guidance impulses on the tyre. Build a stylised arcade model, not a full rigid-body simulation. It must appear plausible and feel predictable.

### 5.2 Control mapping (proposed)

| Input | Mobile touch | Keyboard | Result |
|---|---|---|---|
| Steer | Hold left/right zone or drag | A/D or arrows | Changes target heading |
| Push / boost | Tap push button | Space | Short acceleration impulse; uses stamina |
| Correct wobble | Tap when wobble warning appears | Shift | Stabilisation at stamina cost |
| Use equipped item | Tap item icon | E | Deploys active item |
| Pause / options | Pause icon | Escape | Solo pause; online overlay without pausing server |

Prototype both automatic pushing + steering and manual-timed pushing; select based on playtests. Requiring constant tapping may make long races tiring and inaccessible.

### 5.3 State machine

| State | Entry | Allowed transitions |
|---|---|---|
| Ready | Start line / restart | Rolling |
| Rolling | Tyre in stable forward motion | Wobble, Boost, Collision, Finish |
| Wobble | High turn force, side hit or worn grip | Rolling after correction, Fall |
| Boost | Valid push / boost activation | Rolling or Wobble |
| Collision | Contact with hazard or opponent | Recovery, Wobble, Fall |
| Fall / Lost Tyre | Contact broken / major collision | Recovering |
| Recovering | Character retrieves tyre | Rolling |
| Finished | Final checkpoint crossed legally | Results |

### 5.4 Core tunables — first-playtest defaults, not facts

| Variable | Initial target / method | Balance objective |
|---|---|---|
| Base acceleration | Normalised 0–1 parameter | Feels responsive by 2 seconds |
| Top speed | Per-tyre class range ±5–8% from baseline | No dominant equipment |
| Turn radius | Speed-sensitive steering curve | Sharp turns require anticipation |
| Grip | Affects turn stability and wobble threshold | Meaningful differences without automatic wins |
| Stability | Wobble recovery responsiveness | Skilled recovery matters |
| Push stamina | Recharges when not boosting | Prevents constant boost |
| Collision penalty | Brief momentum loss; 0.3–0.8s recovery as starting hypothesis | Annoying but not match-ending |
| Visual tilt | Angle correlated to wobble level | Immediate read of tyre state |

### 5.5 Simulation rules

- Fixed timestep for physics, deterministic enough for replay and network reconciliation; rendering may run at variable frame rate.
- Movement coefficients configurable via one data schema, not hard-coded into each character.
- Separate tyre-contact visual effects from collision resolution.
- Collision geometry uses simple primitives and track boundaries; do not depend on complex sprite silhouettes.
- One common simulation package should serve solo logic, server race logic and replay checks where feasible.
- Checkpoint-based circuit progress; no counting laps from simple start-line crossings.

### 5.6 Handling and mastery

Good players should learn to take the inside line, release acceleration before sharp turns, stabilise a wobble without stopping, time pushes after obstacles and choose when to risk a shortcut. Random power-ups may alter a race but should not eliminate the value of good lap driving.

## 06  Tracks, environments and Nigerian identity

### 6.1 Launch track: The Compound Run

A looped neighbourhood with a sandy shortcut, paved road, gutter crossing, roadside kiosk, parked car, uneven patch and one corner near a small football pitch. Fictional place names only; avoid using real businesses without agreements.

### 6.2 Track readability rules

- Racing surface communicates grip by colour and texture; hazards are distinguishable from decoration.
- Objects in the collision layer must match their apparent position on screen.
- At each speed, critical obstacles appear early enough to react.
- No unavoidable obstruction from the camera or foreground prop overlap.
- Each shortcut trades distance for a clear skill challenge, never a free advantage.

### 6.3 Environment content library

| Category | Examples | Behaviour |
|---|---|---|
| Obstacles | Pothole, stone, puddle, speed bump, fallen football | Slow, redirect or wobble |
| Interactive props | Roadside cone, rolling ball, small crossing gate | Temporary changes; consistent physics |
| Visual storytelling | School wall, faded compound gate, kiosk awning, drying clothes | Mostly non-colliding |
| Ambient actors | Pedestrian, goat, child watching | Telegraphed crossing only; never unavoidable |
| Weather / time | Sunny, evening, wet road | Later cosmetic or carefully balanced handling modifier |

### 6.4 Cultural authenticity controls

Nigerian identity should emerge from concrete observations: locally believable streets, styles of play, school compounds, pavement repairs, crowd responses, clothing details and everyday sound. It should not default to poverty, dirt, caricatured accents or a perpetual traffic-jam backdrop. Use photo research, childhood memory interviews and paid local feedback sessions.

## 07  Characters, equipment and art bible

### 7.1 Visual direction

Stylised Nigerian street cartoon: large heads, short and readable bodies, clearly distinct silhouettes, chunky facial features, confident cool styling, a little dust and scuffing, grounded tyres and sticks. The visual tone borrows structural readability from arcade character games; it must not copy protected designs.

| Art rule | Definition |
|---|---|
| Proportions | Target head ~28–35% of height in first concepts; verify at game camera |
| Edges | Bold clean silhouettes with controlled outlines; no excessive surface detail |
| Palette | Earth tones plus one defining accent colour per character; no default neon glow |
| Surface wear | Localised scuffs on tyres, helmets, soles; clean readable material masses |
| Cultural texture | Sports jerseys, school-era hair, braids, beads, oversized helmets, utility pouches |
| Character rigs | Common bone hierarchy and pivot definitions, alternate headgear slots |
| Tyres | Visible rubber tread, imperfect paint, tape, patched areas; physically legible |

### 7.2 Six-character roster: proposed concept seeds

| Character | Visual signature | Personality / animation | Tyre identity |
|---|---|---|---|
| Tunde (boy) | Oversized yellow helmet, utility belt, olive vest; deep skin tone | Inventive, crouched repair idle | Patchwork grip tyre |
| Chuka (boy) | Full Afro with comb, football jersey, baggy shorts; medium-dark | Boastful, dramatic winner dance | Red/blue hand-painted tyre |
| Femi (boy) | Polo, clean shorts, watch, coordinated sneakers; medium brown | Precise, visibly hates mistakes | Neatly striped balanced tyre |
| Seyi (boy) | Backward cap, light jacket, small repair pouch; deep brown | Experimental, cheeky recovery | Durable recycled tyre |
| Zara (girl) | Braids, raised goggles, shorts, wrist tape; medium brown | Fast reactions, competitive grin | Slim agility tyre |
| Amara (girl) | Puff braids with beads, oversized tee, denim shorts; dark brown | Bold overtake, playful taunt | Wide stable tyre |

No fictional identity is intended to imply a socioeconomic class. Names, silhouettes, ages and costume combinations are design placeholders subject to player and cultural review.

### 7.3 Required game-ready asset set per character

- One approved orthographic concept with front, back, left and right view plus 3/4 camera view.
- Silhouette test at 64 px and at actual in-game scale; eyes, hair and headgear remain distinct.
- Layered editable source files for torso, limbs, head, face variants and accessories.
- Shared rig / pivot map; tyre and stick separate from character body.
- Animations: idle, start, run loop, push, left steer, right steer, wobble, collision, recover, boost, win and lose.
- Expression system: neutral, determined, surprised, frustrated, joyful, mischievous.
- Exported spritesheets or texture atlases with a naming convention, consistent alpha and reference dimensions.

### 7.4 Character implementation constraint

Do not send only beautiful AI-painted turnarounds to Claude and assume it can infer stable animation. Establish one reproducible character rig, texture atlas and movement set first. Reuse it across the roster. The 3D-like reference appearance can be achieved with pre-rendered 2D sprite layers or carefully illustrated sprites; no high-poly live 3D is required.

### 7.5 Equipment design

| Equipment | Cosmetic variations | Potential stat dimension | Competitive rule |
|---|---|---|---|
| Tyre | Tread, paint, sidewall patch, diameter silhouette | Grip, acceleration, stability | Capped trade-offs; no premium advantage |
| Stick | Broom-handle, branch, taped rod, painted wooden stick | Push efficiency, recovery | Capped trade-offs |
| Outfit | Helmet, jersey, shoes, goggles, baggy shorts | Initially cosmetic only | Never changes collision box |
| Trail / effect | Dust colour, celebration emote | None | Disable on low graphics settings |

### 7.6 Art handoff checklist

- Art director approves distinct silhouettes and palettes.
- Animator verifies shared skeleton joints and no joint occlusion in tyre-pushing pose.
- Engineer imports one atlas and performs animation swaps in game.
- QA verifies clean appearance at low resolution and under fast motion.
- Only then commission the full set of six characters.

## 08  Progression, economy and retention

### 8.1 Reward principles

Cosmetics and mastery first. The game should remain fun without grinding, ads or purchases. Avoid creating an economy that demands a storefront before racing is enjoyable.

### 8.2 Progression ladder

- Play introductory race and earn a first cosmetic sticker.
- Complete skill challenges: clean corners, stable tyre distance, obstacle dodges.
- Unlock cosmetic sidewall paints, stick wraps, helmets and victory poses.
- Beat friend records or reach weekly leaderboard tiers for non-cash badges.
- Later open a seasonal collection with transparent, finite progression.

### 8.3 Economy proposal

| System | Launch | Later |
|---|---|---|
| Soft currency | Optional points earned from play; no purchase required | Cosmetic shop and duplicate safeguards |
| Characters | One default; other concepts unlocked with progression when ready | Roster events and bundles |
| Equipment stats | Fixed set of balanced choices, all earnable | Competitive presets and curated classes |
| Daily challenges | 2–3 rotating simple tasks | Weekly themed cups |
| Season pass | Not at launch | Only after retention and fairness validation |
| Real-money prizes | Not at launch | Legal/financial review, age gating, fraud controls |

### 8.4 Retention systems

- Immediate rematch from every race result.
- Personal best ghost only after validated recording and storage.
- Low-pressure friend challenge link showing target score.
- Weekly leaderboard with clear reset time and eligibility rules.
- Optional notifications only after user permission and demonstrated value.

## 09  Power-ups, combat and competitive balance

### 9.1 Item philosophy

Items add tactical surprise and comic moments; they should not replace mastery. Every disruptive item needs a clear visual tell, short effect, fair counterplay, cooldown and server verification online.

### 9.2 Candidate item set

| Item | Effect | Counterplay | Rollout |
|---|---|---|---|
| Pure Water Boost | Short acceleration; heat/dust visual trail | Requires steering skill | MVP test |
| Rubber Grip Wrap | Temporary stability through corners | Short duration | MVP test |
| Loose Gravel | Drops a small wobble hazard behind racer | Visible warning; steer away | Post-beta |
| Football Roll-In | Launches a rolling football across nearby track | Visible lane telegraph | Post-beta |
| Whistle Skip | Briefly interrupts a rival’s boost, not whole movement | Shield / cooldown; no stun lock | Deferred |
| Puncture Prank | Minor controlled slow with comical repair animation | Can avoid / shield | Deferred |
| Shortcut Map | Reveals alternate safer line | Skill still needed | Later |

### 9.3 Balance guardrails

- One carried item initially; no stacking.
- Power-ups must not affect the first few seconds after race start.
- Per-player disruption immunity immediately after a major collision or status effect.
- No permanent tyre damage within a single race.
- Pickups and attack hits validated by the server in online modes.
- Rubber-banding AI must be subtle and explicitly tested; never fabricate results.
- Run matchups across every tyre profile and starter skill level before public ranking.

### 9.4 Race fairness

Do not sell statistical advantages. Cosmetic spending is separate from online competitive physics. If gameplay-affecting tyre classes exist, they must be freely unlockable and balanced, with class availability clearly shown in lobby rules.

## 10  Multiplayer, networking and spectator design

### 10.1 Online architecture

Use server-authoritative race outcomes. The client sends input commands; the server simulates/validates positions, checkpoints, items, lap count and results. Clients predict their local movement for responsiveness and reconcile against server snapshots. Remote racers interpolate between snapshots.

### 10.2 Room life cycle

- Host creates room; game generates short shareable code/link with expiry.
- Guests join lobby; display selected character, network readiness and loaded-asset status.
- Host selects available track and item rules; server locks settings on countdown.
- Server starts authoritative tick; racers send steering / push / item input.
- Server detects finish and publishes immutable provisional result.
- Backend validates race record, stores results and enables rematch; room expires.

### 10.3 Network design decisions

| Concern | Minimum requirement | Failure case to test |
|---|---|---|
| Tick strategy | Fixed server simulation; start with 20–30 Hz, tune after tests | Jitter and dropped input |
| Reconciliation | Input sequence IDs + authoritative corrections | Visible player teleporting |
| Latency | Regional deployment; estimate acceptable RTT via field test | High RTT and packet loss |
| Disconnect | Grace period; AI continuation or DNF rule specified | Backgrounded browser tab |
| Reconnect | Rejoin token tied to room and identity | Refresh at lap 2 |
| Anti-cheat | No client-supplied finish times, inventory or score | Forged race packet |
| Spectator | Read-only state subscription, delayed if needed | Unauthorized item commands |
| Host transfer | Server room survives creator disconnect | Host leaves mid-race |

### 10.4 Spectators: separate feature

Watching a live race is not equivalent to joining as a racer. Spectators require access control, interpolation, camera-follow options, data-rate budgeting, UI to switch racers and handling for private-room links. Start with a basic read-only overview, not a cinematic replay director.

### 10.5 Online match integrity

- Sequential checkpoints verified by server; finish cannot be claimed client-side.
- State updates bounded by velocity/acceleration limits and collision constraints.
- Items consumed on authoritative confirmation; prevent double use during lag.
- Record version and physics tuning version with each result; invalidate outdated ranked comparisons where rules changed.
- Short race-summary event log (not necessarily entire video replay) supports dispute/debugging.

### 10.6 Public matchmaking (deferred)

Once concurrency supports it, introduce region, estimated latency and rough skill bands; avoid creating a queue that looks broken with low player volume. Private friend rooms are a better first social experience.

## 11  Player experience and interface

### 11.1 Information architecture

Landing → Quick Play / Race Friends / Garage → Mode selection → Character + tyre → Match / lobby → Results → Rematch / share. Keep account creation optional until players want cloud progression.

### 11.2 Essential HUD

| Mode | Always visible | Context-only |
|---|---|---|
| Street Run | Distance, score, tyre stability, pause | Near miss, bonus, power-up countdown |
| Circuit | Position, current lap, lap time, item, mini-map | Overtake arrow, checkpoint missed |
| Friends online | Position, lap, compact connectivity icon, item | Player reconnect, host status, racer names |
| Spectator | Racer names, lap, position, follow-camera choice | Switch camera, results, leave room |

### 11.3 Onboarding

Use three micro-instructions on the playable track: “Guide your tyre,” “Keep it balanced,” and “Push when the road opens.” Skip long tutorial dialogues. Show an optional 15-second practice route before high-speed competition.

### 11.4 Camera and collision visibility

First test a three-quarter fixed or gently following camera. Player and tyre must remain within an unobstructed visual safe zone; foreground objects should fade or clip when they obstruct the player. Circuit maps must display corners and opponents without ambiguity.

### 11.5 Audio and motion language

- Rolling rubber rattle, stick taps, footwear scuff, ambient neighbourhood sound, crowd cheers and short comedic reactions.
- Sound variations reflect surface (dry sand, pavement, puddle), while loudness stays comfortable.
- Camera shake and effects limited by a user setting; reserve dramatic motion for crashes and finishes.
- Use original music and recorded/cleared sound; avoid unlicensed viral samples and commercial songs.

## 12  Technical architecture and offline PWA

### 12.1 Technology recommendation

| Layer | Proposed choice | Reason / caveat |
|---|---|---|
| Game runtime | Phaser (2D/WebGL/Canvas) | Strong browser/mobile ecosystem; 2D renderer, not live 3D |
| Web shell | TypeScript + Vite or lightweight React shell | Isolate simulation loop from UI component rerenders |
| Multiplayer | Colyseus Node/TypeScript authoritative rooms | State sync, matchmaking primitives |
| API + persistence | Simple Node service + PostgreSQL | Profiles, cosmetics, score records, audit log |
| Cache / install | PWA manifest + service worker | Offline assets; background feature support varies by platform |
| Assets | Texture atlases, sprite rig metadata, audio sprites | Low request count and predictable performance |
| Hosting | Static CDN + regional authoritative game server | Low latency for Nigerian players; measure, don’t assume |

### 12.2 Separation of systems

Keep simulation (movement, collision, progress, items) independent from rendering, UI, network transport and persistence. Define typed interfaces for input commands, player states, equipment, track geometry and race events. Keep content data-driven rather than coding each tyre into bespoke logic.

### 12.3 Example domain contracts (illustrative)

| Object | Core fields |
|---|---|
| PlayerInput | raceId, seq, tick, steer, push, stabilise, useItem |
| TyreConfig | tyreId, massClass, grip, stability, accel, cosmeticId, physicsVersion |
| RaceState | roomId, mode, trackId, tick, phase, players, checkpoints, hazards |
| RaceEvent | tick, type, actorId, targetId, payload, eventId |
| Result | playerId, timeMs, bestLapMs, placing, checkpointsValid, verified |

### 12.4 Offline policies

- Service worker caches app shell, fonts, essential sprites and first track.
- Guest local progress stored locally and protected against accidental refresh.
- Queue offline best scores with local provenance, but label unverified until server checks; never put offline scores on ranked board by default.
- If browser storage is evicted, game still starts after reconnect; explain limitations.
- Clear messaging when online races are unavailable; solo racing remains usable.

### 12.5 Security and privacy

Use TLS, rate-limit room creation and score submissions, validate content and names, separate guest tokens from account identities, apply retention limits, and prevent room links from exposing personal data. For likely minor players, plan age-appropriate privacy and account restrictions; confirm applicable law with counsel before launch.

### 12.6 Claude implementation workflow

- Give Claude one bounded task at a time with interfaces and acceptance tests.
- Prove character movement + tyre contact in a greybox stage before requesting polished art.
- Commit working increments; one physics version and one build per playtest.
- Use reference screenshots and target dimensions for assets, but never rely on a generated art board as complete rig data.
- Ask Claude to deliver automated tests for simulation, checkpoints, items and serialization.
- Profile actual mobile Chrome/Android devices after every major art addition.

## 13  Performance and accessibility

### 13.1 Technical budgets (proposed)

| Metric | Initial target | Validation |
|---|---|---|
| Frame rate | 60 FPS preferred, 30 FPS playable fallback | Low/mid Android browser |
| Startup | Show interaction quickly on normal 4G; measure bundle bytes | Cold load and PWA warm load |
| Input latency | Steering response visible immediately | Record touch-to-render |
| Memory | Profile before adding new assets | Chrome performance / memory tools |
| Network | Minimise state payloads and effect events | Packet capture / load test |
| Room size | Start 2–4, not 8–12 | Latency and server CPU under load |

### 13.2 Accessibility

- Adjustable virtual control positions and button sizes.
- Avoid colour as the only signal for track hazards or item classes.
- Reduced motion, low effects, mute and adjustable audio.
- Clear text at small screen sizes; avoid tiny UI overlays.
- Alternative to rapid repeated taps; hold-to-push or automatic push option.
- Pause is always available offline; online pause never pauses everyone.

### 13.3 Browser/device matrix

Test Android Chrome on low-memory budget devices, mid-range Android, iOS Safari, desktop Chrome and one Firefox/Edge configuration. Test touch, orientation, phone sleep, incoming call interruption, offline re-entry and low storage. iOS PWA feature support may differ from Chrome; verify rather than assuming parity.

## 14  Data, safety, monetisation and partnerships

### 14.1 Community safety

Avoid open chat at launch. Prefer preset reactions and room links; moderation and abuse reporting become mandatory if usernames, chat, profile images or public leaderboards are introduced. Provide name filters and personal-data minimisation.

### 14.2 Monetisation ladder

- Validate replay and room invitation before monetisation.
- Introduce opt-in rewarded ads only if they do not interrupt active racing.
- Sell clearly labelled cosmetic content and avoid competitive pay-to-win.
- Negotiate contextual brand placements after real reach and retention are measurable.
- Explore voucher campaigns only with sponsor agreements, redemption auditing, expiry, regional eligibility and anti-fraud.

### 14.3 Local partnership concept

Pixx Labs discussed working with two or three Nigerian brands, exchanging limited ad placement for coupons and selling vouchers through a partner flow. Treat that as a commercial experiment, not a committed relationship. No actual partnership, brand-rights permission or financial prize should be implied until signed.

### 14.4 Advertising guardrails

- Do not serve distracting visual adverts on race tracks at corners or during attack sequences.
- No misleading free-reward claims; clear sponsor labels and terms.
- Cap ad frequency and protect young players.
- Test any voucher purchase and refund flow before money changes hands.

## 15  Quality assurance and acceptance criteria

### 15.1 Definition of playable MVP

| System | Acceptance condition |
|---|---|
| Tyre control | Child visibly pushes a separate upright tyre; turns, contact loss and recovery behave consistently |
| Track | One complete environment with readable hazards, valid collision shapes and checkpoints |
| Street Run | Can play/retry offline, save a local personal best, difficulty increases without impossible patterns |
| Circuit Race | Complete two laps against AI; winner based on validated progression/time |
| Character rig | One complete character with game-scale visuals and usable run/push/turn/recover loops |
| Garage | At least two cosmetic tyre looks with accurate preview; no stats behind purchases |
| Online prototype | Two clients join shared room and finish a synced race on stable network |
| Failure recovery | Refresh or tab background causes graceful solo save or online reconnect/forfeit messaging |
| Performance | Meets agreed low-end-device baseline in actual testing |
| Telemetry | Match start/end, failure reasons and performance sampled without exposing minors |

### 15.2 Test categories

- Unit tests: steering curves, stamina, item cooldowns, checkpoint ordering, tie breakers and score calculations.
- Property tests: no negative lap counts, impossible speed, infinite item inventory or duplicated rewards.
- Integration: room join, load readiness, race start, reconciliation and result persistence.
- Network chaos: lag spikes, packet loss, disconnect during item use, host leaving, duplicate messages.
- Mobile: portrait/landscape decision, responsive controls, browser back, keyboard appearing, battery saver.
- Content: every obstacle is readable and avoidable in legal conditions; no clipping in turn animations.
- Exploit attempts: refresh for extra boosts, spoofed scores, replay of item actions, room spam.

### 15.3 Playtest protocol

Observe 8–12 players across varied familiarity and phones as an initial qualitative round (not a statistically representative sample). Measure first-action time, first crash explanation, percentage reaching first finish, voluntary rematch, whether anyone notices Nigeria-specific details, and confusion about the tyre/stick interaction. Iterate before filling the content roster.

## 16  Release plan, risks and dependency gates

### 16.1 Reality check on deadline

The team discussed making the game public by 1 January 2027. As of 8 December 2026, this leaves roughly three weeks. A polished three-mode, fully networked, six-character racing game is not credible as an unconditional commitment for a small team also finishing DeckMate. Scope the date as a public proof-of-fun or move the launch milestone.

### 16.2 Recommended phases

| Phase | Output | Gate |
|---|---|---|
| 0 — Preproduction | Camera spike, controls test, rough track, art sample | Does tyre guiding feel fun? |
| 1 — Vertical slice | One character, one tyre, Street Run and basic circuit | Is the game replayable and stable on mobile? |
| 2 — Private multiplayer alpha | 2-player room, server race state and basic reconnect | Are online positions and finishes trustworthy? |
| 3 — Public prototype | PWA shell, onboarding, solo modes, minimal garage | Does it work without developer assistance? |
| 4 — Content beta | 6 characters, more tracks, item balancing, spectators | Are content operations sustainable? |
| 5 — Commercial launch | Partners, cosmetics, rankings, moderation, operations | Are safety and economy audited? |

### 16.3 Risk register

| Risk | Severity | Mitigation |
|---|---|---|
| Scope explosion from Beach Buggy comparisons | Critical | One track, one rig, limited power-ups; gate features |
| Claude-generated art lacks animation consistency | High | Shared skeleton and modular sprite pipeline |
| Network desync | Critical | Authoritative physics, prediction, reconciliation tests |
| Unfun tyre handling | Critical | Greybox validation ahead of visuals |
| Low-end device slowdown | High | Profiling budget and low-effects mode |
| Non-Nigerian generic art | High | Cultural research and distinctive object design |
| Brand licensing / ad claims | High | Original fictional brands until permission |
| Leaderboard cheating / cash rewards | High | Server verification; defer prizes |
| DeckMate resource competition | High | Dedicated capacity planning and explicit owner allocation |
| Timeline misses | High | Public prototype goal; weekly cut decisions |

### 16.4 Suggested ownership

| Function | Responsibility |
|---|---|
| Product / creative | Vision, cultural authenticity, mechanics spec, approvals |
| Gameplay engineer | Phaser loop, tyre physics, AI, track collision |
| Network engineer | Rooms, server simulation, results, reconnect |
| Art / animation | Character rig, atlases, environment and VFX |
| QA / producer | Acceptance criteria, builds, device tests, schedule |
| Business | Licensing, sponsor terms, economy/legal reviews |

## 17  Analytics, research and post-launch roadmap

### 17.1 Instrumentation

| Event | Purpose |
|---|---|
| app_open / first_play | Entry funnel and cold-start issues |
| tutorial_step / tutorial_complete | Where controls confuse players |
| run_start / run_end | Sessions, completion and drop-off |
| race_finish / dnf_reason | AI difficulty and crash points |
| tyre_wobble / recovery | Is mastery readable? |
| rematch_click / friend_share / join_success | Social loop health |
| fps_bucket / load_ms / crash | Actual mobile performance |
| item_pickup / item_used / hit | Combat fairness and utility |
| garage_view / cosmetic_equip | Interest in customization |

### 17.2 Early product signals

Set thresholds only after baseline playtests. Track day-one and day-seven retention, rematch rate, time-to-first-play, completion of the first race, share-to-join conversion, online room success, FPS distribution and crash-free sessions. Split results by device class and connection quality, not just overall averages.

### 17.3 Post-launch expansion

- Track set: estate shortcut, school compound, roadside market edge, rainy street; always prototype fairness.
- New race types: time trial, clean-lap challenge, reverse circuit, weekly friends cup.
- New character cosmetics, culturally grounded victory animations and rubber wear details.
- More sophisticated bots, ranking ladders and optional spectator camera after stable live racing.
- Biro Soccer as the next standalone minigame within a future Pixx Labs hub; reuse social identity, friends, achievements and lightweight install shell.

## 18  Decisions register and implementation handoff

| ID | Decision needed | Recommendation | Priority |
|---|---|---|---|
| D01 | Real-time camera viewpoint | Prototype fixed 3/4 camera vs chase before locking art | Now |
| D02 | Primary mobile control | Test auto push + steer against manual push | Now |
| D03 | Character style / rig | 2D layers styled to resemble chunky 3D | Now |
| D04 | First online room size | 2 players for alpha, 4 after profiling | Now |
| D05 | Public launch target | Public prototype, not full game | Now |
| D06 | Items at launch | Boost and Grip only | Soon |
| D07 | Offline score eligibility | Separate unverified solo board | Soon |
| D08 | Spectators | Deferred unless network test succeeds | Later |
| D09 | Coupons / rewards | Defer until legal and partner sign-off | Later |
| D10 | Public name, brand system | Resolve after prototype validates fun | Later |

### 18.1 Definition of ready for each engineering task

- A single unambiguous mechanic statement with input, state change, expected output and edge cases.
- Approved art scale/camera view, collision representation and performance budget.
- Data schema and owner for saving or synchronizing changes.
- Automated acceptance test for deterministic logic where applicable.
- Manual device test and failure-state example.
- No dependency on unimplemented payment, sponsor or public matchmaking systems.

### 18.2 Suggested repository structure

apps/web (Phaser client + PWA shell); apps/server (Colyseus rooms); packages/sim (physics, tyre state, race rules); packages/content (characters, tyres, tracks, items); packages/protocol (messages and shared schemas); packages/tests (simulation, networking and smoke tests); assets/source (editable layered art) and assets/export (atlases/audio).

### 18.3 First 10 engineering tickets

- Create TypeScript monorepo with game canvas, shared configuration and automated builds.
- Build a greybox road and implement a rolling tyre and child follower as separate objects.
- Implement steering, auto push, manual push alternative, wobble and recovery.
- Add a circuit track with start line, ordered checkpoints and two-lap validation.
- Implement simple AI path following with overtaking behaviour and hazard avoidance.
- Add Street Run obstacle segment generation with reachability checks.
- Import one layered character and complete common animation state machine.
- Add mobile touch controls, settings and a measurable low-effects preset.
- Implement PWA offline cache and guest local best record.
- Prototype Colyseus private room with two racers, authoritative finish and disconnection handling.

### 18.4 Formal out-of-scope for initial public prototype

Full 3D free-roam city, twelve-player lobbies, public ranked matchmaking, cash prizes, live chat, dozens of weapons, dynamic weather physics, full 6-character roster at launch, sponsored brand assets, advanced spectators, built-in video replays, native iOS/Android apps and a multi-game hub. These can be designed as extensibility points without implementing them now.

## 19  References and provenance

The product concept, three modes, six-character requirement, Nigerian nostalgia, tyre/stick customization, browser-first and offline preference, sponsor/coupon ideas and original launch aspiration come from the Pixx Labs discussion supplied in this conversation (23 November 2026) and subsequent user design instructions. All specifics not explicitly provided—gameplay numbers, stack recommendations, balancing, names, risks and milestones—are proposed design decisions requiring validation.

Vector Unit — Beach Buggy Racing (official feature page) — Mechanics, power-ups, vehicle upgrades, split-screen feature claims

https://www.vectorunit.com/beach-buggy-racing/

Vector Unit — Beach Buggy Racing 2 on Google Play — 45+ power-ups, decks, tournaments and asynchronous multiplayer description

https://play.google.com/store/apps/details?id=com.vectorunit.cobalt.googleplay

Phaser official documentation — Browser/mobile 2D game engine and rendering scope

https://docs.phaser.io/

Phaser first game / Arcade Physics — Simple physics and browser fallback

https://docs.phaser.io/phaser/getting-started/making-your-first-phaser-game

Colyseus documentation — Authoritative rooms, synchronisation and matchmaking

https://docs.colyseus.io/

Colyseus state synchronisation — State schema and updates

https://docs.colyseus.io/state

Colyseus getting started server — Realtime action templates, server-owned state

https://docs.colyseus.io/getting-started/server

MDN PWA background/offline guide — Offline service worker principles

https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation

MDN PWA best practices — Offline and notification UX

https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Best_practices

Research checked: 8 December 2026. This is a design document, not a legal clearance memo, engineering benchmark or contractual delivery schedule.

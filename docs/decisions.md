# Decisions log

Settled decisions for Burnedin, newest round last. The full spec is [design/master-design-v1.md](design/master-design-v1.md); where this log disagrees with the doc, this log wins.

## Round 1 — 10 Dec 2026

1. **1 January 2027 = public proof-of-fun** (doc's Phase 1 vertical slice): one character, one tyre, Street Run and one basic Circuit Race vs AI, all offline. Race Your Guys, garage and full roster come after. (Resolves doc D05.)
2. **Name is Burnedin** everywhere: code, repo, UI. "Rolling Tyre" is retired. D10 may revisit before a commercial launch.
3. **Stack:** ~~Phaser~~ Three.js (superseded in round 4, ADR 0002) + TypeScript + Vite, pnpm monorepo. Start with only `apps/web` and `packages/sim`. Colyseus server waits for multiplayer. See [ADR 0001](adr/0001-pure-simulation-package.md).
4. **First Core task is a greybox spike:** child and separate upright tyre as plain shapes, with in-game toggles for fixed 3/4 vs chase camera and auto vs manual push. No art in the game until the handling is approved as fun. (Feeds doc D01, D02.)
5. **Art:** pixel art is the prototype style only; final style decided after playtests. The Art session starts now, in parallel, on one character and one tyre from the user's reference pixel art, following the doc's animation list.
6. **Team:** the user (product owner, playtester, reference-art source) plus Claude sessions. No other committers for now.
7. **Docs in repo:** design doc lives at `docs/design/master-design-v1.md`; terms in `GLOSSARY.md`.

## Round 2 — 10 Dec 2026

8. **Push vs Boost:** Push = stick taps that keep the Tyre rolling (manual or auto). Boost = a nitro-style speed burst (as in Asphalt / Beach Buggy / Mario Kart) that raises the risk of Wobble and Lost Tyre. Where Boost comes from is still open (round 3).
9. **Lost Tyre:** start with the Tyre falling / getting away while the kid stays up. A variant where the kid falls too may be playtested later.
10. **Character / Racer / Player** as defined in `GLOSSARY.md`.
11. **Landscape** on phones for the spike; revisit after playtest.
12. **Developer tuning panel** (sliders for doc §5.4 tunables) in the spike. Player-facing stats and upgrades are a separate decision (round 3).
13. **Testing:** dev server reachable on the local network (open on phone over the same Wi-Fi) **and** auto-deploy of `main` to Cloudflare Pages.
14. **Parallel sessions** each work in their own git worktree/branch; the planner reviews against the doc and merges to `main`.
15. **Art pipeline:** the user draws concept sketches (possibly one side only, rough animation) into `assets/source/reference/` (PNG or `.aseprite`). The Art session refines them: cleans lines, draws missing views (front/back/side/3-4), and polishes animation. Character ~48 px tall, Tyre ~24 px across.

## Round 3 — 10 Dec 2026

16. **Boost source:** a Boost meter that fills through skilled driving (clean corners, near misses, a Wobble corrected without a Lost Tyre), Asphalt-nitro style, in every mode. It replaces the doc's "push stamina": there is one meter, not two. Boost pickups (doc's "Pure Water Boost") arrive later as a Circuit Race item. The spike has the meter only.
18. **Session start order (superseded in part by round 4):** Core starts now on the greybox spike; Art starts when the first sketch (main kid mid-push with Stick and Tyre, side view) lands in `assets/source/reference/`.

17. **Stats and progression (post-1 January):** default plan: Tyres carry trade-off stats (not strictly better upgrades) unlocked with coins; Characters have no stats; skins for Tyre, Stick and outfit are cosmetic only; no levelling upgrades for now (if added later, solo modes only). **Alternative to playtest:** the reverse, where Characters carry the stats and Tyres are cosmetic. The simulation must therefore treat a stat profile as data that can be attached to either a Tyre or a Character. Nothing here is in the 1 January slice (one Character, one Tyre).

## Round 4 — 10 Dec 2026

19. **Rendering: real 3D with Three.js** ([ADR 0002](adr/0002-threejs-low-poly-with-sprite-characters.md)). Low-poly 3D environments; Characters are 2D sprites facing the camera. The camera is a Beach Buggy / Asphalt-style chase camera behind the Racer, near road level, looking down the road. This replaces the doc's Phaser 2D runtime and its "no live 3D" rule.
20. **Same repo; replace only the drawing layer.** `packages/sim` is kept and split into smaller modules now. The Phaser renderer and UI in `apps/web` are rebuilt for Three.js, not refactored.
21. **Tracks are made from a street kit.** Per Track the user provides (a) a rough top-down layout sketch (road shape, shortcuts, hazards, start line) and (b) mood references (own sketches or photos of Nigerian streets). The Art/Content lane builds a reusable low-poly kit of Nigerian street pieces (road sections, gutters, kiosks, walls, gates, trees, fictional signboards) and assembles each Track from it. First Track: "The Compound Run" (doc §6.1).
22. **Workflow:** one fresh session per task; each lane's memory lives in `docs/workstreams/<lane>.md` (see `CLAUDE.md`). No magic numbers anywhere in code.

## Round 5 — 11 Dec 2026 (after first Android playtest: Samsung A16, solid 60 fps)

23. **Camera:** current chase camera defaults are approved for now; tune later.
24. **Push mode (resolves doc D02):** auto Push is the default. Manual Push stays available as an option in settings.
25. **Frame rate:** rendering is never locked; players choose a frame-rate cap in settings: Max (match the display, default), 60 or 30 (battery saver). The simulation stays a fixed 60 Hz step with interpolated drawing, for determinism and fair online racing later.
26. **Kid collision:** the kid collides with walls and solid obstacles (not potholes or bumps) and slips behind the Tyre near a wall. Kid contact is a scrape: a slight speed drag, Beach Buggy / Asphalt style, but never Wobble, Lost Tyre, Collision state or Boost meter loss. Kid–Tyre spacing is reduced to about 0.7 m.
27. **Keyboard layout:** W/↑ = Push (manual mode; ignored in auto), Space = Boost (hold), Shift/↓/S = fix Wobble, A/D and ←/→ = steer. Reason: PC players hold W/↑ out of racing habit, which spent Boost by accident. Touch controls are unchanged.

## Round 6 — 12 Dec 2026 (AI Racers)

28. **Field size:** a Circuit Race is the player plus 3 AI Racers (4 Racers).
29. **Racer contact:** ~~no contact in the first AI version~~ Done 12 Dec 2026: Tyres bump (pushed apart, a share of speed exchanged, a side hit adds a little Wobble but never starts a Lost Tyre from calm); kid contact is a scrape like #26; no contact in the Countdown or for Lost Tyre, Recovering or Finished Racers; the AI passes and never deliberately rams the player.
30. **AI skill:** the 3 AI Racers are easy, medium and tough; no difficulty menu yet.
31. **Catch-up (rubber banding):** an AI Racer may ease off slightly when far ahead of the player; it never exceeds its own normal limits when behind.
32. **AI look for now:** the placeholder figure in different shirt and Tyre colours, with roster names (Chuka, Zara, Amara) shown above them.

## Round 7 — 12 Dec 2026 (after first race against AI: player won 1:18.43; Amara 1:27.95, Zara 1:30.60, Chuka 1:47.47; best lap 0:38.70; A16 still 60 fps)

33. **AI mistakes come from the same rules as the player's.** Nothing is scripted. AI Racers sometimes Boost into a corner, correct a Wobble late or miss the correction, and the normal Wobble and Lost Tyre rules play out from there. Each AI Racer's seed makes this vary from race to race.
34. **Target Lost Tyre rate per AI Racer per 2-Lap race:** easy (Chuka) about 1 race in 2, medium (Zara) about 1 race in 4, tough (Amara) about 1 race in 8. These are tunable.
35. **Skill means speed and risk together.** A tougher AI Boosts more, brakes later for corners and holds a tighter line. More speed means more risk, as for the player (#8).
36. **Difficulty targets:** tough beats a good player about half the time, medium finishes close behind a good player, and easy can be beaten by a new player. The AI gets this only by using the player's own tools better, never with a speed boost when behind (#31).
37. **Calibration point:** a good player's 2-Lap time on the current test Track is about 1:18 (best lap about 0:38.7). Tough should average about 1:18 and medium about 1:21–1:24.

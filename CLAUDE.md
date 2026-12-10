# Burnedin — rules for every session

Burnedin is a browser-first, mobile-first arcade racer (see `README.md`). Several Claude sessions work on it, one per workstream; a planner session reviews and merges into `main`.

## Sources of truth
1. `docs/decisions.md`: settled decisions; wins over the design doc.
2. `GLOSSARY.md`: use its terms exactly, in code, UI text and comments.
3. `docs/adr/`: why the architecture is shaped the way it is.
4. `docs/design/master-design-v1.md`: the full spec.

## Code standards
- **SOLID.** Each module has one responsibility; extend behaviour by adding new modules or data, not by editing unrelated ones; depend on small typed interfaces, not concrete classes.
- **Simple first.** Write the plainest code that does the job. Modularise when there is a real second use or a clear boundary (simulation vs rendering vs input vs UI), not speculatively. No abstraction without a reason you could state in one sentence.
- **Readable and reusable.** Clear names from the glossary, small functions, no clever tricks, comments only where the *why* isn't obvious.
- **Efficient.** It must run smoothly on budget Android phones in mobile Chrome; avoid per-frame allocations and needless work in hot loops.
- **Pure simulation.** Game rules live in `packages/sim` with no rendering-engine/DOM/network imports (ADR 0001). Rendering is Three.js (ADR 0002).
- **Data, not hard-coding.** Every gameplay number lives in a typed config/content file, never inline in logic.
- **No magic numbers anywhere.** Any literal with meaning (sizes, colours, timings, speeds, offsets, thresholds, counts), in sim, rendering or UI, gets a named constant or config entry. Only self-evident values like 0, 1, -1, 2 in `x / 2`, or array indices are exempt. Tweakable ones are listed in `docs/tuning.md`.

## UI/UX standards
- Follow standard usability principles: visible state and immediate feedback, consistency, clear affordances, error prevention, minimal clutter, readable hierarchy.
- Mobile: touch targets at least 48 px, thumb-reachable controls in landscape, nothing critical hidden under thumbs, legible text at small sizes.
- Accessibility (design doc §13.2): never use colour as the only signal, respect reduced motion / low-effects settings, offer alternatives to rapid tapping.
- The track and the player's Racer stay readable above all decoration and effects.

## "Where to tweak" — required
Keep `docs/tuning.md` up to date: for every tweakable value or piece of content (game-loop timings, physics tunables, Boost meter, obstacles, scoring, camera, UI sizes, etc.) list **the file path, the setting name, what it changes, and a safe range**. Update it in the same commit as the change. Each session's report must say what was added or changed there.

## Verify before you report done
- **Tests first, critical paths only.** For game rules and logic, write the failing test before the implementation, then make it pass. Cover the paths that matter (state transitions, physics outcomes, scoring, checkpoints); don't pad the codebase with trivial tests.
- **Lint and typecheck.** `pnpm lint`, `pnpm typecheck` and `pnpm test` must all pass before you mark a task complete.
- **Look at it.** For anything visible, run the app, open it in the browser, take screenshots (desktop and a landscape phone-sized viewport) and check them yourself. Don't code blind; say in your report what you checked visually.

## Sessions and handoff
- **One fresh session per task.** Workstreams (Core, Art, UI, Audio, Content) are lanes, not endless chats.
- **Start** by reading this file, `docs/decisions.md`, and your lane's handoff file `docs/workstreams/<lane>.md` (if it exists). Read only the code your task names.
- **Finish** by updating `docs/workstreams/<lane>.md`: current state, what was built and where it lives, gotchas, and the suggested next task. Keep it short, since the next session reads it cold.

## Working rules
- Work on your own branch/worktree; don't merge into `main` or push. The planner reviews and merges.
- Stay within your workstream's files. Propose changes to decisions, glossary or the design doc in your report instead of editing them.

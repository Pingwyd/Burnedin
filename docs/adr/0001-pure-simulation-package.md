# Game simulation lives in a pure package, separate from the renderer

All movement, tyre state, collision, checkpoints and race rules live in `packages/sim`: plain TypeScript, a fixed timestep, no rendering-engine (Three.js), DOM or network imports. `apps/web` only feeds it inputs and draws its state. We do this even though the first release is offline-only, because live racing (Race Your Guys) needs the same rules to run on an authoritative server and in replay checks; mixing them into rendering code now would force a rewrite later.

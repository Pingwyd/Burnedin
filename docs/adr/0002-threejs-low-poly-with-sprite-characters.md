# Real 3D (Three.js) with low-poly scenery and 2D sprite characters

The game needs a Beach Buggy / Asphalt-style chase camera behind the Racer, which a 2D engine cannot do convincingly. We draw the world in real 3D with Three.js: low-poly environments built from a reusable street kit, while Characters stay 2D sprites that face the camera (as in Mario Kart 64 or Paper Mario). This keeps the user's sketch-to-sprite art pipeline and stays light enough for budget phones. It replaces the design doc's Phaser 2D runtime and its "no live 3D" rule; the pure `packages/sim` (ADR 0001) is unaffected.

## Considered Options
- **Phaser pseudo-3D ("Mode 7")**: cheap, but looks like early-90s racing, with no hills or real buildings. Rejected for not matching the target look.
- **Fully 3D characters**: closest to Asphalt, but every Character needs a 3D model, rig and animation set. Too slow for 1 January and a poor fit for sketch-driven art. Rejected.
- **The Phaser greybox spike**: used to validate handling. Its renderer and UI are replaced, not ported.

/** Feedback for Racer contact (bumps and scrapes): dust puffs, camera shake, edge flash. See docs/tuning.md section 7b. */
export const CONTACT_FEEDBACK = {
  /** Bump closing speed (m/s) that counts as a full-strength bump; a harder one is capped at 1. */
  impactForFull: 6,
  /** Weakest strength (0..1) any reported bump gets, so a light touch is still visible. */
  minStrength: 0.25,
  /** Strength of a scrape (a kid brushing a Racer or a wall). Lighter than any bump. */
  scrapeStrength: 0.2,
} as const;

/** Dust puff. Counts and sizes are at strength 1; they scale down linearly to `minScale` of that at strength 0. */
export const DUST_PUFF = {
  /** Fixed size of the particle pool. When full, the oldest particle is reused. Never grows. */
  maxParticles: 64,
  /** Particles spawned by a full-strength bump, and the share of it a strength-0 puff gets. */
  bumpCount: 12,
  minCountShare: 0.3,
  /** Scrapes spawn this share of `bumpCount` (before strength scaling). */
  scrapeCountShare: 0.4,
  /** Low-effects setting: share of the particles still spawned (0 = no puffs at all). */
  lowEffectsShare: 0.35,
  /** Particle size on screen scales with this base (m, world size) and grows by `growth` x over its life. */
  size: 0.32,
  minSizeShare: 0.6,
  growth: 1.8,
  /** Seconds a particle lives, and how much that varies (+- fraction). */
  life: 0.55,
  lifeJitter: 0.3,
  /** Start speed (m/s) outwards from the contact point at full strength, and upwards drift. */
  spread: 1.6,
  /** Each particle gets at least this share of the spread / rise speed (the rest is random). */
  minSpeedShare: 0.4,
  minRiseShare: 0.5,
  /** Random size variation per particle (+- fraction). */
  sizeJitter: 0.2,
  rise: 0.8,
  /** Per-second speed loss (0 = none, 1 = stops in a second) so the puff hangs in the air. */
  drag: 3,
  /** Height (m) above the road where the puff starts. */
  startHeight: 0.18,
  /** Peak opacity; fades to 0 over the particle's life. Kept low so the Racers and track stay readable. */
  alpha: 0.55,
  color: 0xcdb892,
  /** Share of life spent fading in from 0 (avoids a pop). */
  fadeInShare: 0.1,
  renderOrder: 5,
} as const;

/** Camera shake for the player's own bumps. Position offset only, added after the springs. */
export const CAMERA_SHAKE = {
  /** Largest offset (m) of one bump at strength 1, and the cap when bumps pile up. */
  amplitude: 0.16,
  maxAmplitude: 0.25,
  /** Oscillation rates (Hz) across (sideways) and up/down. Different so it does not look like a circle. */
  frequencyX: 17,
  frequencyY: 23,
  /** Seconds for the shake to fall to 1/e of its size (it is cut at `cutoff`). */
  decayTime: 0.12,
  /** Below this fraction of `maxAmplitude` the shake is switched off. */
  cutoff: 0.01,
  /** Vertical share of the sideways amplitude. */
  verticalShare: 0.6,
} as const;

/** The quick screen-edge flash used instead of shake when the player prefers reduced motion. */
export const EDGE_FLASH = {
  /** Milliseconds the flash stays before it is removed. */
  durationMs: 220,
  /** Peak opacity of the edge tint at strength 1 (set as a CSS variable), and at strength 0. */
  maxOpacity: 0.45,
  minOpacity: 0.2,
} as const;

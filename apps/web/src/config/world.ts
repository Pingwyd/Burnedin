/** Look of the static world: road, kerbs, walls, obstacles. Metres and hex colours. See docs/tuning.md section 6. */
export const ROAD_LOOK = {
  roadColorA: 0x555a61,
  roadColorB: 0x4d5258,
  /** Road colour alternates every this many centreline points (about metres). */
  stripeLength: 4,
  centreLineColor: 0xd9d2a0,
  centreLineWidth: 0.16,
  /** Dash pattern along the centre line, in centreline points. */
  centreDashOn: 3,
  centreDashPeriod: 7,
  centreLineLift: 0.004,
  kerbWidth: 0.5,
  kerbHeight: 0.07,
  kerbColorRed: 0xc23b32,
  kerbColorWhite: 0xe9e9e4,
  wallHeight: 0.55,
  wallThickness: 0.3,
  wallColor: 0x2e3338,
  wallTopColor: 0x6a7078,
} as const;

export const OBSTACLE_LOOK = {
  potholeColor: 0x1b1b1e,
  potholeLift: 0.01,
  potholeSides: 14,
  stoneColor: 0x7b7f86,
  /** Stones are scaled spheres: height as a fraction of their radius, and the low-poly detail level. */
  stoneHeightScale: 0.8,
  stoneDetail: 0,
  bumpColor: 0xe0a526,
  bumpHeight: 0.14,
} as const;

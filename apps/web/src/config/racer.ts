/** Look of the Racer parts (greybox). Metres and hex colours. See docs/tuning.md section 6. */
export const TYRE_LOOK = {
  /** Cross-section radius of the rubber (m). The outer radius is SIM_CONSTANTS.tyreRadius. */
  tubeRadius: 0.11,
  radialSegments: 8,
  tubularSegments: 18,
  color: 0x24262a,
  /** The Tyre shifts toward this colour as Wobble rises (feedback that is not only colour: it also tilts and the HUD shows it). */
  wobbleColor: 0xff8a3d,
  wobbleColorGain: 1.6,
  /** A bar across the ring so rolling is visible. */
  spokeColor: 0xb9bfc7,
  spokeThickness: 0.05,
  spokeDepth: 0.06,
} as const;

export const KID_LOOK = {
  /** Billboard size (m). */
  height: 1.25,
  width: 0.8,
  /** Texture resolution of the placeholder silhouette. */
  textureWidth: 128,
  textureHeight: 200,
  bodyColor: "#e8a33d",
  skinColor: "#8a5a3c",
  legColor: "#2f4a8a",
  /** Run bob: height (m) at full speed and metres of ground per bob cycle. */
  bobHeight: 0.06,
  bobStride: 1.4,
  /** Pixels with less alpha than this are not drawn (cut-out sprite, no sorting needed). */
  alphaCutoff: 0.5,
} as const;

export const STICK_LOOK = {
  radius: 0.025,
  color: 0xb08a55,
  radialSegments: 5,
  /** Where the kid holds the Stick (height above ground, m) and how far toward the Tyre (m). */
  handHeight: 0.65,
  handReach: 0.25,
} as const;

export const SHADOW_LOOK = {
  color: 0x000000,
  opacity: 0.35,
  /** Blob radius (m) under the kid and the Tyre. */
  kidRadius: 0.4,
  tyreRadius: 0.42,
  /** Blob grows when the Tyre lies down, by this factor at full fall. */
  tyreFallGrow: 1.5,
  segments: 16,
  lift: 0.02,
} as const;

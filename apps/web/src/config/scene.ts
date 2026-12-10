/** Scene, renderer and lighting. See docs/tuning.md section 6. */
export const SCENE_CONFIG = {
  skyColor: 0x7db7e0,
  groundColor: 0x2b5a35,
  /** Distance (m) where fog starts and where it is total; it also hides the edge of the ground. */
  fogNear: 70,
  fogFar: 230,
  cameraNear: 0.2,
  cameraFar: 260,
  /** Rendering resolution is capped at this multiple of CSS pixels: budget phones have 3x screens. */
  maxPixelRatio: 1.5,
  /** Antialiasing is only worth its cost at or below this pixel ratio. */
  antialiasMaxPixelRatio: 1,
  hemisphereSkyColor: 0xffffff,
  hemisphereGroundColor: 0x4a5a40,
  hemisphereIntensity: 1.6,
  sunColor: 0xfff2d6,
  sunIntensity: 1.8,
  /** Direction the sunlight comes from (x, y, z); only its direction matters. */
  sunDirection: [0.4, 1, 0.3],
  /** Ground plane extends this far (m) beyond the track's bounding box. */
  groundMargin: 320,
  /** Ground sits this far (m) below the road to avoid flicker where they meet. */
  groundDrop: 0.03,
} as const;

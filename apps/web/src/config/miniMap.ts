/** Mini map look. Pixels (CSS px at 1x), alphas 0..1, CSS colours. Overall size is `--minimap-size` in style.css. See docs/tuning.md section 7. */
export const MINI_MAP = {
  /** Gap (px) between the track and the edge of the map box. */
  padding: 8,
  /** Backing-store pixel ratio cap (a phone at 3x does not need 3x for a 90 px map). */
  maxPixelRatio: 2,
  /** Track road width on the map, as a multiple of the real road width (the real width is far too thin at this scale). */
  roadWidthBoost: 2.2,
  /** Never thinner than this (px) so the road stays visible. */
  roadMinWidth: 4,
  roadColor: "rgba(235, 240, 230, 0.85)",
  roadEdgeColor: "rgba(0, 0, 0, 0.55)",
  roadEdgeExtra: 2,
  /** Start/finish line: a bar across the road. */
  startLineColor: "#ffffff",
  startLineLength: 12,
  startLineWidth: 3,
  startLineOutlineColor: "#000000",
  /** Next Checkpoint for the player: ring radius (px) and colour. */
  checkpointRadius: 4.5,
  checkpointWidth: 2,
  checkpointColor: "#ffc83d",
  /** AI icons: dot radius (px), outline and initial. */
  aiRadius: 5.5,
  aiOutlineColor: "#ffffff",
  aiOutlineWidth: 1.5,
  aiLetterColor: "#ffffff",
  aiLetterShadow: "#000000",
  aiFont: "700 8px system-ui, sans-serif",
  /** Player arrow: length from tail to tip and half-width (px), outline. Bigger than the AI dots. */
  playerLength: 15,
  playerHalfWidth: 6,
  playerFill: "#ffc83d",
  playerOutlineColor: "#000000",
  playerOutlineWidth: 2.5,
  playerInnerOutlineColor: "#ffffff",
  playerInnerOutlineWidth: 1,
  /** Fraction of the arrow length the notch at the tail cuts in. */
  playerNotch: 0.3,
  /** Lost Tyre / Recovering: steady alpha (reduced motion), and the gentle blink range. */
  fade: { dimAlpha: 0.55, blinkAlpha: 0.25, blinkHz: 1.2 },
} as const;

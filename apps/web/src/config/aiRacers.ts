/** Racer 0 is the player; AI Racers follow in roster order (decisions #28, #32). */
export const PLAYER_INDEX = 0;
export const PLAYER_NAME = "You";

/** Roster names, in the sim's AI_FIELD order: Chuka = easy, Zara = medium, Amara = tough. */
export const AI_ROSTER = ["Chuka", "Zara", "Amara"] as const;
export type AiName = (typeof AI_ROSTER)[number];

/** Placeholder look per AI Racer: shirt (CSS colour) and Tyre colour (hex). Must stay clearly different from the player's orange shirt and black Tyre (config/racer.ts). */
export const AI_RACER_LOOKS: Record<AiName, { shirtColor: string; tyreColor: number }> = {
  Chuka: { shirtColor: "#2f7de1", tyreColor: 0x1f4f9c },
  Zara: { shirtColor: "#e0457b", tyreColor: 0x9c2c57 },
  Amara: { shirtColor: "#7c4fd8", tyreColor: 0x4a2b94 },
};

/** Display name of Racer `index`. */
export function racerName(index: number): string {
  return index === PLAYER_INDEX ? PLAYER_NAME : (AI_ROSTER[index - 1] ?? `Racer ${index + 1}`);
}

/** Name tags above AI Racers. Metres, pixels and hex/CSS colours. See docs/tuning.md section 6. */
export const NAME_TAG = {
  /** World height (m) of the tag; its width follows the text. */
  worldHeight: 0.46,
  /** Gap (m) above the top of the kid. */
  gapAboveKid: 0.12,
  /** Fully opaque up to this camera distance (m), fading to hidden at `hideDistance`. */
  fadeStartDistance: 14,
  hideDistance: 30,
  /** Closer than this (m) the tag stops growing on screen (its world size shrinks with the distance), so a Racer beside the camera does not get a huge label. */
  fullSizeDistance: 9,
  /** Too close to the camera the tag fades out so it never covers the view: hidden at `minDistance`, full at `nearFullDistance`. */
  minDistance: 1.5,
  nearFullDistance: 3,
  /** Texture drawing (px). */
  fontPx: 40,
  fontFamily: "system-ui, sans-serif",
  paddingX: 18,
  paddingY: 8,
  dotRadius: 9,
  dotGap: 10,
  textColor: "#ffffff",
  backgroundColor: "rgba(10, 14, 12, 0.72)",
  /** Draw after the world and sprites, ignoring depth, so a tag is never hidden by the kid or a wall. */
  renderOrder: 10,
} as const;

import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import { KID_LOOK } from "../config/racer";

export type KidAnimation = "idle" | "run";

/** A rectangle of a sprite sheet in texture coordinates (0..1, v up). */
export interface SpriteFrame {
  u: number;
  v: number;
  w: number;
  h: number;
}

/**
 * The seam for Character art. Anything that can supply a texture and pick a frame for an
 * animation can be drawn by KidView: the placeholder below, or a real sprite sheet later.
 * `viewAngle` is the Character's heading relative to the camera (rad), for sheets with several views.
 */
export interface CharacterSprite {
  readonly texture: Texture;
  frameFor(animation: KidAnimation, time: number, viewAngle: number): SpriteFrame;
}

const WHOLE_TEXTURE: SpriteFrame = { u: 0, v: 0, w: 1, h: 1 };

/** A flat one-frame silhouette drawn on a canvas: head, torso, legs and an arm. No art assets. `bodyColor` is the shirt. */
export function createPlaceholderSprite(bodyColor: string = KID_LOOK.bodyColor): CharacterSprite {
  const { textureWidth: w, textureHeight: h } = KID_LOOK;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const cx = w / 2;
  const headR = w * 0.2;
  const headY = headR + 2;
  const torsoTop = headY + headR;
  const torsoBottom = h * 0.62;
  const torsoW = w * 0.46;

  ctx.fillStyle = KID_LOOK.legColor;
  ctx.fillRect(cx - torsoW / 2, torsoBottom, torsoW * 0.45, h - torsoBottom);
  ctx.fillRect(cx + torsoW * 0.05, torsoBottom, torsoW * 0.45, h - torsoBottom);
  ctx.fillStyle = bodyColor;
  ctx.fillRect(cx - torsoW / 2, torsoTop, torsoW, torsoBottom - torsoTop);
  ctx.fillStyle = KID_LOOK.skinColor;
  ctx.beginPath();
  ctx.arc(cx, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  // Arm reaching out toward the Tyre (the Stick hand).
  ctx.fillRect(cx + torsoW / 2, torsoTop + h * 0.04, w * 0.22, h * 0.07);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { texture, frameFor: () => WHOLE_TEXTURE };
}

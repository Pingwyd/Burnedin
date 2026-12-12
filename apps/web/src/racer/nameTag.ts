import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from "three";
import { NAME_TAG } from "../config/aiRacers";
import { KID_LOOK } from "../config/racer";

/** Opacity 0..1 for a tag at camera distance `d` (m): fades in past `minDistance`, fades out between the fade and hide distances. */
export function nameTagOpacity(d: number): number {
  if (d <= NAME_TAG.minDistance || d >= NAME_TAG.hideDistance) return 0;
  if (d < NAME_TAG.nearFullDistance) return (d - NAME_TAG.minDistance) / (NAME_TAG.nearFullDistance - NAME_TAG.minDistance);
  if (d <= NAME_TAG.fadeStartDistance) return 1;
  return (NAME_TAG.hideDistance - d) / (NAME_TAG.hideDistance - NAME_TAG.fadeStartDistance);
}

/** Size multiplier for a tag at camera distance `d` (m): 1 from `fullSizeDistance` outwards, smaller up close so the on-screen size is capped. */
export function nameTagScale(d: number): number {
  return Math.min(1, d / NAME_TAG.fullSizeDistance);
}

/** A name label above a Racer: a camera-facing sprite (perspective shrinks it with distance) that fades out far away. Built once, no per-frame allocation. */
export class NameTag {
  readonly object: Sprite;
  private readonly material: SpriteMaterial;
  private readonly width: number;

  constructor(name: string, dotColor: string) {
    const { fontPx, fontFamily, paddingX, paddingY, dotRadius, dotGap } = NAME_TAG;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    ctx.font = `bold ${fontPx}px ${fontFamily}`;
    const textWidth = Math.ceil(ctx.measureText(name).width);
    canvas.width = paddingX * 2 + dotRadius * 2 + dotGap + textWidth;
    canvas.height = fontPx + paddingY * 2;
    // Resizing the canvas resets the context state.
    ctx.font = `bold ${fontPx}px ${fontFamily}`;
    ctx.textBaseline = "middle";
    ctx.fillStyle = NAME_TAG.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(0, 0, canvas.width, canvas.height, canvas.height / 2);
    ctx.fill();
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(paddingX + dotRadius, canvas.height / 2, dotRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = NAME_TAG.textColor;
    ctx.fillText(name, paddingX + dotRadius * 2 + dotGap, canvas.height / 2);

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    this.material = new SpriteMaterial({ map: texture, transparent: true, depthTest: false, fog: false });
    this.object = new Sprite(this.material);
    this.object.renderOrder = NAME_TAG.renderOrder;
    this.width = NAME_TAG.worldHeight * (canvas.width / canvas.height);
  }

  /** Put the tag above the kid at (x, z) and fade it by the distance to the camera. */
  update(x: number, z: number, cameraX: number, cameraZ: number): void {
    const distance = Math.hypot(cameraX - x, cameraZ - z);
    const opacity = nameTagOpacity(distance);
    this.object.visible = opacity > 0;
    if (opacity <= 0) return;
    const scale = nameTagScale(distance);
    this.material.opacity = opacity;
    this.object.scale.set(this.width * scale, NAME_TAG.worldHeight * scale, 1);
    this.object.position.set(x, KID_LOOK.height + NAME_TAG.gapAboveKid + (NAME_TAG.worldHeight * scale) / 2, z);
  }
}

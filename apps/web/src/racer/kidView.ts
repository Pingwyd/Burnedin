import { Mesh, MeshBasicMaterial, PlaneGeometry } from "three";
import { KID_LOOK } from "../config/racer";
import type { CharacterSprite, KidAnimation } from "./characterSprite";

const FULL_TURN = Math.PI * 2;

/** The kid: a camera-facing sprite plane standing on the ground. Pixels come from a CharacterSprite. */
export class KidView {
  readonly object: Mesh;
  private runDistance = 0;

  constructor(private readonly sprite: CharacterSprite) {
    const geometry = new PlaneGeometry(KID_LOOK.width, KID_LOOK.height).translate(0, KID_LOOK.height / 2, 0);
    const material = new MeshBasicMaterial({ map: sprite.texture, alphaTest: KID_LOOK.alphaCutoff });
    this.object = new Mesh(geometry, material);
  }

  /** Place the kid and turn it to face the camera (around the vertical axis only, so it stays upright). */
  update(x: number, z: number, heading: number, speed: number, animation: KidAnimation, time: number, frameSeconds: number, cameraX: number, cameraZ: number): void {
    this.runDistance += speed * frameSeconds;
    const bob = animation === "run" ? Math.abs(Math.sin((this.runDistance / KID_LOOK.bobStride) * FULL_TURN / 2)) * KID_LOOK.bobHeight : 0;
    this.object.position.set(x, bob, z);
    this.object.rotation.y = Math.atan2(cameraX - x, cameraZ - z);

    const viewAngle = heading - Math.atan2(z - cameraZ, x - cameraX);
    const f = this.sprite.frameFor(animation, time, viewAngle);
    const map = this.sprite.texture;
    map.repeat.set(f.w, f.h);
    map.offset.set(f.u, f.v);
  }
}

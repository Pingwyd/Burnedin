import { SIM_CONSTANTS, type TyreBody } from "@burnedin/sim";
import { BoxGeometry, Color, Group, Mesh, MeshLambertMaterial, TorusGeometry, Vector3 } from "three";
import { TYRE_LOOK } from "../config/racer";

const R = SIM_CONSTANTS.tyreRadius;
const FULL_TURN = Math.PI * 2;

/**
 * The Tyre: a low-poly torus that rolls with speed, leans with Wobble (the sim's tilt) and lies down
 * in a Lost Tyre. The root sits on the ground at the contact point; yaw first, then lean about the
 * forward axis, so a lean pivots on the ground like a real tyre.
 */
export class TyreView {
  readonly object = new Group();
  private readonly roll = new Group();
  private readonly material: MeshLambertMaterial;
  private readonly baseColor: Color;
  private readonly wobbleColor = new Color(TYRE_LOOK.wobbleColor);
  private x = 0;
  private z = 0;
  private heading = 0;
  private tilt = 0;
  private lift = 0;

  constructor(color: number = TYRE_LOOK.color) {
    this.material = new MeshLambertMaterial({ color });
    this.baseColor = new Color(color);
    this.object.rotation.order = "YXZ";
    const ring = new Mesh(new TorusGeometry(R - TYRE_LOOK.tubeRadius, TYRE_LOOK.tubeRadius, TYRE_LOOK.radialSegments, TYRE_LOOK.tubularSegments), this.material);
    const spoke = new Mesh(
      new BoxGeometry((R - TYRE_LOOK.tubeRadius) * 2, TYRE_LOOK.spokeThickness, TYRE_LOOK.spokeDepth),
      new MeshLambertMaterial({ color: TYRE_LOOK.spokeColor }),
    );
    this.roll.add(ring, spoke);
    this.roll.position.y = R;
    this.object.add(this.roll);
  }

  update(x: number, z: number, heading: number, tilt: number, tyre: TyreBody, frameSeconds: number): void {
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.tilt = tilt;
    this.lift = TYRE_LOOK.tubeRadius * tyre.fall;
    this.object.position.set(x, this.lift, z);
    // Local +x is forward, so yaw is the negative of the sim heading (sim y becomes three z).
    this.object.rotation.set(tilt, -heading, 0);
    this.roll.rotation.z = (this.roll.rotation.z - (tyre.speed * frameSeconds) / R) % FULL_TURN;
    this.material.color.copy(this.baseColor).lerp(this.wobbleColor, Math.min(1, tyre.wobble * TYRE_LOOK.wobbleColorGain));
  }

  /** World position of the top of the ring, where the Stick rests. */
  gripPoint(out: Vector3): Vector3 {
    const top = 2 * R;
    return out.set(this.x - Math.sin(this.heading) * top * Math.sin(this.tilt), this.lift + top * Math.cos(this.tilt), this.z + Math.cos(this.heading) * top * Math.sin(this.tilt));
  }
}

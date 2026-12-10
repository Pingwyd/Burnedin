import { CylinderGeometry, Mesh, MeshLambertMaterial, Vector3 } from "three";
import { STICK_LOOK } from "../config/racer";

const UP = new Vector3(0, 1, 0);

/** The Stick: a thin cylinder stretched between two points. */
export class StickView {
  readonly object: Mesh;
  private readonly dir = new Vector3();

  constructor() {
    const geometry = new CylinderGeometry(STICK_LOOK.radius, STICK_LOOK.radius, 1, STICK_LOOK.radialSegments).translate(0, 0.5, 0);
    this.object = new Mesh(geometry, new MeshLambertMaterial({ color: STICK_LOOK.color }));
  }

  setEnds(from: Vector3, to: Vector3): void {
    this.dir.subVectors(to, from);
    const length = this.dir.length();
    this.object.position.copy(from);
    this.object.quaternion.setFromUnitVectors(UP, this.dir.divideScalar(length || 1));
    this.object.scale.set(1, length, 1);
  }
}

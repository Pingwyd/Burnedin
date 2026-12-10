import { CircleGeometry, Mesh, MeshBasicMaterial } from "three";
import { SHADOW_LOOK } from "../config/racer";

const geometry = new CircleGeometry(1, SHADOW_LOOK.segments).rotateX(-Math.PI / 2);
const material = new MeshBasicMaterial({
  color: SHADOW_LOOK.color,
  opacity: SHADOW_LOOK.opacity,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});

/** A dark disc on the road. Cheap stand-in for shadows (no shadow maps); shares one geometry and material. */
export function createBlobShadow(): Mesh {
  const blob = new Mesh(geometry, material);
  blob.renderOrder = 1;
  return blob;
}

export function placeBlobShadow(blob: Mesh, x: number, z: number, radius: number): void {
  blob.position.set(x, SHADOW_LOOK.lift, z);
  blob.scale.setScalar(radius);
}

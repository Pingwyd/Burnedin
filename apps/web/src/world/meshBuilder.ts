import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from "three";

export type Point3 = readonly [number, number, number];

/**
 * Collects flat-coloured triangles and turns them into one BufferGeometry, so a whole static world
 * is a single draw call. Build-time only; nothing here runs per frame.
 */
export class MeshBuilder {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly color = new Color();

  /** Add a triangle. If `outward` is given, the winding is flipped as needed so the front face looks that way. */
  addTriangle(a: Point3, b: Point3, c: Point3, hex: number, outward?: Point3): void {
    if (outward) {
      const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
      const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (nx * outward[0] + ny * outward[1] + nz * outward[2] < 0) [b, c] = [c, b];
    }
    this.color.set(hex);
    for (const p of [a, b, c]) {
      this.positions.push(p[0], p[1], p[2]);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
  }

  /** Add a planar quad a-b-c-d (in order around its edge). */
  addQuad(a: Point3, b: Point3, c: Point3, d: Point3, hex: number, outward?: Point3): void {
    this.addTriangle(a, b, c, hex, outward);
    this.addTriangle(a, c, d, hex, outward);
  }

  /** Add every triangle of an existing geometry, transformed, in one colour. */
  addGeometry(geometry: BufferGeometry, transform: Matrix4, hex: number): void {
    const source = geometry.index ? geometry.toNonIndexed() : geometry;
    const pos = source.getAttribute("position");
    const v = new Vector3();
    this.color.set(hex);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(transform);
      this.positions.push(v.x, v.y, v.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
    if (source !== geometry) source.dispose();
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

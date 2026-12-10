import type { Track } from "@burnedin/sim";
import { ROAD_LOOK } from "../config/world";
import type { MeshBuilder, Point3 } from "./meshBuilder";

const UP: Point3 = [0, 1, 0];

/**
 * Adds the road surface, centre dashes, kerbs and low walls for the whole closed track.
 * World mapping: sim (x, y) becomes three (x, z); sim "left of travel" is (ty, -tx).
 */
export function addRoad(builder: MeshBuilder, track: Track): void {
  const n = track.points.length;
  const hw = track.halfWidth;
  const L = ROAD_LOOK;

  /** Point on the road at centreline index i, `lateral` metres left of the centre (negative = right), `y` high. */
  const at = (i: number, lateral: number, y: number): Point3 => {
    const k = ((i % n) + n) % n;
    const p = track.points[k]!;
    const t = track.tangents[k]!;
    return [p.x + t.y * lateral, y, p.y - t.x * lateral];
  };

  for (let i = 0; i < n; i++) {
    const j = i + 1;
    const stripe = Math.floor(i / L.stripeLength) % 2 === 0;

    builder.addQuad(at(i, hw, 0), at(j, hw, 0), at(j, -hw, 0), at(i, -hw, 0), stripe ? L.roadColorA : L.roadColorB, UP);

    if (i % L.centreDashPeriod < L.centreDashOn) {
      const half = L.centreLineWidth / 2;
      builder.addQuad(at(i, half, L.centreLineLift), at(j, half, L.centreLineLift), at(j, -half, L.centreLineLift), at(i, -half, L.centreLineLift), L.centreLineColor, UP);
    }

    for (const side of [1, -1] as const) {
      const edge = hw * side;
      const inner = (hw - L.kerbWidth) * side;
      const outer = (hw + L.wallThickness) * side;
      // "Outward" for each face, as a direction in the xz plane: toward the side the face looks at.
      const toRoad: Point3 = [-at(i, side, 0)[0] + at(i, 0, 0)[0], 0, -at(i, side, 0)[2] + at(i, 0, 0)[2]];
      const toOutside: Point3 = [-toRoad[0], 0, -toRoad[2]];

      // Kerb: raised top, plus the face looking at the road.
      const kerbColor = stripe ? L.kerbColorRed : L.kerbColorWhite;
      builder.addQuad(at(i, inner, L.kerbHeight), at(j, inner, L.kerbHeight), at(j, edge, L.kerbHeight), at(i, edge, L.kerbHeight), kerbColor, UP);
      builder.addQuad(at(i, inner, 0), at(j, inner, 0), at(j, inner, L.kerbHeight), at(i, inner, L.kerbHeight), kerbColor, toRoad);

      // Wall: face toward the road, top, face toward the outside.
      builder.addQuad(at(i, edge, 0), at(j, edge, 0), at(j, edge, L.wallHeight), at(i, edge, L.wallHeight), L.wallColor, toRoad);
      builder.addQuad(at(i, edge, L.wallHeight), at(j, edge, L.wallHeight), at(j, outer, L.wallHeight), at(i, outer, L.wallHeight), L.wallTopColor, UP);
      builder.addQuad(at(i, outer, 0), at(j, outer, 0), at(j, outer, L.wallHeight), at(i, outer, L.wallHeight), L.wallColor, toOutside);
    }
  }
}

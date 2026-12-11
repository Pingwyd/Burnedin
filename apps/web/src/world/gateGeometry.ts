import { sampleTrack, type Track } from "@burnedin/sim";
import { BoxGeometry, Matrix4, Quaternion, Vector3, Euler } from "three";
import { GATE_LOOK } from "../config/race";
import type { MeshBuilder, Point3 } from "./meshBuilder";

const UP: Point3 = [0, 1, 0];


/**
 * Checkpoint gates (arches with a ground line) and the start/finish line (taller, chequered beam
 * and chequered road strip). Shape differs as well as colour, so gates read without colour.
 */
export function addGates(builder: MeshBuilder, track: Track): void {
  track.checkpoints.forEach((arc) => addCheckpoint(builder, track, arc));
  addStartLine(builder, track);
}

/** Pose of a gate: centre on the road, and yaw so local X runs across the road (sim left = (ty, -tx)). */
function gateFrame(track: Track, arc: number) {
  const s = sampleTrack(track, arc);
  return { x: s.x, z: s.y, tx: s.tangent.x, ty: s.tangent.y, yaw: Math.atan2(s.tangent.x, s.tangent.y) };
}

type Frame = ReturnType<typeof gateFrame>;

function addBox(builder: MeshBuilder, f: Frame, lateral: number, along: number, y: number, w: number, h: number, d: number, hex: number): void {
  // Left of travel in three space is (ty, 0, -tx); forward is (tx, 0, ty).
  const px = f.x + f.ty * lateral + f.tx * along;
  const pz = f.z - f.tx * lateral + f.ty * along;
  const m = new Matrix4().compose(new Vector3(px, y, pz), new Quaternion().setFromEuler(new Euler(0, f.yaw, 0)), new Vector3(1, 1, 1));
  const g = new BoxGeometry(w, h, d);
  builder.addGeometry(g, m, hex);
  g.dispose();
}

function groundStrip(builder: MeshBuilder, track: Track, f: Frame, rows: number, cells: number, colorFor: (row: number, cell: number) => number): void {
  const hw = track.halfWidth;
  const cellW = (hw * 2) / cells;
  const rowD = GATE_LOOK.groundLineWidth / rows;
  const at = (lateral: number, along: number): Point3 => [f.x + f.ty * lateral + f.tx * along, GATE_LOOK.groundLineLift, f.z - f.tx * lateral + f.ty * along];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cells; c++) {
      const l0 = hw - c * cellW;
      const l1 = l0 - cellW;
      const a0 = -GATE_LOOK.groundLineWidth / 2 + r * rowD;
      const a1 = a0 + rowD;
      builder.addQuad(at(l0, a0), at(l0, a1), at(l1, a1), at(l1, a0), colorFor(r, c), UP);
    }
  }
}

function addCheckpoint(builder: MeshBuilder, track: Track, arc: number): void {
  const f = gateFrame(track, arc);
  const post = GATE_LOOK.postWidth;
  const edge = track.halfWidth - GATE_LOOK.postInset;
  const h = GATE_LOOK.checkpointHeight;
  for (const side of [1, -1]) addBox(builder, f, edge * side, 0, h / 2, post, h, post, GATE_LOOK.checkpointColor);
  addBox(builder, f, 0, 0, h - GATE_LOOK.beamHeight / 2, track.halfWidth * 2, GATE_LOOK.beamHeight, GATE_LOOK.beamThickness, GATE_LOOK.checkpointBeamColor);
  groundStrip(builder, track, f, 1, 1, () => GATE_LOOK.groundLineColor);
}

function addStartLine(builder: MeshBuilder, track: Track): void {
  const f = gateFrame(track, track.startArc);
  const post = GATE_LOOK.postWidth;
  const edge = track.halfWidth - GATE_LOOK.postInset;
  const h = GATE_LOOK.startHeight;
  for (const side of [1, -1]) addBox(builder, f, edge * side, 0, h / 2, post, h, post, GATE_LOOK.startPostColor);
  const cells = GATE_LOOK.startCells;
  const cellW = (track.halfWidth * 2) / cells;
  for (let c = 0; c < cells; c++) {
    const lateral = track.halfWidth - cellW * (c + 0.5);
    addBox(builder, f, lateral, 0, h - GATE_LOOK.beamHeight / 2, cellW, GATE_LOOK.beamHeight, GATE_LOOK.beamThickness, c % 2 === 0 ? GATE_LOOK.startColorA : GATE_LOOK.startColorB);
  }
  groundStrip(builder, track, f, GATE_LOOK.startRows, cells, (r, c) => ((r + c) % 2 === 0 ? GATE_LOOK.startColorA : GATE_LOOK.startColorB));
}

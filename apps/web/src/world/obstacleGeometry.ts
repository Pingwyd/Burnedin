import type { Obstacle } from "@burnedin/sim";
import { IcosahedronGeometry, Matrix4 } from "three";
import { OBSTACLE_LOOK } from "../config/world";
import type { MeshBuilder, Point3 } from "./meshBuilder";

const UP: Point3 = [0, 1, 0];
const FULL_TURN = Math.PI * 2;

function addPothole(builder: MeshBuilder, o: Obstacle): void {
  const L = OBSTACLE_LOOK;
  const cx = o.a.x;
  const cz = o.a.y;
  const centre: Point3 = [cx, L.potholeLift, cz];
  for (let k = 0; k < L.potholeSides; k++) {
    const a0 = (k / L.potholeSides) * FULL_TURN;
    const a1 = ((k + 1) / L.potholeSides) * FULL_TURN;
    builder.addTriangle(
      centre,
      [cx + Math.cos(a0) * o.radius, L.potholeLift, cz + Math.sin(a0) * o.radius],
      [cx + Math.cos(a1) * o.radius, L.potholeLift, cz + Math.sin(a1) * o.radius],
      L.potholeColor,
      UP,
    );
  }
}

const stoneGeometry = new IcosahedronGeometry(1, OBSTACLE_LOOK.stoneDetail);

function addStone(builder: MeshBuilder, o: Obstacle): void {
  const L = OBSTACLE_LOOK;
  const m = new Matrix4().makeScale(o.radius, o.radius * L.stoneHeightScale, o.radius).setPosition(o.a.x, 0, o.a.y);
  builder.addGeometry(stoneGeometry, m, L.stoneColor);
}

/** A bump is a ridge across the road: a prism along the segment a-b, `radius` either side. */
function addBump(builder: MeshBuilder, o: Obstacle): void {
  const L = OBSTACLE_LOOK;
  const dx = o.b.x - o.a.x;
  const dz = o.b.y - o.a.y;
  const len = Math.hypot(dx, dz) || 1;
  // Direction along the road is perpendicular to the ridge.
  const ux = -dz / len;
  const uz = dx / len;
  const r = o.radius;
  const front = (p: { x: number; y: number }): Point3 => [p.x - ux * r, 0, p.y - uz * r];
  const back = (p: { x: number; y: number }): Point3 => [p.x + ux * r, 0, p.y + uz * r];
  const top = (p: { x: number; y: number }): Point3 => [p.x, L.bumpHeight, p.y];
  const fwd: Point3 = [-ux, 0.5, -uz];
  const bwd: Point3 = [ux, 0.5, uz];
  builder.addQuad(front(o.a), front(o.b), top(o.b), top(o.a), L.bumpColor, fwd);
  builder.addQuad(back(o.a), back(o.b), top(o.b), top(o.a), L.bumpColor, bwd);
  builder.addTriangle(front(o.a), back(o.a), top(o.a), L.bumpColor, [dx, 0, dz]);
  builder.addTriangle(front(o.b), back(o.b), top(o.b), L.bumpColor, [-dx, 0, -dz]);
}

export function addObstacles(builder: MeshBuilder, obstacles: readonly Obstacle[]): void {
  for (const o of obstacles) {
    if (o.kind === "pothole") addPothole(builder, o);
    else if (o.kind === "stone") addStone(builder, o);
    else addBump(builder, o);
  }
}

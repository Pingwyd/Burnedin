import type { Track } from "@burnedin/sim";
import { Group, Mesh, MeshLambertMaterial, PlaneGeometry } from "three";
import { SCENE_CONFIG } from "../config/scene";
import { MeshBuilder } from "./meshBuilder";
import { addGates } from "./gateGeometry";
import { addObstacles } from "./obstacleGeometry";
import { addRoad } from "./roadGeometry";

/**
 * The static world, built once from the sim's Track: one merged mesh for road, kerbs, walls and
 * obstacles, plus a ground plane. Two draw calls, nothing rebuilt per frame.
 */
export function createTrackWorld(track: Track): Group {
  const builder = new MeshBuilder();
  addRoad(builder, track);
  addObstacles(builder, track.obstacles);
  addGates(builder, track);
  const mesh = new Mesh(builder.build(), new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  // The whole loop is always near the camera for a lap; culling would cost more than it saves.
  mesh.frustumCulled = false;

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of track.points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.y);
    maxZ = Math.max(maxZ, p.y);
  }
  const margin = SCENE_CONFIG.groundMargin;
  const ground = new Mesh(new PlaneGeometry(maxX - minX + margin * 2, maxZ - minZ + margin * 2), new MeshLambertMaterial({ color: SCENE_CONFIG.groundColor }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((minX + maxX) / 2, -SCENE_CONFIG.groundDrop, (minZ + maxZ) / 2);

  const world = new Group();
  world.add(ground, mesh);
  return world;
}

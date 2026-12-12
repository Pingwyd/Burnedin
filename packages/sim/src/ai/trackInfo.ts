import { SIM_CONSTANTS } from "../config";
import { wrapAngle } from "../math";
import { queryTrack, type Track } from "../track";
import { AI_RULES } from "./config";

/** An obstacle as the AI sees it: where along the track and across it. */
export interface AiObstacle {
  /** Arc length of the obstacle's centre. */
  s: number;
  /** Lateral offset of its centre (+ left of travel). */
  lateral: number;
  /** Collision radius (m). */
  radius: number;
  /** Spans the whole road (a speed bump): cannot be steered around. */
  crossesRoad: boolean;
}

/** Track facts the AI looks up every step, worked out once per Track. */
export interface AiTrackInfo {
  /** Absolute curvature (1/m) at each centreline point. */
  curvature: number[];
  /** Obstacles in track order. */
  obstacles: AiObstacle[];
}

const cache = new WeakMap<Track, AiTrackInfo>();

export function aiTrackInfo(track: Track): AiTrackInfo {
  let info = cache.get(track);
  if (!info) {
    info = { curvature: buildCurvature(track), obstacles: buildObstacles(track) };
    cache.set(track, info);
  }
  return info;
}

function buildCurvature(track: Track): number[] {
  const n = track.points.length;
  const w = AI_RULES.curvatureWindow;
  const angle = track.tangents.map((t) => Math.atan2(t.y, t.x));
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const before = (i - w + n) % n;
    const after = (i + w) % n;
    const span = (((track.arc[after]! - track.arc[before]!) % track.length) + track.length) % track.length;
    out.push(span > 0 ? Math.abs(wrapAngle(angle[after]! - angle[before]!)) / span : 0);
  }
  return out;
}

function buildObstacles(track: Track): AiObstacle[] {
  const list = track.obstacles.map((o) => {
    const q = queryTrack(track, (o.a.x + o.b.x) / 2, (o.a.y + o.b.y) / 2);
    return { s: q.s, lateral: q.lateral, radius: o.radius, crossesRoad: o.kind === "bump" };
  });
  return list.sort((a, b) => a.s - b.s);
}

/** Curvature (1/m) of the track at arc length `s`. */
export function curvatureAt(track: Track, info: AiTrackInfo, s: number): number {
  const n = info.curvature.length;
  const wrapped = ((s % track.length) + track.length) % track.length;
  return info.curvature[Math.min(n - 1, Math.floor((wrapped / track.length) * n))]!;
}

/** Distance (m) forward along the loop from arc `from` to arc `to`, in [-length/2, length/2). */
export function arcAhead(track: Track, from: number, to: number): number {
  const d = (((to - from) % track.length) + track.length) % track.length;
  return d >= track.length / 2 ? d - track.length : d;
}

/** The Tyre's own width, re-exported so the AI measures gaps the same way the collision code does. */
export const TYRE_RADIUS = SIM_CONSTANTS.tyreRadius;

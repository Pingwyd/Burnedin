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
  /** A stone: hitting it at Boost speed is a Lost Tyre. */
  solid: boolean;
}

/** One bend: where it starts and ends along the track, in arc length. The AI plans its mistakes per corner. */
export interface AiCorner {
  start: number;
  end: number;
  /** Arc length of the sharpest point, and its curvature (1/m). */
  peak: number;
  peakCurvature: number;
}

/** Track facts the AI looks up every step, worked out once per Track. */
export interface AiTrackInfo {
  /** Bends in track order (curvature above AI_RULES.cornerCurvature). */
  corners: AiCorner[];
  /** Absolute curvature (1/m) at each centreline point. */
  curvature: number[];
  /** Obstacles in track order. */
  obstacles: AiObstacle[];
}

const cache = new WeakMap<Track, AiTrackInfo>();

export function aiTrackInfo(track: Track): AiTrackInfo {
  let info = cache.get(track);
  if (!info) {
    const curvature = buildCurvature(track);
    info = { curvature, corners: buildCorners(track, curvature), obstacles: buildObstacles(track) };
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

/** Runs of centreline points bending more than `cornerCurvature`, merged when a gap between them is short. */
function buildCorners(track: Track, curvature: number[]): AiCorner[] {
  const n = curvature.length;
  const bending = curvature.map((c) => c > AI_RULES.cornerCurvature);
  // Start scanning at a straight point so a corner is never split by the loop's seam.
  const first = bending.indexOf(false);
  const corners: AiCorner[] = [];
  if (first < 0) return corners;
  let current: AiCorner | null = null;
  for (let k = 1; k <= n; k++) {
    const i = (first + k) % n;
    const arc = track.arc[i]!;
    if (bending[i]) {
      if (!current) current = { start: arc, end: arc, peak: arc, peakCurvature: curvature[i]! };
      current.end = arc;
      if (curvature[i]! > current.peakCurvature) {
        current.peak = arc;
        current.peakCurvature = curvature[i]!;
      }
    } else if (current) {
      corners.push(current);
      current = null;
    }
  }
  const merged: AiCorner[] = [];
  for (const c of corners.sort((x, y) => x.start - y.start)) {
    const last = merged[merged.length - 1];
    if (last && c.start - last.end < AI_RULES.cornerMergeGap) {
      last.end = c.end;
      if (c.peakCurvature > last.peakCurvature) {
        last.peak = c.peak;
        last.peakCurvature = c.peakCurvature;
      }
    } else merged.push(c);
  }
  return merged;
}

function buildObstacles(track: Track): AiObstacle[] {
  const list = track.obstacles.map((o) => {
    const q = queryTrack(track, (o.a.x + o.b.x) / 2, (o.a.y + o.b.y) / 2);
    return { s: q.s, lateral: q.lateral, radius: o.radius, crossesRoad: o.kind === "bump", solid: o.kind === "stone" };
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

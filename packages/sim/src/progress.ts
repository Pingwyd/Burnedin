import { queryTrack } from "./track";
import type { RacerContext } from "./context";

/** Track progress (arc length, lateral offset) and distance driven, from the Tyre's position. */
export function updateProgress(ctx: RacerContext): void {
  const { state: s, track } = ctx;
  const q = queryTrack(track, s.tyre.x, s.tyre.y, s.trackIndex);
  s.trackIndex = q.index;
  let ds = q.s - s.progress.s;
  if (ds > track.length / 2) ds -= track.length;
  else if (ds < -track.length / 2) ds += track.length;
  if (ds > 0) s.stats.distance += ds;
  s.progress.s = q.s;
  s.progress.lateral = q.lateral;
}

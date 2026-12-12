import type { RacerSim } from "./types";

/** True if Racer `a` is ahead of Racer `b`: Finished before racing, earlier finish first, then more race progress, then the lower index. */
function ahead(racers: readonly RacerSim[], a: number, b: number): boolean {
  const ra = racers[a]!;
  const rb = racers[b]!;
  const fa = ra.race.finishTime;
  const fb = rb.race.finishTime;
  if (fa !== null && fb !== null) return fa !== fb ? fa < fb : a < b;
  if (fa !== null) return true;
  if (fb !== null) return false;
  const pa = ra.race.progress;
  const pb = rb.race.progress;
  return pa !== pb ? pa > pb : a < b;
}

/** Fill `out` with Racer indices from first place to last and return it. Small fields only: insertion sort, no allocation. */
export function rankRacers(racers: readonly RacerSim[], out: number[]): number[] {
  out.length = racers.length;
  for (let i = 0; i < racers.length; i++) {
    let j = i;
    while (j > 0 && ahead(racers, i, out[j - 1]!)) {
      out[j] = out[j - 1]!;
      j--;
    }
    out[j] = i;
  }
  return out;
}

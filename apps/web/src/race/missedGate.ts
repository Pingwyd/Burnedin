import type { Track } from "@burnedin/sim";

type GateTrack = Pick<Track, "length" | "startArc" | "checkpoints">;

/**
 * The sim only passes gates in order and reports nothing when one is skipped, so the HUD derives
 * "missed checkpoint": the Racer drives forward over a gate that is not the next one expected.
 * Reads the Tyre's arc length each frame; allocation-free.
 */
export class MissedGateDetector {
  private readonly gates: number[];
  private last: number | null = null;

  constructor(
    private readonly track: GateTrack,
    private readonly maxStep: number,
  ) {
    // Checkpoints in Lap order, then the start line: the same indexing as `race.nextCheckpoint`.
    this.gates = [...track.checkpoints, track.startArc];
  }

  reset(): void {
    this.last = null;
  }

  /** True when this move crossed a gate other than `expected`: the gate owed before the move (an index into checkpoints + start line). */
  update(arc: number, expected: number): boolean {
    const { length } = this.track;
    const last = this.last;
    this.last = arc;
    if (last === null) return false;
    const delta = (((arc - last) % length) + length) % length;
    if (delta === 0 || delta > this.maxStep) return false;
    for (let g = 0; g < this.gates.length; g++) {
      if (g === expected) continue;
      const ahead = (((this.gates[g]! - last) % length) + length) % length;
      if (ahead > 0 && ahead <= delta) return true;
    }
    return false;
  }
}

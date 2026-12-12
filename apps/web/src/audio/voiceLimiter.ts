/**
 * Decides whether a one-shot may play: repeats of one cue closer than its `minGap` are dropped, and at most
 * `maxVoices` play at once (the quietest is dropped). Pure bookkeeping with fixed arrays; `T` is whatever the
 * caller needs to silence a voice. Times are audio-clock seconds.
 */
export class VoiceLimiter<T> {
  private readonly gains: number[];
  private readonly ends: number[];
  private readonly handles: (T | null)[];
  private readonly lastStart = new Map<string, number>();

  constructor(
    private readonly maxVoices: number,
    private readonly minGaps: Readonly<Record<string, number>>,
    private readonly onEvict: (handle: T) => void = () => {},
  ) {
    this.gains = new Array<number>(maxVoices).fill(0);
    this.ends = new Array<number>(maxVoices).fill(-Infinity);
    this.handles = new Array<T | null>(maxVoices).fill(null);
  }

  /** A free voice slot for a sound of loudness `gain` starting at `now`, or -1 if it is throttled or too quiet to take one. */
  acquire(name: string, gain: number, now: number): number {
    const last = this.lastStart.get(name);
    if (last !== undefined && now - last < (this.minGaps[name] ?? 0)) return -1;
    let slot = -1;
    let quietest = 0;
    for (let i = 0; i < this.maxVoices; i++) {
      if (this.ends[i]! <= now) {
        slot = i;
        break;
      }
      if (this.gains[i]! < this.gains[quietest]!) quietest = i;
    }
    if (slot < 0) {
      if (this.gains[quietest]! >= gain) return -1;
      const handle = this.handles[quietest];
      if (handle !== null && handle !== undefined) this.onEvict(handle);
      slot = quietest;
    }
    this.lastStart.set(name, now);
    this.gains[slot] = gain;
    this.ends[slot] = Infinity;
    this.handles[slot] = null;
    return slot;
  }

  /** Records the sound now playing in `slot`: when it ends and how to silence it. */
  occupy(slot: number, gain: number, endTime: number, handle: T): void {
    this.gains[slot] = gain;
    this.ends[slot] = endTime;
    this.handles[slot] = handle;
  }
}

import { DUST_PUFF } from "../config/contactFeedback";
import type { Pose } from "../racer/pose";
import type { PuffKind, ContactEffects } from "./contactRouting";
import { DustPuffView } from "./dustPuffView";

/** The player's comfort settings, read live every event. */
export interface FeedbackPrefs {
  lowEffects(): boolean;
  reducedMotion(): boolean;
}

export interface PlayerHitOutputs {
  shake(strength: number): void;
  flashEdges(strength: number): void;
}

/** Turns routed contact events into dust puffs at the right place and the player's shake or edge flash. */
export class ContactFeedback implements ContactEffects {
  readonly puffs = new DustPuffView();

  constructor(
    private readonly poses: readonly Pose[],
    private readonly prefs: FeedbackPrefs,
    private readonly out: PlayerHitOutputs,
  ) {}

  puff(kind: PuffKind, racer: number, other: number, strength: number): void {
    const lowEffects = this.prefs.lowEffects();
    const share = (lowEffects ? DUST_PUFF.lowEffectsShare : 1) * (kind === "scrape" ? DUST_PUFF.scrapeCountShare : 1);
    if (share <= 0) return;
    const a = this.poses[racer]!;
    if (kind === "bump") {
      // Between the two Tyres.
      const b = this.poses[other]!;
      this.puffs.spawn({ x: (a.tyreX + b.tyreX) / 2, z: (a.tyreZ + b.tyreZ) / 2, strength, share });
    } else {
      this.puffs.spawn({ x: a.kidX, z: a.kidZ, strength, share });
    }
  }

  playerBump(strength: number): void {
    if (this.prefs.reducedMotion()) this.out.flashEdges(strength);
    else this.out.shake(strength);
  }
}

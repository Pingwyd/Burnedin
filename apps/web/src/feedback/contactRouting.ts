import type { SimEvent } from "@burnedin/sim";
import type { SoundCue } from "../audio/soundCues";
import { PLAYER_INDEX } from "../config/aiRacers";
import { CONTACT_FEEDBACK } from "../config/contactFeedback";

/** Where a puff goes. `bump`: between two Racers' Tyres. `scrape`: at one Racer's kid. */
export type PuffKind = "bump" | "scrape";

/** What the router drives. The game implements it with real particles, camera and HUD. */
export interface ContactEffects {
  /** `other` is the second Racer for a bump, or -1 for a scrape. `strength` is 0..1. */
  puff(kind: PuffKind, racer: number, other: number, strength: number): void;
  /** The player's own bump: shake the camera (or flash the edges). */
  playerBump(strength: number): void;
}

export const NO_OTHER_RACER = -1;

/** 0..1 strength of a bump from its closing speed: at least `minStrength`, 1 from `impactForFull`. */
export function impactStrength(impact: number): number {
  const { impactForFull, minStrength } = CONTACT_FEEDBACK;
  return Math.min(1, Math.max(minStrength, impact / impactForFull));
}

/**
 * Sends this frame's contact and race-start events to the effects and sound cues. Allocates nothing.
 * Puffs show for every Racer; shake, flash and sound only for the player (`racer === PLAYER_INDEX`).
 * The sim sends a bump to both Racers, so only the lower index draws the puff: one puff per bump.
 */
export function routeFeedbackEvents(events: readonly SimEvent[], count: number, effects: ContactEffects, sound: SoundCue): void {
  for (let i = 0; i < count; i++) {
    const e = events[i]!;
    switch (e.type) {
      case "racerBump": {
        const strength = impactStrength(e.impact);
        if (e.racer < e.other) effects.puff("bump", e.racer, e.other, strength);
        if (e.racer === PLAYER_INDEX) {
          effects.playerBump(strength);
          sound.bump(e.impact);
        }
        break;
      }
      case "racerScrape":
        effects.puff("scrape", e.racer, NO_OTHER_RACER, CONTACT_FEEDBACK.scrapeStrength);
        if (e.racer === PLAYER_INDEX) sound.scrape();
        break;
      case "kidScrape":
        effects.puff("scrape", e.racer, NO_OTHER_RACER, CONTACT_FEEDBACK.scrapeStrength);
        if (e.racer === PLAYER_INDEX) sound.scrape();
        break;
      case "countdownTick":
        sound.countdownTick();
        break;
      case "raceStarted":
        sound.raceStarted();
        break;
      default:
        break;
    }
  }
}

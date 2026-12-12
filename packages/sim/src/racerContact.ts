import { pullInsideRoad } from "./collision";
import { CONTACT_RULES, SIM_CONSTANTS } from "./config";
import { clamp } from "./math";
import type { Track } from "./track";
import type { RacerSim, SimEvent, SimState } from "./types";

const { dt, tyreRadius, kidRadius } = SIM_CONSTANTS;
const C = CONTACT_RULES;

const TYRE_TYRE = 2 * tyreRadius;
const KID_KID = 2 * kidRadius;
const KID_TYRE = kidRadius + tyreRadius;
/** Distance below which two centres count as the same point and the contact line is undefined. */
const SAME_POINT = 1e-6;

/**
 * What contact remembers between steps (and nothing the Racers themselves need): the cooldown per pair,
 * who is scraping now, and per-step sums of what each Racer is pushed, slowed or wobbled by. Allocated once.
 */
export interface ContactState {
  readonly count: number;
  /** Seconds left before pair (a, b), a < b, can bump again, at index a * count + b. */
  readonly cooldown: number[];
  /** Racer i's kid was scraping on the last step. */
  readonly scraping: boolean[];
  readonly tyreDx: number[];
  readonly tyreDy: number[];
  readonly kidDx: number[];
  readonly kidDy: number[];
  readonly speedChange: number[];
  readonly wobbleGain: number[];
  /** Racer i's kid scrapes this step, against Racer `scrapeOther[i]` (or -1). */
  readonly scrapeOther: number[];
}

export function createContactState(count: number): ContactState {
  const zeros = () => new Array<number>(count).fill(0);
  return {
    count,
    cooldown: new Array<number>(count * count).fill(0),
    scraping: new Array<boolean>(count).fill(false),
    tyreDx: zeros(),
    tyreDy: zeros(),
    kidDx: zeros(),
    kidDy: zeros(),
    speedChange: zeros(),
    wobbleGain: zeros(),
    scrapeOther: new Array<number>(count).fill(-1),
  };
}

/** Racers whose bodies take part in contact: driving, with the Tyre attached. Lost Tyre, Recovering, Finished and Ready (the Countdown) pass through. */
function inContact(r: RacerSim): boolean {
  return r.racer === "Rolling" || r.racer === "Wobble" || r.racer === "Boost" || r.racer === "Collision";
}

/**
 * Racer-vs-Racer contact, once per step after every Racer has moved (decisions #29). The one rule that
 * sees more than one Racer. Every pair is judged from the same positions and the effects are summed and
 * applied at the end, so the result never depends on Racer order.
 *
 * Tyre vs Tyre is a bump: pushed apart, and a share of the closing speed moves from the faster Tyre to the
 * slower one along the contact line (so a rear hit slows the rear Racer and nudges the front one, a side hit
 * barely changes speed), plus Wobble for the Racer that was hit side-on. The Wobble then follows the normal
 * rules: a bump never sets a Lost Tyre, Collision or Boost loss itself. Kid vs kid or another Tyre is a
 * scrape: pushed apart and a slight drag, no Wobble.
 */
export function resolveRacerContacts(state: SimState, track: Track, cs: ContactState, events: SimEvent[]): void {
  if (state.phase !== "Racing") return;
  const racers = state.racers;
  const n = racers.length;
  for (let i = 0; i < n; i++) {
    cs.tyreDx[i] = cs.tyreDy[i] = cs.kidDx[i] = cs.kidDy[i] = cs.speedChange[i] = cs.wobbleGain[i] = 0;
    cs.scrapeOther[i] = -1;
  }
  for (let i = 0; i < cs.cooldown.length; i++) cs.cooldown[i] = Math.max(0, cs.cooldown[i]! - dt);

  for (let a = 0; a < n; a++) {
    if (!inContact(racers[a]!)) continue;
    for (let b = a + 1; b < n; b++) {
      if (!inContact(racers[b]!)) continue;
      tyreAgainstTyre(racers, a, b, cs, events);
      scrapes(racers, a, b, cs);
    }
  }

  for (let i = 0; i < n; i++) {
    const r = racers[i]!;
    if (!inContact(r)) {
      cs.scraping[i] = false;
      continue;
    }
    applyEffects(r, i, track, cs);
    const other = cs.scrapeOther[i]!;
    if (other >= 0 && !cs.scraping[i]) events.push({ type: "racerScrape", racer: i, other });
    cs.scraping[i] = other >= 0;
  }
}

/** Move the Tyres apart and, if they close on each other fast enough, bump them. */
function tyreAgainstTyre(racers: readonly RacerSim[], a: number, b: number, cs: ContactState, events: SimEvent[]): void {
  const ta = racers[a]!.tyre;
  const tb = racers[b]!.tyre;
  let dx = tb.x - ta.x;
  let dy = tb.y - ta.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= TYRE_TYRE) return;
  if (dist < SAME_POINT) {
    // Exactly on top of each other: split sideways of Racer a's heading (the only case that depends on index order).
    dx = -Math.sin(ta.heading);
    dy = Math.cos(ta.heading);
  }
  const nx = dist < SAME_POINT ? dx : dx / dist;
  const ny = dist < SAME_POINT ? dy : dy / dist;
  const half = (TYRE_TYRE - dist) / 2;
  cs.tyreDx[a]! -= nx * half;
  cs.tyreDy[a]! -= ny * half;
  cs.tyreDx[b]! += nx * half;
  cs.tyreDy[b]! += ny * half;

  // Each Tyre's heading against the contact line (a to b is positive), and its speed along that line.
  // `closing` > 0 means the Tyres are approaching.
  const ha = alongHeading(ta.heading, nx, ny);
  const hb = alongHeading(tb.heading, nx, ny);
  const velA = ta.speed * ha;
  const velB = tb.speed * hb;
  const closing = velA - velB;
  const pair = a * cs.count + b;
  if (closing < C.bumpMinImpact || cs.cooldown[pair]! > 0) return;
  cs.cooldown[pair] = C.bumpCooldown;

  // Share the speed difference: the heading components of the exchange change each Tyre's speed.
  cs.speedChange[a]! -= C.bumpSpeedShare * closing * ha;
  cs.speedChange[b]! += C.bumpSpeedShare * closing * hb;

  // Who was hit: the one moving less into the other. Each side's inward speed shares the closing speed.
  const inA = Math.max(velA, 0);
  const inB = Math.max(-velB, 0);
  const total = inA + inB;
  const hitA = total > 0 ? (closing * inB) / total : closing / 2;
  const hitB = closing - hitA;
  const kindA = Math.abs(ha) >= C.rearAlignment ? "rear" : "side";
  const kindB = Math.abs(hb) >= C.rearAlignment ? "rear" : "side";
  if (kindA === "side") cs.wobbleGain[a]! += clamp(hitA * C.sideWobblePerImpact, 0, C.sideWobbleMax);
  if (kindB === "side") cs.wobbleGain[b]! += clamp(hitB * C.sideWobblePerImpact, 0, C.sideWobbleMax);
  events.push({ type: "racerBump", racer: a, other: b, kind: kindA, impact: closing });
  events.push({ type: "racerBump", racer: b, other: a, kind: kindB, impact: closing });
}

/** Cosine between a heading and the contact line (n). */
function alongHeading(heading: number, nx: number, ny: number): number {
  return Math.cos(heading) * nx + Math.sin(heading) * ny;
}

/** Kid against kid, and each kid against the other Racer's Tyre: push apart and mark the scrape. */
function scrapes(racers: readonly RacerSim[], a: number, b: number, cs: ContactState): void {
  const ra = racers[a]!;
  const rb = racers[b]!;
  if (pushApart(ra.kid, rb.kid, KID_KID, cs.kidDx, cs.kidDy, a, cs.kidDx, cs.kidDy, b, 0.5)) {
    cs.scrapeOther[a] = b;
    cs.scrapeOther[b] = a;
  }
  if (pushApart(ra.kid, rb.tyre, KID_TYRE, cs.kidDx, cs.kidDy, a, null, null, b, 1)) cs.scrapeOther[a] = b;
  if (pushApart(rb.kid, ra.tyre, KID_TYRE, cs.kidDx, cs.kidDy, b, null, null, a, 1)) cs.scrapeOther[b] = a;
}

/**
 * If `p` and `q` are closer than `distance`, add to p's push (and q's, when it can move) so they separate:
 * `share` of the overlap goes to p, the rest to q. Returns whether they touched.
 */
function pushApart(
  p: { x: number; y: number },
  q: { x: number; y: number },
  distance: number,
  pxs: number[],
  pys: number[],
  pi: number,
  qxs: number[] | null,
  qys: number[] | null,
  qi: number,
  share: number,
): boolean {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= distance) return false;
  const nx = dist < SAME_POINT ? 1 : dx / dist;
  const ny = dist < SAME_POINT ? 0 : dy / dist;
  const overlap = distance - dist;
  pxs[pi]! -= nx * overlap * share;
  pys[pi]! -= ny * overlap * share;
  if (qxs && qys) {
    qxs[qi]! += nx * overlap * (1 - share);
    qys[qi]! += ny * overlap * (1 - share);
  }
  return true;
}

/** Apply a Racer's summed push, speed change, drag and Wobble, and keep its Tyre on the road. */
function applyEffects(r: RacerSim, i: number, track: Track, cs: ContactState): void {
  const t = r.tyre;
  t.x += cs.tyreDx[i]!;
  t.y += cs.tyreDy[i]!;
  if (cs.tyreDx[i] !== 0 || cs.tyreDy[i] !== 0) r.trackIndex = pullInsideRoad(track, t, tyreRadius, r.trackIndex);
  r.kid.x += cs.kidDx[i]!;
  r.kid.y += cs.kidDy[i]!;
  t.speed = Math.max(0, t.speed + cs.speedChange[i]!);
  if (cs.scrapeOther[i]! >= 0) t.speed *= 1 - C.scrapeDrag * dt;
  if (cs.wobbleGain[i]! > 0) t.wobble = clamp(t.wobble + cs.wobbleGain[i]!, 0, 1);
}

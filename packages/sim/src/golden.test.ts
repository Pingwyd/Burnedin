import { describe, expect, it } from "vitest";
import { createGreyboxTrack, NEUTRAL_INPUT, Sim, type SimEvent, type SimInput } from "./index";

/**
 * Golden replay: a fixed input script whose final SimState must not change while
 * the sim is refactored. If a change is intentional, run vitest with -u and
 * say why in the commit.
 */

interface Segment {
  steps: number;
  input: Partial<SimInput>;
  /** Press push every N steps (manual Push taps). */
  tapPushEvery?: number;
  /** Press correct every N steps. */
  tapCorrectEvery?: number;
  /** Runs once before the segment (used to start a corner at speed). */
  setup?: (sim: Sim) => void;
}

const SEGMENTS: Segment[] = [
  { steps: 10, input: { autoPush: false } }, // Ready, idle
  { steps: 100, input: { autoPush: false }, tapPushEvery: 20 }, // manual Pushes: spam, early, good, late
  { steps: 50, input: { autoPush: true } }, // auto Push on the straight
  { steps: 30, input: { autoPush: true } },
  // A Wobble is started by hand (cornering rarely reaches it on this track), then corrected.
  { steps: 60, input: { autoPush: true }, tapCorrectEvery: 12, setup: (sim) => (sim.player.tyre.wobble = 0.9) },
  { steps: 60, input: { autoPush: true, steer: 0 } },
  { steps: 100, input: { autoPush: true, boost: true } },
  { steps: 100, input: { autoPush: true, steer: 0.5 } },
  { steps: 90, input: { autoPush: true, steer: -0.4 } },
  // Uncorrected: Wobble toward Lost Tyre. Seeded by hand (the wall hit that used to start it now only eases the heading).
  { steps: 120, input: { autoPush: true, steer: 1 }, setup: (sim) => (sim.player.tyre.wobble = 0.9) },
  { steps: 400, input: { autoPush: true } }, // Lost Tyre -> Recovering -> Rolling
  { steps: 300, input: { autoPush: true, steer: -0.3 } },
  { steps: 200, input: { autoPush: false, steer: 1 }, tapPushEvery: 20 },
  { steps: 300, input: { autoPush: true, steer: 0.1 } },
];

function replay(sim: Sim): SimEvent[] {
  const events: SimEvent[] = [];
  let n = 0;
  for (const seg of SEGMENTS) {
    seg.setup?.(sim);
    for (let i = 0; i < seg.steps; i++, n++) {
      const push = seg.tapPushEvery !== undefined && i % seg.tapPushEvery === 0;
      const correct = seg.tapCorrectEvery !== undefined && i % seg.tapCorrectEvery === 0;
      sim.step({ ...NEUTRAL_INPUT, ...seg.input, push, correct });
      events.push(...sim.drainEvents());
    }
  }
  return events;
}

/**
 * The single-Racer state in the shape the golden file was recorded in: race-wide
 * fields first, then the player's own fields. Keeps the snapshot unchanged by the
 * multi-Racer state split.
 */
function flatState(sim: Sim): object {
  const { racers, ...raceWide } = sim.state;
  return { ...raceWide, ...racers[0] };
}

function summary(e: SimEvent): string {
  if (e.type === "stateChange") return `${e.from}>${e.to}`;
  if (e.type === "collision") return `hit:${e.source}${e.major ? "!" : ""}`;
  return e.type;
}

describe("golden replay", () => {
  const sim = new Sim({ track: createGreyboxTrack() });
  const events = replay(sim);
  const seen = new Set(events.map(summary));

  it("exercises the scenarios it is meant to lock", () => {
    for (const wanted of [
      "Ready>Rolling",
      "countdownTick",
      "raceStarted",
      "push",
      "boostStart",
      "correct",
      "Rolling>Wobble",
      "Wobble>Rolling", // a Wobble corrected
      "Wobble>LostTyre", // a Wobble that ends in a Lost Tyre
      "LostTyre>Recovering",
      "recovered",
      "hit:wall",
      "hit:bump",
      "meterGain",
    ]) {
      expect(seen.has(wanted), wanted).toBe(true);
    }
    expect(SEGMENTS.reduce((n, seg) => n + seg.steps, 0)).toBeGreaterThan(500);
  });

  it("ends in the recorded state with the recorded events", async () => {
    await expect(JSON.stringify({ events: events.map(summary), state: flatState(sim) }, null, 1)).toMatchFileSnapshot("./golden-state.json");
  });
});

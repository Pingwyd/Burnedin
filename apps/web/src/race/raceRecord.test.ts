import type { SimEvent } from "@burnedin/sim";
import type { PlayerRacer } from "./playerRacer";
import { describe, expect, it } from "vitest";
import { currentLap, formatTime, lapClock, RaceRecord } from "./raceRecord";

const raceState = (lap: number, time: number, lapStartTime: number, finishTime: number | null = null): PlayerRacer => ({ time, race: { lap, lapStartTime, finishTime } }) as unknown as PlayerRacer;

describe("formatTime", () => {
  it("formats minutes, seconds and hundredths", () => {
    expect(formatTime(0)).toBe("0:00.00");
    expect(formatTime(65.456)).toBe("1:05.46");
    expect(formatTime(599.999)).toBe("10:00.00");
  });
  it("shows a placeholder for no time", () => {
    expect(formatTime(null)).toBe("--:--.--");
  });
});

describe("currentLap / lapClock", () => {
  it("shows the Lap being run and clamps at the end", () => {
    expect(currentLap(raceState(0, 0, 0), 2)).toBe(1);
    expect(currentLap(raceState(1, 30, 20), 2)).toBe(2);
    expect(currentLap(raceState(2, 50, 40, 50), 2)).toBe(2);
  });
  it("measures from the Lap start and freezes at the finish", () => {
    expect(lapClock(raceState(1, 30, 20))).toBeCloseTo(10);
    expect(lapClock(raceState(2, 99, 40, 50))).toBeCloseTo(10);
  });
});

describe("RaceRecord", () => {
  const lap = (n: number, lapTime: number): SimEvent => ({ type: "lapCompleted", lap: n, lapTime, racer: 0 });
  it("keeps the best Lap and the total time", () => {
    const r = new RaceRecord();
    expect(r.apply([lap(1, 30), lap(2, 28)], 2)).toBe(false);
    expect(r.bestLap).toBe(28);
    expect(r.apply([{ type: "raceFinished", time: 58, racer: 0 }], 1)).toBe(true);
    expect(r.totalTime).toBe(58);
  });
  it("ignores stale buffer entries past the count", () => {
    const r = new RaceRecord();
    r.apply([lap(1, 40), { type: "raceFinished", time: 1, racer: 0 }], 1);
    expect(r.bestLap).toBe(40);
    expect(r.totalTime).toBeNull();
  });
  it("ignores other Racers' events", () => {
    const r = new RaceRecord();
    const aiLap: SimEvent = { type: "lapCompleted", lap: 1, lapTime: 5, racer: 2 };
    const aiFinish: SimEvent = { type: "raceFinished", time: 20, racer: 1 };
    expect(r.apply([aiLap, aiFinish], 2)).toBe(false);
    expect(r.bestLap).toBeNull();
    expect(r.totalTime).toBeNull();
  });
  it("forgets everything on reset", () => {
    const r = new RaceRecord();
    r.apply([lap(1, 40)], 1);
    r.reset();
    expect(r.bestLap).toBeNull();
  });
});

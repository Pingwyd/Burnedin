import { describe, expect, it } from "vitest";
import { boundsOf, fitTransform, iconAlpha, worldToMap, type MapPoint } from "./miniMapMath";

const BOX = { width: 200, height: 100 };

describe("fitTransform", () => {
  it("scales a wide track to the box width and centres it vertically, inside the padding", () => {
    const t = fitTransform({ minX: 0, minY: 0, maxX: 100, maxY: 20 }, BOX, 10);
    expect(t.scale).toBeCloseTo(1.8); // (200 - 2*10) / 100
    const lo = worldToMap(t, 0, 0, { x: 0, y: 0 });
    const hi = worldToMap(t, 100, 20, { x: 0, y: 0 });
    expect(lo.x).toBeCloseTo(10);
    expect(hi.x).toBeCloseTo(190);
    expect((lo.y + hi.y) / 2).toBeCloseTo(BOX.height / 2);
  });

  it("is limited by height for a tall track and keeps the aspect ratio", () => {
    const t = fitTransform({ minX: -5, minY: -50, maxX: 5, maxY: 50 }, BOX, 10);
    expect(t.scale).toBeCloseTo(0.8); // (100 - 2*10) / 100
    const a = worldToMap(t, -5, -50, { x: 0, y: 0 });
    const b = worldToMap(t, 5, 50, { x: 0, y: 0 });
    expect(b.x - a.x).toBeCloseTo(10 * 0.8);
    expect(b.y - a.y).toBeCloseTo(100 * 0.8);
    expect(a.y).toBeCloseTo(10);
  });

  it("does not divide by zero for a degenerate track", () => {
    const t = fitTransform({ minX: 3, minY: 3, maxX: 3, maxY: 3 }, BOX, 10);
    expect(Number.isFinite(t.scale)).toBe(true);
  });
});

describe("worldToMap", () => {
  it("keeps direction: a heading maps to the same screen angle (+y down, no mirror)", () => {
    const t = fitTransform({ minX: 0, minY: 0, maxX: 50, maxY: 50 }, BOX, 5);
    const heading = Math.PI / 3;
    const from = worldToMap(t, 10, 10, { x: 0, y: 0 });
    const to = worldToMap(t, 10 + Math.cos(heading), 10 + Math.sin(heading), { x: 0, y: 0 });
    expect(Math.atan2(to.y - from.y, to.x - from.x)).toBeCloseTo(heading);
  });

  it("writes into the given point", () => {
    const out: MapPoint = { x: 0, y: 0 };
    const t = fitTransform({ minX: 0, minY: 0, maxX: 10, maxY: 10 }, BOX, 0);
    expect(worldToMap(t, 1, 1, out)).toBe(out);
  });
});

describe("boundsOf", () => {
  it("finds the extremes of a list of points", () => {
    expect(boundsOf([{ x: 1, y: 5 }, { x: -2, y: 3 }, { x: 4, y: -1 }])).toEqual({ minX: -2, minY: -1, maxX: 4, maxY: 5 });
  });
});

describe("iconAlpha", () => {
  const look = { dimAlpha: 0.4, blinkAlpha: 0.2, blinkHz: 2 };
  it("is full for a racing Racer", () => {
    expect(iconAlpha("Rolling", 1, false, look)).toBe(1);
    expect(iconAlpha("Boost", 1, false, look)).toBe(1);
  });
  it("is steadily dim under reduced motion while the Tyre is lost", () => {
    expect(iconAlpha("LostTyre", 0.1, true, look)).toBe(look.dimAlpha);
    expect(iconAlpha("Recovering", 0.37, true, look)).toBe(look.dimAlpha);
  });
  it("blinks between dim and lower alpha otherwise, never above full", () => {
    const seen = new Set<number>();
    for (let t = 0; t < 1; t += 0.05) {
      const a = iconAlpha("LostTyre", t, false, look);
      expect(a).toBeLessThanOrEqual(1);
      expect(a).toBeGreaterThanOrEqual(look.blinkAlpha);
      seen.add(Math.round(a * 100));
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});

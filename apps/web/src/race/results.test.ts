import { describe, expect, it } from "vitest";
import { placeChange, resultTimeText } from "./results";

describe("resultTimeText", () => {
  it("shows the finish time or Racing…", () => {
    expect(resultTimeText(65.4)).toBe("1:05.40");
    expect(resultTimeText(null)).toBe("Racing…");
  });
});

describe("placeChange", () => {
  it("is +1 for a gained place, -1 for a lost one", () => {
    expect(placeChange(3, 2)).toBe(1);
    expect(placeChange(2, 3)).toBe(-1);
    expect(placeChange(2, 2)).toBe(0);
  });
});

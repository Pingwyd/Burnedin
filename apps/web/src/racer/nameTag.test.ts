import { AI_FIELD } from "@burnedin/sim";
import { describe, expect, it } from "vitest";
import { AI_RACER_LOOKS, AI_ROSTER, NAME_TAG, racerName } from "../config/aiRacers";
import { nameTagOpacity, nameTagScale } from "./nameTag";

describe("nameTagOpacity", () => {
  it("is full in the middle range, fades out far away and when too close", () => {
    expect(nameTagOpacity(NAME_TAG.nearFullDistance)).toBe(1);
    expect(nameTagOpacity(NAME_TAG.fadeStartDistance)).toBe(1);
    expect(nameTagOpacity((NAME_TAG.fadeStartDistance + NAME_TAG.hideDistance) / 2)).toBeCloseTo(0.5);
    expect(nameTagOpacity(NAME_TAG.hideDistance)).toBe(0);
    expect(nameTagOpacity(NAME_TAG.minDistance)).toBe(0);
  });
});

describe("nameTagScale", () => {
  it("is capped at full size and shrinks up close", () => {
    expect(nameTagScale(NAME_TAG.fullSizeDistance * 2)).toBe(1);
    expect(nameTagScale(NAME_TAG.fullSizeDistance / 2)).toBeCloseTo(0.5);
  });
});

describe("AI roster", () => {
  it("has one name and one look per AI Racer, and names the player", () => {
    expect(AI_ROSTER.length).toBe(AI_FIELD.length);
    for (const name of AI_ROSTER) expect(AI_RACER_LOOKS[name]).toBeDefined();
    expect(racerName(0)).toBe("You");
    expect(racerName(1)).toBe("Chuka");
  });
});

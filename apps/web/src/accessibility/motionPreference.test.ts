import { describe, expect, it } from "vitest";
import { reducedMotionOf, resolveReducedMotion } from "./motionPreference";

describe("resolveReducedMotion", () => {
  it("follows the device when set to system", () => {
    expect(resolveReducedMotion("system", true)).toBe(true);
    expect(resolveReducedMotion("system", false)).toBe(false);
  });
  it("On and Off override the device", () => {
    expect(resolveReducedMotion("on", false)).toBe(true);
    expect(resolveReducedMotion("off", true)).toBe(false);
  });
  it("falls back for unknown saved values", () => {
    expect(reducedMotionOf("sideways", "system")).toBe("system");
    expect(reducedMotionOf("on", "system")).toBe("on");
  });
});

import { describe, expect, it } from "vitest";
import { countdownText } from "./countdownText";

describe("countdownText", () => {
  it("shows the whole seconds left, rounded up, during the countdown", () => {
    expect(countdownText("Countdown", 3, false)).toBe("3");
    expect(countdownText("Countdown", 2.01, false)).toBe("3");
    expect(countdownText("Countdown", 2, false)).toBe("2");
    expect(countdownText("Countdown", 0.4, false)).toBe("1");
  });
  it("shows GO! while the Go flash is on, then nothing", () => {
    expect(countdownText("Racing", 0, true)).toBe("GO!");
    expect(countdownText("Racing", 0, false)).toBeNull();
  });
  it("never shows GO! during the countdown (a restart clears the flash)", () => {
    expect(countdownText("Countdown", 3, true)).toBe("3");
  });
});

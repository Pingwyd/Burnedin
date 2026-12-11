import { describe, expect, it } from "vitest";
import { actionFor, isHeld, KEY_BINDINGS, type KeyAction } from "./keyBindings";

describe("key bindings", () => {
  it("binds each key to at most one action", () => {
    const seen = new Map<string, KeyAction>();
    for (const action of Object.keys(KEY_BINDINGS) as KeyAction[]) {
      for (const code of KEY_BINDINGS[action]) {
        expect(seen.get(code), `${code} bound twice`).toBeUndefined();
        seen.set(code, action);
      }
    }
  });
  it("never reports Boost for a held key that is not bound to Boost", () => {
    const others = (Object.keys(KEY_BINDINGS) as KeyAction[]).filter((a) => a !== "boost").flatMap((a) => [...KEY_BINDINGS[a]]);
    for (const code of [...others, "Enter", "KeyX"]) expect(isHeld(new Set([code]), "boost"), code).toBe(false);
  });
  it("reports Boost only while a Boost key is held", () => {
    expect(isHeld(new Set(), "boost")).toBe(false);
    for (const code of KEY_BINDINGS.boost) expect(isHeld(new Set([code]), "boost")).toBe(true);
  });
  it("looks up the action for a key", () => {
    expect(actionFor("KeyR")).toBe("reset");
    expect(actionFor("Enter")).toBeUndefined();
  });
});

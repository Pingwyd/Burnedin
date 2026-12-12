import { beforeEach, describe, expect, it, vi } from "vitest";
import { InputState } from "./input";

let win: EventTarget;
const key = (type: "keydown" | "keyup", code: string) => win.dispatchEvent(Object.assign(new Event(type), { code, repeat: false, preventDefault() {} }));

beforeEach(() => {
  win = new EventTarget();
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", new EventTarget());
});

describe("InputState keyboard mapping", () => {
  it("never Boosts for held W or Up", () => {
    const input = new InputState();
    for (const code of ["KeyW", "ArrowUp"]) {
      key("keydown", code);
      expect(input.read(false).boost, code).toBe(false);
      expect(input.read(true).boost, code).toBe(false);
      key("keyup", code);
    }
  });
  it("Boosts with Space only while it is held", () => {
    const input = new InputState();
    expect(input.read(true).boost).toBe(false);
    key("keydown", "Space");
    expect(input.read(true).boost).toBe(true);
    expect(input.read(true).boost).toBe(true);
    key("keyup", "Space");
    expect(input.read(true).boost).toBe(false);
  });
  it("Space does not Push", () => {
    const input = new InputState();
    key("keydown", "Space");
    expect(input.read(false).push).toBe(false);
  });
  it("W and Up Push in manual mode, once per tap", () => {
    const input = new InputState();
    key("keydown", "KeyW");
    key("keyup", "KeyW");
    expect(input.read(false).push).toBe(true);
    expect(input.read(false).push).toBe(false);
  });
  it("W and Up give no Push input in auto mode, held or tapped", () => {
    const input = new InputState();
    key("keydown", "ArrowUp");
    expect(input.read(true).push).toBe(false);
    key("keyup", "ArrowUp");
    expect(input.read(true).push).toBe(false);
  });
  it("blur clears every held key", () => {
    const input = new InputState();
    key("keydown", "Space");
    key("keydown", "KeyD");
    win.dispatchEvent(new Event("blur"));
    const r = input.read(true);
    expect(r.boost).toBe(false);
    expect(r.steer).toBe(0);
  });
  it("releaseAll (used on pause) clears held Boost, steer and latched presses", () => {
    const input = new InputState();
    key("keydown", "Space");
    key("keydown", "KeyD");
    input.touchBoost = true;
    input.pressCorrect();
    input.releaseAll();
    const r = input.read(true);
    expect(r.boost).toBe(false);
    expect(r.steer).toBe(0);
    expect(r.correct).toBe(false);
  });
  it("while game keys are off, only the pause key does anything", () => {
    const input = new InputState();
    const commands: string[] = [];
    input.onCommand = (c) => commands.push(c);
    input.gameKeysEnabled = false;
    key("keydown", "Space");
    key("keydown", "KeyR");
    expect(input.read(true).boost).toBe(false);
    key("keydown", "Escape");
    key("keydown", "KeyP");
    expect(commands).toEqual(["togglePause", "togglePause"]);
  });
  it("Escape and P both send the pause command", () => {
    const input = new InputState();
    const commands: string[] = [];
    input.onCommand = (c) => commands.push(c);
    key("keydown", "Escape");
    key("keydown", "KeyP");
    expect(commands).toEqual(["togglePause", "togglePause"]);
  });
});

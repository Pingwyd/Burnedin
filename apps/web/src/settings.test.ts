import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSettings, saveSettings } from "./settings";

let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
});

const KEY = "burnedin.web.v1";

describe("settings", () => {
  it("has sane defaults with nothing saved", () => {
    const s = loadSettings();
    expect(s.autoPush).toBe(true);
    expect(s.frameRate).toBe("max");
    expect(s.reducedMotion).toBe("system");
    expect(s.miniMap).toBe(true);
    expect(s.lowEffects).toBe(false);
  });

  it("round-trips the new keys", () => {
    const s = loadSettings();
    s.showFps = !s.showFps;
    s.reducedMotion = "on";
    s.autoPush = false;
    saveSettings(s);
    const back = loadSettings();
    expect(back.showFps).toBe(s.showFps);
    expect(back.reducedMotion).toBe("on");
    expect(back.autoPush).toBe(false);
  });

  it("loads an old save that lacks the new keys, keeping its old values", () => {
    store.set(KEY, JSON.stringify({ autoPush: false, frameRate: "30", lowEffects: true, miniMap: false }));
    const s = loadSettings();
    expect(s.autoPush).toBe(false);
    expect(s.frameRate).toBe("30");
    expect(s.lowEffects).toBe(true);
    expect(s.miniMap).toBe(false);
    expect(s.reducedMotion).toBe("system");
    expect(typeof s.showFps).toBe("boolean");
  });

  it("ignores junk values", () => {
    store.set(KEY, JSON.stringify({ reducedMotion: "maybe", showFps: "yes", frameRate: 12 }));
    const s = loadSettings();
    expect(s.reducedMotion).toBe("system");
    expect(s.frameRate).toBe("max");
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AUDIO_SETTINGS } from "./config/audioSettings";
import { loadSettings, saveSettings } from "./settings";

function stubStorage(initial?: string): { store: Map<string, string> } {
  const store = new Map<string, string>();
  if (initial !== undefined) store.set("burnedin.web.v1", initial);
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  return { store };
}

afterEach(() => vi.unstubAllGlobals());

describe("audio settings", () => {
  it("default to full volume, not muted", () => {
    stubStorage();
    const s = loadSettings();
    expect(s.masterVolume).toBe(DEFAULT_AUDIO_SETTINGS.masterVolume);
    expect(s.sfxVolume).toBe(DEFAULT_AUDIO_SETTINGS.sfxVolume);
    expect(s.muted).toBe(false);
  });
  it("load from an old save that has no audio fields, keeping its other settings", () => {
    stubStorage(JSON.stringify({ autoPush: false, miniMap: false, sig: "old" }));
    const s = loadSettings();
    expect(s.autoPush).toBe(false);
    expect(s.miniMap).toBe(false);
    expect(s.masterVolume).toBe(DEFAULT_AUDIO_SETTINGS.masterVolume);
    expect(s.muted).toBe(false);
  });
  it("round-trip, and bad values fall back to defaults or clamp", () => {
    const { store } = stubStorage();
    const s = loadSettings();
    s.masterVolume = 0.3;
    s.sfxVolume = 0.5;
    s.muted = true;
    saveSettings(s);
    const back = loadSettings();
    expect([back.masterVolume, back.sfxVolume, back.muted]).toEqual([0.3, 0.5, true]);
    store.set("burnedin.web.v1", JSON.stringify({ ...JSON.parse(store.get("burnedin.web.v1")!), masterVolume: "loud", sfxVolume: 7 }));
    const bad = loadSettings();
    expect(bad.masterVolume).toBe(DEFAULT_AUDIO_SETTINGS.masterVolume);
    expect(bad.sfxVolume).toBe(1);
  });
});

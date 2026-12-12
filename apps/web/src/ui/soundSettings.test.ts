import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSettings } from "../settings";
import { SoundSettings } from "./soundSettings";

let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
});

function setup() {
  const settings = loadSettings();
  let applied = 0;
  let previews = 0;
  let clock = 1000;
  const sound = new SoundSettings(settings, { suspend() {}, resume() {}, applySettings: () => applied++ }, () => previews++, () => clock);
  return { settings, sound, applied: () => applied, previews: () => previews, advance: (ms: number) => (clock += ms) };
}

describe("SoundSettings", () => {
  it("saves and applies a volume change", () => {
    const { settings, sound, applied } = setup();
    sound.setVolume("masterVolume", 0.3);
    expect(settings.masterVolume).toBeCloseTo(0.3);
    expect(applied()).toBe(1);
    expect(loadSettings().masterVolume).toBeCloseTo(0.3);
  });

  it("steps by one step and clamps at 0 and 1", () => {
    const { settings, sound, advance } = setup();
    sound.setVolume("sfxVolume", 1);
    advance(1000);
    sound.step("sfxVolume", 1);
    expect(settings.sfxVolume).toBe(1);
    for (let i = 0; i < 15; i++) {
      advance(1000);
      sound.step("sfxVolume", -1);
    }
    expect(settings.sfxVolume).toBe(0);
  });

  it("saves and applies the mute switch without a preview", () => {
    const { settings, sound, applied, previews } = setup();
    sound.setMuted(true);
    expect(settings.muted).toBe(true);
    expect(loadSettings().muted).toBe(true);
    expect(applied()).toBe(1);
    expect(previews()).toBe(0);
  });

  it("previews a volume change but throttles a drag, and stays quiet while muted", () => {
    const { sound, previews, advance } = setup();
    sound.setVolume("masterVolume", 0.5);
    sound.setVolume("masterVolume", 0.6);
    expect(previews()).toBe(1);
    advance(1000);
    sound.setVolume("masterVolume", 0.7);
    expect(previews()).toBe(2);
    sound.setMuted(true);
    advance(1000);
    sound.setVolume("masterVolume", 0.2);
    expect(previews()).toBe(2);
  });
});

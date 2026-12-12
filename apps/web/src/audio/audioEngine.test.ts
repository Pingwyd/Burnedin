import { describe, expect, it } from "vitest";
import { AudioEngine } from "./audioEngine";

class FakeParam {
  value = 1;
  setTargetAtTime(v: number): void {
    this.value = v;
  }
}
class FakeNode {
  gain = new FakeParam();
  connect(): void {}
}
class FakeContext {
  state: "suspended" | "running" = "suspended";
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  readonly gains: FakeNode[] = [];
  createGain(): FakeNode {
    const g = new FakeNode();
    this.gains.push(g);
    return g;
  }
  createDynamicsCompressor() {
    return { threshold: new FakeParam(), knee: new FakeParam(), ratio: new FakeParam(), attack: new FakeParam(), release: new FakeParam(), connect() {} };
  }
  createBuffer(_c: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }
  resume(): Promise<void> {
    this.state = "running";
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.state = "suspended";
    return Promise.resolve();
  }
}

function make() {
  const ctx = new FakeContext();
  const engine = new AudioEngine(() => ctx as unknown as AudioContext);
  return { ctx, engine };
}

describe("AudioEngine", () => {
  it("makes no AudioContext until unlocked", () => {
    const { engine } = make();
    expect(engine.context).toBeNull();
    expect(engine.running).toBe(false);
    engine.unlock();
    expect(engine.context).not.toBeNull();
    expect(engine.running).toBe(true);
  });
  it("applies master volume and mute to the master gain, and sfx volume to the buses", () => {
    const { ctx, engine } = make();
    engine.setVolumes({ masterVolume: 0.5, sfxVolume: 0.25, muted: false });
    engine.unlock();
    const [master, sfx, loop] = ctx.gains;
    expect(master!.gain.value).toBe(0.5);
    expect(sfx!.gain.value).toBe(0.25);
    expect(loop!.gain.value).toBe(0.25);
    engine.setVolumes({ masterVolume: 0.5, sfxVolume: 0.25, muted: true });
    expect(master!.gain.value).toBe(0);
    engine.setVolumes({ masterVolume: 0.8, sfxVolume: 0.25, muted: false });
    expect(master!.gain.value).toBe(0.8);
  });
  it("suspend and resume silence and restore the context; a hidden tab is also silent", () => {
    const { ctx, engine } = make();
    engine.unlock();
    engine.suspend();
    expect(ctx.state).toBe("suspended");
    engine.resume();
    expect(ctx.state).toBe("running");
    engine.setHidden(true);
    expect(ctx.state).toBe("suspended");
    engine.suspend();
    engine.setHidden(false);
    expect(ctx.state).toBe("suspended"); // still paused by the game
    engine.resume();
    expect(ctx.state).toBe("running");
  });
});

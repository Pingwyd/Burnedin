import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFrameLoop } from "./frameLoop";

let callbacks: ((now: number) => void)[];
let clock: number;

beforeEach(() => {
  callbacks = [];
  clock = 1000;
  vi.stubGlobal("requestAnimationFrame", (cb: (now: number) => void) => callbacks.push(cb));
  vi.stubGlobal("cancelAnimationFrame", () => {
    callbacks = [];
  });
  vi.stubGlobal("performance", { now: () => clock });
});

/** Run the one queued rAF callback at time `now`. */
function runFrame(now: number): void {
  clock = now;
  const cb = callbacks.pop();
  callbacks = [];
  cb?.(now);
}

describe("createFrameLoop", () => {
  it("draws nothing while stopped", () => {
    const frames: number[] = [];
    const loop = createFrameLoop((s) => frames.push(s), () => 0);
    loop.start();
    runFrame(1016);
    loop.stop();
    expect(callbacks).toHaveLength(0);
    expect(frames).toHaveLength(1);
  });

  it("does not hand the first frame after a pause the length of the pause", () => {
    const frames: number[] = [];
    const loop = createFrameLoop((s) => frames.push(s), () => 0);
    loop.start();
    runFrame(1016);
    loop.stop();
    clock = 61000; // a minute later
    loop.start();
    runFrame(61016);
    expect(frames[1]).toBeCloseTo(0.016, 3);
  });

  it("stop() called from inside a frame queues no more callbacks", () => {
    const loop = createFrameLoop(() => loop.stop(), () => 0);
    loop.start();
    runFrame(1016);
    expect(callbacks).toHaveLength(0);
  });
});

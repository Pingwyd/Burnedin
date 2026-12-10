/** requestAnimationFrame loop that hands each frame its length in seconds. */
export function startFrameLoop(frame: (frameSeconds: number) => void): void {
  let last = performance.now();
  const tick = (now: number) => {
    const dt = (now - last) / 1000;
    last = now;
    frame(dt);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

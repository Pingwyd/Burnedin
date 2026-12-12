import type { WebGLRenderer } from "three";
import { UI_CONFIG } from "../config/ui";
import { el } from "./dom";

/** Frame-rate readout (also draw calls and triangles) so slow phones are easy to spot. */
export class FpsMeter {
  readonly root = el("div", "fps hidden");
  private averageMs = 0;
  private sinceRepaint = 0;

  constructor(private readonly renderer: WebGLRenderer) {}

  setVisible(visible: boolean): void {
    this.root.classList.toggle("hidden", !visible);
    // Start the average afresh so a stale value never shows.
    this.averageMs = 0;
    this.sinceRepaint = UI_CONFIG.fpsRepaintMs;
  }

  frame(frameSeconds: number): void {
    if (this.root.classList.contains("hidden")) return;
    const ms = frameSeconds * 1000;
    this.averageMs = this.averageMs === 0 ? ms : this.averageMs + (ms - this.averageMs) * UI_CONFIG.fpsSmoothing;
    this.sinceRepaint += ms;
    if (this.sinceRepaint < UI_CONFIG.fpsRepaintMs) return;
    this.sinceRepaint = 0;
    const info = this.renderer.info.render;
    this.root.textContent = `${(1000 / this.averageMs).toFixed(0)} fps  ${this.averageMs.toFixed(1)} ms  ${info.calls} calls  ${(info.triangles / 1000).toFixed(1)}k tris`;
  }
}

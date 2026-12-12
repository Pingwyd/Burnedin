import { EDGE_FLASH } from "../config/contactFeedback";
import { el } from "./dom";

/** A quick tint along the screen edges: the reduced-motion stand-in for camera shake. Does not block touches or cover the middle. */
export class EdgeFlash {
  readonly root = el("div", "edgeflash");

  /** `strength` 0..1. Fades from that opacity to 0 over `durationMs`. */
  flash(strength: number): void {
    const peak = EDGE_FLASH.minOpacity + (EDGE_FLASH.maxOpacity - EDGE_FLASH.minOpacity) * strength;
    this.root.animate([{ opacity: peak }, { opacity: 0 }], { duration: EDGE_FLASH.durationMs, easing: "ease-out" });
  }
}

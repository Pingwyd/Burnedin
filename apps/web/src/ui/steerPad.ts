import { UI_CONFIG } from "../config/ui";
import type { InputState } from "../input";
import { el } from "./dom";

/** Left-thumb steering strip: slide to steer, tap an end for full lock. */
export function createSteerPad(input: InputState): HTMLElement {
  const pad = el("div", "steerpad");
  const thumb = el("div", "thumb");
  pad.append(el("span", "arrow", "◀"), el("span", "arrow", "▶"), thumb);

  let active: number | null = null;
  const apply = (e: PointerEvent) => {
    const r = pad.getBoundingClientRect();
    const half = (r.width / 2) * UI_CONFIG.steerTravel;
    let v = (e.clientX - (r.left + r.width / 2)) / half;
    v = Math.max(-1, Math.min(1, v));
    if (Math.abs(v) < UI_CONFIG.steerDeadZone) v = 0;
    input.touchSteer = v;
    thumb.style.transform = `translateX(${(v * half).toFixed(0)}px)`;
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== active) return;
    active = null;
    input.touchSteer = 0;
    thumb.style.transform = "translateX(0)";
    pad.classList.remove("down");
  };
  pad.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    active = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    pad.classList.add("down");
    apply(e);
  });
  pad.addEventListener("pointermove", (e) => {
    if (e.pointerId === active) apply(e);
  });
  pad.addEventListener("pointerup", end);
  pad.addEventListener("pointercancel", end);
  pad.addEventListener("lostpointercapture", end);
  return pad;
}

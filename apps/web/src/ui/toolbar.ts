import { FRAME_RATE_LABEL, FRAME_RATE_OPTIONS, type FrameRateCap } from "../config/frameRate";
import { el, tap } from "./dom";
import { toggleFullscreen } from "./fullscreen";

export interface ToolbarHooks {
  onPushMode(auto: boolean): void;
  onFrameRate(cap: FrameRateCap): void;
  onLowEffects(low: boolean): void;
  onMiniMap(visible: boolean): void;
  onReset(): void;
  onTuning(): void;
  onHelp(): void;
}

/** Top-right controls: Push auto/manual toggle and icon buttons. Every target is 48 px or more (style.css). */
export class Toolbar {
  readonly root = el("div", "toolbar");
  private readonly auto = el("button", "", "Auto");
  private readonly manual = el("button", "", "Manual");
  private readonly fxFull = el("button", "", "Full");
  private readonly fxLow = el("button", "", "Low");
  private readonly mapOn = el("button", "", "On");
  private readonly mapOff = el("button", "", "Off");
  private readonly rateButtons = new Map<FrameRateCap, HTMLElement>();

  constructor(hooks: ToolbarHooks) {
    const group = el("div", "seg");
    group.append(el("span", "seglabel", "Push"), this.auto, this.manual);
    tap(this.auto, () => hooks.onPushMode(true));
    tap(this.manual, () => hooks.onPushMode(false));

    const rates = el("div", "seg");
    rates.append(el("span", "seglabel", FRAME_RATE_LABEL));
    for (const option of FRAME_RATE_OPTIONS) {
      const b = el("button", "", option.label);
      tap(b, () => hooks.onFrameRate(option.value));
      this.rateButtons.set(option.value, b);
      rates.append(b);
    }

    const effects = el("div", "seg");
    effects.append(el("span", "seglabel", "FX"), this.fxFull, this.fxLow);
    tap(this.fxFull, () => hooks.onLowEffects(false));
    tap(this.fxLow, () => hooks.onLowEffects(true));
    const map = el("div", "seg");
    map.append(el("span", "seglabel", "Map"), this.mapOn, this.mapOff);
    tap(this.mapOn, () => hooks.onMiniMap(true));
    tap(this.mapOff, () => hooks.onMiniMap(false));

    const icons = el("div", "icons");
    const buttons: [string, string, () => void][] = [
      ["↺", "Restart (R)", hooks.onReset],
      ["⚙", "Tuning panel (T)", hooks.onTuning],
      ["?", "Help", hooks.onHelp],
      ["⛶", "Fullscreen", () => void toggleFullscreen()],
    ];
    for (const [label, title, fn] of buttons) {
      const b = el("button", "icon", label);
      b.title = title;
      b.setAttribute("aria-label", title);
      tap(b, fn);
      icons.append(b);
    }
    this.root.append(group, rates, effects, map, icons);
  }

  setAutoPush(auto: boolean): void {
    this.auto.classList.toggle("on", auto);
    this.manual.classList.toggle("on", !auto);
  }

  setLowEffects(low: boolean): void {
    this.fxFull.classList.toggle("on", !low);
    this.fxLow.classList.toggle("on", low);
  }

  setMiniMap(visible: boolean): void {
    this.mapOn.classList.toggle("on", visible);
    this.mapOff.classList.toggle("on", !visible);
  }

  setFrameRate(cap: FrameRateCap): void {
    for (const [value, b] of this.rateButtons) b.classList.toggle("on", value === cap);
  }
}

import { el, tap } from "./dom";
import { toggleFullscreen } from "./fullscreen";

export interface ToolbarHooks {
  onPushMode(auto: boolean): void;
  onReset(): void;
  onTuning(): void;
  onHelp(): void;
}

/** Top-right controls: Push auto/manual toggle and icon buttons. Every target is 48 px or more (style.css). */
export class Toolbar {
  readonly root = el("div", "toolbar");
  private readonly auto = el("button", "", "Auto");
  private readonly manual = el("button", "", "Manual");

  constructor(hooks: ToolbarHooks) {
    const group = el("div", "seg");
    group.append(el("span", "seglabel", "Push"), this.auto, this.manual);
    tap(this.auto, () => hooks.onPushMode(true));
    tap(this.manual, () => hooks.onPushMode(false));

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
    this.root.append(group, icons);
  }

  setAutoPush(auto: boolean): void {
    this.auto.classList.toggle("on", auto);
    this.manual.classList.toggle("on", !auto);
  }
}

import type { SegmentOption } from "../config/pauseUi";
import { el } from "./dom";

const CHECK = "✓";

/**
 * A row of exclusive buttons (radio group). The chosen one is filled and carries a check mark,
 * so the state is never colour only. Keyboard: Tab to a button, Enter or Space to choose.
 */
export class Segmented<T> {
  readonly root = el("div", "segmented");
  private readonly buttons: { value: T; button: HTMLButtonElement }[] = [];

  constructor(label: string, options: readonly SegmentOption<T>[], onPick: (value: T) => void) {
    this.root.setAttribute("role", "radiogroup");
    this.root.setAttribute("aria-label", label);
    for (const option of options) {
      const button = el("button", "segbtn");
      button.type = "button";
      button.setAttribute("role", "radio");
      button.append(el("span", "check", CHECK), el("span", "", option.label));
      // No blur and no pointerdown prevention here, so keyboard focus stays on the button after a pick.
      button.addEventListener("click", () => onPick(option.value));
      this.buttons.push({ value: option.value, button });
      this.root.append(button);
    }
  }

  set(value: T): void {
    for (const b of this.buttons) {
      const on = b.value === value;
      b.button.classList.toggle("on", on);
      b.button.setAttribute("aria-checked", String(on));
    }
  }
}

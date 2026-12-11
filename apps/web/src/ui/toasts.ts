import { UI_CONFIG } from "../config/ui";
import { el } from "./dom";

export type ToastKind = "good" | "bad" | "info" | "dim";

/** Short floating messages. Repeats of the same message are throttled. */
export class Toasts {
  readonly root = el("div", "toasts");
  private readonly lastShown = new Map<string, number>();

  show(text: string, kind: ToastKind, throttleKey?: string, gapMs?: number): void {
    const now = performance.now();
    const key = throttleKey ?? text;
    const gap = gapMs ?? (throttleKey ? UI_CONFIG.toastPushThrottleMs : UI_CONFIG.toastThrottleMs);
    if (now - (this.lastShown.get(key) ?? 0) < gap) return;
    this.lastShown.set(key, now);
    const t = el("div", `toast ${kind}`, text);
    this.root.append(t);
    while (this.root.children.length > UI_CONFIG.toastMax) this.root.firstElementChild?.remove();
    setTimeout(() => t.remove(), UI_CONFIG.toastLifeMs);
  }
}

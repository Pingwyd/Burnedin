import { FRAME_RATE_OPTIONS, type FrameRateCap } from "../config/frameRate";
import type { ReducedMotionPref } from "../config/accessibility";
import { SETTINGS_TEXT } from "../config/pauseUi";
import type { Settings } from "../settings";
import { el } from "./dom";
import { Segmented } from "./segmented";

/** What the screen changes. Each call applies and saves one setting at once. */
export interface SettingsActions {
  setPushMode(auto: boolean): void;
  setFrameRate(cap: FrameRateCap): void;
  setLowEffects(low: boolean): void;
  setMiniMap(visible: boolean): void;
  setShowFps(visible: boolean): void;
  setReducedMotion(pref: ReducedMotionPref): void;
}

/** Where the screen was opened from, so Done / Esc return to the right place. */
export type SettingsOrigin = "menu" | "game";

/** Full-screen settings card with grouped rows. Changes apply immediately; Done or Esc closes. */
export class SettingsScreen {
  readonly root = el("div", "settings hidden");
  private readonly done = el("button", "chunky primary", SETTINGS_TEXT.done);
  private readonly syncs: (() => void)[] = [];
  private origin: SettingsOrigin = "menu";

  constructor(
    private readonly settings: Settings,
    actions: SettingsActions,
    private readonly onClosed: (origin: SettingsOrigin) => void,
  ) {
    const card = el("div", "card");
    const head = el("div", "settingshead");
    head.append(el("h2", "", SETTINGS_TEXT.title), this.done);
    const body = el("div", "settingsbody");
    card.append(head, body);
    this.root.append(card);
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", SETTINGS_TEXT.title);
    this.done.addEventListener("click", () => this.close());

    const t = SETTINGS_TEXT;
    this.group(body, t.controls);
    this.row(body, t.push.label, t.push.help, t.push.options, () => settings.autoPush, actions.setPushMode);

    this.group(body, t.display);
    const rates = FRAME_RATE_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
    this.row(body, t.frameRate.label, t.frameRate.help, rates, () => settings.frameRate, actions.setFrameRate);
    this.row(body, t.effects.label, t.effects.help, t.effects.options, () => settings.lowEffects, actions.setLowEffects);
    this.row(body, t.miniMap.label, t.miniMap.help, t.miniMap.options, () => settings.miniMap, actions.setMiniMap);
    this.row(body, t.showFps.label, t.showFps.help, t.showFps.options, () => settings.showFps, actions.setShowFps);

    this.group(body, t.accessibility);
    this.row(body, t.reducedMotion.label, t.reducedMotion.help, t.reducedMotion.options, () => settings.reducedMotion, actions.setReducedMotion);
  }

  get isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  open(origin: SettingsOrigin): void {
    this.origin = origin;
    for (const sync of this.syncs) sync();
    this.root.classList.remove("hidden");
    this.root.querySelector<HTMLElement>(".settingsbody")!.scrollTop = 0;
    this.done.focus({ preventScroll: true });
  }

  /** Hides the screen and tells the owner where to go next. No-op if already closed. */
  close(): void {
    if (!this.isOpen) return;
    this.root.classList.add("hidden");
    this.onClosed(this.origin);
  }

  private group(body: HTMLElement, title: string): void {
    body.append(el("h3", "", title));
  }

  private row<T>(body: HTMLElement, label: string, help: string, options: readonly { value: T; label: string }[], get: () => T, set: (value: T) => void): void {
    const segmented = new Segmented<T>(label, options, (value) => {
      set(value);
      segmented.set(get());
    });
    const text = el("div", "settingstext");
    text.append(el("div", "settinglabel", label), el("div", "settinghelp", help));
    const row = el("div", "settingsrow");
    row.append(text, segmented.root);
    body.append(row);
    this.syncs.push(() => segmented.set(get()));
  }
}

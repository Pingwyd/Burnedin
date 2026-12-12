import { PAUSE_TEXT } from "../config/pauseUi";
import { el, tap } from "./dom";
import { toggleFullscreen } from "./fullscreen";

export interface ToolbarHooks {
  onPause(): void;
  onSettings(): void;
  onTuning(): void;
  /** The Tuning panel button is a developer tool: shown in dev builds only (the T key still works). */
  showTuning: boolean;
}

/**
 * Top-right icon row, slim on purpose: Settings, Fullscreen and Pause (the corner button, so the thumb finds it).
 * Every target is 48 px or more (style.css). Settings switches live in the settings screen.
 */
export class Toolbar {
  readonly root = el("div", "toolbar");

  constructor(hooks: ToolbarHooks) {
    const buttons: [string, string, string, () => void, boolean][] = [
      ["\u{1F527}", PAUSE_TEXT.tuningButtonLabel, "icon", hooks.onTuning, hooks.showTuning],
      ["⚙", PAUSE_TEXT.settingsButtonLabel, "icon", hooks.onSettings, true],
      ["⛶", PAUSE_TEXT.fullscreenButtonLabel, "icon", () => void toggleFullscreen(), true],
      ["⏸", PAUSE_TEXT.pauseButtonLabel, "icon pausebtn", hooks.onPause, true],
    ];
    for (const [glyph, title, cls, fn, shown] of buttons) {
      if (!shown) continue;
      const b = el("button", cls, glyph);
      b.title = title;
      b.setAttribute("aria-label", title);
      tap(b, fn);
      this.root.append(b);
    }
  }
}

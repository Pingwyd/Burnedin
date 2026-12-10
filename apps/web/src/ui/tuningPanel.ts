import { DEFAULT_PROFILE, PROFILE_KEYS, TUNABLES, type TunableGroup } from "@burnedin/sim";
import { CAMERA_TUNABLES, CAMERA_TUNING_KEYS, DEFAULT_CAMERA_TUNING } from "../camera/cameraTuning";
import { saveSettings, type Settings } from "../settings";
import { el, tap } from "./dom";
import { SliderList } from "./sliderList";
import type { Toasts } from "./toasts";

/** Developer panel (key T): live sliders for the camera and for every handling tunable. */
export class TuningPanel {
  readonly root = el("div", "panel hidden");
  private readonly jsonBox = el("textarea", "json hidden");

  constructor(
    private readonly settings: Settings,
    private readonly toasts: Toasts,
  ) {
    const list = new SliderList(() => saveSettings(settings));

    list.addSection("Camera");
    for (const key of CAMERA_TUNING_KEYS) {
      const m = CAMERA_TUNABLES[key];
      list.addSlider({ ...m, defaultValue: DEFAULT_CAMERA_TUNING[key], get: () => settings.camera[key], set: (v) => (settings.camera[key] = v) });
    }

    const seen = new Set<TunableGroup>();
    for (const key of PROFILE_KEYS) {
      const m = TUNABLES[key];
      if (!seen.has(m.group)) {
        seen.add(m.group);
        list.addSection(m.group);
      }
      list.addSlider({ ...m, defaultValue: DEFAULT_PROFILE[key], get: () => settings.profile[key], set: (v) => (settings.profile[key] = v) });
    }

    const head = el("div", "panelhead");
    const copy = el("button", "primary", "Copy values");
    const defaults = el("button", "", "Defaults");
    const close = el("button", "icon", "✕");
    head.append(el("b", "", "Tuning"), copy, defaults, close);
    tap(copy, () => void this.copyValues());
    tap(defaults, () => list.resetAll());
    tap(close, () => this.root.classList.add("hidden"));

    this.jsonBox.readOnly = true;
    this.root.append(head, list.root, this.jsonBox);
  }

  toggle(): void {
    this.root.classList.toggle("hidden");
  }

  private async copyValues(): Promise<void> {
    const json = JSON.stringify({ profile: this.settings.profile, camera: this.settings.camera }, null, 2);
    this.jsonBox.value = json;
    this.jsonBox.classList.remove("hidden");
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(json);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      // http://<lan-ip> is not a secure context, so the Clipboard API is unavailable there.
      this.jsonBox.focus();
      this.jsonBox.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
    }
    this.toasts.show(ok ? "Values copied" : "Select the text below and copy", ok ? "good" : "info");
  }
}

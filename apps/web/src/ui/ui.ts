import type { SimEvent, SimState, StatProfile } from "@burnedin/sim";
import type { WebGLRenderer } from "three";
import type { FrameRateCap } from "../config/frameRate";
import type { InputState } from "../input";
import { saveSettings, type Settings } from "../settings";
import { ActionButtons } from "./actionButtons";
import { el } from "./dom";
import { showEventFeedback } from "./feedback";
import { FpsMeter } from "./fpsMeter";
import { HelpOverlay } from "./helpOverlay";
import { Hud } from "./hud";
import { createSteerPad } from "./steerPad";
import { Toasts } from "./toasts";
import { Toolbar } from "./toolbar";
import { TuningPanel } from "./tuningPanel";

export interface UIOptions {
  root: HTMLElement;
  settings: Settings;
  input: InputState;
  renderer: WebGLRenderer;
  showFps: boolean;
  onReset(): void;
}

/** The DOM layer over the canvas: HUD, touch controls, toolbar, panels. Composes the small modules. */
export class UI {
  private readonly hud = new Hud();
  private readonly buttons: ActionButtons;
  private readonly toolbar: Toolbar;
  private readonly toasts = new Toasts();
  private readonly panel: TuningPanel;
  private readonly help = new HelpOverlay();
  private readonly fps: FpsMeter | null;

  constructor(private readonly opts: UIOptions) {
    const { settings, input } = opts;
    this.buttons = new ActionButtons(input);
    this.panel = new TuningPanel(settings, this.toasts);
    this.toolbar = new Toolbar({
      onPushMode: (auto) => this.setPushMode(auto),
      onFrameRate: (cap) => this.setFrameRate(cap),
      onReset: opts.onReset,
      onTuning: () => this.panel.toggle(),
      onHelp: () => this.help.toggle(),
    });
    this.fps = opts.showFps ? new FpsMeter(opts.renderer) : null;

    const rotate = el("div", "rotate");
    rotate.append(el("div", "", "Turn your phone sideways"), el("div", "sub", "Burnedin plays in landscape"));

    opts.root.append(this.hud.root, this.hud.warning, this.toolbar.root, createSteerPad(input), this.buttons.root, this.toasts.root, this.panel.root, this.help.root, rotate);
    if (this.fps) opts.root.append(this.fps.root);
    this.refreshPushMode();
    this.toolbar.setFrameRate(settings.frameRate);
  }

  setFrameRate(cap: FrameRateCap): void {
    this.opts.settings.frameRate = cap;
    saveSettings(this.opts.settings);
    this.toolbar.setFrameRate(cap);
  }

  setPushMode(auto: boolean): void {
    this.opts.settings.autoPush = auto;
    saveSettings(this.opts.settings);
    this.refreshPushMode();
  }

  togglePushMode(): void {
    this.setPushMode(!this.opts.settings.autoPush);
  }

  togglePanel(): void {
    this.panel.toggle();
  }

  update(state: SimState, profile: StatProfile, events: readonly SimEvent[], frameSeconds: number): void {
    this.hud.update(state, this.opts.settings.autoPush);
    this.buttons.update(state, profile);
    showEventFeedback(events, this.toasts);
    this.fps?.frame(frameSeconds);
  }

  private refreshPushMode(): void {
    const auto = this.opts.settings.autoPush;
    this.toolbar.setAutoPush(auto);
    this.buttons.setAutoPush(auto);
  }
}

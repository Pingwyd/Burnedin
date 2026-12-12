import type { Sim, SimEvent, Track } from "@burnedin/sim";
import type { WebGLRenderer } from "three";
import type { RaceRecord } from "../race/raceRecord";
import type { FrameRateCap } from "../config/frameRate";
import type { InputState } from "../input";
import { PLAYER_INDEX } from "../config/aiRacers";
import { saveSettings, type Settings } from "../settings";
import { ActionButtons } from "./actionButtons";
import { CountdownOverlay } from "./countdownOverlay";
import { el } from "./dom";
import { EdgeFlash } from "./edgeFlash";
import { showEventFeedback } from "./feedback";
import { FinishScreen } from "./finishScreen";
import { FpsMeter } from "./fpsMeter";
import { HelpOverlay } from "./helpOverlay";
import { Hud } from "./hud";
import { MiniMap, type MiniMapView } from "./miniMap";
import { RaceHud } from "./raceHud";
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
  lapCount: number;
  racerCount: number;
  track: Track;
  record: RaceRecord;
  onReset(): void;
}

/** The DOM layer over the canvas: HUD, touch controls, toolbar, panels. Composes the small modules. */
export class UI {
  private readonly hud = new Hud();
  private readonly raceHud: RaceHud;
  private readonly finish: FinishScreen;
  private readonly countdown = new CountdownOverlay();
  private readonly buttons: ActionButtons;
  private readonly toolbar: Toolbar;
  private readonly toasts = new Toasts();
  private readonly edgeFlash = new EdgeFlash();
  private readonly panel: TuningPanel;
  private readonly help = new HelpOverlay();
  private readonly miniMap: MiniMapView = new MiniMap();
  private readonly fps: FpsMeter | null;

  constructor(private readonly opts: UIOptions) {
    const { settings, input } = opts;
    this.raceHud = new RaceHud(opts.lapCount, opts.record);
    this.finish = new FinishScreen(opts.record, opts.racerCount, opts.onReset);
    this.buttons = new ActionButtons(input);
    this.panel = new TuningPanel(settings, this.toasts);
    this.toolbar = new Toolbar({
      onPushMode: (auto) => this.setPushMode(auto),
      onFrameRate: (cap) => this.setFrameRate(cap),
      onLowEffects: (low) => this.setLowEffects(low),
      onMiniMap: (visible) => this.setMiniMap(visible),
      onReset: opts.onReset,
      onTuning: () => this.panel.toggle(),
      onHelp: () => this.help.toggle(),
    });
    this.fps = opts.showFps ? new FpsMeter(opts.renderer) : null;

    const rotate = el("div", "rotate");
    rotate.append(el("div", "", "Turn your phone sideways"), el("div", "sub", "Burnedin plays in landscape"));

    opts.root.append(this.hud.root, this.raceHud.root, this.hud.warning, this.toolbar.root, createSteerPad(input), this.buttons.root, this.toasts.root, this.countdown.root, this.panel.root, this.help.root, this.finish.root, this.edgeFlash.root, rotate);
    if (this.fps) opts.root.append(this.fps.root);
    // The map sits at the bottom of the HUD column, so it can never overlap the read-outs above it.
    this.hud.root.append(this.miniMap.root);
    this.miniMap.setTrack(opts.track);
    this.miniMap.setVisible(settings.miniMap);
    this.refreshPushMode();
    this.toolbar.setFrameRate(settings.frameRate);
    this.toolbar.setLowEffects(settings.lowEffects);
    this.toolbar.setMiniMap(settings.miniMap);
  }

  /** Quick screen-edge flash for a player bump (reduced-motion stand-in for camera shake). */
  flashEdges(strength: number): void {
    this.edgeFlash.flash(strength);
  }

  setLowEffects(low: boolean): void {
    this.opts.settings.lowEffects = low;
    saveSettings(this.opts.settings);
    this.toolbar.setLowEffects(low);
  }

  setMiniMap(visible: boolean): void {
    this.opts.settings.miniMap = visible;
    saveSettings(this.opts.settings);
    this.miniMap.setVisible(visible);
    this.toolbar.setMiniMap(visible);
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

  /** A new race starts: close the finish screen. */
  resetRace(): void {
    this.finish.hide();
    this.raceHud.reset();
    this.countdown.reset();
  }

  /** `count` is how many entries of `events` are fresh; the rest of the reused buffer is stale. */
  update(sim: Sim, events: readonly SimEvent[], count: number, raceFinished: boolean, frameSeconds: number): void {
    const { player, state } = sim;
    this.hud.update(player);
    this.raceHud.update(player, state.time, sim.positions()[PLAYER_INDEX]!, sim.racerCount);
    this.miniMap.update(sim);
    this.countdown.update(state.phase, state.countdownRemaining, events, count);
    this.buttons.update(player, state.phase, sim.profile);
    showEventFeedback(events, count, this.opts.lapCount, this.toasts);
    if (raceFinished) this.finish.show();
    this.finish.update(sim.order(), state.racers);
    this.fps?.frame(frameSeconds);
  }

  private refreshPushMode(): void {
    const auto = this.opts.settings.autoPush;
    this.toolbar.setAutoPush(auto);
    this.buttons.setAutoPush(auto);
  }
}

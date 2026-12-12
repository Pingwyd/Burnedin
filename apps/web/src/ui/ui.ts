import type { Sim, SimEvent, Track } from "@burnedin/sim";
import type { WebGLRenderer } from "three";
import { currentLap, type RaceRecord } from "../race/raceRecord";
import { PAUSE_TEXT } from "../config/pauseUi";
import type { AudioControl } from "../audio/audioControl";
import { SoundSettings } from "./soundSettings";
import type { FrameRateCap } from "../config/frameRate";
import type { ReducedMotionPref } from "../config/accessibility";
import type { MotionPreference } from "../accessibility/motionPreference";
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
import { PauseMenu } from "./pauseMenu";
import { RaceHud } from "./raceHud";
import { SettingsScreen, type SettingsOrigin } from "./settingsScreen";
import { createSteerPad } from "./steerPad";
import { Toasts } from "./toasts";
import { Toolbar } from "./toolbar";
import { TuningPanel } from "./tuningPanel";

export interface UIOptions {
  root: HTMLElement;
  settings: Settings;
  input: InputState;
  renderer: WebGLRenderer;
  motion: MotionPreference;
  /** Sound layer seam (settings changes call `applySettings`). */
  audio: AudioControl;
  /** Plays the short volume-preview cue. */
  playPreview(): void;
  lapCount: number;
  racerCount: number;
  track: Track;
  record: RaceRecord;
  onReset(): void;
  /** Pause button on the toolbar. */
  onPause(): void;
  /** Resume button on the pause menu. */
  onResume(): void;
  /** Restart race button on the pause menu (the owner resumes and resets). */
  onRestartFromMenu(): void;
  /** Settings button on the toolbar (the owner pauses, then calls `openSettings("game")`). */
  onOpenSettings(): void;
  /** Settings closed: the owner decides whether to go back to the pause menu or resume. */
  onSettingsClosed(origin: SettingsOrigin): void;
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
  private readonly miniMap: MiniMapView;
  private readonly fps: FpsMeter;
  private readonly pauseMenu: PauseMenu;
  private readonly settingsScreen: SettingsScreen;

  constructor(private readonly opts: UIOptions) {
    const { settings, input } = opts;
    this.raceHud = new RaceHud(opts.lapCount, opts.record);
    this.finish = new FinishScreen(opts.record, opts.racerCount, opts.onReset);
    this.buttons = new ActionButtons(input);
    this.panel = new TuningPanel(settings, this.toasts);
    this.miniMap = new MiniMap(() => opts.motion.reduced);
    this.toolbar = new Toolbar({ onPause: opts.onPause, onSettings: opts.onOpenSettings, onTuning: () => this.panel.toggle(), showTuning: import.meta.env.DEV });
    this.pauseMenu = new PauseMenu({
      onResume: opts.onResume,
      onRestart: opts.onRestartFromMenu,
      onSettings: () => this.openSettings("menu"),
      onHelp: () => this.help.show(),
    });
    const sound = new SoundSettings(settings, opts.audio, opts.playPreview);
    this.settingsScreen = new SettingsScreen(
      settings,
      {
        setSoundOn: (on) => sound.setMuted(!on),
        setVolume: (key, value) => sound.setVolume(key, value),
        stepVolume: (key, direction) => sound.step(key, direction),
        setPushMode: (auto) => this.setPushMode(auto),
        setFrameRate: (cap) => this.setFrameRate(cap),
        setLowEffects: (low) => this.setLowEffects(low),
        setMiniMap: (visible) => this.setMiniMap(visible),
        setShowFps: (visible) => this.setShowFps(visible),
        setReducedMotion: (pref) => this.setReducedMotion(pref),
      },
      opts.onSettingsClosed,
    );
    this.fps = new FpsMeter(opts.renderer);

    const rotate = el("div", "rotate");
    rotate.append(el("div", "", "Turn your phone sideways"), el("div", "sub", "Burnedin plays in landscape"));

    opts.root.append(this.hud.root, this.raceHud.root, this.hud.warning, this.toolbar.root, createSteerPad(input), this.buttons.root, this.toasts.root, this.countdown.root, this.panel.root, this.finish.root, this.edgeFlash.root, this.fps.root, this.pauseMenu.root, this.settingsScreen.root, this.help.root, rotate);
    // The map sits at the bottom of the HUD column, so it can never overlap the read-outs above it.
    this.hud.root.append(this.miniMap.root);
    this.miniMap.setTrack(opts.track);
    this.miniMap.setVisible(settings.miniMap);
    this.refreshPushMode();
    this.fps.setVisible(settings.showFps);
  }

  /** The pause menu is up: freeze CSS animations and any edge flash in progress. */
  showPauseMenu(sim: Sim): void {
    this.opts.root.classList.add("paused");
    this.edgeFlash.setPaused(true);
    const lap = currentLap(sim.player, this.opts.lapCount);
    const place = sim.positions()[PLAYER_INDEX]!;
    this.pauseMenu.show(`${PAUSE_TEXT.lap} ${lap}/${this.opts.lapCount} · ${place}/${sim.racerCount}`);
  }

  showResumeCount(remaining: number): void {
    this.pauseMenu.showCount(remaining);
  }

  /** Back to the game: close every pause-time screen. */
  hidePauseUi(): void {
    this.opts.root.classList.remove("paused");
    this.edgeFlash.setPaused(false);
    this.pauseMenu.hide();
    this.settingsScreen.close();
    this.help.hide();
  }

  openSettings(origin: SettingsOrigin): void {
    this.pauseMenu.hide();
    this.settingsScreen.open(origin);
  }

  /** Bring the pause menu back after the settings screen closed. */
  returnToPauseMenu(): void {
    this.pauseMenu.reshow();
  }

  /** Re-sync the settings screen with the saved settings (M key mute). */
  refreshSettings(): void {
    this.settingsScreen.refresh();
  }

  /** Esc: closes the topmost screen (help, then settings). Returns false if there was nothing to close. */
  closeTopOverlay(): boolean {
    if (this.help.isOpen) {
      this.help.hide();
      return true;
    }
    if (this.settingsScreen.isOpen) {
      this.settingsScreen.close();
      return true;
    }
    return false;
  }

  /** Quick screen-edge flash for a player bump (reduced-motion stand-in for camera shake). */
  flashEdges(strength: number): void {
    this.edgeFlash.flash(strength);
  }

  setLowEffects(low: boolean): void {
    this.opts.settings.lowEffects = low;
    saveSettings(this.opts.settings);
  }

  setShowFps(visible: boolean): void {
    this.opts.settings.showFps = visible;
    saveSettings(this.opts.settings);
    this.fps.setVisible(visible);
  }

  setReducedMotion(pref: ReducedMotionPref): void {
    this.opts.settings.reducedMotion = pref;
    saveSettings(this.opts.settings);
    this.opts.motion.set(pref);
  }

  setMiniMap(visible: boolean): void {
    this.opts.settings.miniMap = visible;
    saveSettings(this.opts.settings);
    this.miniMap.setVisible(visible);
  }

  setFrameRate(cap: FrameRateCap): void {
    this.opts.settings.frameRate = cap;
    saveSettings(this.opts.settings);
  }

  setPushMode(auto: boolean): void {
    this.opts.settings.autoPush = auto;
    saveSettings(this.opts.settings);
    this.refreshPushMode();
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
    this.fps.frame(frameSeconds);
  }

  private refreshPushMode(): void {
    const auto = this.opts.settings.autoPush;
    this.buttons.setAutoPush(auto);
  }
}

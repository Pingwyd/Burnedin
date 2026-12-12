import { AI_FIELD, createGreyboxTrack, DEFAULT_PROFILE, RACE_RULES, Sim, type SimEvent } from "@burnedin/sim";
import type { PerspectiveCamera, Scene } from "three";
import { addShake } from "./camera/cameraShake";
import { createChaseCamera, snapChaseCamera, stepChaseCamera, type ChaseCameraOutput, type ChaseTarget } from "./camera/chaseCamera";
import type { CameraTuning } from "./camera/cameraTuning";
import { GameRenderer } from "./engine/gameRenderer";
import { createFrameLoop, type FrameLoop } from "./engine/frameLoop";
import { minFrameMs } from "./config/frameRate";
import { MotionPreference } from "./accessibility/motionPreference";
import { PAUSE_CONFIG } from "./config/pauseUi";
import { NO_AUDIO_CONTROL, type AudioControl } from "./audio/audioControl";
import { SOUND_UI } from "./config/soundSettingsUi";
import { withPauseAudio } from "./pause/pauseAudio";
import { PauseController } from "./pause/pauseController";
import { createCamera, createScene } from "./engine/createScene";
import { InputState } from "./input";
import { routeSoundEvents, updateLoopCues } from "./audio/audioRouting";
import { NO_SOUND, type SoundCue } from "./audio/soundCues";
import { ContactFeedback } from "./feedback/contactFeedback";
import { routeFeedbackEvents } from "./feedback/contactRouting";
import { createPlaceholderSprite } from "./racer/characterSprite";
import { AI_RACER_LOOKS, AI_ROSTER, PLAYER_INDEX } from "./config/aiRacers";
import { freshSeed } from "./race/raceSeed";
import { RaceRecord } from "./race/raceRecord";
import { NameTag } from "./racer/nameTag";
import { createPose, interpolatePose, type Pose } from "./racer/pose";
import { RacerView } from "./racer/racerView";
import { loadSettings } from "./settings";
import { UI } from "./ui/ui";
import { createTrackWorld } from "./world/trackWorld";

/** A frame longer than this (s) is a stall (tab switch); it is shortened so nothing lurches. */
const MAX_FRAME_SECONDS = 0.1;

/** Glue: input -> sim.advance -> interpolated pose -> chase camera -> draw -> HUD. Holds no rules. */
export class Game {
  readonly settings = loadSettings();
  readonly lapCount = RACE_RULES.lapCount;
  /** The player plus the AI field (decisions #28). Replaced on every new race so the AI gets a fresh seed. */
  sim: Sim;
  private readonly racerCount = 1 + AI_FIELD.length;
  private readonly track = createGreyboxTrack();
  private readonly record = new RaceRecord();
  /** Reused every frame: the sim copies this frame's events in; `eventCount` says how many are fresh. */
  private readonly events: SimEvent[] = [];
  readonly input = new InputState();
  readonly scene: Scene = createScene();
  readonly camera: PerspectiveCamera = createCamera(this.settings.camera.fov);
  private readonly gameRenderer: GameRenderer;
  /** One view and one reused pose per Racer; index 0 is the player. */
  private readonly views: RacerView[] = createRacerViews();
  private readonly ui: UI;

  private readonly poses: Pose[] = this.views.map(() => createPose());
  private readonly chase = createChaseCamera();
  private readonly chaseOut: ChaseCameraOutput = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 0, yaw: 0 };
  private readonly target: ChaseTarget = { x: 0, z: 0, heading: 0, speed: 0, boosting: false };
  /** Camera tuning with the Boost effects removed, used when the player prefers reduced motion. */
  private readonly calmTuning: CameraTuning = { ...this.settings.camera };
  /** The one place that decides whether motion is reduced (setting, else the device). */
  private readonly motion = new MotionPreference(this.settings.reducedMotion);
  private loop: FrameLoop | null = null;
  private readonly pauseControl: PauseController;
  private appliedFov = 0;
  /** Sound hooks; the Audio lane replaces this with a real implementation. */
  sound: SoundCue = NO_SOUND;
  /** Pause and settings use this seam; main.ts assigns the real one. */
  audio: AudioControl = NO_AUDIO_CONTROL;
  /** Stable forwarder, so the UI built in the constructor follows a later `audio` assignment. */
  private readonly audioForwarder: AudioControl = {
    suspend: () => this.audio.suspend(),
    resume: () => this.audio.resume(),
    applySettings: () => this.audio.applySettings(),
  };
  private readonly contactFeedback = new ContactFeedback(
    this.poses,
    { lowEffects: () => this.settings.lowEffects, reducedMotion: () => this.motion.reduced },
    { shake: (strength) => addShake(this.chase.shake, strength), flashEdges: (strength) => this.ui.flashEdges(strength) },
  );

  constructor(gameRoot: HTMLElement, uiRoot: HTMLElement) {
    this.sim = this.createSim();
    this.gameRenderer = new GameRenderer(gameRoot, this.camera);
    this.scene.add(createTrackWorld(this.track), ...this.views.map((v) => v.object), this.contactFeedback.puffs.object);
    this.ui = new UI({
      root: uiRoot,
      settings: this.settings,
      input: this.input,
      renderer: this.gameRenderer.renderer,
      motion: this.motion,
      audio: this.audioForwarder,
      playPreview: () => this.sound[SOUND_UI.previewCue](),
      lapCount: this.lapCount,
      racerCount: this.racerCount,
      track: this.track,
      record: this.record,
      onReset: () => this.reset(),
      onPause: () => void this.pauseControl.pause(),
      onResume: () => this.pauseControl.resume(),
      onRestartFromMenu: () => {
        this.reset();
        this.pauseControl.resumeNow();
      },
      onOpenSettings: () => this.openSettingsFromGame(),
      onSettingsClosed: (origin) => this.settingsClosed(origin),
    });
    this.pauseControl = new PauseController(
      withPauseAudio(
        {
        // The finish screen has its own Race again button; pausing there would only get in the way.
        canPause: () => this.sim.state.racers[PLAYER_INDEX]!.race.finishTime === null,
        onPause: () => {
          this.input.releaseAll();
          this.input.gameKeysEnabled = false;
          this.loop?.stop();
          this.ui.showPauseMenu(this.sim);
        },
        onResumeCount: (remaining) => this.ui.showResumeCount(remaining),
        onResume: () => {
          this.input.gameKeysEnabled = true;
          this.ui.hidePauseUi();
          this.loop?.start();
        },
        },
        this.audioForwarder,
      ),
      PAUSE_CONFIG,
    );
    this.input.onCommand = (cmd) => {
      if (cmd === "togglePause") {
        if (!this.ui.closeTopOverlay()) this.pauseControl.toggle();
      } else if (cmd === "reset") this.reset();
      else this.ui.togglePanel();
    };
    // Phone call, app switch, tab change: pause so the race is not lost while away.
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.pauseControl.pause();
    });
    window.addEventListener("blur", () => void this.pauseControl.pause());
    // A resize clears the canvas; while paused nothing redraws, so draw once.
    window.addEventListener("resize", () => {
      if (this.pauseControl.paused) this.gameRenderer.render(this.scene);
    });
    this.reset();
  }

  /** Starts the real-time loop. Pausing stops it (no drawing, no stepping); resuming restarts it with a fresh clock. */
  start(): void {
    this.loop = createFrameLoop(
      (dt) => this.frame(Math.min(dt, MAX_FRAME_SECONDS)),
      () => minFrameMs(this.settings.frameRate),
    );
    this.loop.start();
  }

  /** The M key changed a setting outside the settings screen. */
  refreshSettingsScreen(): void {
    this.ui.refreshSettings();
  }

  get paused(): boolean {
    return this.pauseControl.paused;
  }

  /** Toolbar settings button: pause (if allowed), then show the settings screen. */
  private openSettingsFromGame(): void {
    this.pauseControl.pause();
    // Paused: Done / Esc go back to the pause menu. Not pausable (finish screen): it just closes.
    this.ui.openSettings(this.pauseControl.paused ? "menu" : "game");
  }

  private settingsClosed(origin: "menu" | "game"): void {
    if (origin === "menu") this.ui.returnToPauseMenu();
    else this.pauseControl.resume();
  }

  private createSim(): Sim {
    const profiles = [this.settings.profile, ...AI_FIELD.map(() => ({ ...DEFAULT_PROFILE }))];
    return new Sim({ track: this.track, profiles, ai: [null, ...AI_FIELD], seed: freshSeed(), lapCount: this.lapCount });
  }

  reset(): void {
    this.sim = this.createSim();
    this.sound.stopLoops();
    this.record.reset();
    this.ui.resetRace();
    this.interpolateAll();
    this.fillTarget();
    snapChaseCamera(this.chase, this.target);
  }

  /** One frame. In the browser the loop calls it; tests and screenshots can call it by hand. */
  frame(frameSeconds: number): void {
    // Paused: nothing steps and no time passes. The loop is stopped too; this guards hand-stepped frames.
    if (this.pauseControl.paused) return;
    const { sim, chaseOut } = this;
    // The player's finish does not end the race: AI Racers keep going until all are home.
    if (!this.allFinished()) sim.advance(frameSeconds, this.input.read(this.settings.autoPush));
    const eventCount = sim.drainEventsInto(this.events);
    const raceFinished = this.record.apply(this.events, eventCount);

    this.interpolateAll();
    this.routeFeedback(this.events, eventCount);
    routeSoundEvents(this.events, eventCount, this.sound);
    updateLoopCues(sim.player.racer, sim.player.tyre.speed, this.sound);
    this.fillTarget();
    stepChaseCamera(this.chase, this.target, frameSeconds, this.activeTuning(), chaseOut);
    this.camera.position.set(chaseOut.x, chaseOut.y, chaseOut.z);
    this.camera.lookAt(chaseOut.lookX, chaseOut.lookY, chaseOut.lookZ);
    if (chaseOut.fov !== this.appliedFov) {
      this.appliedFov = chaseOut.fov;
      this.camera.fov = chaseOut.fov;
      this.camera.updateProjectionMatrix();
    }

    const { racers, time } = sim.state;
    for (let i = 0; i < this.views.length; i++) this.views[i]!.update(this.poses[i]!, racers[i]!, time, frameSeconds, chaseOut.x, chaseOut.z);
    this.contactFeedback.puffs.update(frameSeconds, this.pixelsPerUnit());
    this.gameRenderer.render(this.scene);
    this.ui.update(sim, this.events, eventCount, raceFinished, frameSeconds);
  }

  /** Sends events to puffs, shake and sound cues. Public so the dev hook can fire fake contacts. */
  routeFeedback(events: readonly SimEvent[], count: number): void {
    routeFeedbackEvents(events, count, this.contactFeedback, this.sound);
  }

  /** Pixels per world unit at distance 1 from the camera, for point sprites. */
  private pixelsPerUnit(): number {
    const halfFov = (this.camera.fov * Math.PI) / 360;
    return this.gameRenderer.renderer.domElement.height / (2 * Math.tan(halfFov));
  }

  private interpolateAll(): void {
    for (let i = 0; i < this.poses.length; i++) interpolatePose(this.sim, i, this.poses[i]!);
  }

  private allFinished(): boolean {
    for (const racer of this.sim.state.racers) if (racer.race.finishTime === null) return false;
    return true;
  }

  private fillTarget(): void {
    const { target, sim } = this;
    const pose = this.poses[PLAYER_INDEX]!;
    // Follow the middle of the kid and the Tyre, along the Tyre's heading.
    target.x = (pose.kidX + pose.tyreX) / 2;
    target.z = (pose.kidZ + pose.tyreZ) / 2;
    target.heading = pose.tyreHeading;
    target.speed = sim.player.tyre.speed;
    target.boosting = sim.player.racer === "Boost";
  }

  private activeTuning(): CameraTuning {
    if (!this.motion.reduced) return this.settings.camera;
    Object.assign(this.calmTuning, this.settings.camera);
    this.calmTuning.boostFov = 0;
    this.calmTuning.boostPullBack = 0;
    return this.calmTuning;
  }
}

/** The player's view (default colours, no tag), then one recoloured view with a name tag per AI Racer. */
function createRacerViews(): RacerView[] {
  const views = [new RacerView(createPlaceholderSprite())];
  for (const name of AI_ROSTER) {
    const { shirtColor, tyreColor } = AI_RACER_LOOKS[name];
    views.push(new RacerView(createPlaceholderSprite(shirtColor), tyreColor, new NameTag(name, shirtColor)));
  }
  return views;
}

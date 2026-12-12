import { AI_FIELD, createGreyboxTrack, DEFAULT_PROFILE, RACE_RULES, Sim, type SimEvent } from "@burnedin/sim";
import type { PerspectiveCamera, Scene } from "three";
import { addShake } from "./camera/cameraShake";
import { createChaseCamera, snapChaseCamera, stepChaseCamera, type ChaseCameraOutput, type ChaseTarget } from "./camera/chaseCamera";
import type { CameraTuning } from "./camera/cameraTuning";
import { GameRenderer } from "./engine/gameRenderer";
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
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private appliedFov = 0;
  /** Sound hooks; the Audio lane replaces this with a real implementation. */
  sound: SoundCue = NO_SOUND;
  private readonly contactFeedback = new ContactFeedback(
    this.poses,
    { lowEffects: () => this.settings.lowEffects, reducedMotion: () => this.reducedMotion.matches },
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
      showFps: import.meta.env.DEV,
      lapCount: this.lapCount,
      racerCount: this.racerCount,
      track: this.track,
      record: this.record,
      onReset: () => this.reset(),
    });
    this.input.onCommand = (cmd) => {
      if (cmd === "pushMode") this.ui.togglePushMode();
      else if (cmd === "reset") this.reset();
      else this.ui.togglePanel();
    };
    this.reset();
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
    if (!this.reducedMotion.matches) return this.settings.camera;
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

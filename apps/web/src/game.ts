import { createGreyboxTrack, RACE_RULES, Sim, type SimEvent } from "@burnedin/sim";
import type { PerspectiveCamera, Scene } from "three";
import { createChaseCamera, snapChaseCamera, stepChaseCamera, type ChaseCameraOutput, type ChaseTarget } from "./camera/chaseCamera";
import type { CameraTuning } from "./camera/cameraTuning";
import { GameRenderer } from "./engine/gameRenderer";
import { createCamera, createScene } from "./engine/createScene";
import { InputState } from "./input";
import { createPlaceholderSprite } from "./racer/characterSprite";
import { MissedGateDetector } from "./race/missedGate";
import { RaceRecord } from "./race/raceRecord";
import { createPose, interpolatePose } from "./racer/pose";
import { RacerView } from "./racer/racerView";
import { loadSettings } from "./settings";
import { UI } from "./ui/ui";
import { createTrackWorld } from "./world/trackWorld";

/** Glue: input -> sim.advance -> interpolated pose -> chase camera -> draw -> HUD. Holds no rules. */
export class Game {
  readonly settings = loadSettings();
  readonly lapCount = RACE_RULES.lapCount;
  readonly sim = new Sim({ track: createGreyboxTrack(), profile: this.settings.profile, lapCount: this.lapCount });
  private readonly record = new RaceRecord();
  private readonly missedGate = new MissedGateDetector(this.sim.track, RACE_RULES.maxProgressStep);
  /** Reused every frame: the sim copies this frame's events in; `eventCount` says how many are fresh. */
  private readonly events: SimEvent[] = [];
  readonly input = new InputState();
  readonly scene: Scene = createScene();
  readonly camera: PerspectiveCamera = createCamera(this.settings.camera.fov);
  private readonly gameRenderer: GameRenderer;
  private readonly racer = new RacerView(createPlaceholderSprite());
  private readonly ui: UI;

  private readonly pose = createPose();
  private readonly chase = createChaseCamera();
  private readonly chaseOut: ChaseCameraOutput = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 0, yaw: 0 };
  private readonly target: ChaseTarget = { x: 0, z: 0, heading: 0, speed: 0, boosting: false };
  /** Camera tuning with the Boost effects removed, used when the player prefers reduced motion. */
  private readonly calmTuning: CameraTuning = { ...this.settings.camera };
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private appliedFov = 0;

  constructor(gameRoot: HTMLElement, uiRoot: HTMLElement) {
    this.gameRenderer = new GameRenderer(gameRoot, this.camera);
    this.scene.add(createTrackWorld(this.sim.track), this.racer.object);
    this.ui = new UI({
      root: uiRoot,
      settings: this.settings,
      input: this.input,
      renderer: this.gameRenderer.renderer,
      showFps: import.meta.env.DEV,
      lapCount: this.lapCount,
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

  reset(): void {
    this.sim.reset();
    this.record.reset();
    this.missedGate.reset();
    this.ui.resetRace();
    interpolatePose(this.sim, this.pose);
    this.fillTarget();
    snapChaseCamera(this.chase, this.target);
  }

  /** One frame. In the browser the loop calls it; tests and screenshots can call it by hand. */
  frame(frameSeconds: number): void {
    const { sim, pose, chaseOut } = this;
    // The gate the Racer owed at the start of this frame: a gate passed during it is not a missed one.
    const expectedGate = sim.state.race.nextCheckpoint;
    sim.advance(frameSeconds, this.input.read(this.settings.autoPush));
    const eventCount = sim.drainEventsInto(this.events);
    const raceFinished = this.record.apply(this.events, eventCount);
    if (this.missedGate.update(sim.state.progress.s, expectedGate) && sim.state.racer !== "Finished") this.ui.warnMissedGate();

    interpolatePose(sim, pose);
    this.fillTarget();
    stepChaseCamera(this.chase, this.target, frameSeconds, this.activeTuning(), chaseOut);
    this.camera.position.set(chaseOut.x, chaseOut.y, chaseOut.z);
    this.camera.lookAt(chaseOut.lookX, chaseOut.lookY, chaseOut.lookZ);
    if (chaseOut.fov !== this.appliedFov) {
      this.appliedFov = chaseOut.fov;
      this.camera.fov = chaseOut.fov;
      this.camera.updateProjectionMatrix();
    }

    this.racer.update(pose, sim.state, frameSeconds, chaseOut.x, chaseOut.z);
    this.gameRenderer.render(this.scene);
    this.ui.update(sim.state, sim.profile, this.events, eventCount, raceFinished, frameSeconds);
  }

  private fillTarget(): void {
    const { pose, target, sim } = this;
    // Follow the middle of the kid and the Tyre, along the Tyre's heading.
    target.x = (pose.kidX + pose.tyreX) / 2;
    target.z = (pose.kidZ + pose.tyreZ) / 2;
    target.heading = pose.tyreHeading;
    target.speed = sim.state.tyre.speed;
    target.boosting = sim.state.racer === "Boost";
  }

  private activeTuning(): CameraTuning {
    if (!this.reducedMotion.matches) return this.settings.camera;
    Object.assign(this.calmTuning, this.settings.camera);
    this.calmTuning.boostFov = 0;
    this.calmTuning.boostPullBack = 0;
    return this.calmTuning;
  }
}

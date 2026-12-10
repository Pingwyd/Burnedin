import { createGreyboxTrack, Sim } from "@burnedin/sim";
import type Phaser from "phaser";
import { InputState } from "./input";
import { drawWorld, interpolatedPose } from "./render";
import { loadSettings } from "./settings";
import { UI } from "./ui";
import { View } from "./view";

/** Glue between the pure sim, input, camera, drawing and HUD. Phaser only provides the loop and canvas. */
export class Game {
  readonly settings = loadSettings();
  readonly sim = new Sim({ track: createGreyboxTrack(), profile: this.settings.profile });
  readonly input = new InputState();
  readonly view = new View();
  readonly ui: UI;

  constructor(uiRoot: HTMLElement) {
    this.view.setMode(this.settings.camera);
    this.ui = new UI(uiRoot, {
      settings: this.settings,
      input: this.input,
      onCamera: (mode) => this.view.setMode(mode),
      onPushMode: () => {},
      onReset: () => this.reset(),
    });
    this.input.onCommand = (cmd) => {
      if (cmd === "camera") this.ui.toggleCamera();
      else if (cmd === "pushMode") this.ui.togglePushMode();
      else if (cmd === "reset") this.reset();
      else this.ui.togglePanel();
    };
  }

  reset(): void {
    this.sim.reset();
    this.view.snap();
  }

  resize(w: number, h: number): void {
    this.view.resize(w, h);
  }

  frame(dtSeconds: number, g: Phaser.GameObjects.Graphics): void {
    const { sim, view } = this;
    sim.advance(dtSeconds, this.input.read(this.settings.autoPush));
    const events = sim.drainEvents();

    const pose = interpolatedPose(sim);
    const t = sim.state.tyre;
    view.update(
      Math.min(dtSeconds, 0.1),
      (pose.kidX + pose.tyreX) / 2,
      (pose.kidY + pose.tyreY) / 2,
      pose.tyreHeading,
      sim.state.racer === "Boost",
    );
    drawWorld(g, view, sim, pose, sim.profile);
    this.ui.update(sim.state, sim.profile, events);
    void t;
  }
}

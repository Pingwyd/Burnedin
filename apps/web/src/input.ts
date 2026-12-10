import type { SimInput } from "@burnedin/sim";

/**
 * Collects keyboard and touch into one SimInput per frame. Presses are latched so
 * a tap shorter than a frame still registers.
 */
export class InputState {
  private keys = new Set<string>();
  /** Touch steer pad, -1..1. */
  touchSteer = 0;
  touchPush = false;
  touchBoost = false;
  touchCorrect = false;
  private pushLatch = false;
  private correctLatch = false;
  private steerLatch = 0;
  /** Called for one-shot keyboard commands (camera, push mode, reset, panel...). */
  onCommand: (cmd: "camera" | "pushMode" | "reset" | "panel") => void = () => {};

  constructor() {
    window.addEventListener("keydown", (e) => this.keyDown(e));
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.releaseAll());
    document.addEventListener("visibilitychange", () => this.releaseAll());
  }

  private keyDown(e: KeyboardEvent): void {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && (t as HTMLInputElement).type !== "range"))) return;
    if (e.repeat) {
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      return;
    }
    this.keys.add(e.code);
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.code === "KeyD" || e.code === "ArrowRight") this.steerLatch = 1;
    if (e.code === "KeyA" || e.code === "ArrowLeft") this.steerLatch = -1;
    switch (e.code) {
      case "Space":
        this.pushLatch = true;
        break;
      case "ShiftLeft":
      case "ShiftRight":
      case "ArrowDown":
      case "KeyS":
        this.correctLatch = true;
        break;
      case "KeyC":
        this.onCommand("camera");
        break;
      case "KeyP":
        this.onCommand("pushMode");
        break;
      case "KeyR":
        this.onCommand("reset");
        break;
      case "KeyT":
        this.onCommand("panel");
        break;
    }
  }

  pressPush(): void {
    this.pushLatch = true;
  }
  pressCorrect(): void {
    this.correctLatch = true;
  }

  private releaseAll(): void {
    this.keys.clear();
    this.touchSteer = 0;
    this.touchPush = false;
    this.touchBoost = false;
    this.touchCorrect = false;
  }

  /** Build this frame's input and consume latched presses. */
  read(autoPush: boolean): SimInput {
    const k = this.keys;
    const keySteer = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    const steer = this.touchSteer !== 0 ? this.touchSteer : keySteer !== 0 ? keySteer : this.steerLatch;
    const input: SimInput = {
      steer,
      push: k.has("Space") || this.touchPush || this.pushLatch,
      boost: k.has("KeyW") || k.has("ArrowUp") || k.has("KeyB") || this.touchBoost,
      correct: k.has("ShiftLeft") || k.has("ShiftRight") || k.has("ArrowDown") || k.has("KeyS") || this.touchCorrect || this.correctLatch,
      autoPush,
    };
    this.pushLatch = false;
    this.correctLatch = false;
    this.steerLatch = 0;
    return input;
  }
}

const GAME_KEYS = new Set(["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "ShiftLeft", "ShiftRight"]);

import type { SimInput } from "@burnedin/sim";
import { actionFor, isHeld, PREVENT_DEFAULT_KEYS } from "./config/keyBindings";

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
  /** Called for one-shot keyboard commands (pause, reset, panel). */
  onCommand: (cmd: "togglePause" | "reset" | "panel") => void = () => {};
  /** False while paused: only the pause key works, and other keys keep their normal browser behaviour (Space/Enter press buttons). */
  gameKeysEnabled = true;

  constructor() {
    window.addEventListener("keydown", (e) => this.keyDown(e));
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.releaseAll());
    document.addEventListener("visibilitychange", () => this.releaseAll());
  }

  private keyDown(e: KeyboardEvent): void {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && (t as HTMLInputElement).type !== "range"))) return;
    if (!this.gameKeysEnabled) {
      if (!e.repeat && actionFor(e.code) === "togglePause") this.onCommand("togglePause");
      return;
    }
    if (e.repeat) {
      if (PREVENT_DEFAULT_KEYS.has(e.code)) e.preventDefault();
      return;
    }
    this.keys.add(e.code);
    if (PREVENT_DEFAULT_KEYS.has(e.code)) e.preventDefault();
    switch (actionFor(e.code)) {
      case "steerRight":
        this.steerLatch = 1;
        break;
      case "steerLeft":
        this.steerLatch = -1;
        break;
      case "push":
        this.pushLatch = true;
        break;
      case "correct":
        this.correctLatch = true;
        break;
      case "togglePause":
      case "reset":
      case "panel":
        this.onCommand(actionFor(e.code) as "togglePause" | "reset" | "panel");
        break;
    }
  }

  pressPush(): void {
    this.pushLatch = true;
  }
  pressCorrect(): void {
    this.correctLatch = true;
  }

  /** Drop every held key, touch and latched press (pause, blur, tab hidden), so nothing is stuck on at resume. */
  releaseAll(): void {
    this.keys.clear();
    this.touchSteer = 0;
    this.touchPush = false;
    this.touchBoost = false;
    this.touchCorrect = false;
    this.pushLatch = false;
    this.correctLatch = false;
    this.steerLatch = 0;
  }

  /** Build this frame's input and consume latched presses. */
  read(autoPush: boolean): SimInput {
    const k = this.keys;
    const keySteer = (isHeld(k, "steerRight") ? 1 : 0) - (isHeld(k, "steerLeft") ? 1 : 0);
    const steer = this.touchSteer !== 0 ? this.touchSteer : keySteer !== 0 ? keySteer : this.steerLatch;
    const input: SimInput = {
      steer,
      // Keyboard Push is manual-mode only; held or tapped W / Up in auto mode does nothing.
      push: (!autoPush && (isHeld(k, "push") || this.pushLatch)) || this.touchPush,
      boost: isHeld(k, "boost") || this.touchBoost,
      correct: isHeld(k, "correct") || this.touchCorrect || this.correctLatch,
      autoPush,
    };
    this.pushLatch = false;
    this.correctLatch = false;
    this.steerLatch = 0;
    return input;
  }
}

/**
 * Every keyboard binding in one table (KeyboardEvent.code values). To rebind, edit only this file.
 * Boost is hold-to-use and spends the meter, so keep it off keys players hold to "go faster".
 * See docs/tuning.md section 7.
 */
export const KEY_BINDINGS = {
  steerLeft: ["KeyA", "ArrowLeft"],
  steerRight: ["KeyD", "ArrowRight"],
  /** Manual Push (tap). Does nothing in auto Push mode. */
  push: ["KeyW", "ArrowUp"],
  /** Hold to Boost. Deliberately not on the keys players hold to "go faster". */
  boost: ["Space"],
  correct: ["ShiftLeft", "ShiftRight", "ArrowDown", "KeyS"],
  /** One-shot commands. */
  /** One "toggle pause" action (a gamepad Start button can map to it later). Esc: pause, resume, or back out of help / settings. */
  togglePause: ["Escape", "KeyP"],
  reset: ["KeyR"],
  panel: ["KeyT"],
  /** Dev shortcut: mute or unmute all sound (handled in audio/audioSetup.ts, saved with the settings). */
  mute: ["KeyM"],
} as const;

export type KeyAction = keyof typeof KEY_BINDINGS;

/** True if any key bound to `action` is currently held. */
export function isHeld(keys: ReadonlySet<string>, action: KeyAction): boolean {
  for (const code of KEY_BINDINGS[action]) if (keys.has(code)) return true;
  return false;
}

/** The action a key is bound to, or undefined. */
export function actionFor(code: string): KeyAction | undefined {
  for (const action of Object.keys(KEY_BINDINGS) as KeyAction[]) {
    if ((KEY_BINDINGS[action] as readonly string[]).includes(code)) return action;
  }
  return undefined;
}

/** Keys whose default browser action (scroll, focus change) must be blocked during play. */
export const PREVENT_DEFAULT_KEYS: ReadonlySet<string> = new Set(["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "ShiftLeft", "ShiftRight"]);

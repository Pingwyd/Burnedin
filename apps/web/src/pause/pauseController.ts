/** Pause state machine. Knows nothing about the DOM, the sim or rendering: the hooks do the work. */
export interface PauseConfig {
  /** 0 resumes straight away; N shows an N-to-1 count first. */
  resumeCountSteps: number;
  resumeStepMs: number;
}

export interface PauseHooks {
  /** False on the finish screen (the race is over for the player). */
  canPause(): boolean;
  /** Stop the frame loop, clear held inputs, show the pause menu. */
  onPause(): void;
  /** One step of the resume count: `remaining` counts down to 1. */
  onResumeCount(remaining: number): void;
  /** Restart the frame loop (with a fresh clock) and hide the pause UI. */
  onResume(): void;
}

type State = "running" | "paused" | "resuming";

export class PauseController {
  private state: State = "running";
  private timer = 0;

  constructor(
    private readonly hooks: PauseHooks,
    private readonly config: PauseConfig,
  ) {}

  /** True while the sim must not step, including during the resume count. */
  get paused(): boolean {
    return this.state !== "running";
  }

  /** Returns true if the game is now paused because of this call. */
  pause(): boolean {
    if (this.state === "paused") return false;
    if (this.state === "running" && !this.hooks.canPause()) return false;
    globalThis.clearTimeout(this.timer);
    this.state = "paused";
    this.hooks.onPause();
    return true;
  }

  resume(): void {
    if (this.state !== "paused") return;
    if (this.config.resumeCountSteps <= 0) {
      this.finishResume();
      return;
    }
    this.state = "resuming";
    this.countStep(this.config.resumeCountSteps);
  }

  /** Resume with no count (for Restart: the race has its own 3-2-1). */
  resumeNow(): void {
    if (this.state === "running") return;
    globalThis.clearTimeout(this.timer);
    this.finishResume();
  }

  toggle(): void {
    if (this.state === "running") this.pause();
    else this.resume();
  }

  private countStep(remaining: number): void {
    this.hooks.onResumeCount(remaining);
    this.timer = globalThis.setTimeout(() => {
      if (remaining > 1) this.countStep(remaining - 1);
      else this.finishResume();
    }, this.config.resumeStepMs);
  }

  private finishResume(): void {
    this.state = "running";
    this.hooks.onResume();
  }
}

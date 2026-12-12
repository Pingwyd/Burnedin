import { PAUSE_TEXT } from "../config/pauseUi";
import { el } from "./dom";

export interface PauseMenuHooks {
  onResume(): void;
  onRestart(): void;
  onSettings(): void;
  onHelp(): void;
}

/** Centred card over a dimmed backdrop: Resume (primary), Restart race, Settings, Help. Also shows the optional resume count. */
export class PauseMenu {
  readonly root = el("div", "pausemenu hidden");
  private readonly card = el("div", "card");
  private readonly count = el("div", "resumecount hidden");
  private readonly resume = el("button", "primary resume", PAUSE_TEXT.resume);

  constructor(hooks: PauseMenuHooks) {
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", PAUSE_TEXT.title);
    const restart = el("button", "", PAUSE_TEXT.restart);
    const settings = el("button", "", PAUSE_TEXT.settings);
    const help = el("button", "", PAUSE_TEXT.help);
    const secondary = el("div", "pausesecondary");
    secondary.append(restart, settings, help);
    this.card.append(el("h2", "", PAUSE_TEXT.title), this.resume, secondary);
    this.root.append(this.card, this.count);
    this.resume.addEventListener("click", hooks.onResume);
    restart.addEventListener("click", hooks.onRestart);
    settings.addEventListener("click", hooks.onSettings);
    help.addEventListener("click", hooks.onHelp);
  }

  get isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  show(): void {
    this.count.classList.add("hidden");
    this.card.classList.remove("hidden");
    this.root.classList.remove("hidden");
    this.resume.focus({ preventScroll: true });
  }

  /** The resume count: hides the card and shows the number. */
  showCount(remaining: number): void {
    this.card.classList.add("hidden");
    this.count.textContent = String(remaining);
    this.count.setAttribute("aria-label", `${PAUSE_TEXT.resumeCountLabel} ${remaining}`);
    this.count.classList.remove("hidden");
    this.root.classList.remove("hidden");
  }

  hide(): void {
    this.root.classList.add("hidden");
  }
}

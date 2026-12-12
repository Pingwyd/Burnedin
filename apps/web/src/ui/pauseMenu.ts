import { PAUSE_CONFIG, PAUSE_TEXT } from "../config/pauseUi";
import { el } from "./dom";

export interface PauseMenuHooks {
  onResume(): void;
  onRestart(): void;
  onSettings(): void;
  onHelp(): void;
}

/**
 * Right-side panel over the frozen, lightly dimmed race: PAUSED label, RESUME, SETTINGS, HELP, a gap, then RESTART RACE
 * (which needs a second tap). A banner top-left shows the Track and race status. The backdrop swallows taps (no-op).
 * Also shows the optional resume count.
 */
export class PauseMenu {
  readonly root = el("div", "pausemenu hidden");
  private readonly panel = el("div", "pausepanel");
  private readonly banner = el("div", "pausebanner");
  private readonly status = el("div", "pausestatus");
  private readonly count = el("div", "resumecount hidden");
  private readonly resume = el("button", "chunky primary resume", PAUSE_TEXT.resume);
  private readonly restart = el("button", "chunky restart", PAUSE_TEXT.restart);
  private restartTimer = 0;
  private restartArmed = false;

  constructor(private readonly hooks: PauseMenuHooks) {
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", PAUSE_TEXT.title);
    const settings = el("button", "chunky", PAUSE_TEXT.settings);
    const help = el("button", "chunky", PAUSE_TEXT.help);
    this.banner.append(el("div", "pausetrack", PAUSE_TEXT.trackName), this.status);
    this.panel.append(el("div", "pausetitle", PAUSE_TEXT.title), this.resume, settings, help, el("div", "pausegap"), this.restart);
    this.root.append(this.banner, this.panel, this.count);
    this.resume.addEventListener("click", hooks.onResume);
    settings.addEventListener("click", hooks.onSettings);
    help.addEventListener("click", hooks.onHelp);
    this.restart.addEventListener("click", () => this.restartClicked());
  }

  get isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  /** `statusText` is the banner's second line, for example "LAP 1/2 · 3/4". */
  show(statusText: string): void {
    this.status.textContent = statusText;
    this.disarmRestart();
    this.count.classList.add("hidden");
    this.banner.classList.remove("hidden");
    this.panel.classList.remove("hidden");
    this.root.classList.remove("hidden");
    this.resume.focus({ preventScroll: true });
  }

  /** Back from the settings screen: same menu, nothing recomputed. */
  reshow(): void {
    this.disarmRestart();
    this.root.classList.remove("hidden");
    this.resume.focus({ preventScroll: true });
  }

  /** The resume count: hides the panel and shows the number. */
  showCount(remaining: number): void {
    this.panel.classList.add("hidden");
    this.banner.classList.add("hidden");
    this.count.textContent = String(remaining);
    this.count.setAttribute("aria-label", `${PAUSE_TEXT.resumeCountLabel} ${remaining}`);
    this.count.classList.remove("hidden");
    this.root.classList.remove("hidden");
  }

  hide(): void {
    this.disarmRestart();
    this.root.classList.add("hidden");
  }

  private restartClicked(): void {
    if (this.restartArmed) {
      this.disarmRestart();
      this.hooks.onRestart();
      return;
    }
    this.restartArmed = true;
    this.restart.textContent = PAUSE_TEXT.restartConfirm;
    this.restart.classList.add("armed");
    this.restartTimer = window.setTimeout(() => this.disarmRestart(), PAUSE_CONFIG.restartConfirmMs);
  }

  private disarmRestart(): void {
    window.clearTimeout(this.restartTimer);
    this.restartArmed = false;
    this.restart.textContent = PAUSE_TEXT.restart;
    this.restart.classList.remove("armed");
  }
}

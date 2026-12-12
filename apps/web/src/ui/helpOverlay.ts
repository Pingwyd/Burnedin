import { el, tap } from "./dom";

const SEEN_KEY = "burnedin.helpSeen";

/** Controls card. Shown once on first visit, then from the ? button. */
export class HelpOverlay {
  readonly root = el("div", "help hidden");

  constructor() {
    const card = el("div", "card");
    card.innerHTML = `
      <h2>Burnedin greybox</h2>
      <table>
        <tr><td><b>Steer</b></td><td>A / D or ← →<br>Touch: slide on the left pad</td></tr>
        <tr><td><b>Push</b></td><td>W / ↑ (tap on the beat)<br>Touch: PUSH. Not needed in Auto</td></tr>
        <tr><td><b>Boost</b></td><td>Hold Space<br>Touch: hold BOOST. Spends the meter</td></tr>
        <tr><td><b>Fix Wobble</b></td><td>Shift / ↓ / S<br>Touch: FIX, when it flashes</td></tr>
        <tr><td><b>Pause</b></td><td>Esc or P, or the ⏸ button<br>Push mode and other options: Settings</td></tr>
        <tr><td><b>Restart</b></td><td>R</td></tr>
        <tr><td><b>Tuning</b></td><td>T</td></tr>
      </table>
      <p>Fill the Boost meter with clean corners, near misses and corrected Wobbles. Boost makes Wobble more likely.</p>
    `;
    const close = el("button", "primary", "Got it");
    tap(close, () => this.hide());
    card.append(close);
    this.root.append(card);
    this.showFirstTime();
  }

  get isOpen(): boolean {
    return !this.root.classList.contains("hidden");
  }

  show(): void {
    this.root.classList.remove("hidden");
  }

  hide(): void {
    this.root.classList.add("hidden");
  }

  private showFirstTime(): void {
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Storage unavailable: show the card every time rather than never.
    }
    this.root.classList.remove("hidden");
  }
}

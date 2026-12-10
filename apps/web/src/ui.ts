import { DEFAULT_PROFILE, PROFILE_KEYS, TUNABLES, type RacerState, type SimEvent, type SimState, type StatProfile, type TunableGroup } from "@burnedin/sim";
import type { InputState } from "./input";
import { saveSettings, type Settings } from "./settings";
import type { CameraMode } from "./view";

export interface UIHooks {
  settings: Settings;
  input: InputState;
  onCamera(mode: CameraMode): void;
  onPushMode(auto: boolean): void;
  onReset(): void;
}

const STATE_LABEL: Record<RacerState, string> = {
  Ready: "Ready",
  Rolling: "Rolling",
  Wobble: "WOBBLE",
  Boost: "BOOST",
  Collision: "Collision",
  LostTyre: "Lost Tyre",
  Recovering: "Recovering",
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** A button that behaves for touch: no focus, no ghost clicks. */
function tap(button: HTMLElement, fn: () => void): void {
  button.addEventListener("pointerdown", (e) => e.preventDefault());
  button.addEventListener("click", () => {
    fn();
    (button as HTMLButtonElement).blur();
  });
}

/** Hold-style control: reports down/up, supports multi-touch via pointer capture. */
function hold(node: HTMLElement, set: (down: boolean) => void): void {
  const up = (e: PointerEvent) => {
    set(false);
    node.classList.remove("down");
    if (node.hasPointerCapture(e.pointerId)) node.releasePointerCapture(e.pointerId);
  };
  node.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    node.setPointerCapture(e.pointerId);
    node.classList.add("down");
    set(true);
  });
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", up);
  node.addEventListener("lostpointercapture", () => {
    set(false);
    node.classList.remove("down");
  });
}

export class UI {
  private hud = {
    state: el("div", "pill"),
    speed: el("div", "speed"),
    meterFill: el("div", "fill boostfill"),
    wobbleFill: el("div", "fill wobblefill"),
    warning: el("div", "warning", "WOBBLE! tap FIX"),
    stats: el("div", "stats"),
  };
  private toasts = el("div", "toasts");
  private cameraBtns: Record<CameraMode, HTMLButtonElement>;
  private pushBtns: { auto: HTMLButtonElement; manual: HTMLButtonElement };
  private pushButton = el("button", "act push", "PUSH");
  private boostButton = el("button", "act boost", "BOOST");
  private fixButton = el("button", "act fix", "FIX");
  private panel = el("div", "panel hidden");
  private panelInputs = new Map<keyof StatProfile, { range: HTMLInputElement; value: HTMLElement }>();
  private jsonBox = el("textarea", "json hidden");
  private help = el("div", "help");
  private lastLabel = "";
  private lastToast = new Map<string, number>();

  constructor(
    private root: HTMLElement,
    private hooks: UIHooks,
  ) {
    const { settings, input } = hooks;

    // --- HUD, top left
    const hud = el("div", "hud");
    const meterBar = el("div", "bar");
    meterBar.append(this.hud.meterFill, el("span", "barlabel", "BOOST"));
    const wobbleBar = el("div", "bar wobbleBar");
    wobbleBar.append(this.hud.wobbleFill, el("span", "barlabel", "WOBBLE"));
    hud.append(this.hud.state, this.hud.speed, meterBar, wobbleBar, this.hud.stats);

    // --- Toolbar, top right
    const toolbar = el("div", "toolbar");
    const camGroup = el("div", "seg");
    const cam34 = el("button", "", "3/4");
    const camChase = el("button", "", "Chase");
    camGroup.append(el("span", "seglabel", "Camera"), cam34, camChase);
    this.cameraBtns = { threeQuarter: cam34, chase: camChase };
    tap(cam34, () => this.setCamera("threeQuarter"));
    tap(camChase, () => this.setCamera("chase"));

    const pushGroup = el("div", "seg");
    const pushAuto = el("button", "", "Auto");
    const pushManual = el("button", "", "Manual");
    pushGroup.append(el("span", "seglabel", "Push"), pushAuto, pushManual);
    this.pushBtns = { auto: pushAuto, manual: pushManual };
    tap(pushAuto, () => this.setPushMode(true));
    tap(pushManual, () => this.setPushMode(false));

    const iconRow = el("div", "icons");
    const resetBtn = el("button", "icon", "↺");
    resetBtn.title = "Restart (R)";
    const tuneBtn = el("button", "icon", "⚙");
    tuneBtn.title = "Tuning panel (T)";
    const helpBtn = el("button", "icon", "?");
    const fsBtn = el("button", "icon", "⛶");
    fsBtn.title = "Fullscreen";
    iconRow.append(resetBtn, tuneBtn, helpBtn, fsBtn);
    toolbar.append(camGroup, pushGroup, iconRow);
    tap(resetBtn, () => hooks.onReset());
    tap(tuneBtn, () => this.togglePanel());
    tap(helpBtn, () => this.help.classList.toggle("hidden"));
    tap(fsBtn, () => void toggleFullscreen());

    // --- Touch controls
    const pad = el("div", "steerpad");
    const thumb = el("div", "thumb");
    pad.append(el("span", "arrow l", "◀"), el("span", "arrow r", "▶"), thumb);
    this.bindSteerPad(pad, thumb);

    const actions = el("div", "actions");
    actions.append(this.fixButton, this.boostButton, this.pushButton);
    hold(this.pushButton, (d) => {
      input.touchPush = d;
      if (d) input.pressPush();
    });
    hold(this.boostButton, (d) => (input.touchBoost = d));
    hold(this.fixButton, (d) => {
      input.touchCorrect = d;
      if (d) input.pressCorrect();
    });

    // --- Help card
    this.buildHelp();

    // --- Rotate hint
    const rotate = el("div", "rotate");
    rotate.append(el("div", "", "Turn your phone sideways"), el("div", "sub", "Burnedin plays in landscape"));

    root.append(hud, this.hud.warning, toolbar, pad, actions, this.toasts, this.panel, this.help, rotate);
    this.buildPanel();
    this.refreshToggles();
  }

  // ------------------------------------------------------------------ toggles

  setCamera(mode: CameraMode): void {
    this.hooks.settings.camera = mode;
    saveSettings(this.hooks.settings);
    this.hooks.onCamera(mode);
    this.refreshToggles();
  }

  setPushMode(auto: boolean): void {
    this.hooks.settings.autoPush = auto;
    saveSettings(this.hooks.settings);
    this.hooks.onPushMode(auto);
    this.refreshToggles();
  }

  toggleCamera(): void {
    this.setCamera(this.hooks.settings.camera === "chase" ? "threeQuarter" : "chase");
  }

  togglePushMode(): void {
    this.setPushMode(!this.hooks.settings.autoPush);
  }

  togglePanel(): void {
    this.panel.classList.toggle("hidden");
  }

  private refreshToggles(): void {
    const s = this.hooks.settings;
    this.cameraBtns.threeQuarter.classList.toggle("on", s.camera === "threeQuarter");
    this.cameraBtns.chase.classList.toggle("on", s.camera === "chase");
    this.pushBtns.auto.classList.toggle("on", s.autoPush);
    this.pushBtns.manual.classList.toggle("on", !s.autoPush);
    this.pushButton.classList.toggle("auto", s.autoPush);
    this.pushButton.textContent = s.autoPush ? "AUTO" : "PUSH";
  }

  // ------------------------------------------------------------------ per-frame

  update(state: SimState, profile: StatProfile, events: SimEvent[]): void {
    const label = state.racer === "Ready" ? (this.hooks.settings.autoPush ? "Ready: steer or tap PUSH to go" : "Ready: tap PUSH (Space) to go") : STATE_LABEL[state.racer];
    if (label !== this.lastLabel) {
      this.hud.state.textContent = label;
      this.hud.state.dataset.state = state.racer;
      this.lastLabel = label;
    }
    this.hud.speed.textContent = `${(state.tyre.speed * 3.6).toFixed(0)} km/h`;
    this.hud.meterFill.style.width = `${(state.boostMeter * 100).toFixed(0)}%`;
    this.hud.meterFill.classList.toggle("full", state.boostMeter >= 0.999);
    this.hud.wobbleFill.style.width = `${(state.tyre.wobble * 100).toFixed(0)}%`;
    const wobbling = state.racer === "Wobble";
    this.hud.warning.classList.toggle("show", wobbling);
    this.fixButton.classList.toggle("alert", wobbling);
    this.fixButton.textContent = wobbling ? "FIX!" : "FIX";
    this.boostButton.classList.toggle("ready", state.boostMeter >= Math.max(profile.boostMinMeter, 0.01));
    this.hud.stats.textContent = `Clean corners ${state.stats.cleanCorners}  Near misses ${state.stats.nearMisses}  Saves ${state.stats.wobblesSaved}  Lost ${state.stats.lostTyres}`;

    for (const e of events) this.onEvent(e);
  }

  private onEvent(e: SimEvent): void {
    switch (e.type) {
      case "meterGain":
        this.toast(e.reason === "cleanCorner" ? "Clean corner! +Boost" : e.reason === "nearMiss" ? "Near miss! +Boost" : "Wobble saved! +Boost", "good");
        break;
      case "collision":
        this.toast(e.source === "wall" ? "Wall!" : e.source === "pothole" ? "Pothole!" : e.source === "stone" ? "Stone!" : "Speed bump!", "bad");
        break;
      case "lostTyre":
        this.toast("Lost Tyre!", "bad");
        break;
      case "recovered":
        this.toast("Back rolling", "info");
        break;
      case "push":
        if (!e.auto) this.toast(e.quality >= 1.15 ? "Perfect push" : e.quality >= 1 ? "Good push" : e.quality <= 0.35 ? "Too fast" : "Push", e.quality >= 1 ? "info" : "dim", "push");
        break;
      case "boostStart":
        this.toast("BOOST", "info", "boost");
        break;
      default:
        break;
    }
  }

  private toast(text: string, kind: "good" | "bad" | "info" | "dim", throttleKey?: string): void {
    const now = performance.now();
    const key = throttleKey ?? text;
    if (now - (this.lastToast.get(key) ?? 0) < (throttleKey ? 250 : 600)) return;
    this.lastToast.set(key, now);
    const t = el("div", `toast ${kind}`, text);
    this.toasts.append(t);
    while (this.toasts.children.length > 4) this.toasts.firstElementChild?.remove();
    setTimeout(() => t.remove(), 1400);
  }

  // ------------------------------------------------------------------ steer pad

  private bindSteerPad(pad: HTMLElement, thumb: HTMLElement): void {
    const input = this.hooks.input;
    let active: number | null = null;
    const apply = (e: PointerEvent) => {
      const r = pad.getBoundingClientRect();
      const half = (r.width / 2) * 0.8;
      let v = (e.clientX - (r.left + r.width / 2)) / half;
      v = Math.max(-1, Math.min(1, v));
      if (Math.abs(v) < 0.08) v = 0;
      input.touchSteer = v;
      thumb.style.transform = `translateX(${(v * half).toFixed(0)}px)`;
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== active) return;
      active = null;
      input.touchSteer = 0;
      thumb.style.transform = "translateX(0)";
      pad.classList.remove("down");
    };
    pad.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      active = e.pointerId;
      pad.setPointerCapture(e.pointerId);
      pad.classList.add("down");
      apply(e);
    });
    pad.addEventListener("pointermove", (e) => {
      if (e.pointerId === active) apply(e);
    });
    pad.addEventListener("pointerup", end);
    pad.addEventListener("pointercancel", end);
    pad.addEventListener("lostpointercapture", end);
  }

  // ------------------------------------------------------------------ help

  private buildHelp(): void {
    const h = this.help;
    h.classList.add("hidden");
    const card = el("div", "card");
    card.innerHTML = `
      <h2>Burnedin greybox</h2>
      <table>
        <tr><td><b>Steer</b></td><td>A / D or ← →<br>Touch: slide on the left pad</td></tr>
        <tr><td><b>Push</b></td><td>Space (tap on the beat)<br>Touch: PUSH. Not needed in Auto</td></tr>
        <tr><td><b>Boost</b></td><td>Hold W / ↑ / B<br>Touch: hold BOOST. Spends the meter</td></tr>
        <tr><td><b>Fix Wobble</b></td><td>Shift / ↓ / S<br>Touch: FIX, when it flashes</td></tr>
        <tr><td><b>Camera</b></td><td>C</td></tr>
        <tr><td><b>Push mode</b></td><td>P (auto / manual)</td></tr>
        <tr><td><b>Restart</b></td><td>R</td></tr>
        <tr><td><b>Tuning</b></td><td>T</td></tr>
      </table>
      <p>Fill the Boost meter with clean corners, near misses and corrected Wobbles. Boost makes Wobble more likely.</p>
    `;
    const close = el("button", "primary", "Got it");
    tap(close, () => h.classList.add("hidden"));
    card.append(close);
    h.append(card);
    try {
      if (!localStorage.getItem("burnedin.helpSeen")) {
        h.classList.remove("hidden");
        localStorage.setItem("burnedin.helpSeen", "1");
      }
    } catch {
      h.classList.remove("hidden");
    }
  }

  // ------------------------------------------------------------------ tuning panel

  private buildPanel(): void {
    const { settings } = this.hooks;
    const head = el("div", "panelhead");
    head.append(el("b", "", "Tuning"));
    const copy = el("button", "primary", "Copy values");
    const reset = el("button", "", "Defaults");
    const close = el("button", "icon", "✕");
    head.append(copy, reset, close);
    tap(close, () => this.panel.classList.add("hidden"));
    tap(copy, () => void this.copyValues());
    tap(reset, () => {
      for (const key of PROFILE_KEYS) this.setValue(key, DEFAULT_PROFILE[key]);
    });

    const body = el("div", "panelbody");
    const groups = new Map<TunableGroup, HTMLElement>();
    for (const key of PROFILE_KEYS) {
      const meta = TUNABLES[key];
      let g = groups.get(meta.group);
      if (!g) {
        g = el("section");
        g.append(el("h3", "", meta.group));
        groups.set(meta.group, g);
        body.append(g);
      }
      const row = el("label", "row");
      const name = el("span", "name", meta.label + (meta.unit ? ` (${meta.unit})` : ""));
      const value = el("span", "val");
      const range = el("input");
      range.type = "range";
      range.min = String(meta.min);
      range.max = String(meta.max);
      range.step = String(meta.step);
      range.tabIndex = -1;
      range.value = String(settings.profile[key]);
      range.addEventListener("input", () => this.setValue(key, Number(range.value)));
      range.addEventListener("pointerup", () => range.blur());
      row.append(name, value, range);
      g.append(row);
      this.panelInputs.set(key, { range, value });
      this.paintValue(key);
    }
    this.panel.append(head, body, this.jsonBox);
    this.jsonBox.readOnly = true;
    this.jsonBox.rows = 6;
  }

  private setValue(key: keyof StatProfile, v: number): void {
    const { settings } = this.hooks;
    settings.profile[key] = v;
    const p = this.panelInputs.get(key);
    if (p) p.range.value = String(v);
    this.paintValue(key);
    saveSettings(settings);
  }

  private paintValue(key: keyof StatProfile): void {
    const p = this.panelInputs.get(key);
    if (!p) return;
    const v = this.hooks.settings.profile[key];
    p.value.textContent = Number.isInteger(v) ? String(v) : v.toFixed(TUNABLES[key].step < 0.01 ? 3 : 2);
    p.value.classList.toggle("changed", v !== DEFAULT_PROFILE[key]);
  }

  private async copyValues(): Promise<void> {
    const json = JSON.stringify(this.hooks.settings.profile, null, 2);
    this.jsonBox.value = json;
    this.jsonBox.classList.remove("hidden");
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(json);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      // http://<lan-ip> is not a secure context, so the Clipboard API is unavailable there.
      this.jsonBox.focus();
      this.jsonBox.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
    }
    this.toast(ok ? "Values copied" : "Select the text below and copy", ok ? "good" : "info");
  }
}

async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen();
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await orientation.lock?.("landscape");
  } catch {
    // Not supported (for example iOS Safari); the toggle is a convenience only.
  }
}

import { gainMeter, stopBoost } from "./boostMeter";
import { emit, type RacerContext } from "./context";
import type { RacerState } from "./types";

/** Switch Racer state (with its event) and restart the state timer. No-op if unchanged. */
export function setRacer(ctx: RacerContext, to: RacerState): void {
  const s = ctx.state;
  if (s.racer === to) return;
  emit(ctx, { type: "stateChange", from: s.racer, to });
  s.racer = to;
  s.stateTime = 0;
}

/** Entry rule for Lost Tyre: the Tyre falls, the kid keeps its momentum. */
export function loseTyre(ctx: RacerContext): void {
  const s = ctx.state;
  stopBoost(ctx);
  s.stats.lostTyres++;
  s.tyre.fallSide = Math.sin(s.tyre.wobblePhase) >= 0 ? 1 : -1;
  s.kid.speed = s.tyre.speed;
  s.kid.heading = s.tyre.heading;
  s.pendingSpeed = 0;
  s.grabbed = false;
  s.cornerDirty = true;
  emit(ctx, { type: "lostTyre" });
  setRacer(ctx, "LostTyre");
}

/** After an attached step: Rolling / Wobble / Boost / Collision transitions, and Lost Tyre at full Wobble. */
export function transitionAttached(ctx: RacerContext): void {
  const { state: s, profile: p } = ctx;
  const w = s.tyre.wobble;
  if (s.racer === "LostTyre") return; // set by a major collision this tick
  if (w >= 1) {
    loseTyre(ctx);
    return;
  }
  switch (s.racer) {
    case "Collision":
      if (s.stateTime >= p.collisionTime) setRacer(ctx, w >= p.wobbleEnterLevel ? "Wobble" : "Rolling");
      break;
    case "Wobble":
      if (w < p.wobbleExitLevel) {
        s.stats.wobblesSaved++;
        gainMeter(ctx, "wobbleSaved", p.fillWobbleSaved);
        setRacer(ctx, "Rolling");
      }
      break;
    case "Boost":
      if (w >= p.wobbleEnterLevel) {
        stopBoost(ctx);
        setRacer(ctx, "Wobble");
      } else if (!s.boosting) setRacer(ctx, "Rolling");
      break;
    case "Rolling":
      if (w >= p.wobbleEnterLevel) setRacer(ctx, "Wobble");
      else if (s.boosting) setRacer(ctx, "Boost");
      break;
    default:
      break;
  }
  if (s.racer === "Wobble" || s.racer === "Collision") stopBoost(ctx);
  if (s.racer === "Wobble") s.cornerDirty = true;
}

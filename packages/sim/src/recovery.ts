import { SIM_CONSTANTS, SIM_RULES } from "./config";
import { clamp, easeOutQuad, wrapAngle } from "./math";
import { keepTyreOnRoad } from "./collision";
import { keepKidInWorld, kidSpot } from "./kid";
import { setRacer } from "./racerState";
import { queryTrack } from "./track";
import { emit, type RacerContext } from "./context";

const { dt } = SIM_CONSTANTS;
const R = SIM_RULES;

/** Lost Tyre: the Tyre lies down and rolls to a stop, the kid runs out of momentum, then Recovering starts. */
export function updateLostTyre(ctx: RacerContext): void {
  const { state: s } = ctx;
  const t = s.tyre;
  const k = s.kid;

  t.fall = Math.min(1, t.fall + dt / R.lostFallTime);
  t.tilt = t.fallSide * R.lyingTilt * easeOutQuad(t.fall);
  t.speed = Math.max(0, t.speed - R.lostTyreDrag * dt);
  t.heading = wrapAngle(t.heading + t.fallSide * R.fallenTyreTurnRate * dt);
  t.x += Math.cos(t.heading) * t.speed * dt;
  t.y += Math.sin(t.heading) * t.speed * dt;
  keepTyreOnRoad(ctx);

  // The kid stays on their feet and runs out of momentum.
  k.speed = Math.max(0, k.speed - R.kidBrake * dt);
  k.x += Math.cos(k.heading) * k.speed * dt;
  k.y += Math.sin(k.heading) * k.speed * dt;
  keepKidInWorld(ctx);

  if (s.stateTime >= R.lostPause && (t.speed < R.settledSpeed || s.stateTime >= R.lostMaxTime)) {
    t.speed = 0;
    setRacer(ctx, "Recovering");
  }
}

/** Recovering: the kid runs to the Tyre, grabs it, stands it up and sets it rolling. */
export function updateRecovering(ctx: RacerContext): void {
  const { state: s, profile: p, track } = ctx;
  const t = s.tyre;
  const k = s.kid;

  // Tyre keeps settling if it is still moving.
  if (t.speed > 0) {
    t.speed = Math.max(0, t.speed - R.lostTyreDrag * dt);
    t.x += Math.cos(t.heading) * t.speed * dt;
    t.y += Math.sin(t.heading) * t.speed * dt;
    keepTyreOnRoad(ctx);
  }

  if (!s.grabbed) {
    const dx = t.x - k.x;
    const dy = t.y - k.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= R.pickupDistance) {
      s.grabbed = true;
      s.stateTime = 0;
      k.speed = 0;
      t.speed = 0;
    } else {
      k.heading = Math.atan2(dy, dx);
      k.speed = p.recoverRunSpeed;
      const step = Math.min(dist - R.pickupDistance + R.pickupOvershoot, k.speed * dt);
      k.x += (dx / dist) * step;
      k.y += (dy / dist) * step;
      keepKidInWorld(ctx);
    }
    return;
  }

  // Grabbed: stand the Tyre back up, then set it rolling along the road.
  const u = clamp(s.stateTime / R.pickupTime, 0, 1);
  t.fall = 1 - u;
  t.tilt = t.fallSide * R.lyingTilt * t.fall;
  if (u >= 1) restart(ctx, queryTrack(track, t.x, t.y, s.trackIndex).tangent);
}

/** The Tyre is upright again: set it rolling along the track and hand control back. */
function restart(ctx: RacerContext, tangent: { x: number; y: number }): void {
  const { state: s, profile: p } = ctx;
  const t = s.tyre;
  const k = s.kid;
  t.heading = Math.atan2(tangent.y, tangent.x);
  t.speed = p.restartSpeed;
  t.wobble = 0;
  t.tilt = 0;
  t.fall = 0;
  k.heading = t.heading;
  k.speed = t.speed;
  const spot = kidSpot(t.x, t.y, t.heading);
  k.x = spot.x;
  k.y = spot.y;
  keepKidInWorld(ctx);
  s.pendingSpeed = 0;
  s.pushTimer = 0;
  s.steer = 0;
  s.cornerTime = 0;
  s.cornerDirty = false;
  s.grabbed = false;
  emit(ctx, { type: "recovered" });
  setRacer(ctx, "Rolling");
}

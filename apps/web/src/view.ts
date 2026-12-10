import { wrapAngle } from "@burnedin/sim";

export type CameraMode = "threeQuarter" | "chase";

/** Result of View.project: screen x, y, depth (bigger = farther), pixels per metre. */
export const P = { x: 0, y: 1, depth: 2, k: 3 } as const;

const NEAR = 0.6;

/**
 * Camera + projection. World is y-down metres; wz is height above the ground.
 *
 * - threeQuarter: fixed angle (north is up), ground squashed so upright things
 *   read as standing; the view follows the Racer without rotating.
 * - chase: behind the Racer, rotating with the Tyre's heading, with perspective.
 */
export class View {
  width = 800;
  height = 400;
  mode: CameraMode = "threeQuarter";

  private fx = 0;
  private fy = 0;
  private yaw = 0;
  private boost = 0;
  private ready = false;
  /** Players who ask for reduced motion get no boost zoom or camera pull-back. */
  private reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Per-frame derived values.
  private scale = 20;
  private camX = 0;
  private camY = 0;
  private cos = 1;
  private sin = 0;
  private focal = 300;
  private horizon = 100;
  private camHeight = 3.2;

  /** Vertical squash of the ground in the 3/4 view. */
  readonly tilt = 0.62;

  resize(w: number, h: number): void {
    this.width = w;
    this.height = h;
    this.derive();
  }

  setMode(mode: CameraMode): void {
    if (this.mode !== mode) {
      this.mode = mode;
      this.derive();
    }
  }

  /** Follow the Racer. `focusX/Y` is the point between kid and Tyre. */
  update(dt: number, focusX: number, focusY: number, heading: number, boosting: boolean): void {
    if (!this.ready) {
      this.fx = focusX;
      this.fy = focusY;
      this.yaw = heading;
      this.ready = true;
    }
    const follow = 1 - Math.exp(-dt * (this.mode === "chase" ? 7 : 4.5));
    // 3/4 looks a little ahead; chase is centred on the Racer.
    const lead = this.mode === "chase" ? 0 : 2.5;
    this.fx += (focusX + Math.cos(heading) * lead - this.fx) * follow;
    this.fy += (focusY + Math.sin(heading) * lead - this.fy) * follow;
    this.yaw = wrapAngle(this.yaw + wrapAngle(heading - this.yaw) * (1 - Math.exp(-dt * 3.5)));
    this.boost += ((boosting && !this.reducedMotion ? 1 : 0) - this.boost) * (1 - Math.exp(-dt * 4));
    this.derive();
  }

  snap(): void {
    this.ready = false;
  }

  private derive(): void {
    const h = this.height;
    if (this.mode === "threeQuarter") {
      this.scale = h / 14;
    } else {
      this.cos = Math.cos(this.yaw);
      this.sin = Math.sin(this.yaw);
      const back = 7.2 + this.boost * 1.6;
      const side = 0;
      this.camX = this.fx - this.cos * back - this.sin * side;
      this.camY = this.fy - this.sin * back + this.cos * side;
      this.camHeight = 4.4 + this.boost * 0.3;
      this.focal = h * (0.85 - this.boost * 0.08);
      this.horizon = h * 0.22;
    }
  }

  /** Writes [x, y, depth, k] into `out`. Returns false if the point is behind the camera. */
  project(wx: number, wy: number, wz: number, out: Float64Array): boolean {
    if (this.mode === "threeQuarter") {
      const s = this.scale;
      out[P.x] = this.width / 2 + (wx - this.fx) * s;
      out[P.y] = this.height * 0.6 + (wy - this.fy) * s * this.tilt - wz * s * 0.85;
      out[P.depth] = -(wy - this.fy);
      out[P.k] = s;
      return true;
    }
    const dx = wx - this.camX;
    const dy = wy - this.camY;
    const z = dx * this.cos + dy * this.sin;
    if (z < NEAR) return false;
    const r = -dx * this.sin + dy * this.cos;
    const f = this.focal / z;
    out[P.x] = this.width / 2 + r * f;
    out[P.y] = this.horizon + (this.camHeight - wz) * f;
    out[P.depth] = z;
    out[P.k] = f;
    return true;
  }

  /** Pixels per metre of height at a projected point (ground is squashed in 3/4). */
  vertical(k: number): number {
    return this.mode === "threeQuarter" ? k * 0.85 : k;
  }

  /** Screen y of the horizon (chase) so the sky can be drawn; 0 in 3/4. */
  horizonY(): number {
    return this.mode === "chase" ? this.horizon : 0;
  }

  /** Metres of the road ahead/behind worth drawing. */
  drawAhead(): number {
    return this.mode === "chase" ? 80 : 34;
  }
  drawBehind(): number {
    return this.mode === "chase" ? 4 : 22;
  }
}


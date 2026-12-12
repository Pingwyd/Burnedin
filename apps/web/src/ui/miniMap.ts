import type { Sim, Track } from "@burnedin/sim";
import { AI_RACER_LOOKS, AI_ROSTER, PLAYER_INDEX, racerName } from "../config/aiRacers";
import { MINI_MAP } from "../config/miniMap";
import { interpolatePose, createPose, type Pose } from "../racer/pose";
import { el } from "./dom";
import { boundsOf, fitTransform, iconAlpha, worldToMap, type MapPoint, type MapTransform } from "./miniMapMath";

/** What the UI needs from a mini map: show/hide, a new Track, a per-frame icon redraw. */
export interface MiniMapView {
  readonly root: HTMLElement;
  setVisible(visible: boolean): void;
  setTrack(track: Track): void;
  update(sim: Sim): void;
}

const HALF = 2;
const TWO_PI = Math.PI * HALF;
const CHECKPOINT_NONE = -1;

/**
 * Top-down overview of the whole Track on two stacked 2D canvases: the road is drawn once (and on resize)
 * onto the back canvas; each frame only the front canvas is cleared and the Racer icons redrawn.
 * Fixed orientation. Cheaper than a second Three.js pass: no extra draw calls, no depth buffer, tiny fill area.
 */
export class MiniMap implements MiniMapView {
  readonly root = el("div", "minimap");
  private readonly roadCanvas = el("canvas");
  private readonly iconCanvas = el("canvas");
  private readonly roadCtx = this.roadCanvas.getContext("2d")!;
  private readonly iconCtx = this.iconCanvas.getContext("2d")!;
  private track: Track | null = null;
  private transform: MapTransform = { scale: 1, offsetX: 0, offsetY: 0 };
  private width = 0;
  private height = 0;
  private visible = true;
  private readonly pose: Pose = createPose();
  private readonly point: MapPoint = { x: 0, y: 0 };
  private readonly point2: MapPoint = { x: 0, y: 0 };
  /** Map position of each Checkpoint, computed once per Track. */
  private checkpointPoints: MapPoint[] = [];
  private readonly observer: ResizeObserver;

  /** `reducedMotion` is read every frame, so the setting applies live. */
  constructor(private readonly reducedMotion: () => boolean) {
    this.root.setAttribute("role", "img");
    this.root.setAttribute("aria-label", "Mini map of the Track");
    this.root.append(this.roadCanvas, this.iconCanvas);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.root);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.classList.toggle("hidden", !visible);
    if (visible) this.resize();
  }

  setTrack(track: Track): void {
    this.track = track;
    this.rebuild();
  }

  /** Redraw the icons from interpolated positions. No allocation. */
  update(sim: Sim): void {
    if (!this.visible || !this.track || this.width === 0) return;
    const ctx = this.iconCtx;
    ctx.clearRect(0, 0, this.width, this.height);
    const { racers, time } = sim.state;
    const reduced = this.reducedMotion();
    this.drawNextCheckpoint(ctx, racers[PLAYER_INDEX]!.race.nextCheckpoint);
    // AI first so the player's arrow is always on top.
    for (let i = racers.length - 1; i >= 0; i--) {
      if (i === PLAYER_INDEX) continue;
      interpolatePose(sim, i, this.pose);
      worldToMap(this.transform, this.pose.kidX, this.pose.kidZ, this.point);
      ctx.globalAlpha = iconAlpha(racers[i]!.racer, time, reduced, MINI_MAP.fade);
      this.drawAiIcon(ctx, i);
    }
    const player = racers[PLAYER_INDEX]!;
    interpolatePose(sim, PLAYER_INDEX, this.pose);
    worldToMap(this.transform, this.pose.kidX, this.pose.kidZ, this.point);
    ctx.globalAlpha = iconAlpha(player.racer, time, reduced, MINI_MAP.fade);
    this.drawPlayerArrow(ctx, this.pose.kidHeading);
    ctx.globalAlpha = 1;
  }

  private resize(): void {
    const rect = this.root.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const ratio = Math.min(window.devicePixelRatio || 1, MINI_MAP.maxPixelRatio);
    this.width = rect.width;
    this.height = rect.height;
    for (const canvas of [this.roadCanvas, this.iconCanvas]) {
      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);
    }
    this.roadCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.iconCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.rebuild();
  }

  /** Redraw the cached road layer (Track or size changed). */
  private rebuild(): void {
    const { track } = this;
    if (!track || this.width === 0) return;
    this.transform = fitTransform(boundsOf(track.points), { width: this.width, height: this.height }, MINI_MAP.padding);
    const ctx = this.roadCtx;
    ctx.clearRect(0, 0, this.width, this.height);
    const roadWidth = Math.max(track.halfWidth * HALF * this.transform.scale * MINI_MAP.roadWidthBoost, MINI_MAP.roadMinWidth);
    this.strokeLoop(ctx, track, MINI_MAP.roadEdgeColor, roadWidth + MINI_MAP.roadEdgeExtra * HALF);
    this.strokeLoop(ctx, track, MINI_MAP.roadColor, roadWidth);
    this.drawStartLine(ctx, track);
    this.checkpointPoints = track.checkpoints.map((arc) => this.pointAtArc(track, arc));
  }

  private strokeLoop(ctx: CanvasRenderingContext2D, track: Track, color: string, width: number): void {
    ctx.beginPath();
    for (let i = 0; i < track.points.length; i++) {
      const p = worldToMap(this.transform, track.points[i]!.x, track.points[i]!.y, this.point);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  /** Centreline index nearest below `arc` (the table is sorted; runs once per Track, not per frame). */
  private pointAtArc(track: Track, arc: number): MapPoint {
    let index = 0;
    while (index < track.arc.length - 1 && track.arc[index + 1]! <= arc) index++;
    const p = track.points[index]!;
    return worldToMap(this.transform, p.x, p.y, { x: 0, y: 0 });
  }

  private drawStartLine(ctx: CanvasRenderingContext2D, track: Track): void {
    let index = 0;
    while (index < track.arc.length - 1 && track.arc[index + 1]! <= track.startArc) index++;
    const p = track.points[index]!;
    const t = track.tangents[index]!;
    worldToMap(this.transform, p.x, p.y, this.point);
    // The bar is perpendicular to the tangent; tangent and screen share orientation (no flip).
    const half = MINI_MAP.startLineLength / HALF;
    this.point2.x = this.point.x - t.y * half;
    this.point2.y = this.point.y + t.x * half;
    const ex = this.point.x + t.y * half;
    const ey = this.point.y - t.x * half;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(this.point2.x, this.point2.y);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = MINI_MAP.startLineOutlineColor;
    ctx.lineWidth = MINI_MAP.startLineWidth + MINI_MAP.roadEdgeExtra;
    ctx.stroke();
    ctx.strokeStyle = MINI_MAP.startLineColor;
    ctx.lineWidth = MINI_MAP.startLineWidth;
    ctx.stroke();
  }

  private drawNextCheckpoint(ctx: CanvasRenderingContext2D, next: number): void {
    const p = next === CHECKPOINT_NONE ? undefined : this.checkpointPoints[next];
    if (!p) return; // next === count means the start/finish line, already marked
    ctx.beginPath();
    ctx.arc(p.x, p.y, MINI_MAP.checkpointRadius, 0, TWO_PI);
    ctx.strokeStyle = MINI_MAP.checkpointColor;
    ctx.lineWidth = MINI_MAP.checkpointWidth;
    ctx.stroke();
  }

  private drawAiIcon(ctx: CanvasRenderingContext2D, index: number): void {
    const { x, y } = this.point;
    const name = AI_ROSTER[index - 1];
    ctx.beginPath();
    ctx.arc(x, y, MINI_MAP.aiRadius, 0, TWO_PI);
    ctx.fillStyle = name ? AI_RACER_LOOKS[name].shirtColor : MINI_MAP.aiOutlineColor;
    ctx.fill();
    ctx.lineWidth = MINI_MAP.aiOutlineWidth;
    ctx.strokeStyle = MINI_MAP.aiOutlineColor;
    ctx.stroke();
    ctx.font = MINI_MAP.aiFont;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = MINI_MAP.aiLetterColor;
    ctx.fillText(racerName(index).charAt(0), x, y + 0.5);
  }

  /** Arrow pointing along `heading`, with a dark outer and a white inner outline so it reads on any road colour. */
  private drawPlayerArrow(ctx: CanvasRenderingContext2D, heading: number): void {
    const { x, y } = this.point;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    const len = MINI_MAP.playerLength;
    const tip = len / HALF;
    const tail = -len / HALF;
    ctx.beginPath();
    ctx.moveTo(tip, 0);
    ctx.lineTo(tail, MINI_MAP.playerHalfWidth);
    ctx.lineTo(tail + len * MINI_MAP.playerNotch, 0);
    ctx.lineTo(tail, -MINI_MAP.playerHalfWidth);
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = MINI_MAP.playerOutlineWidth + MINI_MAP.playerInnerOutlineWidth * HALF;
    ctx.strokeStyle = MINI_MAP.playerOutlineColor;
    ctx.stroke();
    ctx.lineWidth = MINI_MAP.playerInnerOutlineWidth;
    ctx.strokeStyle = MINI_MAP.playerInnerOutlineColor;
    ctx.stroke();
    ctx.fillStyle = MINI_MAP.playerFill;
    ctx.fill();
    ctx.restore();
  }
}

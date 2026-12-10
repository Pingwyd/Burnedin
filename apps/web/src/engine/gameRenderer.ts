import { WebGLRenderer, type PerspectiveCamera, type Scene } from "three";
import { SCENE_CONFIG } from "../config/scene";

/** Owns the WebGL canvas: sizing, pixel-ratio cap and the draw call. */
export class GameRenderer {
  readonly renderer: WebGLRenderer;
  private width = 0;
  private height = 0;

  constructor(parent: HTMLElement, private readonly camera: PerspectiveCamera) {
    const ratio = window.devicePixelRatio || 1;
    this.renderer = new WebGLRenderer({
      antialias: ratio <= SCENE_CONFIG.antialiasMaxPixelRatio,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(ratio, SCENE_CONFIG.maxPixelRatio));
    parent.append(this.renderer.domElement);
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    // `false`: the canvas CSS size is set by the stylesheet (fills the screen).
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render(scene: Scene): void {
    this.renderer.render(scene, this.camera);
  }
}

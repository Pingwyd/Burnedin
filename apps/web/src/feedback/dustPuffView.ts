import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Color, DynamicDrawUsage } from "three";
import { DUST_PUFF } from "../config/contactFeedback";
import { PuffPool, type PuffSpec } from "./puffPool";

const VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uPixelsPerUnit;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelsPerUnit / max(-mv.z, 0.1);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float soft = 1.0 - smoothstep(0.5, 1.0, d);
    gl_FragColor = vec4(uColor, vAlpha * soft);
  }
`;

/** Draws the pool as one Points object (one draw call, soft round dots). Fog is ignored on purpose: puffs are close to the camera. */
export class DustPuffView {
  readonly object: Points;
  private readonly pool = new PuffPool();
  private readonly material: ShaderMaterial;
  private readonly sizeAttr: BufferAttribute;
  private readonly alphaAttr: BufferAttribute;
  private readonly positionAttr: BufferAttribute;

  constructor() {
    const geometry = new BufferGeometry();
    this.positionAttr = new BufferAttribute(this.pool.positions, 3).setUsage(DynamicDrawUsage);
    this.sizeAttr = new BufferAttribute(this.pool.sizes, 1).setUsage(DynamicDrawUsage);
    this.alphaAttr = new BufferAttribute(this.pool.alphas, 1).setUsage(DynamicDrawUsage);
    geometry.setAttribute("position", this.positionAttr);
    geometry.setAttribute("aSize", this.sizeAttr);
    geometry.setAttribute("aAlpha", this.alphaAttr);
    this.material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { uColor: { value: new Color(DUST_PUFF.color) }, uPixelsPerUnit: { value: 1 } },
      transparent: true,
      depthWrite: false,
    });
    this.object = new Points(geometry, this.material);
    this.object.frustumCulled = false;
    this.object.renderOrder = DUST_PUFF.renderOrder;
    this.object.visible = false;
  }

  spawn(spec: PuffSpec): void {
    this.pool.spawn(spec);
    this.object.visible = true;
  }

  /** `pixelsPerUnit` = viewport height in pixels x projection scale / 2: converts world size at distance 1 to pixels. */
  update(frameSeconds: number, pixelsPerUnit: number): void {
    if (this.pool.liveCount === 0) return;
    this.pool.update(frameSeconds);
    this.material.uniforms.uPixelsPerUnit!.value = pixelsPerUnit;
    this.positionAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
    if (this.pool.liveCount === 0) this.object.visible = false;
  }
}

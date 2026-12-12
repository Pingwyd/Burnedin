import { DUST_PUFF } from "../config/contactFeedback";

const FULL_TURN = Math.PI * 2;

/** What one puff looks like; `strength` is 0..1 and `share` scales the particle count (low effects, scrapes). */
export interface PuffSpec {
  x: number;
  z: number;
  strength: number;
  share: number;
}

/**
 * Fixed-size pool of dust particles, kept as flat arrays so the renderer can upload them as they are.
 * No allocation after construction: a full pool reuses its oldest particle. Pure: no Three.js, so it is testable.
 * A dead particle has size 0 and alpha 0.
 */
export class PuffPool {
  readonly positions: Float32Array;
  readonly sizes: Float32Array;
  readonly alphas: Float32Array;
  private readonly velocity: Float32Array;
  private readonly age: Float32Array;
  private readonly life: Float32Array;
  private readonly baseSize: Float32Array;
  private next = 0;
  private live = 0;

  constructor(readonly capacity: number = DUST_PUFF.maxParticles, private readonly random: () => number = Math.random) {
    this.positions = new Float32Array(capacity * 3);
    this.velocity = new Float32Array(capacity * 3);
    this.sizes = new Float32Array(capacity);
    this.alphas = new Float32Array(capacity);
    this.age = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.baseSize = new Float32Array(capacity);
  }

  /** How many particles are alive; 0 means nothing to draw or upload. */
  get liveCount(): number {
    return this.live;
  }

  /** Particles a puff of this strength and share spawns (0 when the share rounds to none). */
  static countFor(strength: number, share: number): number {
    const scale = DUST_PUFF.minCountShare + (1 - DUST_PUFF.minCountShare) * strength;
    return Math.round(DUST_PUFF.bumpCount * scale * share);
  }

  spawn(spec: PuffSpec): void {
    const count = PuffPool.countFor(spec.strength, spec.share);
    const sizeScale = DUST_PUFF.minSizeShare + (1 - DUST_PUFF.minSizeShare) * spec.strength;
    const speed = DUST_PUFF.spread * (DUST_PUFF.minSizeShare + (1 - DUST_PUFF.minSizeShare) * spec.strength);
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % this.capacity;
      if (this.life[i]! <= 0) this.live++;
      const angle = this.random() * FULL_TURN;
      const push = speed * (DUST_PUFF.minSpeedShare + (1 - DUST_PUFF.minSpeedShare) * this.random());
      this.positions[i * 3] = spec.x;
      this.positions[i * 3 + 1] = DUST_PUFF.startHeight;
      this.positions[i * 3 + 2] = spec.z;
      this.velocity[i * 3] = Math.cos(angle) * push;
      this.velocity[i * 3 + 1] = DUST_PUFF.rise * (DUST_PUFF.minRiseShare + (1 - DUST_PUFF.minRiseShare) * this.random());
      this.velocity[i * 3 + 2] = Math.sin(angle) * push;
      this.age[i] = 0;
      this.life[i] = DUST_PUFF.life * (1 + DUST_PUFF.lifeJitter * (this.random() * 2 - 1));
      this.baseSize[i] = DUST_PUFF.size * sizeScale * (1 + DUST_PUFF.sizeJitter * (this.random() * 2 - 1));
    }
  }

  update(frameSeconds: number): void {
    if (this.live === 0) return;
    const drag = Math.max(0, 1 - DUST_PUFF.drag * frameSeconds);
    for (let i = 0; i < this.capacity; i++) {
      const life = this.life[i]!;
      if (life <= 0) continue;
      const age = this.age[i]! + frameSeconds;
      if (age >= life) {
        this.life[i] = 0;
        this.sizes[i] = 0;
        this.alphas[i] = 0;
        this.live--;
        continue;
      }
      this.age[i] = age;
      const t = age / life;
      for (let axis = 0; axis < 3; axis++) {
        const k = i * 3 + axis;
        const v = this.velocity[k]!;
        this.positions[k] = this.positions[k]! + v * frameSeconds;
        this.velocity[k] = v * drag;
      }
      this.sizes[i] = this.baseSize[i]! * (1 + (DUST_PUFF.growth - 1) * t);
      const fadeIn = Math.min(1, t / DUST_PUFF.fadeInShare);
      this.alphas[i] = DUST_PUFF.alpha * fadeIn * (1 - t);
    }
  }
}

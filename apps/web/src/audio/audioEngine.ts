import { AUDIO } from "../config/audio";
import { masterLevel } from "./soundMapping";

export interface Volumes {
  masterVolume: number;
  sfxVolume: number;
  muted: boolean;
}

/**
 * The one shared AudioContext with its buses: one-shots -> `sfxBus` and loops -> `loopBus` -> `masterGain` ->
 * compressor -> speakers. The context is only made on `unlock()`, which must run inside a user gesture
 * (mobile Chrome blocks audio until then). It runs only when unlocked, not paused by the game and the tab is visible.
 */
export class AudioEngine {
  context: AudioContext | null = null;
  sfxBus: GainNode | null = null;
  loopBus: GainNode | null = null;
  /** One white-noise buffer, made once and shared by every noise sound. */
  noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private volumes: Volumes = { masterVolume: 1, sfxVolume: 1, muted: false };
  private paused = false;
  private hidden = false;

  constructor(private readonly createContext: () => AudioContext = () => new AudioContext()) {}

  /** True while sound can actually play. */
  get running(): boolean {
    return this.context !== null && this.context.state === "running";
  }

  /** Makes the context on first call and starts it. Call from a pointer or key handler. Safe to call again. */
  unlock(): void {
    if (this.context === null) this.build(this.createContext());
    this.apply();
  }

  /** Silence everything (pause menu). `resume()` undoes it. */
  suspend(): void {
    this.paused = true;
    this.apply();
  }

  resume(): void {
    this.paused = false;
    this.apply();
  }

  /** The tab was hidden or shown. Kept apart from `suspend()` so showing the tab never undoes a game pause. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.apply();
  }

  setVolumes(volumes: Volumes): void {
    this.volumes = { ...volumes };
    this.applyVolumes();
  }

  private build(ctx: AudioContext): void {
    this.context = ctx;
    const compressor = ctx.createDynamicsCompressor();
    const { threshold, knee, ratio, attack, release } = AUDIO.compressor;
    compressor.threshold.value = threshold;
    compressor.knee.value = knee;
    compressor.ratio.value = ratio;
    compressor.attack.value = attack;
    compressor.release.value = release;
    compressor.connect(ctx.destination);
    this.masterGain = ctx.createGain();
    this.masterGain.connect(compressor);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.masterGain);
    this.loopBus = ctx.createGain();
    this.loopBus.connect(this.masterGain);
    this.noiseBuffer = makeNoise(ctx);
    this.applyVolumes();
  }

  private apply(): void {
    const ctx = this.context;
    if (ctx === null) return;
    const shouldRun = !this.paused && !this.hidden;
    if (shouldRun && ctx.state !== "running") void ctx.resume().catch(ignore);
    else if (!shouldRun && ctx.state === "running") void ctx.suspend().catch(ignore);
  }

  private applyVolumes(): void {
    const ctx = this.context;
    if (ctx === null) return;
    const { masterVolume, sfxVolume, muted } = this.volumes;
    this.masterGain!.gain.setTargetAtTime(masterLevel(masterVolume, muted), ctx.currentTime, AUDIO.volumeSmoothing);
    const sfx = masterLevel(sfxVolume, false);
    this.sfxBus!.gain.setTargetAtTime(sfx, ctx.currentTime, AUDIO.volumeSmoothing);
    this.loopBus!.gain.setTargetAtTime(sfx, ctx.currentTime, AUDIO.volumeSmoothing);
  }
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * AUDIO.noiseSeconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** `resume()` can reject if the browser still wants a gesture; the next gesture retries. */
function ignore(): void {}

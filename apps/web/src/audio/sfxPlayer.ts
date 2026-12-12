import { AUDIO, SFX_RECIPES, type SfxLayer, type SfxName, type SfxRecipe } from "../config/audio";
import type { AudioEngine } from "./audioEngine";
import { VoiceLimiter } from "./voiceLimiter";

/** Seconds a recipe lasts: its latest layer end. Worked out once per recipe. */
function recipeLength(recipe: SfxRecipe): number {
  let end = 0;
  for (const l of recipe.layers) end = Math.max(end, l.delay + l.attack + l.decay);
  return end;
}

const LENGTHS = Object.fromEntries(Object.entries(SFX_RECIPES).map(([name, r]) => [name, recipeLength(r)])) as Record<SfxName, number>;
const MIN_GAPS = Object.fromEntries(Object.entries(SFX_RECIPES).map(([name, r]) => [name, r.minGap])) as Record<SfxName, number>;

/** Plays the one-shot recipes through the engine's sfx bus, with the throttle and voice cap. */
export class SfxPlayer {
  private readonly limiter = new VoiceLimiter<GainNode>(AUDIO.maxVoices, MIN_GAPS, (voice) => this.fadeOut(voice));

  constructor(private readonly engine: AudioEngine) {}

  /** Plays `name` at `gainScale` (0..1) and `pitchScale` (1 = as written). Returns false if it was not played. */
  play(name: SfxName, gainScale = 1, pitchScale = 1): boolean {
    const { engine } = this;
    const ctx = engine.context;
    if (ctx === null || !engine.running || engine.sfxBus === null) return false;
    const recipe: SfxRecipe = SFX_RECIPES[name];
    const level = recipe.gain * gainScale;
    const now = ctx.currentTime;
    const slot = this.limiter.acquire(name, level, now);
    if (slot < 0) return false;
    const voice = ctx.createGain();
    voice.gain.value = level;
    voice.connect(engine.sfxBus);
    for (const layer of recipe.layers) this.addLayer(ctx, voice, layer, now, pitchScale);
    this.limiter.occupy(slot, level, now + LENGTHS[name], voice);
    return true;
  }

  private addLayer(ctx: AudioContext, out: AudioNode, layer: SfxLayer, now: number, pitch: number): void {
    const start = now + layer.delay;
    const end = start + layer.attack + layer.decay;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(layer.gain, start + layer.attack);
    env.gain.exponentialRampToValueAtTime(AUDIO.silenceGain, end);
    env.connect(out);
    if (layer.kind === "tone") {
      const osc = ctx.createOscillator();
      osc.type = layer.wave;
      osc.frequency.setValueAtTime(layer.freq * pitch, start);
      if (layer.freqEnd !== layer.freq) osc.frequency.exponentialRampToValueAtTime(layer.freqEnd * pitch, end);
      osc.connect(env);
      osc.start(start);
      osc.stop(end + AUDIO.stopPadding);
    } else {
      const source = ctx.createBufferSource();
      source.buffer = this.engine.noiseBuffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = layer.filter;
      filter.Q.value = layer.q;
      filter.frequency.setValueAtTime(layer.freq * pitch, start);
      if (layer.freqEnd !== layer.freq) filter.frequency.exponentialRampToValueAtTime(layer.freqEnd * pitch, end);
      source.connect(filter);
      filter.connect(env);
      source.start(start, Math.random() * AUDIO.noiseSeconds);
      source.stop(end + AUDIO.stopPadding);
    }
  }

  private fadeOut(voice: GainNode): void {
    const ctx = this.engine.context;
    if (ctx !== null) voice.gain.setTargetAtTime(0, ctx.currentTime, AUDIO.evictFade);
  }
}

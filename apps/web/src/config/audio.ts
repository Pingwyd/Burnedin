/**
 * All sound settings. Sounds are made in code (Web Audio), so each one is a small recipe: layers of a tone
 * (oscillator) or filtered noise, each with a start delay and a quick attack/decay envelope.
 * To swap in recorded samples later, replace the recipe player (audio/sfxPlayer.ts), not these cue names.
 * See docs/tuning.md section 7c.
 */

/** One pitched layer. */
export interface ToneLayer {
  kind: "tone";
  /** Oscillator wave shape. */
  wave: OscillatorType;
  /** Start and end pitch (Hz); the pitch glides between them over the layer's life. */
  freq: number;
  freqEnd: number;
  /** Seconds after the cue starts, then fade-in and fade-out times (s). */
  delay: number;
  attack: number;
  decay: number;
  /** Peak level 0..1 before the recipe's own gain. */
  gain: number;
}

/** One noise layer, shaped by a filter. */
export interface NoiseLayer {
  kind: "noise";
  filter: BiquadFilterType;
  /** Filter centre/cut-off at the start and the end (Hz) and its resonance. */
  freq: number;
  freqEnd: number;
  q: number;
  delay: number;
  attack: number;
  decay: number;
  gain: number;
}

export type SfxLayer = ToneLayer | NoiseLayer;

export interface SfxRecipe {
  /** Overall level 0..1. */
  gain: number;
  /** Shortest gap (s) between two plays of this cue; closer repeats are dropped. */
  minGap: number;
  layers: readonly SfxLayer[];
}

const tone = (wave: OscillatorType, freq: number, freqEnd: number, delay: number, attack: number, decay: number, gain: number): ToneLayer => ({ kind: "tone", wave, freq, freqEnd, delay, attack, decay, gain });
const noise = (filter: BiquadFilterType, freq: number, freqEnd: number, q: number, delay: number, attack: number, decay: number, gain: number): NoiseLayer => ({ kind: "noise", filter, freq, freqEnd, q, delay, attack, decay, gain });

/** Every one-shot cue. Names match the `SoundCue` methods. */
export const SFX_RECIPES = {
  /** Countdown "3, 2, 1": a short round beep. */
  countdownTick: { gain: 0.5, minGap: 0.2, layers: [tone("sine", 660, 660, 0, 0.005, 0.12, 0.8), tone("triangle", 1320, 1320, 0, 0.005, 0.08, 0.2)] },
  /** "GO!": higher and brighter, two quick rising notes. */
  go: { gain: 0.55, minGap: 0.5, layers: [tone("triangle", 880, 880, 0, 0.005, 0.14, 0.7), tone("triangle", 1320, 1320, 0.08, 0.005, 0.4, 0.7), tone("sine", 2640, 2640, 0.08, 0.005, 0.25, 0.2)] },
  /** Tyre bump: a soft thud (pitch and loudness are scaled by the bump's impact) with a puff of noise. */
  bump: { gain: 0.8, minGap: 0.1, layers: [tone("sine", 150, 55, 0, 0.003, 0.2, 0.9), noise("lowpass", 700, 200, 0.7, 0, 0.003, 0.12, 0.5)] },
  /** Kid scrape: a short gritty noise burst. */
  scrape: { gain: 0.4, minGap: 0.18, layers: [noise("bandpass", 2200, 1400, 1.5, 0, 0.01, 0.15, 0.7)] },
  /** Push: a soft stick tap (auto Push plays it at `AUDIO.autoPushGainShare`). */
  push: { gain: 0.45, minGap: 0.05, layers: [noise("bandpass", 1800, 1800, 3, 0, 0.001, 0.04, 0.6), tone("sine", 420, 250, 0, 0.002, 0.06, 0.4)] },
  /** Boost starts: a rising whoosh. */
  boostStart: { gain: 0.6, minGap: 0.3, layers: [noise("bandpass", 400, 2400, 1, 0, 0.08, 0.45, 0.8), tone("sine", 180, 520, 0, 0.05, 0.4, 0.25)] },
  /** Wobble starts: two falling, slightly sour notes. */
  wobbleStart: { gain: 0.45, minGap: 0.3, layers: [tone("triangle", 392, 330, 0, 0.01, 0.25, 0.7), tone("triangle", 330, 277, 0.13, 0.01, 0.32, 0.7)] },
  /** Wobble corrected: a bright "saved" chime (rising fifth). */
  wobbleSaved: { gain: 0.5, minGap: 0.3, layers: [tone("sine", 784, 784, 0, 0.005, 0.18, 0.8), tone("sine", 1175, 1175, 0.09, 0.005, 0.3, 0.8), tone("sine", 2350, 2350, 0.09, 0.005, 0.18, 0.12)] },
  /** Lost Tyre: a thud and a few rattling clatters that die away. */
  lostTyre: {
    gain: 0.7,
    minGap: 0.5,
    layers: [
      tone("sine", 220, 70, 0, 0.003, 0.25, 0.8),
      noise("bandpass", 900, 700, 4, 0, 0.002, 0.07, 0.8),
      noise("bandpass", 1100, 800, 4, 0.09, 0.002, 0.06, 0.6),
      noise("bandpass", 1300, 900, 4, 0.19, 0.002, 0.05, 0.45),
      noise("bandpass", 1500, 1000, 4, 0.32, 0.002, 0.04, 0.3),
    ],
  },
  /** Recovering done, Tyre rolling again: a small "pop back on". */
  recovered: { gain: 0.5, minGap: 0.3, layers: [tone("sine", 300, 640, 0, 0.005, 0.1, 0.7), tone("sine", 988, 988, 0.08, 0.005, 0.14, 0.4)] },
  /** Checkpoint: a light chime. */
  checkpoint: { gain: 0.4, minGap: 0.15, layers: [tone("sine", 1047, 1047, 0, 0.005, 0.28, 0.8), tone("sine", 2093, 2093, 0, 0.005, 0.18, 0.15)] },
  /** Lap complete: a four-note rising arpeggio. */
  lapCompleted: {
    gain: 0.5,
    minGap: 0.5,
    layers: [tone("triangle", 523, 523, 0, 0.005, 0.3, 0.7), tone("triangle", 659, 659, 0.08, 0.005, 0.3, 0.7), tone("triangle", 784, 784, 0.16, 0.005, 0.3, 0.7), tone("triangle", 1047, 1047, 0.24, 0.005, 0.5, 0.8)],
  },
  /** Missed Checkpoint: a short low buzz. */
  checkpointMissed: { gain: 0.35, minGap: 0.3, layers: [tone("sawtooth", 130, 100, 0, 0.01, 0.28, 0.5), tone("sawtooth", 98, 82, 0.14, 0.01, 0.28, 0.5)] },
  /** The player finishes: a short fanfare. */
  finished: {
    gain: 0.55,
    minGap: 1,
    layers: [
      tone("triangle", 523, 523, 0, 0.005, 0.14, 0.7),
      tone("triangle", 523, 523, 0.14, 0.005, 0.14, 0.7),
      tone("triangle", 523, 523, 0.28, 0.005, 0.14, 0.7),
      tone("triangle", 659, 659, 0.42, 0.005, 0.35, 0.8),
      tone("triangle", 784, 784, 0.42, 0.005, 0.35, 0.6),
      tone("triangle", 1047, 1047, 0.78, 0.01, 0.9, 0.9),
      tone("sine", 2093, 2093, 0.78, 0.01, 0.7, 0.2),
    ],
  },
} as const satisfies Record<string, SfxRecipe>;

export type SfxName = keyof typeof SFX_RECIPES;

export const AUDIO = {
  /** Level of the final output compressor that keeps stacked sounds from clipping. */
  compressor: { threshold: -14, knee: 12, ratio: 6, attack: 0.003, release: 0.2 },
  /** Seconds the master/bus level takes to glide to a new value (avoids clicks when muting). */
  volumeSmoothing: 0.02,
  /** Most one-shots at once; past this the quietest is dropped (or the new one, if it is the quietest). */
  maxVoices: 10,
  /** Level a one-shot's envelope fades to at its end (an exponential ramp cannot reach 0). */
  silenceGain: 0.0001,
  /** Extra seconds before a one-shot's oscillators are stopped, so the tail is never cut. */
  stopPadding: 0.05,
  /** Seconds to fade a dropped voice out. */
  evictFade: 0.02,
  /** Share of the Push tap level used in auto Push, so the rhythm is present but quiet. */
  autoPushGainShare: 0.5,
  /** Seconds of the shared white-noise buffer (made once; played from a random offset). */
  noiseSeconds: 2,
  /** Bump: loudness share and pitch factor for the weakest and the full-strength bump. */
  bump: { impactForFull: 6, minGainShare: 0.35, pitchLight: 1.35, pitchHard: 0.8 },
  /** Dev key mute etc. live in config/keyBindings.ts. */
} as const;

/** The continuous rolling rumble: a low oscillator plus filtered noise, one fixed graph whose values follow speed. */
export const ROLLING_LOOP = {
  /** Speed (m/s) that gives the loudest, highest rumble (about Boost top speed). */
  speedForFull: 15,
  /** Below this speed (m/s) the loop is silent. */
  minSpeed: 0.3,
  /** Loop level at `minSpeed` and at `speedForFull` (0..1). */
  minGain: 0.04,
  maxGain: 0.3,
  /** Low rumble pitch (Hz) at the slowest and fastest. */
  rumbleHzMin: 38,
  rumbleHzMax: 85,
  rumbleWave: "triangle" as OscillatorType,
  /** Share of the loop level for the rumble tone; the rest is noise. */
  rumbleShare: 0.6,
  /** Noise filter centre (Hz) at the slowest and fastest, and its resonance. */
  noiseHzMin: 250,
  noiseHzMax: 1400,
  noiseQ: 0.8,
  /** Seconds the level and pitch glide to a new value. */
  smoothing: 0.08,
  /** Seconds to fade out when the Tyre is lost (or the race ends). */
  fadeOut: 0.15,
  /** How often (s) the loop values are updated; no need to touch the audio graph every frame. */
  updateInterval: 0.05,
} as const;

/** The low rushing layer while Boost is held. */
export const BOOST_LOOP = {
  noiseHz: 700,
  noiseQ: 0.7,
  gain: 0.3,
  /** Seconds to fade in and out. */
  fadeIn: 0.12,
  fadeOut: 0.25,
} as const;

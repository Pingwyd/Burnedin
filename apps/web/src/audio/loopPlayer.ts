import { BOOST_LOOP, ROLLING_LOOP } from "../config/audio";
import type { AudioEngine } from "./audioEngine";
import type { LoopState } from "./soundCues";
import { rollingMapping, type RollingValues } from "./soundMapping";

interface Graph {
  rollingGain: GainNode;
  rumble: OscillatorNode;
  noiseFilter: BiquadFilterNode;
  boostGain: GainNode;
}

/**
 * The two continuous sounds: the rolling rumble (pitch and level follow speed) and the Boost rush.
 * One fixed node graph is built on first use; after that only its parameters change, and only every
 * `ROLLING_LOOP.updateInterval` seconds. Allocates nothing per call.
 */
export class LoopPlayer {
  private graph: Graph | null = null;
  private readonly values: RollingValues = { gain: 0, rumbleHz: 0, noiseHz: 0 };
  private nextUpdate = 0;
  private wasBoosting = false;
  private wasRolling = false;

  constructor(private readonly engine: AudioEngine) {}

  update(speed: number, state: LoopState): void {
    const { engine } = this;
    const ctx = engine.context;
    if (ctx === null || !engine.running) return;
    const now = ctx.currentTime;
    const changed = state.rolling !== this.wasRolling || state.boosting !== this.wasBoosting;
    if (!changed && now < this.nextUpdate) return;
    this.nextUpdate = now + ROLLING_LOOP.updateInterval;
    const g = (this.graph ??= this.build(ctx));
    this.wasRolling = state.rolling;
    this.wasBoosting = state.boosting;

    const v = rollingMapping(speed, this.values);
    const smooth = state.rolling ? ROLLING_LOOP.smoothing : ROLLING_LOOP.fadeOut;
    g.rollingGain.gain.setTargetAtTime(state.rolling ? v.gain : 0, now, smooth);
    g.rumble.frequency.setTargetAtTime(v.rumbleHz, now, ROLLING_LOOP.smoothing);
    g.noiseFilter.frequency.setTargetAtTime(v.noiseHz, now, ROLLING_LOOP.smoothing);
    g.boostGain.gain.setTargetAtTime(state.boosting ? BOOST_LOOP.gain : 0, now, state.boosting ? BOOST_LOOP.fadeIn : BOOST_LOOP.fadeOut);
  }

  /** Fades both loops out now. */
  stop(): void {
    this.update(0, { rolling: false, boosting: false });
  }

  private build(ctx: AudioContext): Graph {
    const bus = this.engine.loopBus!;
    const noise = this.engine.noiseBuffer;
    // Rolling: low oscillator + band-passed noise, both into one gain that starts silent.
    const rollingGain = ctx.createGain();
    rollingGain.gain.value = 0;
    rollingGain.connect(bus);
    const rumble = ctx.createOscillator();
    rumble.type = ROLLING_LOOP.rumbleWave;
    rumble.frequency.value = ROLLING_LOOP.rumbleHzMin;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = ROLLING_LOOP.rumbleShare;
    rumble.connect(rumbleGain);
    rumbleGain.connect(rollingGain);
    rumble.start();
    const noiseFilter = this.startNoise(ctx, noise, "bandpass", ROLLING_LOOP.noiseHzMin, ROLLING_LOOP.noiseQ, 1 - ROLLING_LOOP.rumbleShare, rollingGain);
    // Boost: its own band-passed noise, silent until Boost.
    const boostGain = ctx.createGain();
    boostGain.gain.value = 0;
    boostGain.connect(bus);
    this.startNoise(ctx, noise, "bandpass", BOOST_LOOP.noiseHz, BOOST_LOOP.noiseQ, 1, boostGain);
    return { rollingGain, rumble, noiseFilter, boostGain };
  }

  private startNoise(ctx: AudioContext, buffer: AudioBuffer | null, type: BiquadFilterType, freq: number, q: number, level: number, out: AudioNode): BiquadFilterNode {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    source.start();
    return filter;
  }
}

import { AUDIO, type SfxName } from "../config/audio";
import type { AudioEngine } from "./audioEngine";
import { LoopPlayer } from "./loopPlayer";
import { SfxPlayer } from "./sfxPlayer";
import type { LoopState, SoundCue } from "./soundCues";
import { bumpMapping } from "./soundMapping";

/** The real `SoundCue`: procedural Web Audio sounds. `played` counts cues that actually sounded (read it in dev tools). */
export class WebAudioSoundCues implements SoundCue {
  readonly played: Partial<Record<SfxName, number>> = {};
  private readonly sfx: SfxPlayer;
  private readonly loopPlayer: LoopPlayer;

  constructor(engine: AudioEngine) {
    this.sfx = new SfxPlayer(engine);
    this.loopPlayer = new LoopPlayer(engine);
  }

  private play(name: SfxName, gain = 1, pitch = 1): void {
    if (this.sfx.play(name, gain, pitch)) this.played[name] = (this.played[name] ?? 0) + 1;
  }

  bump(impact: number): void {
    const { gain, pitch } = bumpMapping(impact);
    this.play("bump", gain, pitch);
  }
  scrape(): void {
    this.play("scrape");
  }
  countdownTick(): void {
    this.play("countdownTick");
  }
  raceStarted(): void {
    this.play("go");
  }
  push(auto: boolean): void {
    this.play("push", auto ? AUDIO.autoPushGainShare : 1);
  }
  boostStart(): void {
    this.play("boostStart");
  }
  wobbleStart(): void {
    this.play("wobbleStart");
  }
  wobbleSaved(): void {
    this.play("wobbleSaved");
  }
  lostTyre(): void {
    this.play("lostTyre");
  }
  recovered(): void {
    this.play("recovered");
  }
  checkpoint(): void {
    this.play("checkpoint");
  }
  lapCompleted(): void {
    this.play("lapCompleted");
  }
  checkpointMissed(): void {
    this.play("checkpointMissed");
  }
  finished(): void {
    this.play("finished");
  }
  loops(speed: number, state: LoopState): void {
    this.loopPlayer.update(speed, state);
  }
  stopLoops(): void {
    this.loopPlayer.stop();
  }
}

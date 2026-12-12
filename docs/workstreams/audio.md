# Audio workstream

## Current state
First sound effects exist, all made in code with Web Audio (no audio files, no download weight). They play for the player only. No music, no ambient, no AI-Racer sounds, no settings-screen rows for volume yet.

## What was built (all in `apps/web/src`)
- `audio/soundCues.ts`: `SoundCue` interface (one method per cue plus `loops(speed, state)` and `stopLoops()`); `NO_SOUND` silent default (tests use `{ ...NO_SOUND, ... }`).
- `audio/audioEngine.ts`: the one `AudioContext`, buses (sfx, loops) -> master gain -> compressor. `unlock()`, `suspend()`, `resume()`, `setHidden()`, `setVolumes()`. Made only on first gesture.
- `audio/sfxPlayer.ts` + `config/audio.ts` `SFX_RECIPES`: each one-shot is a data recipe (tone and noise layers with envelopes). `audio/voiceLimiter.ts`: per-cue throttle (`minGap`) and the voice cap (drops the quietest).
- `audio/loopPlayer.ts`: rolling rumble and Boost rush, one persistent graph; parameters updated every `ROLLING_LOOP.updateInterval` s.
- `audio/soundMapping.ts`: pure maths (speed -> rolling pitch/level, impact -> bump level/pitch, master level, racer state -> loops).
- `audio/audioRouting.ts`: `routeSoundEvents` (player's events -> cues) and `updateLoopCues` (per frame). Bump, scrape, tick and GO are still routed in `feedback/contactRouting.ts`.
- `audio/webAudioSoundCues.ts`: the real `SoundCue`; `cues.played` counts cues that sounded (dev check).
- `audio/audioSetup.ts`: `installAudio(settings)` in `main.ts`: gesture unlock, `visibilitychange`, M mute key. Dev: `window.burnedin.audio` = `{ engine, cues }`.
- `settings.ts`: `masterVolume`, `sfxVolume`, `muted` (old saves load with defaults). `config/audioSettings.ts` has the defaults. `game.ts` has three added lines (route events, update loops, `stopLoops()` on reset).

## Sounds and triggers
countdownTick (`countdownTick`), go (`raceStarted`), bump (`racerBump`, level/pitch by impact), scrape (`kidScrape`, `racerScrape`), push (`push`; auto at half level), boostStart (`boostStart`) plus a Boost rush loop while state is Boost, wobbleStart (`stateChange` to Wobble), wobbleSaved (`meterGain` reason `wobbleSaved`, i.e. Wobble back to Rolling), lostTyre (`lostTyre`), recovered (`recovered`), checkpoint, checkpointMissed, lapCompleted, finished (`raceFinished`). Rolling rumble: on in Rolling, Wobble, Collision, Boost; speed sets pitch and level; fades on Lost Tyre.

## Swapping in recorded samples
Keep `SoundCue` and the routing. Replace `SfxPlayer.play(name, gain, pitch)` with a player that starts an `AudioBufferSourceNode` per cue name (decode once, same sfx bus, same `VoiceLimiter`). For loops, swap `LoopPlayer.build()` for looping buffers with `playbackRate` following speed. Recipes can stay as fallback.

## Gotchas
- **Mobile unlock:** Chrome only counts `pointerup`, `touchend` and `keydown` (not touch `pointerdown`) as a gesture, so `audioSetup.ts` listens to all four until the context is `running`.
- **Pause seam (done):** `audio/audioControl.ts` `AudioControl { suspend, resume, applySettings }`; `pause/pauseAudio.ts` wraps the pause hooks (suspend on pause, resume only when the game itself resumes). `main.ts` sets `game.audio`. Originally: the pause menu should call `audio.engine.suspend()` on pause and `resume()` on unpause. The tab-hidden silence is separate (`setHidden`), so showing the tab never undoes a pause. `installAudio` returns the handle; `Game.sound` only holds the cues, so pass the handle (or `engine`) to the pause code.
- **Settings seam (done):** the Sound group (top of the settings screen) goes through `ui/soundSettings.ts` (save, `applySettings`, throttled preview blip). Originally: the settings screen sets `settings.masterVolume / sfxVolume / muted`, saves, then calls `audio.applySettings()`.
- Throttles use the audio clock, so stepping frames by hand faster than real time drops repeated cues (expected).
- Tests use a fake `AudioContext`; real sound output is untested by machine, only by ear.

## Suggested next task
Wire volume sliders and a mute switch into the settings screen; listen on a phone and tune `SFX_RECIPES` levels; then AI-bump thuds near the camera (attenuate by distance), an ambient street bed and surface-dependent rolling.

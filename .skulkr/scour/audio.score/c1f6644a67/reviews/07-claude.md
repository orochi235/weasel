# Findings: audio_3

## A stream's `rate` outside a media element's supported range throws from the voice's start, or from `setRate`
- where: packages/audio/src/streamStarter.ts:91 (createStreamStarters → starter.start, `voice.retune`)
- scenario: `engine.stream(url, { rate: 20 })`, or `handle.setRate(0.05)` on a running stream. The engine accepts any positive finite rate (`checkRate`), but `HTMLMediaElement.playbackRate` throws `NotSupportedError` outside its range (Chromium: 0.0625 to 16). From `start`, the voice is torn down as `failed` and the error is rethrown out of the scheduler's pass; from `setRate`, the call throws a DOMException after the voice's rate is already stored. A buffer voice at the same rate plays. The fix is to clamp the rate the element gets to what it accepts, or refuse it at `stream`/`setRate` with the package's own `RangeError`.
- evidence: read (the browser range is from the HTML media spec as Chromium implements it, not run here)
- severity: low
- fix: packages/audio/src/streamStarter.ts
- size: line
- cause: element playbackRate range narrower than checkRate
- confidence: likely

## `createScore` does not check its bar options, so a NaN `gain` or `tonic` fails on every step at play time instead of at the call
- where: packages/audio/src/score.ts:56 (createScore), packages/audio/src/scoreBar.ts:79 (scoreBar)
- scenario: `createScore(engine, { mood, gain: NaN })` (or `tonic: NaN`, e.g. from a slider's empty field). The constructor checks only the mood. `scoreBar` writes a note gain or MIDI pitch of NaN into every event, `setEvents` checks only steps, and from `start()` on, every step's `playNote` throws a `RangeError` that the pattern player rethrows from the scheduler pass, step after step, while the score plays silence and `isPlaying()` stays true. The rest of the package checks a patch where it is written, not when it comes due (see `SynthStarters.note`). `createScore` should validate `gain` (finite, 0 or more) and `tonic` (finite) when called.
- evidence: read
- severity: low
- fix: packages/audio/src/score.ts, packages/audio/src/scoreBar.ts
- size: function
- cause: bar options not validated at construction
- confidence: likely

## Files read
packages/audio/src/score.ts
packages/audio/src/scoreBar.ts
packages/audio/src/scoreMood.ts
packages/audio/src/soundCache.ts
packages/audio/src/spatialize.ts
packages/audio/src/streamStarter.ts
packages/audio/src/synthStarters.ts
packages/audio/src/synthVoice.ts
packages/audio/src/tickTimer.ts

<!-- done: 2 findings, files read: 9 -->

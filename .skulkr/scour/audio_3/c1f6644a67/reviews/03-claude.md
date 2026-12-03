# Findings: audio_3

## `clear()` leaves in-flight loads running, so they repopulate the cache after it was cleared
- where: packages/audio/src/soundCache.ts:86 (clear), packages/audio/src/soundCache.ts:52 (load task)
- scenario: `cache.load('a.mp3')` is in flight and the consumer calls `cache.clear()` (for example on teardown, or to drop a sound set). The fetch then resolves, and the task runs `store(buffer)`, `byUrl.set(url, …)` and `urlById.set(…)` after the clear. The decoded buffer is held again, and a later `load('a.mp3')` returns that handle without fetching. A cleared cache should hold nothing until a fresh call asks for it. `clear` does not touch `inflight` and has no generation check, so a pending load cannot tell that a clear happened before it landed. `free` has the same gap for a url whose load hasn't resolved yet, though no handle exists to free at that point.
- evidence: read
- severity: low
- fix: packages/audio/src/soundCache.ts
- size: function
- cause: no generation/epoch check across clear
- confidence: sure

## Brown noise is flat below about 150 Hz, not -6 dB/octave "down to a few Hz"
- where: packages/audio/src/synthVoice.ts:46 (noiseSamples)
- scenario: `playNoise({ noise: 'brown' })`. The integrator `y = (y + 0.02·w) / 1.02` is a one-pole lowpass with its pole at 1/1.02 ≈ 0.980. Its corner is −ln(0.980)·fs/2π, about 140 Hz at 44.1 kHz and 150 Hz at 48 kHz. Below that corner the spectrum is flat, like white noise. The comment claims −6 dB/octave "down to a few Hz", and `NoiseColor` documents brown as falling 6 dB an octave. In fact the bass region, which is what brown noise is used for (rumble, wind), is missing about 5 octaves of rise. The corner also moves with the context's sample rate. A leakier integrator (a pole near 0.999) would put the corner at a few Hz.
- evidence: read (worked out from the recurrence; not measured)
- severity: low
- fix: packages/audio/src/synthVoice.ts
- size: line
- cause: integrator leak too large
- confidence: likely

## `checkListener` accepts negative distances and rolloff, and a negative `refDistance` silences a source at the listener
- where: packages/audio/src/spatialize.ts:29 (checkListener), packages/audio/src/spatialize.ts:77 (spatialize inverse branch)
- scenario: `setListener(at, { refDistance: -1 })` passes `checkListener`, because it checks only finiteness. In `spatialize`, a source at the listener has distance 0, which is greater than −1. So the inverse branch runs: gain = −1 / (−1 + 1·(0 − (−1))) = −1/0 = −Infinity, which clamps to 0, and the nearest possible source is silent. A negative `rolloffFactor` gives gain above 1, which clamps to 1, so distance has no effect. A `PannerNode`, whose model this follows, throws a `RangeError` on a negative `refDistance`, `maxDistance` or `rolloffFactor`. Here they are accepted and turned into silence or a constant gain.
- evidence: read
- severity: low
- fix: packages/audio/src/spatialize.ts
- size: line
- cause: finiteness-only validation
- confidence: sure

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

<!-- done: 3 findings, files read: 9 -->

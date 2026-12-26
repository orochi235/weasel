## A gain or position change leaves a scheduled quietest steal aimed at the old victim
- where: packages/audio/src/voices.ts:321 (poolGain)
- scenario: On a quietest bus with a limit of two, play two held notes with gains 0.2 and 0.8. Let the scheduler dispatch a third note ahead of its start, then give the 0.2 note gain 1 before that start. The first note still has its scheduled cut, though the second note is now quieter. The gain update writes to the pool record, but interval planning reads the voice directly and has not been rerun.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts
- size: function
- cause: rank updates do not invalidate pending steals
- confidence: sure

## An already-started worklet note and a late node voice can both hold a one-voice bus indefinitely
- where: packages/audio/src/voices.ts:169 (startVoice)
- scenario: On a worklet-enabled bus with a limit of one, book a looping buffer at 200 ms and a held worklet note at 300 ms. Stall the main thread before either start enters the lookahead window and resume at 400 ms. The processor starts the held note without a node hold and sends no over notice. The scheduler fires the buffer first, seats it at 400 ms with no known rival, then admits the already-sounding note without enforcing the limit. Both keep sounding after the main thread recovers.
- evidence: read
- severity: high
- fix: packages/audio/src/voiceSlots.ts
- size: design
- cause: late node claims and remote catch-up use incomplete sets of sounding voices
- confidence: sure

## An immediate worklet stop can suppress both completion callbacks
- where: packages/audio/src/voices.ts:150 (startVoice)
- scenario: Call playNote and stop its handle in the same task on a loaded worklet engine, with both callbacks supplied. If the processor consumes both posts before its next block, it correctly marks the note unheard. The synchronous teardown already cleared voice.source, so the later onended handler enters the unheard branch but teardown no longer reports onDrop. onDone is also skipped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the rendered outcome arrives after callback bookkeeping has been cleared
- confidence: sure

## Node voices stolen at their start can miss both completion callbacks
- where: packages/audio/src/voices.ts:355 (teardown)
- scenario: On the default node backend with a limit of one, book two notes at the same due time, and let the scheduler dispatch them at that time with the context clock unchanged. The second claim immediately tears down the first. The clock test does not classify the first as unheard because now equals its start. Its later onended handler does classify it as unheard because its cut equals its start, but the source was already cleared and neither callback fires.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: immediate teardown and onended classify first-sample cuts differently
- confidence: sure

## Listener movement can take an entire gain ramp to affect distance attenuation
- where: packages/audio/src/voices.ts:326 (place)
- scenario: Start a note, call setGain with a five-second ramp, then move the listener beyond the audible distance halfway through. The panner updates immediately, but place ramps the old audible level down to zero over the remaining 2.5 seconds. Distance gain should apply to the current ramp level at the listener update, and continue multiplying the ramp thereafter. Calling setPan to leave positional mode has the same delayed distance-gain change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spatial gain only scales the destination of an in-progress ramp
- confidence: sure

## Retuning a worklet noise voice upward folds high frequencies into the audible band
- where: packages/audio/src/voiceKernel.ts:213 (createNoiseKernel)
- scenario: Render a 48 kHz noise voice at rate 2, or raise its pitch an octave with detune 1200. The integer read positions simply select every second sample, and the linear interpolation contributes no filtering. Noise above 12 kHz in the original loop folds down instead of being removed before resampling, changing the spectrum of pitched colored noise. This also affects renderNoise.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: design
- cause: resampling has no rate-dependent anti-alias filter
- confidence: sure

## A swept filter can output stale filter state at a bypass or silence cutoff
- where: packages/audio/src/voiceKernel.ts:85 (filterStage)
- scenario: Use a lowpass voice filter with a negative envelope amount that sweeps the cutoff down through 0 Hz during a sounding note. At 0 Hz biquadCoefficients returns an all-zero filter, yet the sample still includes z1 computed for the preceding nonzero cutoff, and the next can include old z2. A sweep up to Nyquist similarly adds the old filter state to a sample where the coefficients now specify unity gain.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: function
- cause: cutoff updates reuse state that already incorporates previous coefficients
- confidence: sure

## Starts and steals within one sample can disagree about whether the victim ever sounded
- where: packages/audio/src/worklet/voiceMixer.ts:56 (createVoiceMixer)
- scenario: At 48 kHz, book two held notes on a one-voice bus at 1000 ms and 1000.005 ms. Main-thread slot planning gives the first note a positive sounding interval. The worklet rounds both starts and the cut to the same frame, never renders a sample for the first note and reports an unheard drop. The second note takes the sample at 1000 ms even though its own time is later.
- evidence: read
- severity: low
- fix: packages/audio/src/voiceSlots.ts, packages/audio/src/worklet/voiceProcessor.gen.ts
- size: design
- cause: nearest-frame rounding differs from the first sample on or after the scheduled time
- confidence: sure

## Files read

packages/audio/src/types.ts
packages/audio/src/voiceChains.ts
packages/audio/src/voiceDrops.ts
packages/audio/src/voiceKernel.ts
packages/audio/src/voicePool.ts
packages/audio/src/voiceSlots.ts
packages/audio/src/voices.ts
packages/audio/src/worklet/loadVoiceProcessor.ts
packages/audio/src/worklet/protocol.ts
packages/audio/src/worklet/voiceGuard.ts
packages/audio/src/worklet/voiceMixer.ts
packages/audio/src/worklet/voiceProcessor.gen.ts
packages/audio/src/worklet/voiceProcessor.ts
packages/audio/src/worklet/workletVoices.ts
<!-- done: 8 findings, files read: 14 -->

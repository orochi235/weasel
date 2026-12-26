## A resumed bus fade restarts from silence at the wrong gain
- where: packages/audio/src/buses.ts:131 (createBusGraph.apply)
- scenario: Fade a bus from 1 to 0.5 over one second, mute it at 250 ms, then unmute it at 500 ms. At unmute the original automation would hold 0.75, but the mute has overwritten the fader with 0, so the remaining half-second ramps from 0 to 0.5. The audible envelope dips below even its final target. The bus should resume the gain trajectory that the mute masked.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the bus gain ramp and audibility gate share one parameter
- confidence: sure

## Closing a borrowed context strands scheduled callbacks until engine disposal
- where: packages/audio/src/createAudioEngine.ts:283 (createAudioEngine)
- scenario: Schedule a callback well beyond the lookahead, then close the caller-owned context while retaining the engine. The close hook stops the scheduler, whose stop preserves the queue. The clock will never resume, and schedule also continues to append callbacks after close. These closures and their captured data stay retained until keyed cancellation or explicit disposal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: permanent closure is treated as a restartable scheduler stop
- confidence: sure

## Mutating the caller's listener point changes the engine without moving existing voices
- where: packages/audio/src/createAudioEngine.ts:351 (createAudioEngine.setListener)
- scenario: Set the listener from a mutable player-position object and start a looping positional voice. Update the object's x coordinate during simulation without calling setListener again, then start a second voice at the same source position. The new voice uses the mutated listener while the loop still plays with the previous pan and attenuation. Both should use the last submitted listener until setListener is called again. The options object has the same aliasing issue.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: listener inputs retained by reference
- confidence: sure

## A custom clock can be paired with a cancellation function that cannot cancel it
- where: packages/audio/src/createAudioEngine.ts:223 (engineClock)
- scenario: Supply the documented setTimer-only override using a custom one-shot timer that returns an object token. Disposing the engine passes that token to the native clearTimeout, leaving the custom callback and its captures live until its deadline. The API should require a matching clearTimer for a custom timer or represent the pair as one option. Standalone bus insert chains accept the same mismatched pair.
- evidence: read
- severity: low
- fix: packages/audio/src/types.ts, packages/audio/src/inserts.ts
- size: design
- cause: timer and cancellation injected independently
- confidence: sure

## Envelope evaluation before onset returns a negative or infinite amplitude
- where: packages/audio/src/envelope.ts:40 (heldLevel)
- scenario: An envelope preview evaluates against elapsed time since a scheduled onset. One millisecond before onset, the default attack gives -0.2. With attack set to zero, the same query divides by zero and gives negative infinity. The note has not begun and should be silent in either case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the attack interpolation extends left of onset
- confidence: sure

## A callback scheduled inside lookahead fires while audio is suspended
- where: packages/audio/src/createAudioEngine.ts:319 (createAudioEngine.schedule)
- scenario: Suspend a running context, then call schedule(engine.now() + 30, fire) with the default 100 ms lookahead. The scheduler remains running, so its microtask calls fire while the context is suspended. If fire hands the supplied time to play as documented, the voice is dropped as locked. The callback should wait until the context can start audio again.
- evidence: read
- severity: medium
- fix: packages/audio/src/resumeWatch.ts
- size: function
- cause: suspension leaves the scheduler's lookahead active
- confidence: sure

## Freeing a foreign sound handle changes its later drop diagnostic
- where: packages/audio/src/createAudioEngine.ts:310 (createAudioEngine.free)
- scenario: Pass a sound registered by engine A to engine B's free, then attempt to play it on B. B's cache never owned or freed the buffer, but bufferStarter reports that the sound was freed because B marked it before checking its cache. It should still identify the sound as unknown to B.
- evidence: read
- severity: low
- fix:
- size: line
- cause: freed bookkeeping is independent of cache ownership
- confidence: sure

## Settlement can hang on a bypass ramp erased by a suspended edit
- where: packages/audio/src/insertPump.ts:48 (createInsertPump.settle)
- scenario: Bypass an inserted effect while running, suspend before the crossfade ends, then clear the chain. Clear removes the slot synchronously because suspended structural edits use a zero fade. The settled promise still waits for the removed slot's bypass deadline and cannot resolve until resume, although the chain is empty and the ramp has been disconnected.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: design
- cause: bypass deadlines have no slot ownership or cancellation
- confidence: sure

## Independent pending moves remove the older moved effect first
- where: packages/audio/src/insertPlan.ts:70 (nextStep)
- scenario: While a splice-in fade keeps the pump busy, start with live order A, B, C, D, E. Move A after B, then move C after D. The plan preserves B, D and E, but takes A out first because it scans live order. The slot policy says the most recently moved effect, C, should leave first. This changes which effect temporarily drops out first during playback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: removal selection ignores move stamps after selecting the kept run
- confidence: sure

## The analyser underreports RMS when peaks exceed full scale
- where: packages/audio/src/analyser.ts:74 (createAnalyserTap.level)
- scenario: Tap a bus carrying a signal at amplitude 1.2 for half the sampled window and silence for the other half. The window's RMS is about 0.849 and fits the documented 0..1 output range, but the meter shows about 0.707. Samples are clipped individually before RMS, so peaks above full scale are hidden even when the result itself would fit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: saturation applied to samples before RMS
- confidence: sure

## Resampling a short impulse can change the advertised wet level
- where: packages/audio/src/effects.ts:107 (createReverbEffect)
- scenario: With normalize disabled, use a one-frame 48 kHz unit impulse as a unity convolution response. In a 48 kHz context it has sum 1. In a 96 kHz context the resampler emits 0.5 plus approximately 0.317, so the DC wet gain drops about 1.8 dB. The advertised level preservation fails because the interpolation kernel extends outside the retained output window.
- evidence: read
- severity: low
- fix: packages/audio/src/resample.ts
- size: function
- cause: truncating the resampled tail loses kernel area
- confidence: sure

## Long compressor release settings are silently cut to one second
- where: packages/audio/src/effects.ts:231 (createCompressorEffect)
- scenario: Set release to 2000 ms for a slow gain recovery. The effect forwards 2 seconds to DynamicsCompressorNode.release, which has a 1-second maximum, so release takes place at the shorter setting. The options document only the units, leaving callers no way to distinguish an unsupported setting from an applied one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compressor parameter ranges are neither stated nor checked
- confidence: sure

## Files read

packages/audio/src/analyser.ts
packages/audio/src/audioTime.ts
packages/audio/src/biquad.ts
packages/audio/src/buses.ts
packages/audio/src/createAudioEngine.ts
packages/audio/src/effects.ts
packages/audio/src/envelope.ts
packages/audio/src/impulse.ts
packages/audio/src/index.ts
packages/audio/src/insertPlan.ts
packages/audio/src/insertPump.ts

<!-- done: 12 findings, files read: 11 -->

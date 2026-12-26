## Spectrum bands can omit the highest FFT bin
- where: packages/audio/src/analyser.ts:96 (bands)
- scenario: Request 49 bands at the default FFT size of 2048. The upper boundary is computed by multiplying 49 by the rounded quotient 1024 / 49, which is just below 1024. Flooring it gives 1023, so the highest bin is absent even when it is the only bin with energy. The bands should cover the complete spectrum.
- evidence: read
- severity: low
- fix: packages/audio/src/analyser.ts
- size: line
- cause: rounded bin width reused for the final boundary
- confidence: sure

## A closed engine context retains scheduled callbacks and accepts more
- where: packages/audio/src/createAudioEngine.ts:283 (createAudioEngine)
- scenario: Supply an owned AudioContext, schedule a callback several seconds out, and close that context directly. The close hook stops the scheduler, whose stop deliberately preserves its queue. The callback can never fire but remains retained, and subsequent engine.schedule calls keep adding to that queue until explicit engine disposal. Closing the context should invalidate the queue and prevent further bookings.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: function
- cause: permanent clock closure treated as a resumable scheduler stop
- confidence: sure

## A removed insert can leave settlement waiting for a bypass ramp that no longer exists
- where: packages/audio/src/insertPump.ts:48 (settle)
- scenario: Bypass a live effect, suspend the context before its bypass fade ends, and remove the effect while suspended. Once removal has disconnected the slot, call inserts.settled(). The edits made while suspended use zero fade, but the recorded bypass deadline still makes settle wait for resume. The ramp belonged to disconnected nodes, and the chain has already caught up.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts, packages/audio/src/insertPump.ts
- size: design
- cause: bypass deadlines lack slot ownership and invalidation
- confidence: sure

## An already ordered insert chain still pays cubic planning cost
- where: packages/audio/src/insertPlan.ts:50 (longestInOrder)
- scenario: Restore a large effect rack in order through InsertChain.add, or poll settled() after it finishes. For an increasing list every earlier slot is a predecessor candidate, and copying and inserting into its run of stamps takes time proportional to that run's length. A check with 256 ordered slots consequently copies about 2.8 million stamps, even when there is no move to plan. Repeating that work for each splice during restore can stall control updates and delay completion of the audible transitions.
- evidence: read
- severity: low
- fix: packages/audio/src/insertPlan.ts
- size: function
- cause: full subsequence scoring for an already ordered live list
- confidence: sure

## Reverb accepts impulse buffers it cannot use
- where: packages/audio/src/effects.ts:107 (createReverbEffect)
- scenario: Pass a six-channel room recording decoded from a surround file, or an impulse made with impulseResponse(ctx, 1, { channels: 6 }). Both are valid AudioBuffers for the declared options, but ConvolverNode.buffer rejects channel counts other than one, two or four. A mismatched sample rate also causes the whole input to be resampled before this rejection. The reverb boundary should describe and enforce its supported layouts before resampling.
- evidence: read
- severity: low
- fix: packages/audio/src/effects.ts
- size: function
- cause: unchecked native convolver channel constraint
- confidence: sure

## Reusing a listener position object can spatialize identical voices differently
- where: packages/audio/src/createAudioEngine.ts:351 (setListener)
- scenario: Give setListener a position object while a looping spatial voice plays. Update the same object's coordinates as a camera or player moves, then launch another voice at the same source position before calling setListener again. The new voice reads the mutated coordinates, while the existing voice keeps the gain and pan written by the last setter call. Both should read the same stored listener state. The direction in opts.right has the same aliasing problem.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: function
- cause: listener state aliases mutable caller input
- confidence: sure

## Custom timer handles can survive a canceled audio-clock wait
- where: packages/audio/src/audioTime.ts:34 (atAudioTime)
- scenario: Use AudioEngineOptions.setTimer with a timer service that returns an opaque cancellation handle and omit clearTimer, as the engine options permit. Start an insert fade and dispose the engine before it finishes. The default clearTimeout cannot cancel the service's timer, so its callback and captured graph state stay scheduled until the original deadline. If a running statechange rearms the wait before that deadline, the old callback can also clear the armed flag for the new timer and schedule an overlapping one.
- evidence: read
- severity: low
- fix: packages/audio/src/types.ts, packages/audio/src/createAudioEngine.ts, packages/audio/src/inserts.ts, packages/audio/src/audioTime.ts
- size: design
- cause: independent timer overrides and callbacks without arm identity
- confidence: likely

## Lookahead callbacks can fire during suspension and lose their sound
- where: packages/audio/src/createAudioEngine.ts:237 (engineClock)
- scenario: Suspend an unlocked context, then call engine.schedule(engine.now() + 50, when => engine.play(sound, { when })) with the default 100 ms lookahead. The scheduler stays running and flushes that callback against the frozen clock. The play call drops the voice as locked, and the event is gone when the context resumes. A callback booked against the stopped clock should remain queued for resume as the engine's scheduling contract describes.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts, packages/audio/src/resumeWatch.ts
- size: function
- cause: scheduler keeps dispatching during context suspension
- confidence: sure

## Writing an unchanged playback rate erases a one-shot's known end
- where: packages/audio/src/createAudioEngine.ts:118 (bufferStarter)
- scenario: Play a finite one-shot at the default rate, then write setRate(1) or setDetune(0) while it plays, as a control binding can do. The sample's end is unchanged, but the engine now models it as infinite until the main thread processes onended. With a full bus and another voice booked within lookahead for just after that end, the planner can schedule an unnecessary cut. If the main thread is busy across the boundary, the audio thread executes the cut before onended can correct the plan.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: function
- cause: every tuning write discards the predicted end
- confidence: likely

## Freeing a foreign handle changes an unknown-sound diagnostic to a freed-sound diagnostic
- where: packages/audio/src/createAudioEngine.ts:310 (free)
- scenario: Load a sound on engine A and accidentally call engine B's free(handle) during a context change. B's cache has never contained the buffer and its free does nothing. B nevertheless adds the handle to its freed set, so a subsequent play on B diagnoses a previously freed sound instead of a handle from outside B, while A still plays it.
- evidence: read
- severity: low
- fix: packages/audio/src/createAudioEngine.ts
- size: line
- cause: freed marker recorded without checking cache ownership
- confidence: sure

## The response helper plots an aliased filter response past Nyquist
- where: packages/audio/src/biquad.ts:147 (biquadResponseDb)
- scenario: Plot a 32 kHz context's filter over a fixed 20 Hz to 20 kHz display, as when comparing a native filter response with the helper's result. At 20 kHz the helper returns the magnitude at the mirrored 12 kHz frequency. BiquadFilterNode.getFrequencyResponse marks that probe out of range with NaN. The helper makes that part of the plot appear to be a valid part of the filter's audible response.
- evidence: read
- severity: low
- fix: packages/audio/src/biquad.ts
- size: line
- cause: periodic transfer-function evaluation without a Nyquist domain check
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

<!-- done: 11 findings, files read: 11 -->

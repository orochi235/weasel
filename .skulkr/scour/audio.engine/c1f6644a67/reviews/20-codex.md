## Some analyser band counts omit the highest FFT bin
- where: packages/audio/src/analyser.ts:96 (bands)
- scenario: Ask for 49 bands on the default 2048-point FFT. The final upper boundary evaluates to `floor(49 * (1024 / 49)) === 1023`, so the average never reads bin 1023. All 1024 bins should contribute to the bands.
- evidence: read
- severity: low
- fix: packages/audio/src/analyser.ts
- size: line
- cause: rounded fractional bin width used at the final boundary
- confidence: sure

## Scheduled callbacks can fire while the context is suspended
- where: packages/audio/src/createAudioEngine.ts:319 (schedule)
- scenario: Suspend the engine's context, then call `engine.schedule(engine.now() + 20, when => engine.play(sound, { when }))` with the default 100 ms lookahead. The scheduler's microtask fires while the clock is stopped, and `play` drops the sound as locked. The documented callback should receive its original time after resume.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts, packages/audio/src/resumeWatch.ts, packages/audio/src/scheduler.ts
- size: function
- cause: lookahead dispatch stays enabled during suspension
- confidence: sure

## Closing a supplied context strands pending voice handles
- where: packages/audio/src/createAudioEngine.ts:283 (createAudioEngine onClose)
- scenario: Book a buffer voice a second ahead, then close the supplied context before the booking enters lookahead. The close handler stops the scheduler but leaves its queue and the live booking intact. The handle continues to report `isPlaying()` and its `onDrop` never runs, even though this context can never play it.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: function
- cause: terminal close treated as a reversible scheduler stop
- confidence: sure

## Stream options can book a media element against the audio clock
- where: packages/audio/src/createAudioEngine.ts:317 (stream)
- scenario: Reuse `const opts: PlayOptions = { gain: 0.6, when: engine.now() + 2000 }` in `engine.stream(url, opts)`. This typechecks because omitting a property from an interface does not forbid it on an assigned variable. The whole options object reaches `voices.launch`, which delays starting the element until that booking enters lookahead. The streaming contract excludes `when`.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts, packages/audio/src/types.ts
- size: design
- cause: omitted fields remain structurally assignable and reach the shared voice launcher
- confidence: sure

## Reverb construction rejects surround impulse buffers
- where: packages/audio/src/effects.ts:107 (createReverbEffect)
- scenario: Load a six-channel room impulse or create one with `impulseResponse(ctx, 1, { channels: 6 })`, then pass it to `createReverbEffect`. The buffer type and public options accept it, and resampling keeps its channel count. The native convolver rejects anything outside one, two, or four channels. The public contract should state the supported channel layouts or define a conversion for a surround impulse.
- evidence: read
- severity: low
- fix: packages/audio/src/effects.ts
- size: line
- cause: convolver channel restriction omitted from the impulse contract
- confidence: sure

## Reversing a bypass during suspension leaves settlement waiting on the canceled fade
- where: packages/audio/src/insertPump.ts:105 (hold)
- scenario: Bypass a settled slot, suspend the context before the bypass fade ends, then call `slot.bypass(false)`. The second edit steps both gains immediately and cancels the first fade. The pump still holds the first fade's deadline, so `chain.settled()` cannot resolve while the context remains suspended even though the route and gains already match the latest edit.
- evidence: read
- severity: medium
- fix: packages/audio/src/insertPump.ts, packages/audio/src/inserts.ts
- size: design
- cause: one monotonic deadline cannot retire a superseded slot ramp
- confidence: sure

## Reapplying a buffer's playback rate can cause an unnecessary voice steal
- where: packages/audio/src/createAudioEngine.ts:118 (bufferStarter)
- scenario: On a quietest-steal bus with limit two, play a loud short sample and a quiet sustained sound. Reapply the short sample's current rate, then book a third sound inside lookahead for just after the short sample naturally ends. The planner treats the short sample as lasting indefinitely and schedules a stop on the quiet sustained sound. If the main thread stalls across both times, the audio thread executes the stop before the short sample's `ended` callback can undo it. All three sounds fit without a steal.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts, packages/audio/src/voices.ts
- size: function
- cause: unchanged playback rate invalidates a known buffer end
- confidence: likely

## Mutating a listener position changes new voices but leaves existing voices at the old position
- where: packages/audio/src/createAudioEngine.ts:351 (setListener)
- scenario: Pass a mutable camera position to `setListener` and start an audible spatial voice. Update that camera object's `x` before the next `setListener` call, and start another voice at the first voice's source position. The newcomer reads the new coordinates through the retained reference, while the existing voice keeps the pan and gain calculated at the last setter call. The two voices should spatialize against the same committed listener position.
- evidence: read
- severity: low
- fix: packages/audio/src/createAudioEngine.ts
- size: line
- cause: caller-owned position and spatial options retained by reference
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

<!-- done: 8 findings, files read: 11 -->

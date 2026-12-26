## Changing gain after lookahead picks a victim leaves the wrong voice scheduled to be stolen
- where: packages/audio/src/voices.ts:321 (poolGain)
- scenario: On a quietest bus with limit two, hold A at 0.1 and B at 0.4. Book C 80 ms out and let the scheduler seat it, cutting A at C's start. Set A's gain to 0.9 before C starts. The former victim still stops even though B now has the lowest gain. On the worklet path, postponing the scheduler pass until after C starts makes the processor choose B for the same gain updates.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts
- size: function
- cause: gain updates only change the pool record, while the slot planner uses the live voice and keeps the old cut
- confidence: sure

## Stopping a same-frame worklet voice can lose both completion callbacks
- where: packages/audio/src/voices.ts:351 (teardown)
- scenario: On a worklet bus with limit one, issue two immediate notes in the same audio-clock tick before the first renders, with both callbacks on the first. Claiming the second's slot tears down the first and posts its stop ahead of the second note. The clock equals the first's scheduled start, so teardown sends no drop and clears its source. The mixer later reports the first as unheard. Its onended takes the drop branch but teardown now sees a null source and sends no callback. The first should report a single stopped drop.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts
- size: function
- cause: teardown discards the source before its authoritative unheard result arrives
- confidence: sure

## A delayed reply to an old worklet cut can prevent cancellation of a newer cut
- where: packages/audio/src/voiceSlots.ts:159 (readmitSlot)
- scenario: A cut of A for C reaches the worklet just after C begins and the guard has chosen a different victim, so it replies kept. Before that reply is delivered, the main thread replans after the guard's victim ends and posts a new future cut of A for D. The old reply clears A's new cut and written deadline. Cancel D before it starts. With both cut fields clear, the engine never withdraws the accepted cut on the worklet, which still stops A at D's former start.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/protocol.ts, packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/workletVoices.ts, packages/audio/src/worklet/voiceProcessor.gen.ts
- size: design
- cause: a kept reply identifies the victim but carries no identity for the cut it rejected
- confidence: sure

## Fading a stream that is still buffering lets it start after stop
- where: packages/audio/src/voices.ts:182 (voiceHandle.stop)
- scenario: Start a URL stream and let its starter call the element's play while it buffers. Call stop(500) before play resolves. The clock test treats the stream as heard and schedules its pause in 500 ms. If buffering completes 100 ms into that wait, the canceled stream plays during the fade. The stream source already exposes unheard, so this should stop immediately and report a stopped drop, as it does for a voice waiting to start.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: line
- cause: the fade checks the scheduled time instead of consulting whether the media source began
- confidence: sure

## Closing a supplied context strands started worklet voices in the booking map
- where: packages/audio/src/worklet/workletVoices.ts:135 (createWorkletVoices.ensureBus)
- scenario: Create an engine with a caller-owned running AudioContext, hold a worklet note with onDone, then close the context directly. The engine's close watcher calls stopAll, which clears the voice from live bookkeeping and posts a stop. The closed context runs no further render quantum, so the processor never posts ended. The bus retains the booking and its callbacks as long as the engine remains referenced, and the stopped voice never reports onDone.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: function
- cause: worklet booking cleanup waits for an ended message even after the rendering clock closes
- confidence: sure

## A cutoff envelope can leak a transient after a lowpass reaches zero Hz
- where: packages/audio/src/voiceKernel.ts:68 (filterStage)
- scenario: Play a sustained noise voice with a lowpass at frequency 0, amount 4000, and filter envelope attack 20 ms, decay 0, sustain 0. When the filter envelope steps to zero, the coefficients become all zero, which should silence the source at that sample. The kernel still outputs the preceding filter's z1 and then z2, so a sweep that closes the filter can emit a short transient.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: function
- cause: the transposed filter keeps sums computed using the previous sample's coefficients across a cutoff step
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

<!-- done: 6 findings, files read: 14 -->

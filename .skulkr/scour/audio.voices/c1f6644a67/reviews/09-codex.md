## Stopping an overdue worklet voice can steal an unrelated held voice
- where: packages/audio/src/voices.ts:158 (voiceHandle.stop)
- scenario: With a one-voice bus, let a held voice occupy the slot and book a worklet note beyond the lookahead. Block the main thread past the new note's time, then call its stop() before yielding to the scheduler. The stop invokes catchUp, which acquires the occupied slot and tears down the held voice before stopping the requested voice. Stopping the requested voice should leave the held voice alone. release and cancelKey use the same catch-up path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation runs slot acquisition to obtain an already-booked source
- confidence: sure

## A worklet voice that already finished can still steal a live voice
- where: packages/audio/src/worklet/workletVoices.ts:120 (starter.start)
- scenario: Book a short worklet hit beyond the lookahead while a held voice occupies a one-slot bus. If a main-thread delay lets the hit play out, its ended message can be handled before the overdue scheduler pass. The pass still acquires a slot and evicts the held voice, then installs onended on the already-ended source and tears the hit down in a microtask. The completed hit should deliver onDone without evicting a voice that is still sounding.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts, packages/audio/src/liveVoice.ts
- size: design
- cause: early completion is replayed only after slot acquisition
- confidence: sure

## Catch-up loses the cancellation handle for the scheduled start
- where: packages/audio/src/voices.ts:330 (createVoices.begin)
- scenario: Book a worklet voice beyond the lookahead, let the audio clock reach its time before the next scheduler pass, and stop it from the main thread. catchUp runs begin, which clears unqueue without calling it. Teardown then leaves the redundant start queued with its voice and options until the scheduler drains it. A canceled start should leave the queue immediately.
- evidence: read
- severity: low
- fix:
- size: line
- cause: manual and scheduled starts share a callback that assumes dequeue already happened
- confidence: sure

## Mutating the pool options after construction bypasses limit validation
- where: packages/audio/src/voicePool.ts:84 (createVoicePool.acquire)
- scenario: Construct a pool with a mutable options object at limit 2, then set options.limit to 0 before the first acquire. The pool takes the eviction branch for an empty map and throws reading the missing victim's token. Construction should capture the validated limit, as it does for the steal policy.
- evidence: read
- severity: low
- fix:
- size: line
- cause: acquire rereads the mutable options object
- confidence: sure

## The worklet can exceed the per-bus voice limit during a main-thread stall
- where: packages/audio/src/worklet/workletVoices.ts:108 (starter.book)
- scenario: On a one-voice bus, keep a note held and book another worklet note a second ahead. Stall the main thread before the lookahead reaches the second note. The processor starts the second note and mixes it with the held note until the main-thread scheduler resumes and issues the steal. The bus should enforce the configured limit while it renders, including during the stalls that worklet mode is meant to cover.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts, packages/audio/src/worklet/protocol.ts, packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/voiceProcessor.gen.ts
- size: design
- cause: worklet starts are independent of main-thread slot accounting
- confidence: sure

## A second fade cannot extend a worklet voice's first stop deadline
- where: packages/audio/src/worklet/voiceMixer.ts:78 (createVoiceMixer.receive)
- scenario: Call stop(100) on a sounding voice, then 50 ms later call stop(300). The handle asks for a new ramp from the current level and a new stop. A node source replaces the first stop with the second, but the worklet keeps the earlier stop and cuts the new ramp after 50 ms while the level is still above zero.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: line
- cause: stop events keep the minimum deadline instead of replacing a pending stop
- confidence: sure

## Quietest stealing compares gain targets while ramps are still in progress
- where: packages/audio/src/voices.ts:251 (createVoices.poolGain)
- scenario: With two held voices at gains 1 and 0.4, ramp the first voice to 0 over one second and play a third voice immediately. The pool scores the first at 0 and steals it even though it is still near 1 and the second is quieter. A stop fade also leaves its original score in the pool while it gets quieter.
- evidence: read
- severity: medium
- fix: packages/audio/src/voicePool.ts, packages/audio/src/liveVoice.ts
- size: design
- cause: pool records store a destination gain without its automation
- confidence: sure

## Failed starts evict a live voice without providing a replacement
- where: packages/audio/src/voices.ts:131 (startVoice)
- scenario: With a one-slot bus holding a playing sound, stream a media element already associated with a MediaElementAudioSourceNode made outside the engine. The stream starter's createMediaElementSource call throws. The new voice drops as failed, but the held sound has already been stopped by the slot acquisition. A failed start should leave the existing voice playing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: irreversible stealing precedes fallible source creation
- confidence: sure

## Worklet notes reject valid waveform objects with extra methods
- where: packages/audio/src/worklet/workletVoices.ts:129 (createWorkletVoices.note)
- scenario: Pass a variable containing an inharmonic waveform with a valid partials array and an own helper method. The object satisfies Inharmonic structurally and the node backend reads its partials successfully. The worklet copies the whole waveform into its message, so postMessage throws DataCloneError on the extra method. It should send the fields the kernel consumes. The nested pitch, glide, filter, and envelope objects are forwarded the same way.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested caller objects cross the structured-clone boundary without projection
- confidence: sure

## Offline rendering can discard a sample that the same kernel would play
- where: packages/audio/src/voiceKernel.ts:199 (renderWhole)
- scenario: At 48 kHz, render 10.005 ms of white noise with a flat envelope and zero release. The whole render allocates 480 frames, but frame 480 is at 10 ms and the streaming kernel still renders it before the 10.005 ms cutoff. The whole render should include every frame the kernel renders before the gate closes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nearest-integer allocation disagrees with the exclusive end-time test
- confidence: sure

## An exponential glide can jump to zero or silence with finite endpoint pitches
- where: packages/audio/src/voiceKernel.ts:139 (createNoteKernel)
- scenario: Render a glide from 440 Hz to Number.MIN_VALUE. The exponential calculation divides the target by the start, underflows to zero, and jumps to zero hertz as soon as the glide advances instead of moving toward the target. In the reverse case, a glide from Number.MIN_VALUE to 440 Hz overflows the pitch ratio to Infinity and is treated as above Nyquist after the first sample, including when it should have finished at 440 Hz.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: line
- cause: exponential interpolation forms the endpoint ratio directly
- confidence: sure

## Mutating a reused filter patch can change or poison an existing kernel
- where: packages/audio/src/voiceKernel.ts:75 (filterStage)
- scenario: Create a noise kernel with a cutoff envelope, render a block, then change the filter object's frequency while preparing the next voice. The first kernel reads the new frequency on the next sample and jumps cutoff. Writing NaN after construction bypasses its validation and can poison the filter state permanently. Each kernel should keep the validated filter values it was created with, as it already does for filter type and envelope amount.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: function
- cause: filter closure mixes captured and live patch fields
- confidence: sure

## The onDrop contract incorrectly hinges on whether a source was built
- where: packages/audio/src/types.ts:28 (PlayOptions.onDrop)
- scenario: Schedule a note 80 ms ahead, let the end-of-task lookahead create its source, and stop the handle before the audio clock reaches the note. The implementation deliberately clears onended and calls onDrop('stopped') even though the voice already had a source. The public callback documentation should describe audible start as the boundary so clients can use it without depending on internal node creation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: callback documentation uses source creation as the lifecycle boundary
- confidence: sure

## Files read

packages/audio/src/types.ts
packages/audio/src/voiceChains.ts
packages/audio/src/voiceDrops.ts
packages/audio/src/voiceKernel.ts
packages/audio/src/voicePool.ts
packages/audio/src/voices.ts
packages/audio/src/worklet/loadVoiceProcessor.ts
packages/audio/src/worklet/protocol.ts
packages/audio/src/worklet/voiceMixer.ts
packages/audio/src/worklet/voiceProcessor.gen.ts
packages/audio/src/worklet/voiceProcessor.ts
packages/audio/src/worklet/workletVoices.ts
<!-- done: 13 findings, files read: 12 -->

## A future voice can cut off a currently playing voice early
- where: packages/audio/src/voices.ts:123 (startVoice)
- scenario: With voiceLimit 1 and the default 100 ms lookahead, play a held voice and book its replacement 80 ms ahead. The scheduler flushes the replacement in the current task, takes the slot and tears down the held voice immediately. The bus goes silent for 80 ms instead of switching when the replacement starts.
- evidence: read
- severity: medium
- fix: packages/audio/src/liveVoice.ts, packages/audio/src/worklet/voiceMixer.ts
- size: design
- cause: voice eviction runs at lookahead dispatch
- confidence: sure

## Canceling a worklet voice by key can stop an unrelated voice
- where: packages/audio/src/voices.ts:350 (createVoices.cancelKey)
- scenario: With voiceLimit 1, hold an unkeyed note and book a keyed worklet note beyond the lookahead. After a main-thread stall carries the audio clock past the keyed note's start, cancel its key before the next scheduler pass. Catch-up claims a slot and steals the unkeyed voice before the keyed voice itself is torn down. Cancellation should stop only the keyed voice.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation performs slot acquisition
- confidence: sure

## A worklet note that already ended can steal a sounding voice
- where: packages/audio/src/voices.ts:123 (startVoice)
- scenario: With voiceLimit 1, play a held note and book a short worklet note beyond the lookahead. Let the worklet play the short note through during a main-thread stall. Even if the ended message is delivered before the next scheduler pass, that pass acquires a slot for the finished note and steals the held note before the ended callback frees the slot. An already ended note should report completion without evicting a voice.
- evidence: read
- severity: medium
- fix: packages/audio/src/liveVoice.ts, packages/audio/src/worklet/workletVoices.ts
- size: design
- cause: processor completion is hidden during slot acquisition
- confidence: sure

## Worklet polyphony can exceed the configured bus limit during a stall
- where: packages/audio/src/worklet/workletVoices.ts:108 (createWorkletVoices.starter.book)
- scenario: Set voiceLimit to 1, hold a worklet note and book a second note beyond the lookahead. Stall the main thread across the second note's start. The mixer plays both until the scheduler catches up and sends a stop, although the bus has a one-voice limit. A scheduled worklet start needs to enforce the limit even while the scheduler is stalled.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts, packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/protocol.ts, packages/audio/src/worklet/voiceProcessor.gen.ts
- size: design
- cause: audio-thread starts bypass main-thread slot arbitration
- confidence: sure

## Replacing a worklet fade with a longer fade leaves the earlier stop in force
- where: packages/audio/src/worklet/voiceMixer.ts:78 (createVoiceMixer.receive)
- scenario: On a held note call stop(100), then 50 ms later call stop(200). The level ramp is replaced with one ending at 250 ms, but the processor keeps the stop at 100 ms and cuts off at nonzero gain. The node path replaces a scheduled stop when a later stop is supplied.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: line
- cause: stop times can only move earlier
- confidence: sure

## A fading voice still competes for quietest stealing at its old gain
- where: packages/audio/src/voices.ts:168 (voiceHandle.stop)
- scenario: In a two-voice bus using quietest stealing, play held voices at gains 1 and 0.5. Fade the first over 1 second, then start another voice 950 ms into the fade. The pool evicts the 0.5 voice even though the fading voice is at about 0.05. The fade changes output but leaves the pool's comparison gain at 1.
- evidence: read
- severity: medium
- fix: packages/audio/src/liveVoice.ts, packages/audio/src/voicePool.ts
- size: design
- cause: steal scores ignore output automation
- confidence: sure

## Offline rendering can truncate a note with a fractional-sample end time
- where: packages/audio/src/voiceKernel.ts:199 (renderWhole)
- scenario: Render a 440 Hz note at 48 kHz with a 10.005 ms duration and zero release. The block renderer includes sample 480 because its time is 10 ms, while renderNote allocates only 480 samples and loses that sample. For a positive duration below half a sample, renderNoise can even return an empty buffer although its kernel emits the first sample.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounded buffer length disagrees with the sample inclusion test
- confidence: sure

## A zero sample rate produces NaN noise samples
- where: packages/audio/src/voiceKernel.ts:182 (createNoiseKernel)
- scenario: Call createNoiseKernel with valid white noise and a sample rate of 0, for example when a caller's external sample-rate setting has not been initialized. The cache builds a zero-length loop and rendering reads undefined and takes a remainder by zero. The public kernel should reject an invalid rate before making a loop or returning a voice. The note constructor also accepts invalid sample rates.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: function
- cause: missing sample-rate validation
- confidence: sure

## Extreme finite glide endpoints can poison a bus with NaN
- where: packages/audio/src/voiceKernel.ts:139 (createNoteKernel)
- scenario: Glide exponentially from 1e-308 Hz to 440 Hz with a zero-length glide. Both endpoints pass pitch validation, but the ratio overflows and the voice remains silent above Nyquist instead of arriving at 440 Hz. With an underflowed tuning multiplier, the resulting infinite frequency times zero instead produces NaN. Interpolate the endpoint logarithms or otherwise avoid the overflowing ratio.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: line
- cause: exponential glide forms an unbounded quotient
- confidence: sure

## Changing a pool's options after creation can make acquisition throw
- where: packages/audio/src/voicePool.ts:84 (createVoicePool.acquire)
- scenario: Create a pool with a mutable options object containing limit 1, then set that object's limit to 0 while preparing options for another pool. The first pool's next acquisition tries to steal from its empty map and dereferences an absent record. It should keep the limit validated at creation, as it already does for the steal policy.
- evidence: read
- severity: low
- fix:
- size: line
- cause: acquisition rereads an unvalidated mutable option
- confidence: sure

## The lateness callback documentation omits the worklet fallback
- where: packages/audio/src/types.ts:208 (AudioEngineOptions.onLate)
- scenario: Request worklet synthesis in a page that blocks the worklet blob, then schedule a note beyond the lookahead and stall the main thread past its start. The engine falls back to a node and reports that note through onLate despite the stated exemption for the worklet option. The exemption applies only to voices actually booked on the processor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation conflates configuration with the selected backend
- confidence: sure

## Worklet playback rejects otherwise valid patches carrying function-valued metadata
- where: packages/audio/src/worklet/workletVoices.ts:108 (createWorkletVoices.starter.book)
- scenario: Define a reusable filter as an object with frequency 800 and an own method used by the caller to edit the patch. Pass the object as a note's filter. It satisfies VoiceFilter and works on nodes, but worklet booking posts the entire nested filter and throws DataCloneError on its method. Only the filter and envelope fields consumed by the processor need to cross the port.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested patch objects cross the message port without projection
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

<!-- done: 12 findings, files read: 12 -->

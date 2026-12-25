## Reinstating a worklet voice loses its known stop deadline
- where: packages/audio/src/voiceSlots.ts:62 (readmitSlot)
- scenario: With a full worklet bus and a note starting within lookahead, the main pool chooses a victim and sends cede. If the audio thread starts the incoming note before processing cede, it can pick a different victim. The surviving voice's accounting then relies on kept, which resets its known end to Infinity even if an earlier steal or fade still has a stop scheduled.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/protocol.ts
- size: design
- cause: kept does not carry the surviving stop time
- confidence: likely

## Fading a voice can extend a stop already scheduled by a steal
- where: packages/audio/src/voices.ts:168 (voiceHandle)
- scenario: With a one-voice bus, schedule a replacement within lookahead so the current voice is stopped at the replacement's start. Call stop(200) on the victim shortly before that start. The new explicit stop overwrites the earlier cut, letting the unseated victim overlap the replacement.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/voiceMixer.ts
- size: function
- cause: fade overwrites earlier stop deadline
- confidence: sure

## Canceling a scheduled replacement still kills the current voice
- where: packages/audio/src/voiceSlots.ts:30 (stealFrom)
- scenario: On a one-voice bus, hold a note, schedule a replacement within lookahead, and stop the replacement after its scheduler callback runs but before it starts. The victim's scheduled stop still fires at the replacement time, even though the replacement drops and the victim should keep sounding. The worklet also commits a cede to an unconditional stop once it receives the message while the replacement is pending.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts, packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/protocol.ts
- size: design
- cause: replacement cancellation cannot undo a precommitted steal
- confidence: sure

## A zero-length worklet note can steal an audible voice
- where: packages/audio/src/voices.ts:264 (bookVoice)
- scenario: Fill a one-voice worklet bus with a held note, then play a note immediately with duration 0 and envelope release 0. The main thread claims a slot and stops the held note before posting the silent replacement. The processor guard would skip stealing for that same silent note if it were handling the start itself.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts
- size: function
- cause: immediate slot acquisition ignores the replacement's effective length
- confidence: sure

## Stopping a pending worklet voice leaves its scheduler closure on the handle
- where: packages/audio/src/voices.ts:63 (teardownVoice)
- scenario: Book a worklet note well ahead, stop it before the scheduler prepares it, and keep the handle. Teardown unqueues the callback but leaves catchUp attached. The handle still retains begin and its captured starter, options and engine state. Later calls to stop or release can still enter begin after the original deadline.
- evidence: read
- severity: low
- size: line
- cause: teardown leaves catchUp attached
- confidence: sure

## A canceled future worklet booking retains its entry while the context is suspended
- where: packages/audio/src/worklet/workletVoices.ts:154 (starter)
- scenario: Book a batch of future notes while running, suspend the context, and cancel the batch. Each cancel posts stop, but the main-thread booked map keeps the canceled voices and sources until render reports ended. If the context stays suspended, those entries survive with no further use until resume or engine disposal.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceMixer.ts
- size: function
- cause: canceling a source with no end callback still waits for a render acknowledgment
- confidence: sure

## A kernel reports itself alive after rendering its entire duration
- where: packages/audio/src/voiceKernel.ts:116 (createKernel)
- scenario: At 48 kHz render a note with a 100 ms gate and zero release into a 4800-sample block. The last sample exhausts remaining(), but render returns true. The worklet keeps the note for another quantum and reports ended only then.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: function
- cause: end is detected only before attempting the next sample
- confidence: sure

## A worklet bus can stay silent after a processor error while accepting new voices
- where: packages/audio/src/worklet/workletVoices.ts:110 (ensureBus)
- scenario: A browser reports processorerror on a bus. The failed AudioWorkletNode produces silence for its remaining lifetime. The bus is kept in the map as usable, future notes are sent to it, and their handles never receive ended from the processor. Existing bookings remain retained too.
- evidence: read
- severity: medium
- size: design
- cause: bus lifecycle only handles messages and explicit disposal
- confidence: likely

## Lookahead drops the middle note in a sequence on a one-voice bus
- where: packages/audio/src/voiceSlots.ts:30 (stealFrom)
- scenario: With one voice per bus and node synthesis, hold A and schedule B and C at distinct times within one lookahead window. B replaces A in the pool and schedules A to stop when B starts. C then finds B in the pool and tears it down immediately because B has not started yet. B should sound from its booked start until C takes its place.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts, packages/audio/src/voicePool.ts
- size: design
- cause: the pool replaces future reservations as though they were already sounding
- confidence: sure

## Worklet steals can cut the voice that is about to end naturally
- where: packages/audio/src/voices.ts:145 (startVoice)
- scenario: On a one-voice worklet bus, play a short note and book a later note whose start is within lookahead but after the first note's full release. The main-thread preparation claims the occupied slot because remote duration lives only in the kernel. It can select a voice needlessly. With two slots, play a long quiet note and a louder short note, then book a third note for just after the short one's end. Under quietest the main thread sends a stop for the long quiet note even though the short note frees room on time.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts, packages/audio/src/worklet/workletVoices.ts, packages/audio/src/worklet/voiceMixer.ts
- size: design
- cause: main-thread lookahead steals without checking occupancy at the replacement time
- confidence: sure

## A negative gain wins the quietest steal policy even when it is louder
- where: packages/audio/src/voiceSlots.ts:4 (stealGain)
- scenario: Set two sounding voices to gains -1 and 0.1, then start a third under quietest. Gain validation accepts negative gain, which inverts a voice's polarity, but both the main pool and the worklet compare signed values. They steal the full-level inverted voice before the quieter 0.1 voice.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceGuard.ts, packages/audio/src/worklet/voiceProcessor.gen.ts, packages/audio/src/types.ts
- size: line
- cause: steal ranking compares signed gain instead of magnitude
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

<!-- done: 11 findings, files read: 14 -->

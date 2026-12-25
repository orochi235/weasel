## Canceling a replacement leaves its victim scheduled to stop
- where: packages/audio/src/voiceSlots.ts:28 (stealFrom)
- scenario: With a one-voice bus, play a held note and schedule its replacement just inside the lookahead. After the scheduler claims the replacement's slot, stop the replacement before it sounds. The held note still cuts off at the canceled replacement's start because the stop was already scheduled independently of the replacement.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts, packages/audio/src/worklet/voiceMixer.ts
- size: design
- cause: irreversible eviction before the replacement sounds
- confidence: sure

## Closely spaced future notes are discarded before they get their turn
- where: packages/audio/src/voiceSlots.ts:29 (stealFrom)
- scenario: On a one-voice bus, book two held notes at distinct times inside the same lookahead window. The scheduler claims both while they are still in the future. The second tears down the first immediately, although the first should play from its own start until the second starts.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: design
- cause: slot contention treats future sequential occupancy as simultaneous
- confidence: sure

## Fading a short sample can overstate its slot occupancy
- where: packages/audio/src/voices.ts:168 (voiceHandle)
- scenario: While a brief sample is sounding, call stop with a fade extending beyond the sample's natural end. The reported hold now runs to the fade deadline. If the main thread stalls across the natural end and a posted worklet start, the guard counts the already silent sample and can steal a worklet voice prematurely.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts
- size: function
- cause: fade deadline replaces the predicted end even when later
- confidence: sure

## Booking a replacement postpones a node note's natural stop
- where: packages/audio/src/voiceSlots.ts:36 (stealFrom)
- scenario: On a one-voice bus, let a node synth note with a 10 ms gate and 30 ms release start, then book a replacement for 80 ms while both end and start are inside the lookahead. The first note already has a stop at 40 ms, but the new stop replaces it with 80 ms. Its oscillator stays running and onDone is delayed even though the envelope reaches zero at 40 ms.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: design
- cause: pool acquisition ignores predicted occupancy at the incoming start
- confidence: sure

## A fade can move an already scheduled steal later and exceed the bus limit
- where: packages/audio/src/voices.ts:168 (voiceHandle)
- scenario: On a one-voice bus, let a held note sound and book a replacement inside the lookahead. Once the replacement has claimed the slot and scheduled the victim's stop, call stop(500) on the victim. Both Web Audio stop scheduling and the mixer's unqualified stop replace the earlier cutoff, so the victim overlaps the replacement for the rest of its fade.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/voiceMixer.ts
- size: function
- cause: handle stop overwrites a pending eviction deadline
- confidence: sure

## An immediate silent worklet note steals an audible voice
- where: packages/audio/src/voices.ts:264 (bookVoice)
- scenario: With the only slot occupied by a held note, play an immediate worklet note with duration 0 and release 0. The engine stops the held note before posting the new note. The worklet guard would let the same zero-length note through without evicting anything if it were booked far ahead and the main thread stalled.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts
- size: design
- cause: immediate preemption runs before checking whether the new voice sounds
- confidence: sure

## A voice the processor skips still reports successful completion
- where: packages/audio/src/voices.ts:135 (startVoice)
- scenario: With a one-voice worklet bus, book two held notes for the same future instant and stall the main thread past that instant. The guard assigns the first a begin frame then stops it at that same frame to admit the second, so the mixer renders no samples for the first. The processor sends an ordinary ended message and the engine runs onDone even though the documented pre-start drop path promises onDrop.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/protocol.ts, packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/workletVoices.ts
- size: design
- cause: completion messages omit whether any samples were rendered
- confidence: sure

## A note ending at a block boundary reports that it is still alive
- where: packages/audio/src/voiceKernel.ts:104 (createKernel)
- scenario: At 48 kHz, render 480 samples of a 10 ms note with zero release. The first render returns true even though remaining() is zero. In the mixer, the matching boundary delays ended and the engine's completion bookkeeping until the following render quantum.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceMixer.ts
- size: line
- cause: end is detected only before producing another sample
- confidence: sure

## A worklet booking failure can evict a voice and omit the failed drop callback
- where: packages/audio/src/voices.ts:264 (bookVoice)
- scenario: On a full worklet bus, make an immediate playNoise call while its first bus node creation fails, or while the injected random callback throws. The engine has already chosen and stopped a victim. The catch releases the new slot and rethrows without reporting onDrop('failed'), whereas the node start path reports that outcome.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts
- size: design
- cause: booking commits the steal before fallible setup and bypasses failed teardown
- confidence: sure

## A later play with a past timestamp is treated as the oldest voice
- where: packages/audio/src/voiceSlots.ts:19 (recordOf)
- scenario: Start held note A, then start held note B later using a requested timestamp earlier than A's start, as a caller catching up a late cue can do. On a third start with a two-voice bus, oldest evicts B even though B actually started later. The processor guard also scores by requested time after using the render frame for an overdue start.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts, packages/audio/src/worklet/voiceGuard.ts
- size: design
- cause: requested timestamp substitutes for actual start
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

<!-- done: 10 findings, files read: 14 -->

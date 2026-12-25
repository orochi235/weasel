## A lookahead steal can cut a held voice for a replacement that never plays
- where: packages/audio/src/voiceSlots.ts:28 (stealFrom)
- scenario: On a limit-one bus, hold A, schedule B, then cancel B after the scheduler has entered its lookahead but before B's start. B has already scheduled A's stop. Canceling B frees B's slot and leaves A's stop in place, so A goes silent at B's former start even though the bus has room.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts, packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/voiceProcessor.gen.ts
- size: design
- cause: irrevocable victim stop before replacement starts
- confidence: sure

## Fading a stolen voice can undo its scheduled cut
- where: packages/audio/src/voices.ts:168 (voiceHandle.stop)
- scenario: On a limit-one bus, hold note A and let B steal its slot 50 ms before B starts. Call A.stop(200) before B starts. The fade writes a later source stop and extends A's slot interval even though A already ceded its slot, so A and B can overlap. For a worklet voice the unqualified stop event replaces the earlier stop in the same way.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts, packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/voiceProcessor.gen.ts
- size: design
- cause: fade replaces the steal deadline
- confidence: sure

## A later booking can be dropped by an earlier voice played inside the lookahead
- where: packages/audio/src/voiceSlots.ts:29 (stealFrom)
- scenario: On an empty limit-one bus, book B for 80 ms ahead and let the scheduler create its source. In a subsequent task play A immediately. B holds the only slot and is torn down while still unheard. A should sound now and B should remain booked to replace it at B's start.
- evidence: read
- severity: medium
- fix: packages/audio/src/voicePool.ts, packages/audio/src/voices.ts
- size: design
- cause: future reservations compete as current occupants
- confidence: sure

## An empty synth note steals a sounding voice on the main thread
- where: packages/audio/src/voices.ts:266 (bookVoice)
- scenario: With a held note on a limit-one bus, play a worklet note immediately with duration 0 and envelope release 0. The main thread stops the held note before posting the empty note. If the processor instead handles such a start during a main-thread stall, its guard recognizes the zero remaining length and makes no steal.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceKernel.ts, packages/audio/src/voiceSlots.ts
- size: function
- cause: main-thread slot admission ignores empty duration
- confidence: sure

## A finite node voice that will end before a booking can still occupy its slot
- where: packages/audio/src/voiceSlots.ts:47 (claimSlot)
- scenario: On a two-slot bus with oldest stealing, play a held note A, then a short node-synth note B. Book C inside the lookahead for a time after B's known end. The pool counts both A and B and schedules a cut of A even though there is room for C at its start. The worklet guard's interval check excludes B for the same timing.
- evidence: read
- severity: medium
- fix: packages/audio/src/voicePool.ts
- size: design
- cause: acquisition ignores voice end times
- confidence: sure

## A voice that ends at a block boundary stays live for another block
- where: packages/audio/src/voiceKernel.ts:119 (createKernel.render)
- scenario: At 48 kHz a note with duration 8 ms and release 0 occupies exactly three 128-frame worklet blocks. The third render returns true even though remaining() is already zero, so the mixer delays the ended message and main-thread slot release until the fourth block. A play at that boundary can treat an already exhausted voice as a slot occupant.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: line
- cause: end check only happens before writing a sample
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

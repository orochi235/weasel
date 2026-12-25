## A second future node booking can cut a sounding voice too early
- where: packages/audio/src/voiceSlots.ts:31 (stealFrom)
- scenario: On a one-slot bus, a sounding loop is scheduled to stop for a future node voice when that voice enters lookahead. A second future voice entering lookahead steals and immediately tears down the first booking. The loop still stops at the canceled booking's time, leaving silence until the second voice starts.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: design
- cause: pending handoff commits an irreversible source stop
- confidence: sure

## An immediate play can steal a future reservation even when both voices fit
- where: packages/audio/src/voices.ts:264 (bookVoice)
- scenario: With one slot, book a node voice 70 ms out and let the lookahead seat it. Then play a 10 ms worklet note immediately on the same bus. Its unconditional main-thread claim cancels the future node voice even though the processor could play the short note before the node's reserved interval.
- evidence: read
- severity: medium
- fix: packages/audio/src/voicePool.ts, packages/audio/src/voiceSlots.ts
- size: design
- cause: allocation counts reservations outside the incoming voice's interval
- confidence: sure

## Fading a stolen voice can undo its scheduled cutoff
- where: packages/audio/src/voices.ts:168 (voiceHandle.stop)
- scenario: On a one-slot bus, let a future node play take the slot from a sounding held note, scheduling its stop at the new voice's start. Before that start, call stop(500) on the old handle. It replaces the earlier stop with the fade deadline, so the two voices overlap while the pool counts one.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts
- size: function
- cause: fade replaces a committed steal deadline
- confidence: sure

## Releasing a stolen node note can undo its scheduled cutoff
- where: packages/audio/src/voices.ts:191 (voiceHandle.release)
- scenario: A held node note with a long release has ceded its slot to a future voice. Call release before the future voice starts. The synth starter replaces the scheduled steal stop with the release end, extending the evicted voice past the replacement's start.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts, packages/audio/src/synthStarters.ts
- size: function
- cause: note-off can overwrite the steal deadline
- confidence: sure

## A failed immediate worklet booking can stop a healthy voice
- where: packages/audio/src/voices.ts:264 (bookVoice)
- scenario: With a full bus and a supplied random function that throws while obtaining randomness for playNoise, the immediate worklet booking steals a live voice before calling the function. The catch frees the new slot after the exception, but the original voice is already stopped. A failed incoming play should leave it sounding.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts
- size: function
- cause: stealing precedes fallible booking preparation
- confidence: sure

## A zero-length worklet note can evict a sounding voice
- where: packages/audio/src/voices.ts:264 (bookVoice)
- scenario: With a held voice on a one-slot bus, immediately call playNote with duration 0 and envelope.release 0. The main thread stops the held voice before posting the empty note. The processor's guard skips steals for this same zero-sample note when it handles the start itself.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts, packages/audio/src/worklet/voiceGuard.ts
- size: design
- cause: main-thread stealing ignores the incoming voice's renderable length
- confidence: sure

## A stolen node synth can report completion later than its natural end
- where: packages/audio/src/voiceSlots.ts:36 (stealFrom)
- scenario: On a one-slot bus, a node note with 20 ms left in its release is picked for a future play starting 70 ms out. Calling stop at the future start replaces the oscillator's earlier scheduled stop. The oscillator stays alive after the envelope reaches zero and onDone arrives late, even though the bookkeeping keeps the original earlier end.
- evidence: read
- severity: low
- fix: packages/audio/src/voices.ts
- size: line
- cause: stop uses the handoff time while bookkeeping takes the minimum
- confidence: sure

## A negative gain can make a loud voice the quietest victim
- where: packages/audio/src/voiceSlots.ts:4 (stealGain)
- scenario: Set one voice's gain to -1 for polarity inversion and another's to 0.1. The gain setter accepts both finite values and both backends apply the signed multiplier. On a full quietest bus, the policy steals the full-level inverted voice ahead of the quieter voice.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceGuard.ts
- size: line
- cause: ranking uses signed gain instead of gain magnitude
- confidence: sure

## Same-time worklet steals can report onDone for a voice that rendered no samples
- where: packages/audio/src/worklet/voiceGuard.ts:108 (createVoiceGuard.begin)
- scenario: Book two held worklet notes for the same future time on a one-slot bus, and let the processor reach their time while the main thread is stalled before lookahead. The guard begins the first and then stops it at that same frame to make room for the second. Its render range is empty, but the processor sends the ordinary ended event and the engine delivers onDone for the first. A voice cut before it rendered should report onDrop.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts, packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/voiceProcessor.ts, packages/audio/src/worklet/protocol.ts, packages/audio/src/worklet/workletVoices.ts
- size: design
- cause: processor start bookkeeping and end messages omit whether samples were rendered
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

<!-- done: 9 findings, files read: 14 -->

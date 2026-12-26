## A later gain change can leave a future steal aimed at the wrong voice
- where: packages/audio/src/voices.ts:321 (poolGain)
- scenario: On a quietest bus with a limit of two, hold A at 0.2 and B at 0.8. Let the scheduler seat future C and schedule its cut of A, then set A to 1 before C starts. The gain update only touches the accounting pool, which the interval planner never consults. A still stops and B survives, although B is now the quietest.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts
- size: function
- cause: rank changes do not invalidate planned cuts
- confidence: sure

## Spatial gain changes leave the old distance gain in a running ramp
- where: packages/audio/src/voices.ts:328 (place)
- scenario: While a stationary voice ramps from gain 1 to 0 over a second, move it far from the listener a quarter of the way through. The output resumes its ramp from the old audible level of about 0.75, even if the new distance gain is close to zero. The new distance should scale both the current level and the remaining ramp.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts
- size: function
- cause: only the ramp target is rescaled
- confidence: sure

## A worklet voice stopped before its first sample can lose both callbacks
- where: packages/audio/src/voices.ts:355 (teardown)
- scenario: On a worklet bus with limit one, call playNote twice in the same task before the processor renders the first note. The second call tears down the first, treating its due timestamp as proof it was heard and clearing its source. The processor then answers that the first note was unheard. The saved onended handler tries silent teardown, but the cleared source suppresses onDrop and that handler also skips onDone. The first note should receive onDrop('stopped') exactly once.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts
- size: design
- cause: unheard acknowledgement arrives after source bookkeeping is cleared
- confidence: sure

## A same-time node play can evict the later worklet play
- where: packages/audio/src/voices.ts:390 (launch)
- scenario: On an oldest bus with limit one, call play for a buffer, then playNote for a held note with worklet mode loaded, both in the same task at the same audio-clock time. The buffer waits for the end-of-task scheduler while the note claims its slot synchronously. When the scheduler starts the buffer, the slot planner treats the later note as the incumbent and stops it. The equal-time pair should resolve in booking order as it does with two node voices or two worklet voices.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts
- size: design
- cause: immediate worklet admission bypasses the start order
- confidence: sure

## Closing a caller-owned context strands worklet completions
- where: packages/audio/src/worklet/workletVoices.ts:60 (workletSource.stop)
- scenario: Supply an AudioContext, start a held worklet note, let it sound, and close the context while keeping the engine. The engine's close handler stops the voice, but the proxy only posts a stop. A closed context never renders the block that would acknowledge it. The bus retains its booked entry and onDone never fires.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts, packages/audio/src/voices.ts
- size: function
- cause: completion waits on a render acknowledgement after context close
- confidence: sure

## A scheduled node start can leave a mixed bus over its limit after a stall
- where: packages/audio/src/worklet/voiceGuard.ts:91 (begin)
- scenario: On a worklet-enabled bus with voiceLimit 1, schedule a looping buffer for now plus 80 ms and let the scheduler hand its start to the audio thread. Then book a held worklet note for now plus 50 ms and block the main thread before its scheduler handoff. The guard starts the note before the buffer's hold begins and never checks the hold's later start. Both play, and on waking admitSlot treats both as incumbents, so the overlap can persist until an explicit stop. The buffer's start should make room on the bus.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts, packages/audio/src/worklet/voiceMixer.ts
- size: design
- cause: the guard schedules decisions only at worklet starts
- confidence: sure

## An inharmonic partial loses its oscillator phase while above Nyquist
- where: packages/audio/src/voiceKernel.ts:173 (createNoteKernel)
- scenario: At 48 kHz, glide a note with partials at ratios 1 and 10 from 3 kHz down to 2 kHz. The tenth partial is silent above Nyquist as intended, but its phase stays at zero for that entire portion of the glide. When it becomes audible its phase depends only on the part of the glide below Nyquist. A partial of the same running oscillator should retain the phase accumulated through the sweep, so retuning or gliding in and out of the audible range does not reset its phase relationship to the other partials.
- evidence: read
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: line
- cause: muting skips the phase update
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
<!-- done: 7 findings, files read: 14 -->

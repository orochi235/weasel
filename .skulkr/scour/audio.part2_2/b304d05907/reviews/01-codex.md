## A worklet voice stopped before its first sample can lose both callbacks
- where: packages/audio/src/voices.ts:150 (startVoice)
- scenario: Play an immediate worklet note and stop it in the same task before the processor renders a block. Main-thread teardown sees that the booked time is now and clears the source without reporting a drop. The processor later reports `ended` with `unheard`; the handler skips `onDone` but its second teardown has no source left from which to report `onDrop('stopped')`. The same sequence occurs when an immediate replacement steals the note before its first sample.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/workletVoices.ts
- size: function
- cause: late unheard status requires an attached source
- confidence: sure

## Changing a voice's steal rank can leave a booked quietest steal aimed at the old victim
- where: packages/audio/src/voices.ts:321 (poolGain)
- scenario: With a two-voice quietest bus, start A at gain 0.2 and B at gain 0.4. Let the scheduler prepare a future C and schedule A's cut. Before C starts, raise A to 0.9, or change positions so B is quieter. The gain update changes a pool record that the interval planner never reads. The same problem occurs if B starts fading and its natural end precedes the fade end. Its rank becomes zero and its effective end does not move. C still cuts A in each case, whereas making the change before C is prepared makes C cut B.
- evidence: read
- severity: medium
- fix: packages/audio/src/voiceSlots.ts
- size: function
- cause: rank changes do not invalidate planned cuts
- confidence: sure

## Moving a positioned voice during a gain ramp interpolates the distance attenuation
- where: packages/audio/src/voices.ts:331 (place)
- scenario: Ramp a nearby voice's gain from 1 to 0.5 over a second. Halfway through, move it to where its distance gain is zero. The panner moves immediately, but the gain ramp is reanchored at the old audible gain and continues to sound until its original deadline. A queued node voice starting at the same time uses the base ramp's current value multiplied by the new distance gain and starts silent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spatial updates anchor the ramp at the old spatial gain
- confidence: sure

## A fade can let a buffering stream start after it was stopped
- where: packages/audio/src/voices.ts:183 (voiceHandle.stop)
- scenario: Start a URL stream and let its media element call `play()`, with playback still waiting for data. Call `stop(2000)` before playback begins. The engine uses the context clock as evidence of playback and schedules a fade on the silent stream. If it buffers a moment later, it audibly plays the tail of that fade and reports `onDone`. A voice with no playback yet should stop before starting and report `onDrop('stopped')`, as it does when stopped without a fade.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fade eligibility ignores the source's unheard state
- confidence: sure

## Reusing an options object can change which callback a booked voice calls
- where: packages/audio/src/voices.ts:404 (createVoices.launch)
- scenario: Book a note with a future `when` and an `onDone` handler for that note. Reuse the same typed options object to book another note with a different handler before the first enters the lookahead window. Both notes call the handler for the second note. The corresponding `onDrop` handlers are already captured independently at booking.
- evidence: read
- severity: low
- fix:
- size: line
- cause: completion handler is read from caller options at dispatch
- confidence: sure

## A late cut reply can clear a newer cut for the same voice
- where: packages/audio/src/voiceSlots.ts:159 (readmitSlot)
- scenario: Post a cut of A for a worklet thief just as the thief starts on the processor. The processor keeps A and queues a `kept` reply. Before the reply is delivered, replan and post a new future cut of A, for example after admitting a later node voice while the first cut is still in the future on the main thread. The old reply identifies A alone and clears the newer cut from the slot plan while the processor can still apply it. The engine can count A past its scheduled cut and steal an extra voice. A reply should only acknowledge the cut it rejected.
- evidence: read
- severity: medium
- fix: packages/audio/src/worklet/protocol.ts, packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/workletVoices.ts, packages/audio/src/worklet/voiceProcessor.gen.ts
- size: design
- cause: cut acknowledgments have no request identity
- confidence: likely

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

## Canceling a scheduled replacement still kills the voice it would have stolen
- where: packages/audio/src/voiceSlots.ts:28 (stealFrom)
- scenario: With a limit of one, play a held note, then book another note 50 ms ahead. Once the scheduler has processed the second note in its lookahead, cancel it before its start. The first note still stops at the second note's scheduled start, even though the slot is no longer needed.
- evidence: read. The victim receives a stop time when the replacement claims its slot. Canceling the replacement only tears down that replacement. The mixer also commits a conditional stop to the victim's stop frame as soon as the future thief is found.
- severity: medium
- fix: packages/audio/src/voices.ts, packages/audio/src/worklet/voiceMixer.ts
- size: design
- cause: irrevocable steal during lookahead
- confidence: sure

## An immediate play drops a future voice even when the two would never overlap
- where: packages/audio/src/voiceSlots.ts:47 (claimSlot)
- scenario: On a one-voice bus, book a note 90 ms ahead so it is started in lookahead, then play a short click that ends within 20 ms. The click drops the future note even though both fit on the bus.
- evidence: read. The future start already occupies the pool, and acquisition ignores the voices' intervals. A victim whose start is in the future is torn down immediately.
- severity: medium
- fix: packages/audio/src/voicePool.ts
- size: design
- cause: future reservations treated as current occupancy
- confidence: sure


## Two immediate worklet notes can report completion for a note that never rendered
- where: packages/audio/src/voices.ts:317 (teardown)
- scenario: With a one-voice worklet bus, play two held notes in the same JavaScript task. The second steals the first before the processor renders it. Even when the processor receives both bookings and the stop before rendering a sample, the first calls onDone instead of onDrop.
- evidence: read. Immediate booking claims the slot synchronously. The first voice's when equals the current engine time, so the unheard test fails. The mixer then renders no samples for the stopped voice and reports an ordinary ended event.
- severity: medium
- fix: packages/audio/src/worklet/protocol.ts, packages/audio/src/worklet/voiceMixer.ts, packages/audio/src/worklet/workletVoices.ts
- size: design
- cause: scheduled time substituted for actual start
- confidence: sure

## A fade or release can extend a stolen voice past its replacement's start
- where: packages/audio/src/voices.ts:168 (voiceHandle)
- scenario: On a one-voice bus, let a held note sound, then schedule another note 60 ms ahead. After the second note claims the slot, call stop(500) on the first. Both notes now sound together for up to 440 ms. A long envelope release on the displaced node note can likewise replace the scheduled cut.
- evidence: read. stealFrom schedules a stop and shortens until, but leaves the victim's handle usable. The fade writes a later until and source stop. The mixer replaces the previous stop for an unconditional message, and a node source also accepts the later stop.
- severity: medium
- fix: packages/audio/src/voiceSlots.ts, packages/audio/src/worklet/voiceMixer.ts
- size: design
- cause: scheduled steal deadline overwritten by voice controls
- confidence: sure

## Lookahead can steal for a synth note that has no samples to play
- where: packages/audio/src/voices.ts:146 (startVoice)
- scenario: With a one-voice bus and a held note sounding, book another worklet note 50 ms ahead with duration 0 and envelope release 0. The held note is cut at the booking's start even though the new note never sounds.
- evidence: read. startVoice claims the slot ahead of time without checking whether the incoming voice will sound. The mixer honors the posted conditional stop, and only afterward does the guard recognize that the incoming kernel has no samples. Without the advance claim, the guard would leave the held note alone.
- severity: medium
- fix: packages/audio/src/voiceSlots.ts, packages/audio/src/worklet/voiceMixer.ts
- size: design
- cause: the pool and guard disagree about which starts need slots
- confidence: sure

## A late steal acknowledgment erases an existing fade deadline
- where: packages/audio/src/voiceSlots.ts:65 (readmitSlot)
- scenario: A fading worklet note loses its main-thread slot to a future note. The delayed conditional steal arrives after that future note already started and the worklet replies kept. The fading voice is re-admitted as if its end were unknown, so a later overage message can count it as sounding after its fade deadline and cut a node voice unnecessarily if audio-thread end notification has not arrived.
- evidence: read. readmitSlot unconditionally sets until to Infinity. stealNode tests until as its main-thread endpoint, while the processor retains the original stop.
- severity: low
- fix: packages/audio/src/worklet/workletVoices.ts
- size: function
- cause: rollback discards the previous endpoint
- confidence: likely

## Retuned noise aliases when the loop is played faster
- where: packages/audio/src/voiceKernel.ts:212 (createNoiseKernel)
- scenario: Play white noise at rate 2 with the worklet, or render it through renderNoise. With an integer loop offset, the kernel takes every other sample directly, folding content above the new Nyquist limit into the audible band instead of filtering it before decimation.
- evidence: read. The two-point interpolation has a zero fractional part at every sample for rate 2, leaving the downsampling completely unfiltered. The same behavior occurs with an octave of upward detune.
- severity: low
- fix: packages/audio/src/worklet/voiceProcessor.gen.ts
- size: function
- cause: interpolation used without a downsampling filter
- confidence: sure

## A gain ramp on a future voice depends on whether its output has already been allocated
- where: packages/audio/src/voices.ts:191 (voiceHandle)
- scenario: Book a held note two seconds ahead at gain 0.2, then immediately call setGain(1, 3000). With the default node backend the note starts at 1. With a ready worklet it starts partway through the ramp and keeps rising for the remaining second.
- evidence: read. setGain saves only the target and returns before recording the ramp when there is no output. Later allocation initializes the chain with that target. Worklet booking already has an output and applies the ramp at the call.
- severity: medium
- size: function
- cause: pending gain automation is discarded
- confidence: sure

## A finite pre-roll time drops buffer playback but plays a synth note immediately
- where: packages/audio/src/voices.ts:235 (checkWhen)
- scenario: Just after unlocking, a caller catches up a cue at engine.now() minus 50 ms, which is still negative. A synth note starts now. A loaded buffer played with the same time instead drops as failed.
- evidence: read. The public when contract permits any finite engine time and checkWhen accepts it. startVoice forwards the negative value as-is. The buffer starter passes it to AudioBufferSourceNode.start, which rejects negative times. The node synth starter clamps its start to currentTime and the worklet mixer starts overdue events on the next block.
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: line
- cause: inconsistent normalization of overdue start times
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

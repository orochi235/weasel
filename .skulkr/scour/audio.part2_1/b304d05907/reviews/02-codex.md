## Stopping a scheduler callback reverses the booking order of tied events
- where: packages/audio/src/scheduler.ts:209 (createScheduler.stop)
- scenario: Book A and B at the same time. In A, book C at that same time, then stop and restart the scheduler. Stop appends B behind C, so the stable time sort runs C before B even though B was booked first.
- evidence: read
- severity: low
- size: line
- cause: stopped batch appended behind newer bookings
- confidence: sure

## A voice played after unlock can be dropped as stale
- where: packages/audio/src/resumeWatch.ts:58 (createResumeWatch.onStateChange)
- scenario: Suspend a running context and let its statechange stop the scheduler. Resume it with await engine.unlock(), then play a note immediately, before the queued running statechange is delivered. Launch sees a running context and queues the note. If the audio clock advances a quantum before statechange, the watch sets the stale cutoff after both the booking and its requested onset, so startVoice drops the fresh note as stale.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts, packages/audio/src/voices.ts
- size: design
- cause: stale cutoff measured at event delivery
- confidence: likely

## A mood set after a missed bar line changes the bar already in progress
- where: packages/audio/src/score.ts:139 (createScore.beforeStep)
- scenario: Stall across the start of bar 1. Call setMood in a task after that line and before the scheduler catches up. The first resumed step in bar 1 uses the new mood, including its tempo. setMood promises the first unbooked bar whose line is still ahead, so bar 1 should resume with its previous mood and the new mood should begin at bar 2.
- evidence: read
- severity: medium
- size: design
- cause: later bars use the latest mood without checking their line time
- confidence: sure

## Scheduling a future restart overwrites the score's last booked bar
- where: packages/audio/src/score.ts:161 (createScore.start)
- scenario: Play through bar 2, stop, then start ten seconds in the future. state() immediately returns bar 0 of the future run, although no step of that bar has been booked. A consumer polling state() loses the last booked bar well before the restart reaches the lookahead.
- evidence: read
- severity: low
- size: function
- cause: one state field represents both prepared and booked bars
- confidence: sure

## A failed bulk load retains buffers without returning their handles
- where: packages/audio/src/soundCache.ts:99 (createSoundCache.loadAll)
- scenario: Load a batch of distinct sounds with one missing URL. The returned promise rejects, but successful siblings are still stored, including those that finish after rejection. The caller receives no handles to free them. Repeating failed batches with different URLs accumulates decoded audio until clear or engine disposal.
- evidence: read
- severity: medium
- size: design
- cause: batch failure leaves successful acquisitions owned by the cache
- confidence: sure

## Stream detune can reset a caller-controlled playback rate
- where: packages/audio/src/streamStarter.ts:138 (createStreamStarters.starter)
- scenario: Stream an existing media element, then change its playbackRate to 1.5 through the element or its controls. Calling handle.setDetune(100) is documented as doing nothing for streams, but it invokes voice.retune and writes the old voice rate back to the element.
- evidence: read
- severity: low
- fix: packages/audio/src/voices.ts
- size: function
- cause: rate and detune share a retune hook
- confidence: sure

## Files read

packages/audio/src/resumeWatch.ts
packages/audio/src/scheduler.ts
packages/audio/src/score.ts
packages/audio/src/scoreBar.ts
packages/audio/src/scoreMood.ts
packages/audio/src/soundCache.ts
packages/audio/src/spatialize.ts
packages/audio/src/streamStarter.ts
packages/audio/src/synthStarters.ts
packages/audio/src/synthVoice.ts
packages/audio/src/tickTimer.ts

<!-- done: 6 findings, files read: 11 -->

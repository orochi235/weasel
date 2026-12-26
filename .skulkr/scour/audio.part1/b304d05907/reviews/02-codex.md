## A rejected bus timer configuration leaves a graph wired to the destination
- where: packages/audio/src/buses.ts:95 (createBusGraph)
- scenario: Call the exported factory with a running context, one bus, and only a custom setTimer, as BusGraphOptions permits. The first insert chain rejects the incomplete pair after the master and fader have been connected. The caller gets no graph to disconnect. Validate the timer pair before wiring nodes.
- evidence: read
- severity: low
- size: line
- cause: timer validation after graph construction
- confidence: sure

## Closing the context can still let a booked callback fire
- where: packages/audio/src/createAudioEngine.ts:333 (schedule)
- scenario: With a running supplied context, schedule a callback for now and call context.close() in the same task. The scheduler already queued its end-of-task microtask. Closing changes the context's control state before the queued statechange event runs, so the microtask can invoke the callback on the closed context. The guard runs only when adding the callback, although the API says closed contexts drop it.
- evidence: read
- severity: medium
- size: function
- cause: dispatch depends on asynchronous statechange
- confidence: likely

## Pattern peaks count lookahead overlap where the engine keeps both notes
- where: packages/audio/src/patternLoad.ts:63 (patternVoicePeaks)
- scenario: On a one-voice bus, play a nonlooping pattern at 120 BPM with notes at steps 0 and 1, each lasting half a step with zero release. With 100 ms lookahead the estimator returns 2, but the first note ends at 62.5 ms and the second starts at 125 ms, so both play in full. The earlier ruling depends on claimSlot evicting a voice at booking by pool occupancy. In this commit voiceSlots.claimSlot seats via pool.admit and plan checks soundsAt at the new voice's actual start, so the ahead-of-time claim does not evict the first note.
- evidence: read
- severity: medium
- size: function
- cause: reservation intervals differ from admission intervals
- confidence: sure

## A one-pass pattern reports completion before its last event can sound
- where: packages/audio/src/patternPlayer.ts:281 (createPatternPlayer)
- scenario: Start a one-step, nonlooping pattern 80 ms in the future on an engine with the default 100 ms lookahead. At 120 BPM and eight steps per beat the end marker at start plus 62.5 ms is dispatched up to 100 ms early. isPlaying() turns false before the final step sounds and start() accepts a second run even though the first run's last note is pending. The documented completion boundary is the pass ending.
- evidence: read
- severity: medium
- size: function
- cause: lookahead dispatch treated as playback completion
- confidence: sure

## Editing an event's step leaves it filed under the old step
- where: packages/audio/src/patternPlayer.ts:151 (eventsByStep)
- scenario: Give the player a PatternNote at step 2 and an explicit four-step length, then edit that same note object to step 0 before starting. The map still holds it under step 2, so step 0 books nothing. When step 2 runs it calculates an event time two steps in the past, causing the engine to play it late. The map needs a snapshot of the step it indexed or a consistent way to pick up edits.
- evidence: read
- severity: low
- size: function
- cause: mutable event shared with a cached step index
- confidence: sure

## A pattern keeps dispatching events after beforeStep disposes the engine
- where: packages/audio/src/patternPlayer.ts:305 (createPatternPlayer)
- scenario: Dispose the engine from beforeStep while unmounting the player. The current fire still evaluates the detune callback, attempts each event on the disposed engine, and calls onStep, even though isPlaying() is already false. A dispatch guard that includes engine liveness would stop at that hook and also cover disposal from a detune callback.
- evidence: read
- severity: low
- size: function
- cause: dispatch checks the run flag alone
- confidence: sure

## Files read

packages/audio/src/analyser.ts
packages/audio/src/audioTime.ts
packages/audio/src/biquad.ts
packages/audio/src/buses.ts
packages/audio/src/createAudioEngine.ts
packages/audio/src/effects.ts
packages/audio/src/envelope.ts
packages/audio/src/impulse.ts
packages/audio/src/index.ts
packages/audio/src/insertPlan.ts
packages/audio/src/insertPump.ts
packages/audio/src/insertRoute.ts
packages/audio/src/insertSlot.ts
packages/audio/src/inserts.ts
packages/audio/src/lerp.ts
packages/audio/src/liveVoice.ts
packages/audio/src/oscillator.ts
packages/audio/src/param.ts
packages/audio/src/patchCheck.ts
packages/audio/src/patternLoad.ts
packages/audio/src/patternPlayer.ts
packages/audio/src/pbt.fixture.ts
packages/audio/src/periodicWave.ts
packages/audio/src/pitch.ts
packages/audio/src/ramp.ts
packages/audio/src/resample.ts

<!-- done: 6 findings, files read: 26 -->

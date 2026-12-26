## A half timer pair leaves a partially connected bus graph
- where: packages/audio/src/buses.ts:96 (createBusGraph)
- scenario: Call the exported constructor on an existing context with one bus and only a custom setTimer, then catch the documented TypeError. The constructor connects the master to the destination and the first fader to the master before createInsertChain rejects the options. Repeated failures leave connected nodes in the caller's context with no returned graph to dispose.
- evidence: read
- severity: medium
- fix: packages/audio/src/buses.ts
- size: line
- cause: timer validation after wiring
- confidence: sure

## Reapplying a buffer voice's current rate loses its known end
- where: packages/audio/src/createAudioEngine.ts:122 (bufferStarter)
- scenario: Play a 100 ms one-shot at the default rate, then call setRate(1) during playback, for example when a playback control reapplies its current setting. No timing changed, but retune replaces the known end with Infinity. If another voice is booked for 110 ms on a bus with a limit of one before the first source's ended event is delivered, planning treats the first voice as overlapping and writes a steal cut. activeVoices can also count the finished source after 100 ms while delivery of ended is pending.
- evidence: read
- severity: medium
- fix: packages/audio/src/createAudioEngine.ts
- size: function
- cause: retuning invalidates duration even when effective rate is unchanged
- confidence: sure

## The voice peak estimate counts lookahead overlap that cannot cause stealing
- where: packages/audio/src/patternLoad.ts:62 (patternVoicePeaks)
- scenario: Estimate a nonlooping 120 BPM pattern with notes on steps 0 and 1, each with a one-step gate and zero release. The default 100 ms lookahead makes the estimate 2, but the first voice ends at 125 ms, exactly when the second starts. The engine's voice planner tests overlap at the incoming voice's sounding time, so a limit of 1 plays both in full. The README tells callers to compare the result to that limit.
- evidence: read
- severity: medium
- fix: packages/audio/src/patternLoad.ts, packages/audio/src/patternLoad.test.ts, packages/audio/README.md
- size: function
- cause: the estimate measures booking-time occupancy against a sounding-time limit
- confidence: sure

## Mutating an event's step leaves it booked under its original step
- where: packages/audio/src/patternPlayer.ts:151 (eventsByStep)
- scenario: Pass a mutable event at step 0, then change its step to 2 to prepare an edited event list before calling setEvents. If the running player reaches step 0 in between, its old bucket still contains the event, but playStep sees the new offset and schedules it two steps ahead. Edits or a tempo change before step 2 can no longer affect the prematurely booked voice.
- evidence: read
- severity: medium
- fix: packages/audio/src/patternPlayer.ts
- size: line
- cause: the step index snapshots mutable event data only in the map key
- confidence: sure

## Disposing the engine in beforeStep still reports the step as booked
- where: packages/audio/src/patternPlayer.ts:305 (createPatternPlayer)
- scenario: Use beforeStep to dispose the engine when an owning component closes. The player still calls the engine's play methods for the rest of the step and calls onStep, even though isPlaying already reports false, each voice is dropped and the next step cannot be scheduled. A detune callback that disposes the engine has the same outcome.
- evidence: read
- severity: low
- fix: packages/audio/src/patternPlayer.ts
- size: function
- cause: callback liveness checks omit engine disposal and context closure
- confidence: sure

## A one-shot pattern becomes restartable before its pass ends
- where: packages/audio/src/patternPlayer.ts:281 (createPatternPlayer)
- scenario: Start a one-step nonlooping pattern at 120 BPM with the default four steps per beat, a one-step note and a 100 ms lookahead. The callback for the pass boundary at 125 ms can run at 25 ms and set running to false. A second start at 50 ms then starts a second pass over the first note even though start is documented as a no-op while the pass is playing.
- evidence: read
- severity: medium
- fix: packages/audio/src/patternPlayer.ts
- size: function
- cause: a lookahead callback marks completion before the audio clock reaches the boundary
- confidence: sure

## The context documentation promises throws that engine methods do not produce
- where: packages/audio/src/createAudioEngine.ts:35 (AudioEngine.context)
- scenario: Close a caller-supplied context and then call engine.schedule. The context documentation says every call on a closed context throws, but schedule explicitly returns without doing anything, and its own documentation says the callback is dropped. A caller following the context description can miss the dropped work by waiting for an exception.
- evidence: read
- severity: low
- fix: packages/audio/src/createAudioEngine.ts
- size: line
- cause: a blanket lifecycle claim conflicts with individual method contracts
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
<!-- done: 7 findings, files read: 26 -->

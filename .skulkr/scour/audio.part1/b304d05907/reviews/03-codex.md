## A rejected bus graph leaves nodes connected to the destination
- where: packages/audio/src/buses.ts:96 (createBusGraph)
- scenario: Supply a custom setTimer without clearTimer, which BusGraphOptions permits. The first insert chain rejects the pair after the master is connected to the destination and the bus fader is connected to the master. The caller gets no graph handle to disconnect them. Validate the pair before connecting nodes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: timer validation follows graph wiring
- confidence: sure

## Pattern peak estimates count lookahead reservations that cannot cause steals
- where: packages/audio/src/patternLoad.ts:63 (patternVoicePeaks)
- scenario: At 120 BPM and four steps per beat, put 50 ms notes on steps 0 and 1 with zero release and a 100 ms lookahead. The estimated peak is 2 because the second reservation starts at 25 ms while the first note still sounds. A voice limit of 1 plays both notes in full. The earlier ruling assumed claimSlot evicts whoever holds the seat at booking time. At this commit it calls the interval planner in voiceSlots.ts, which only cuts voices still sounding at the incoming start (125 ms), even when the scheduler claims a worklet voice ahead of time.
- evidence: read
- severity: medium
- fix: packages/audio/src/patternLoad.test.ts, packages/audio/src/patternLoad.pbt.test.ts
- size: function
- cause: estimator uses booking intervals while steals use sounding intervals
- confidence: sure

## A one-shot pattern can report completion before its final event starts
- where: packages/audio/src/patternPlayer.ts:282 (createPatternPlayer)
- scenario: Run a one-step non-looping pattern at 120 BPM with its last event on step 0.9. The event is due at 112.5 ms. With the default 100 ms lookahead the end marker at 125 ms can run at 25 ms and set running to false. A UI can show the pattern as finished or let start begin another pass while the original last event is still ahead. The pass should end on the audio clock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: completion evaluated at scheduler dispatch
- confidence: sure

## A pattern can play an edited event outside its pass
- where: packages/audio/src/patternPlayer.ts:151 (eventsByStep)
- scenario: Pass a mutable PatternNote with step 0 to a one-step pattern and then edit its step to 1 in an editor before playback. The map still contains the event in bucket 0, but playStep uses the new step to calculate its time. It plays an out-of-range event at the next pass boundary. An event replacement should either take effect coherently or wait for setEvents, which is the documented edit entry point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: step index cached while event objects remain shared
- confidence: sure

## The two sides of an insert crossfade can run on different sample frames
- where: packages/audio/src/insertSlot.ts:43 (writeBypass)
- scenario: Bypass a unity-gain insert with the default 15 ms fade as the audio clock crosses a render quantum between the two writes. Each writeParam reads currentTime independently, so the wet fade can lead the dry fade by 128 samples. At 48 kHz the two paths then sum to about 0.82 for much of the fade, producing an audible dip despite unity routing on both sides. The same timing split affects structural fades and effect wet/dry ramps.
- evidence: read
- severity: low
- fix: packages/audio/src/param.ts, packages/audio/src/insertRoute.ts, packages/audio/src/effects.ts
- size: design
- cause: complementary ramps use independent clock reads
- confidence: likely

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

<!-- done: 5 findings, files read: 26 -->

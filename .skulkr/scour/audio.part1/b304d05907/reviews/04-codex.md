## A rejected timer option leaves a bus graph wired to the destination
- where: packages/audio/src/buses.ts:105 (createBusGraph)
- scenario: Call the public createBusGraph on a shared context with only setTimer, which its options type allows and its insert contract says throws. The master and first fader are connected before createInsertChain rejects the half pair. The caller gets no graph to disconnect.
- evidence: read
- severity: low
- size: line
- cause: timer validation after wiring
- confidence: sure

## A disconnected bus input can abort insert teardown and strand its slots
- where: packages/audio/src/insertRoute.ts:40 (unlink)
- scenario: Use a public BusGraph, add an insert, disconnect graph.input(name) to remove its outgoing audio routes, then call graph.dispose(). Web Audio throws when the route tries to disconnect the already absent targeted edge. drop has already emptied the live list and the chain has marked itself disposed, so slot retirement and effect disposal are skipped, and a retry cannot finish them.
- evidence: read
- severity: medium
- size: function
- cause: teardown assumes the public input's outgoing edge still exists
- confidence: sure

## Retuning a one-shot can cause an unnecessary steal of another voice
- where: packages/audio/src/createAudioEngine.ts:116 (bufferStarter)
- scenario: With voiceLimit 2 and the default oldest policy, start a sustained note, then a 200 ms one-shot, and call setRate(1) while the one-shot plays. Its predicted end becomes Infinity. Book a new voice to start just after the one-shot's natural end. A lookahead pass can plan a cut of the sustained note because it sees the one-shot still occupying a slot at the new start. There should be no cut. If the audio thread reaches the cut before the main thread handles the buffer's ended event and replans, the sustained note is lost.
- evidence: read
- severity: medium
- size: function
- cause: retuning drops the predicted buffer deadline
- confidence: likely

## The peak estimator counts a lookahead overlap the current voice planner does not charge
- where: packages/audio/src/patternLoad.ts:60 (patternVoicePeaks)
- scenario: Play two synth notes at steps 0 and 1 at 120 bpm, each with length 0.5 and release 0, with the default 100 ms lookahead and voiceLimit 1. The estimator reports 2, though the first note ends at 62.5 ms and the second starts at 125 ms. The prior ruling's early claim still occurs, but current voiceSlots.plan tests soundsAt at the incoming voice's start, not at the claim time. startVoice sets the prior voice's finite end before seating it, including on the worklet path. No cut is posted in this example even if the second claim runs before the first note ends. The worklet guard likewise measures who sounds at the second start.
- evidence: read
- severity: medium
- size: function
- cause: estimator uses reservation windows while the engine uses sounding intervals
- confidence: sure

## A one-pass player can report completion before its final event starts
- where: packages/audio/src/patternPlayer.ts:281 (createPatternPlayer)
- scenario: Start a one-step nonlooping pattern at 0 with tempo 120, default lookahead, and an event at step 0.75. The end marker for 125 ms can fire at 25 ms, setting running false, although the last event is still booked for 93.75 ms. A UI polling isPlaying can reenable Start and the caller can start a new pass while the previous pass still has scheduled onsets.
- evidence: read
- severity: medium
- size: function
- cause: lookahead callback treated as the pass's audible end
- confidence: sure

## Resampling attenuates frequencies inside the stated flat passband
- where: packages/audio/src/resample.ts:8 (resampleBuffer)
- scenario: Downsample a 7.5 kHz tone from 48 kHz to 16 kHz. The tone is at 93.75% of the lower Nyquist, inside the stated 95% flat passband, but it falls in the Blackman transition. The sinc cutoff is centered at about 95.7%, with a transition half-width of about 4.3 percentage points. The flat part therefore ends around 91.4%, and a reverb impulse with content in that band loses more high end than documented.
- evidence: read
- severity: low
- size: line
- cause: passband claim uses the transition center as its edge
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

<!-- done: 6 findings, files read: 26 -->

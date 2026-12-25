## A throwing insert disposer leaves later effects wired and settlement promises pending
- where: packages/audio/src/inserts.ts:173 (dispose)
- scenario: Dispose a chain with an in-flight fade, a pending settled() promise, and two custom effects. If the first effect's cleanup throws, the second effect never gets retired and the promise never resolves. A second dispose call returns immediately because the chain already marked itself disposed. Teardown should retire all effects and release waiters even if a hook fails.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unguarded cleanup loop before waiter release
- confidence: sure

## Clear can leave later effects in the chain after a disposer throws
- where: packages/audio/src/inserts.ts:157 (clear)
- scenario: Add two effects while the context is suspended, so edits finish synchronously, and let the first effect's dispose callback throw. Calling clear removes the first slot and exits before removing the second. All slots should be removed even if a cleanup hook fails.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unguarded removal loop
- confidence: sure

## Two wrappers for one effect node can create an undelayed feedback loop
- where: packages/audio/src/inserts.ts:145 (add)
- scenario: Wrap a WaveShaperNode as documented using { input: shaper, output: shaper }, then add the same node again using a fresh wrapper. The WeakSet accepts both, so the second wet route sends the shaper's output back into its own input through the slot gains. The graph contains an undelayed cycle. Adding an already-owned effect node should fail before rewiring.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ownership tracked by wrapper identity
- confidence: sure

## A looping sample hit is counted as a finite voice
- where: packages/audio/src/patternLoad.ts:49 (patternVoicePeaks)
- scenario: Put one registered sample hit with loop: true on step 0 of a repeating one-bar pattern. The player passes loop through to engine.play and each pass starts another voice that never ends by itself. The peak helper reports a finite count using its one-step hit default, even though successive passes will fill any finite voice limit. It should reject or explicitly represent indefinitely held hits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sample loop option ignored when deriving voice lifetime
- confidence: sure

## Stopping from the detune callback can leave the current step playing
- where: packages/audio/src/patternPlayer.ts:146 (playStep)
- scenario: Use a function-valued detune to stop the player when it reaches a step. stop releases and clears the voices that already exist. As soon as detune returns, playStep starts the current event and any remaining events, and fire calls onStep despite the stop. A stopped or replaced run should book no more events.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing run check after caller code executes during event booking
- confidence: sure

## A tempo change during event booking gives one step two durations
- where: packages/audio/src/patternPlayer.ts:250 (fire)
- scenario: In a function-valued detune callback on a step booked at 120 bpm, call setTempo(60). The notes and fractional offsets in that step use 125 ms per step at four steps per beat, but the next step is placed 250 ms after it. Under the setTempo contract the next step should start where the step already being booked ends.
- evidence: read
- severity: low
- fix:
- size: line
- cause: step duration read again after booking events
- confidence: sure

## A one-shot timer with a null handle survives scheduler stop
- where: packages/audio/src/scheduler.ts:140 (stop)
- scenario: Supply a timer adapter for a single scheduler that stores its timer internally, returns null, and clears the stored timer in clearTimer. The declared timer interface allows this. Start, enqueue a future event, and stop before the next pass. stop skips clearTimer, then the surviving pass still calls fireDue and can fire queued callbacks while stopped. The scheduler should track an armed timer independently of its opaque handle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: null used as both a timer handle and an idle sentinel
- confidence: sure

## Files read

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
packages/audio/src/resumeWatch.ts
packages/audio/src/scheduler.ts
<!-- done: 7 findings, files read: 15 -->

## A throwing effect disposer strands the rest of the chain during disposal
- where: packages/audio/src/inserts.ts:173 (dispose)
- scenario: Dispose a chain with two effects while a caller is awaiting settled(), and have the first effect's custom dispose hook throw. The second effect never retires and the pending promise never resolves. Repeating dispose returns immediately. Retirement and waiter resolution should finish before propagating the error.
- evidence: read
- severity: medium
- size: function
- cause: teardown loop aborts on caller exception
- confidence: sure

## Clear skips later slots when an effect disposer throws
- where: packages/audio/src/inserts.ts:159 (clear)
- scenario: With fadeMs 0, clear a chain containing two effects whose first dispose hook throws. The insert pump propagates the exception out of the first remove, and the second effect stays in the chain and in the audio route. Clear should remove both effects even if it reports an error.
- evidence: read
- severity: medium
- size: function
- cause: clear aborts its removal loop on caller exception
- confidence: sure

## Wrapping one effect node twice defeats insert ownership and can mute the bus
- where: packages/audio/src/inserts.ts:145 (add)
- scenario: Add two distinct records each shaped as { input: shaper, output: shaper } with the same WaveShaperNode, using the documented single-node effect form. Both pass the identity guard, and the serial wet path from the first slot through the second feeds the shaper back into itself without a delay. Reject the shared endpoint before wiring the second slot.
- evidence: read
- severity: medium
- size: design
- cause: ownership keyed by wrapper object only
- confidence: sure

## Stopping from a detune callback still books the current step's voices
- where: packages/audio/src/patternPlayer.ts:147 (playStep)
- scenario: A pattern detune function calls player.stop() when it reaches a cue and returns 0. Stop releases the handles already collected, then playStep books the current event and every remaining event in its batch. Those voices can sound after stop, including a looping sample that then has no automatic end.
- evidence: read
- severity: medium
- size: function
- cause: no run check after evaluating user detune callback
- confidence: sure

## Voice peak estimates treat looping samples as finite hits
- where: packages/audio/src/patternLoad.ts:49 (patternVoicePeaks)
- scenario: Pass a pattern hit with loop: true and an ordinary loaded sample. The player forwards loop to engine.play, so each voice keeps its slot until stopped or stolen. The estimator assigns one step of occupancy by default, returning a finite peak even for a repeating pattern that adds a persistent voice each pass. Its finite-duration guard should account for looped playback.
- evidence: read
- severity: medium
- size: function
- cause: hit duration ignores the playback loop option
- confidence: sure

## A null timer token leaves the stopped scheduler able to fire callbacks
- where: packages/audio/src/scheduler.ts:140 (stop)
- scenario: Adapt a one-shot host timer with one pending callback per scheduler, returning null as its opaque token and having clearTimer cancel that callback. Start, queue a due event, and stop before the timer runs. Stop skips clearTimer and the old timer calls fireDue despite the scheduler being stopped. Null is permitted by the public timer contract.
- evidence: read
- severity: low
- size: function
- cause: null is both a valid opaque token and the no-timer sentinel
- confidence: sure

## Gesture propagation guards can keep audio locked after user activation
- where: packages/audio/src/resumeWatch.ts:31 (arm)
- scenario: Create the engine before the first gesture and interact with an editor or modal that stops propagation of the pointer and click events it handles. The window's bubble listeners miss those activation events, so audio stays suspended while the user interacts with those controls. Capture listeners can observe the gestures on their way to the controls.
- evidence: read
- severity: medium
- size: line
- cause: unlock listeners observe only bubbling gestures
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

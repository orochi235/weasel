## A throwing effect disposer prevents the rest of the chain from being retired
- where: packages/audio/src/inserts.ts:173 (dispose)
- scenario: Install two custom effects and let the first effect's dispose callback throw while tearing down the bus. The second effect keeps its slot wiring and never receives its dispose callback. An existing settled promise can also stay pending because release is skipped after the pump has stopped.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: teardown stops on the first user callback error
- confidence: sure

## Clear stops removing effects if a dispose callback throws
- where: packages/audio/src/inserts.ts:160 (clear)
- scenario: Use fadeMs: 0 and add two effects, with a throwing dispose callback on the first. Calling clear removes the first, then throws before removing the second, which remains audible and listed in slots().
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: clear does not isolate removal errors
- confidence: sure

## Stopping a pattern from its detune callback leaves new voices sounding
- where: packages/audio/src/patternPlayer.ts:146 (playStep)
- scenario: Use a detune function that calls player.stop() at a particular step and returns 0. stop releases and clears the voices tracked so far, then playStep books the current event and all remaining events on that step. The stopped player can still sound those events and call onStep.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: playback is not checked after invoking the detune callback
- confidence: sure

## Voice peak estimates treat looping buffer hits as finite
- where: packages/audio/src/patternLoad.ts:49 (patternVoicePeaks)
- scenario: Put a buffer hit with loop: true in a repeating four-step pattern at 120 BPM. The default estimate gives that hit a 125 ms lifetime and reports one voice. Each pass actually starts another indefinitely looping buffer, so a finite voice pool eventually steals even when it exceeds the estimate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: buffer duration estimation ignores the hit's loop flag
- confidence: sure

## An adjacent move crossfades the other effect out of the chain
- where: packages/audio/src/inserts.ts:120 (moveTo)
- scenario: With settled slots A then B, call A.moveTo(1). The planner sees target ranks [1, 0], keeps A on its earliest-ending tie break, and removes and reinserts B. If B is an echo, its wet output fades out and its input is interrupted during the move even though the caller moved A and the planner claims the remaining effects keep sounding.
- evidence: read
- severity: low
- fix: packages/audio/src/insertPlan.ts
- size: design
- cause: only the target order reaches the planner
- confidence: sure

## settled resolves before a bypass crossfade completes
- where: packages/audio/src/inserts.ts:162 (createInsertChain)
- scenario: On a running context with a stable insert order, call slot.bypass(true) and await chain.settled(). It resolves immediately while the wet route is still fading out over fadeMs. The documented graph catch-up promise should cover this edit too.
- evidence: read
- severity: low
- fix: packages/audio/src/insertPump.ts
- size: design
- cause: only structural transitions participate in settlement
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

<!-- done: 6 findings, files read: 15 -->

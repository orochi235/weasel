## A throwing effect disposer strands the rest of the chain teardown
- where: packages/audio/src/inserts.ts:173 (dispose)
- scenario: Add two custom effects and dispose the chain while a settled promise is waiting for an edit. If the first effect's disposal callback throws, the second effect keeps its slot wiring and never receives its callback, and the existing promise never resolves. Retrying disposal returns immediately. Cleanup should reach both effects and release the waiter.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: function
- cause: teardown loop and waiter release share an unprotected callback boundary
- confidence: sure

## Clearing inserts aborts after one disposal callback throws
- where: packages/audio/src/inserts.ts:161 (clear)
- scenario: With zero fade or a suspended context, clear a chain of two effects whose first disposal callback throws. The first removal finishes synchronously and propagates its error through the pump, so the second slot stays in the chain. Clear should attempt every removal before propagating a callback error.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts
- size: function
- cause: synchronous callback failure aborts the clear loop
- confidence: sure

## A detune callback can start voices after the pattern has stopped
- where: packages/audio/src/patternPlayer.ts:146 (playStep)
- scenario: Use the documented detune function to stop the player when it encounters a marker step, then return 0 cents. The stop releases the voices already tracked, but the event that invoked the callback and any later events in the same step are still booked. Those voices can sound while the player reports it is stopped. The same sequence with a stop and restart lets the old run book voices after its replacement.
- evidence: read
- severity: medium
- fix: packages/audio/src/patternPlayer.ts
- size: function
- cause: run validity checked outside the event loop but never after the detune callback
- confidence: sure

## Pattern voice peaks report finite demand for accumulating looped hits
- where: packages/audio/src/patternLoad.ts:50 (patternVoicePeaks)
- scenario: Put a buffer hit with loop: true at step 0 of a repeating pattern. The player forwards loop to the buffer source, so each pass adds a voice that never ends on its own and every finite limit eventually steals one. The estimator assigns each hit one step by default and reports a bounded peak. Its hitMs callback requires a finite duration, so callers cannot represent this case accurately through the options either.
- evidence: read
- severity: medium
- fix: packages/audio/src/patternLoad.ts
- size: function
- cause: buffer span calculation ignores the hit's loop flag
- confidence: sure

## Worklet patterns are charged for slots before their synth voices can occupy them
- where: packages/audio/src/patternLoad.ts:56 (patternVoicePeaks)
- scenario: At 120 BPM and four steps per beat, play notes on adjacent steps with 50 ms gates and 30 ms releases through a worklet synth with a 100 ms lookahead. The estimator reports two overlapping slots because the second note's span starts 100 ms early. The worklet voice guard checks capacity at each note's sample start, 125 ms apart, so both notes play with one slot. A caller using the estimator to size a worklet bus gets the wrong peak with the engine's actual lookahead.
- evidence: read
- severity: low
- fix: packages/audio/src/patternLoad.ts
- size: design
- cause: one reservation model for both node and worklet voices
- confidence: sure

## A busy repeating pattern can keep the scheduler in a microtask loop
- where: packages/audio/src/scheduler.ts:127 (flush)
- scenario: Run a repeating pattern at 150 BPM with eight steps per beat and 100 ms lookahead. If its step callback consistently consumes about 60 ms on a slow device, each callback can leave the next booking within the horizon, even after the pattern skips a missed step. Every flush queues another microtask before returning. The browser keeps draining them, so rendering, input, and the timer pass cannot run. The scheduler should yield to a task when callbacks keep replenishing the due queue.
- evidence: read
- severity: medium
- fix: packages/audio/src/scheduler.ts
- size: function
- cause: flush re-arms itself through due callbacks without yielding
- confidence: likely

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

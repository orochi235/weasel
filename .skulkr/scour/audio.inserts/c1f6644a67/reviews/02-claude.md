## A throwing `onLate` drops the rest of a pass's due events and stops the scheduler for good
- where: packages/audio/src/scheduler.ts:95 (createScheduler / fireDue, pass)
- scenario: the engine passes the consumer's `AudioEngineOptions.onLate` straight through (createAudioEngine.ts:200). `fireDue` has already set `queue = rest`, then calls `opts.onLate` outside the `try` that guards `entry.fire`. If `onLate` throws (a telemetry hook that errors, a test that asserts in it), the loop aborts: the entry it was reporting and every later due entry are gone from the queue and never fire. Called from `pass`, the throw also skips `handle = opts.setTimer(pass, interval)`, so `running` stays true with no timer armed: nothing booked afterward ever fires, and `start()` is a no-op because `running` is true. From the microtask `flush`, the same throw drops the batch. It should be guarded like `entry.fire`: report the error, keep firing, re-arm.
- evidence: read
- severity: medium
- fix: packages/audio/src/scheduler.ts
- size: line
- cause: consumer callback outside the try
- confidence: sure

## Events and a length set in `beforeStep` play under the old length's step index
- where: packages/audio/src/patternPlayer.ts:225 (createPatternPlayer / fire)
- scenario: the docs say events set in `beforeStep` apply to this step. But `step = count % length` is computed before `beforeStep` runs, so a `setEvents(events, 8)` from `beforeStep` on a 16-step pattern at count 12 then looks up step 12 in the new 8-step events. It plays any new event at step 12, past the new pass (and `patternVoicePeaks` counts that event as never played), or plays nothing where step 4 (12 % 8) should sound. The next step jumps to 13 % 8 = 5. The step should be recomputed from `length` after `beforeStep`.
- evidence: read
- severity: low
- fix: packages/audio/src/patternPlayer.ts
- size: line
- cause: step index read before the hook that can change length
- confidence: sure

## A resume watch made on a closed context arms gesture listeners that stay until dispose
- where: packages/audio/src/resumeWatch.ts:39 (createResumeWatch)
- scenario: `if (ctx.state !== 'running') arm()` also arms for `'closed'`. A closed context never fires `statechange` again, so the `onStateChange` closed branch that disarms never runs. Every pointer, touch, click and key event on the window then calls `hooks.unlock()`, which rejects (and the rejection is swallowed), until the engine is disposed. This is reached when an engine is built on a consumer's `context` that has already been closed. The initial check should skip `'closed'`, as the state handler does.
- evidence: read
- severity: low
- fix: packages/audio/src/resumeWatch.ts
- size: line
- cause: initial arm ignores closed
- confidence: sure

## `patternVoicePeaks` takes `lookahead` unchecked, so a NaN or negative one gives wrong peaks
- where: packages/audio/src/patternLoad.ts:46 (patternVoicePeaks)
- scenario: `tempo`, `stepsPerBeat`, `length` and each event's span are all validated, but `lead = opts.lookahead ?? 100` is not. With `lookahead: NaN`, every `from` is NaN, the comparator returns NaN, and the sort order (and so the peak) is arbitrary rather than an error. A negative lookahead shortens every span, so voices that overlap aren't counted as overlapping. The engine refuses both (`checkSchedulerTiming`). This function should throw as well, with `checkSpan('scheduler lookahead', opts.lookahead)`.
- evidence: read
- severity: low
- fix: packages/audio/src/patternLoad.ts
- size: line
- cause: missing option validation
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

<!-- done: 4 findings, files read: 15 -->

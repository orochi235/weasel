## A throwing `onLate` drops the rest of the due batch and stops the scheduler for good
- where: packages/audio/src/scheduler.ts:95 (createScheduler / fireDue, pass)
- scenario: the engine passes the consumer's `onLate` straight through (createAudioEngine.ts:200). `fireDue` takes every due entry out of `queue` before firing, then calls `opts.onLate` outside the `try` that guards `entry.fire`. A consumer `onLate` that throws (e.g. a logging hook hitting an undefined) after a stall aborts the loop: every remaining entry of `due` is already out of the queue and never fires (voices never start, pattern steps never rebook, so a pattern player goes silent while `isPlaying()` stays true). The throw then escapes `pass` before `handle = opts.setTimer(pass, interval)`, so with `running` still true and `handle` null no further pass is ever armed and `start()` is a no-op — the engine's scheduler is dead until disposed. On the microtask path (`flush`) the same throw surfaces as an uncaught error and loses that batch. Should: guard `onLate` like the callback (or call it inside the same `try`), so one bad report costs nothing else.
- evidence: read
- severity: medium
- size: line
- cause: consumer callback outside the per-entry try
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

<!-- done: 1 findings, files read: 15 -->

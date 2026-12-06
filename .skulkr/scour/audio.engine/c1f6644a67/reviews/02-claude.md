## insertPump keeps a stale cancel when a fade completes synchronously and the nested pump starts an async one
- where: packages/audio/src/insertPump.ts:47 (createInsertPump / pump)
- scenario: `afterRamp` can call its callback synchronously (it does when `atAudioTime` sees `left <= 1e-6`, i.e. a running context with a fade of 0 < ms ≤ 0.001, or a context that closes between `fade()` and the call). The callback sets `cancel = null`, `busy = false`, finishes the step and calls `pump()` recursively. If that nested pump starts a fade that waits (assigning `cancel` to its live canceler and `busy = true`), control then returns to the outer `cancel = afterRamp(...)`, which overwrites `cancel` with the already-spent canceler of the finished fade. A later `stop()` (bus graph dispose) calls the spent canceler, so the nested fade's timer/statechange listener stays armed and later runs `finish()` on a route `drop()` has already torn down (unlinking links no longer in `links`, `splice(-1, 1)` deleting the wrong link, or retiring a slot a second time). Should: assign `cancel` before the callback can run, or have the callback-side assignment win (e.g. capture the handle and only store it if `busy` is still set by this call).
- evidence: read
- severity: low
- fix: packages/audio/src/insertPump.ts
- size: function
- cause: assignment after a callback that may run synchronously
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

<!-- done: 1 findings, files read: 11 -->

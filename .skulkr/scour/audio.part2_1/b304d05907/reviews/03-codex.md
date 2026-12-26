## A future score start skips steps at the wrong tempo after its opening mood changes
- where: packages/audio/src/score.ts:171 (createScore.setMood)
- scenario: Schedule bar 0 in the future with dread (60 BPM), then switch to urgency (140 BPM) before the bar is booked. If the main thread stalls until 1 second after the start, the player skips four 250 ms steps before `beforeStep` applies the opening mood. At the opening bar's 140 BPM it should skip ten steps, so the reported step and the notes recovered there are out of phase.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: opening mood update leaves the player's skip tempo stale
- confidence: sure

## Starting a score in the future replaces its last booked state immediately
- where: packages/audio/src/score.ts:161 (createScore.start)
- scenario: Let a score book bar 2, stop it, then restart several seconds ahead. `state()` immediately reports bar 0 and the new run's mood, even though no bar has been booked in that run and the last `onBar` was bar 2. It should keep reporting bar 2 until the next booking.
- evidence: read
- severity: low
- fix:
- size: function
- cause: start writes the next run's provisional state into the reported state
- confidence: sure

## A mood set after a missed bar line can change that bar
- where: packages/audio/src/score.ts:139 (createScore.beforeStep)
- scenario: Let bar 0 book at 60 BPM and stall the scheduler across the 4000 ms line for bar 1. If the app calls `setMood` at 4100 ms before the scheduler runs again, the first booking in bar 1 uses that mood. The documented rule is that the change applies to the first unbooked bar whose line is still ahead, which is bar 2 here.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: later bars read the latest mood without tracking when it was set
- confidence: sure

## A replacement stream can start after its predecessor's drop callback stops all voices
- where: packages/audio/src/streamStarter.ts:181 (restream)
- scenario: A caller streams an element that is still buffering and gives it an `onDrop` callback that calls `engine.stopAll()`. Restreaming that element stops the earlier buffering voice synchronously before the replacement has its source. The callback tears down the replacement's live entry and returns its chain to the pool, but the starter then calls `play()` and installs media listeners onto that already canceled voice. The element can keep playing after `stopAll()`, wired into a chain the pool can reuse.
- evidence: read
- severity: medium
- fix: packages/audio/src/voices.ts
- size: design
- cause: replacement invokes user code partway through source creation
- confidence: sure

## Changing the source and immediately playing it can keep the old stream voice alive
- where: packages/audio/src/streamStarter.ts:40 (mediaSource.onEmptied)
- scenario: A caller streams an existing element, then assigns a new `src` and calls the element's `play()` in the same task. By the time the reset's queued `emptied` event arrives, `paused` is already false. The old stream ignores the reset and keeps the new source routed under the old voice and bus instead of ending the old voice when the element resets.
- evidence: read
- severity: low
- fix:
- size: design
- cause: reset detection relies on the current pause flag
- confidence: sure

## Clearing a cache can still make it read a discarded response body
- where: packages/audio/src/soundCache.ts:77 (createSoundCache.load)
- scenario: An injected fetch wrapper fails to forward the signal. Clear the cache while a request for a large recording is waiting for its headers. The load rejects immediately, but when fetch returns, the abandoned task still calls `arrayBuffer()` and reads the entire recording into memory before it checks the abort. It can cancel the response body as soon as the already-aborted request returns.
- evidence: read
- severity: low
- fix:
- size: function
- cause: abort check occurs after body consumption
- confidence: sure

## Pending reports zero while a callback still has unfired siblings
- where: packages/audio/src/scheduler.ts:243 (createScheduler.pending)
- scenario: Schedule two callbacks for the same time. In the first callback, `pending()` reports zero, even though the second callback is still waiting to run and can be canceled by the first. A caller checking whether the scheduler has drained gets a premature answer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending count omits the active batch
- confidence: sure

## Files read

packages/audio/src/resumeWatch.ts
packages/audio/src/scheduler.ts
packages/audio/src/score.ts
packages/audio/src/scoreBar.ts
packages/audio/src/scoreMood.ts
packages/audio/src/soundCache.ts
packages/audio/src/spatialize.ts
packages/audio/src/streamStarter.ts
packages/audio/src/synthStarters.ts
packages/audio/src/synthVoice.ts
packages/audio/src/tickTimer.ts

<!-- done: 7 findings, files read: 11 -->

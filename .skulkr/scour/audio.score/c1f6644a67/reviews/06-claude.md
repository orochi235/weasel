## A load in flight when `clear()` runs (engine dispose) repopulates the cleared cache
- where: packages/audio/src/soundCache.ts:52 (load task / clear)
- scenario: `engine.load(url)` is pending when `engine.dispose()` calls `sounds.clear()`. `clear` empties `buffers`, `byUrl` and `urlById` but leaves `inflight` alone, so when the fetch and decode finish the task runs `store`, `byUrl.set` and `urlById.set` on the cleared cache and resolves a live handle. The decoded buffer stays held by a disposed engine's cache for the cache's lifetime, and the caller gets a handle as if nothing happened. It should either drop the result (reject or resolve without storing) once `clear` has run, or `clear` should mark in-flight loads void.
- evidence: read (createAudioEngine.ts:320 calls `sounds.clear()` on dispose)
- severity: low
- fix: packages/audio/src/soundCache.ts
- size: function
- cause: clear ignores in-flight loads
- confidence: likely

## Linear rolloff with `rolloffFactor` above 1 falls to 0 well short of `maxDistance`, unlike the `PannerNode` the doc says it matches
- where: packages/audio/src/spatialize.ts:83 (spatialize)
- scenario: `rolloff: 'linear', rolloffFactor: 2, refDistance: 1, maxDistance: 101`, source 51 units away: gain = 1 − 2·(50/100) = 0 (silent at half range, and every farther source silent too). A `PannerNode` clamps a linear model's rolloffFactor to [0, 1], so it gives 0.5 there and reaches 0 only at maxDistance. The option doc ("Distance past which linear rolloff stops falling, as a `PannerNode`'s does: gain there is 1 − `rolloffFactor`") promises the PannerNode model; for factors above 1 the two disagree.
- evidence: read
- severity: low
- fix: packages/audio/src/spatialize.ts
- size: line
- cause: linear factor not clamped to [0, 1]
- confidence: likely

## `checkListener` accepts a negative `refDistance`, `maxDistance` or `rolloffFactor`, which give silence at the listener or gain that rises with distance
- where: packages/audio/src/spatialize.ts:28 (checkListener), 86 (spatialize inverse branch)
- scenario: `refDistance: -1` (inverse): a source at the listener has distance 0, which is not ≤ −1, so gain = −1 / (−1 + 1·(0 + 1)) = −1/0 → clamped to 0 — a source on top of the listener is silent. `rolloffFactor: -0.5` makes `fall` negative so gain climbs back to 1 or flips sign before the clamp. A `PannerNode` throws a RangeError on each of these; here they are only checked for finiteness, and the doc says a refDistance at 0 already misbehaves, so the check should reject below 0 (refDistance, maxDistance, rolloffFactor) as it rejects NaN.
- evidence: read
- severity: low
- fix: packages/audio/src/spatialize.ts
- size: line
- cause: sign not checked, only finiteness
- confidence: sure

## A worker that errors re-arms every pending timer with its full original delay
- where: packages/audio/src/tickTimer.ts:94 (createTickTimer error listener)
- scenario: `setTimer(cb, 5000)` is posted to the worker; 3 s later the worker raises `error`. The listener calls `arm(id, p)`, which books `after(p.ms, …)` = another 5000 ms from now, so the scheduler pass fires 8 s after it was asked for instead of 5 s. `Pending` should record when it was set (or its due time) so the fallback waits only what is left.
- evidence: read
- severity: low
- fix: packages/audio/src/tickTimer.ts
- size: function
- cause: fallback uses full delay, not remaining
- confidence: sure

## Files read
packages/audio/src/score.ts
packages/audio/src/scoreBar.ts
packages/audio/src/scoreMood.ts
packages/audio/src/soundCache.ts
packages/audio/src/spatialize.ts
packages/audio/src/streamStarter.ts
packages/audio/src/synthStarters.ts
packages/audio/src/synthVoice.ts
packages/audio/src/tickTimer.ts

<!-- done: 4 findings, files read: 9 -->

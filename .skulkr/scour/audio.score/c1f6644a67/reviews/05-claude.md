## `checkListener` accepts a negative `refDistance` or `rolloffFactor`, which turns the inverse model into a cliff or silence
- where: packages/audio/src/spatialize.ts:29 (checkListener), :82 (spatialize, inverse branch)
- scenario: `setListener(at, { rolloffFactor: -1 })` (refDistance 1): gain = 1/(1 − (d − 1)) is >1 (clamped to 1) up to d = 2, Infinity at d = 2, then negative (clamped to 0) past it — full gain then a hard cut. `refDistance: -1` makes ref/(ref + fall) ≤ 0 at every distance, so every positioned source is silent. A `PannerNode` throws a `RangeError` on either; here only finiteness is checked, so the option is accepted and silently wrong.
- evidence: read
- severity: low
- fix: packages/audio/src/spatialize.ts
- size: line
- cause: sign of distance options unchecked
- confidence: sure

## A loading url survives `clear()` and `free()`: the in-flight load re-caches its buffer afterward
- where: packages/audio/src/soundCache.ts:52 (load task), :85 (clear)
- scenario: `load('a.mp3')` is in flight; the consumer calls `clear()` (e.g. resetting a level's sounds). The fetch then resolves and the task writes `buffers`, `byUrl` and `urlById`, so the cache holds a buffer nobody asked to keep after `clear` promised every handle freed, and a later `load('a.mp3')` returns it without refetching. Likewise a second `load` of the url that joined the in-flight promise receives a handle the first caller may already have `free`d, whose `buffer()` is null.
- evidence: read
- severity: low
- fix: packages/audio/src/soundCache.ts
- size: function
- cause: clear/free ignore `inflight`
- confidence: likely

## A media element paused outside the engine leaves its stream voice "playing" forever
- where: packages/audio/src/streamStarter.ts:51 (mediaSource listeners)
- scenario: `engine.stream(el)` on a page element with `controls`, or one the OS media keys / a headphone unplug pause. The voice listens only for `ended` and `error`, so a `pause` never ends it: `isPlaying()` stays true, `onDone` never fires, and the voice keeps its bus slot (streams count toward the voice limit and can force steals) until someone calls `stop()`.
- evidence: read
- severity: low
- fix: packages/audio/src/streamStarter.ts
- size: function
- cause: no `pause` handling
- confidence: likely

## A mood with a missing axis passes `checkScoreMood` and `readScoreCue` throws a TypeError
- where: packages/audio/src/scoreMood.ts:57 (checkScoreMood), :80 (readScoreCue)
- scenario: a JS caller (or a mood built from partial UI state) passes `{ valence: 0, tension: 0.5 }`. `Number.isNaN(undefined)` is false, so the check passes; `clamp(undefined)` is NaN, every distance and weight is NaN, `raw.indexOf(Math.max(...raw))` is -1 and `SCORE_CUES[-1].name` throws "Cannot read properties of undefined" instead of the documented `RangeError`. `resolveScoreMood` meanwhile returns `register: NaN`, `tempo: NaN`.
- evidence: read
- severity: low
- fix: packages/audio/src/scoreMood.ts
- size: line
- cause: NaN check misses non-numbers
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

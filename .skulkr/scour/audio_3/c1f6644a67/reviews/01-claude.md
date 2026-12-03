## A load in flight when the cache is cleared stores its buffer afterward, so `clear` (and engine dispose) leaves a decoded buffer cached
- where: packages/audio/src/soundCache.ts:51 (load task), packages/audio/src/soundCache.ts:85 (clear)
- scenario: `engine.load('a.mp3')` is still fetching or decoding when `engine.dispose()` runs (createAudioEngine.ts:320 calls `sounds.clear()`), or the caller calls `clear()` itself. When the task finishes it runs `store(buffer)`, `byUrl.set`, `urlById.set`, so the cleared cache holds the buffer again and the promise resolves with a working handle. A `load` of that url right after `clear` also joins the old in-flight task, since `inflight` is not cleared. Expected: a cleared cache stays empty; a load that lands after `clear` should not repopulate it (drop its buffer, or reject).
- evidence: read
- severity: medium
- size: function
- cause: clear does not invalidate in-flight loads
- confidence: sure

## `checkScoreMood` lets a missing axis through, and the score writes NaN pitches instead of throwing
- where: packages/audio/src/scoreMood.ts:57 (checkScoreMood), packages/audio/src/scoreMood.ts:62 (inRange)
- scenario: a JS caller, or one building a mood from a partial object (`setMood({ ...saved, tension })` where `saved` lacks `urgency`, or JSON missing a key), passes an axis that is `undefined`. `Number.isNaN(undefined)` is false, so the check passes; `clamp(undefined, 0, 1)` is `Math.min(1, Math.max(0, undefined))` = NaN. With valence NaN, `register` is NaN and every chord note's `midi` is NaN; with urgency NaN, `tempo` is NaN, which `player.setTempo` throws on from inside `beforeStep` mid-run. The doc promises a `RangeError` for an axis no end is nearest to; `undefined` is that case too. Expected: throw at `setMood`/`createScore` for any axis that is not a number (`typeof !== 'number' || Number.isNaN`).
- evidence: read
- severity: low
- size: line
- cause: NaN test misses non-number axes
- confidence: sure

## A stream's `setRate` (or `rate` option) past the media element's supported range throws a DOMException instead of playing
- where: packages/audio/src/streamStarter.ts:88 (starter.start → voice.retune)
- scenario: `engine.stream(el, { rate: 20 })` or `voice.setRate(0.05)` on a stream. `checkRate` accepts any positive finite rate (the rule in docs/unruled.md 2026-11-18 is that `setRate` means one thing on every handle), but `HTMLMediaElement.playbackRate` throws `NotSupportedError` outside roughly 0.0625–16 in Chrome and Firefox. At start the throw tears the voice down as `failed`; from `setRate` it throws after `voice.rate` was already written, so `voice.rate` and the element disagree. A buffer or note voice plays the same rate fine. Expected: clamp to the element's range (or refuse up front with a `RangeError` before writing `voice.rate`).
- evidence: read
- severity: low
- size: line
- cause: unclamped element playbackRate
- confidence: likely

## `checkListener` accepts a negative `refDistance` or `rolloffFactor`, which silence a source at the listener or cliff gain to 0
- where: packages/audio/src/spatialize.ts:28 (checkListener), packages/audio/src/spatialize.ts:83 (inverse branch)
- scenario: `setListener(at, { refDistance: -1 })`: a source at the listener has distance 0 > -1, so the inverse branch gives `-1 / (-1 + 1)` = -Infinity → gain 0, silent at the listener. `rolloffFactor: -1` with `refDistance: 1` gives gain 1 out to distance 2, then `1 / (1 - (d - 1))` turns negative and gain clamps to 0 at once. A `PannerNode` refuses both with a `RangeError`; the check only refuses non-finite values. Expected: refuse a negative `refDistance`, `maxDistance` or `rolloffFactor` in `checkListener`.
- evidence: read
- severity: low
- size: line
- cause: range check is finiteness only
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

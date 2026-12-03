## A mood set after `start(when)` but before bar 0 is booked never reaches bar 0
- where: packages/audio/src/score.ts:91 (createScore, beforeStep)
- scenario: `score.start(engine.now() + 2000); score.setMood(wonder)` — `start` writes bar 0 from the mood at the call, and `beforeStep` only rewrites when `bar !== current.bar`, which is false for bar 0. Bar 0 plays the old mood at the old tempo, and `onBar`/`state()` report the old mood, though `setMood` promises the next bar line and bar 0's line had not been booked yet. Should re-read `target` when the bar's first step is booked (e.g. rewrite when the mood changed since `current`, not only when the bar number did).
- evidence: read
- severity: low
- size: line
- cause: bar-number-only staleness test
- confidence: sure

## Linear rolloff with `rolloffFactor` above 1 parts from the `PannerNode` model it claims to follow
- where: packages/audio/src/spatialize.ts:88 (spatialize)
- scenario: `spatialize(src, lis, { rolloff: 'linear', rolloffFactor: 2, refDistance: 1, maxDistance: 101 })` with the source 51 away: gain = 1 − 2·(50/100) = 0, silent at half the range. A `PannerNode` clamps a linear model's `rolloffFactor` to [0, 1], so it gives 0.5 there and 0 only at `maxDistance`. The option doc and the 2026-11-23 ruling in `docs/unruled.md` both say linear rolloff behaves "as a `PannerNode`'s does"; `checkListener` now accepts any factor ≥ 0, so this input reaches it.
- evidence: read
- severity: low
- size: line
- cause: rolloffFactor not clamped to 1 on the linear path
- confidence: likely

## `stream` of a consumer's element overrides that element's own `loop`
- where: packages/audio/src/streamStarter.ts:90 (createStreamStarters.starter)
- scenario: a consumer passes `<audio loop>` and calls `engine.stream(el)` without `loop`: `el.loop = opts.loop ?? false` turns looping off, so the track ends and the voice with it. `offset` is documented to default to "wherever the element is", leaving the element's state alone; `loop` answers the same question the other way. It should leave `el.loop` alone when `opts.loop` is undefined (a URL's fresh element already defaults to false).
- evidence: read
- severity: low
- size: line
- cause: option default overwrites element state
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

<!-- done: 3 findings, files read: 9 -->

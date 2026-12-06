## `checkListener` accepts a negative `refDistance`, `maxDistance` or `rolloffFactor`, and `spatialize` then cliffs or inverts gain
- where: packages/audio/src/spatialize.ts:28 (checkListener)
- scenario: `setListener(at, { rolloffFactor: -0.5 })` (inverse, ref 1): gain is clamped 1 out to distance 3, where `ref + fall` reaches 0, and 0 past it — a hard cliff rather than any rolloff. A negative `refDistance` gives gain `ref / (ref + fall)` with a negative numerator, clamped to 0 everywhere, so every source is silent past the listener's own point. `PannerNode`, whose model the docs cite, throws a `RangeError` on a negative `refDistance` or `rolloffFactor` and on a `maxDistance` of 0 or less; here the options pass `checkFinite` only, so a sign error in a consumer's settings plays silence or a cliff with no error.
- evidence: read
- severity: low
- fix: packages/audio/src/spatialize.ts
- size: line
- cause: only finiteness validated, not sign
- confidence: sure

## Linear rolloff with `rolloffFactor` above 1 reaches 0 before `maxDistance`, unlike the `PannerNode` model its doc names
- where: packages/audio/src/spatialize.ts:79 (spatialize)
- scenario: `{ rolloff: 'linear', rolloffFactor: 2, refDistance: 1, maxDistance: 101 }`, source 51 away: here gain is `1 − 2·0.5 = 0`; a `PannerNode` clamps a linear model's rolloffFactor to [0, 1] and gives 0.5. The `maxDistance` doc says the model works "as a `PannerNode`'s does"; the ruling of 2026-11-23 in `docs/unruled.md` covers only factors below 1.
- evidence: read
- severity: low
- size: line
- cause: rolloffFactor not clamped to [0, 1] for linear
- confidence: likely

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

<!-- done: 2 findings, files read: 9 -->

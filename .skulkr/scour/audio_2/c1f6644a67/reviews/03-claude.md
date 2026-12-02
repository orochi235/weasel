## A length set from `beforeStep` plays and reports the step index computed under the old length
- where: packages/audio/src/patternPlayer.ts:226 (createPatternPlayer, fire)
- scenario: a 16-step pattern whose `beforeStep` calls `setEvents(events8, 8)` at count 12. `step = count % length` is computed as 12 before `beforeStep` runs. `playStep` then looks up `byStep.get(12)` in the new 8-step events, finds nothing, and the step is silent. `onStep` is told step 12. The new pattern's step 4 (12 % 8) should have played. `beforeStep`'s doc says "events and a tempo set here apply to this step", and the length arrives with the events through `setEvents`.
- evidence: read
- severity: medium
- fix: packages/audio/src/patternPlayer.ts
- size: line
- cause: step index taken before the hook that may change `length`
- confidence: sure

## `patternVoicePeaks` takes any `lookahead`, and a NaN or negative one gives wrong peaks with no error
- where: packages/audio/src/patternLoad.ts:43 (patternVoicePeaks)
- scenario: `patternVoicePeaks(events, { tempo: 120, lookahead: NaN })` sets every span's `from` to NaN. The sort comparator then returns NaN, and the edge sweep produces an arbitrary peak with no throw. A negative lookahead shrinks the spans and undercounts. The engine refuses both values through `checkSchedulerTiming` / `checkSpan`, but this helper checks tempo, steps and `hitMs` and never the lookahead.
- evidence: read
- severity: low
- fix: packages/audio/src/patternLoad.ts
- size: line
- cause: lookahead never checked (needs `checkSpan('scheduler lookahead', …)`)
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

<!-- done: 2 findings, files read: 15 -->
